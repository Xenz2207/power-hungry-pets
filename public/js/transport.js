// Dual-mode transport:
// 1. Server mode (HTTP REST + SSE) when served from server.js -> real multi-tab & LAN online play!
// 2. Local fallback mode (in-memory + BroadcastChannel) if opened directly without server.js.

import { BUILTIN_DECKS } from './decks.js';
import {
  createRoom,
  joinRoom,
  addBotToRoom,
  removePlayerFromRoom,
  updateRoomConfig,
  togglePlayerReady,
  pushChat,
  startGame,
  startNextRound,
  chooseDrawPile,
  playCard,
  resolvePendingAction,
  returnToLobby,
  getPublicRoomState,
  getRoomListItem,
  stepBotIfNeeded,
  genId
} from './engine.js';

class LocalFallbackStore {
  constructor() {
    this.rooms = new Map();
    this.lobbyListeners = new Set();
    this.roomListeners = new Map();
    this.botTimers = new Map();
    this.seed();
  }

  seed() {
    const r1 = createRoom({
      roomName: 'โต๊ะมือใหม่ 1 กอง (Classic 21)',
      hostPlayer: { id: genId('bot'), name: 'เหมียวเจ้าโต๊ะ (Bot)', avatar: 'cat' },
      isPublic: true,
      config: {
        selectedDecks: [{ ...BUILTIN_DECKS[0], deckId: BUILTIN_DECKS[0].id, qty: 1 }],
        pileMode: 'merged',
        maxPlayers: 6,
        tokensToWin: 'auto'
      }
    });
    r1.players[0].isBot = true;
    addBotToRoom(r1);
    this.rooms.set(r1.code, r1);

    const r2 = createRoom({
      roomName: 'ศึก 2 กองแยกโต๊ะ! (Classic + Chaos)',
      hostPlayer: { id: genId('bot'), name: 'กระต่ายสายบวก (Bot)', avatar: 'bunny' },
      isPublic: true,
      config: {
        selectedDecks: [
          { ...BUILTIN_DECKS[0], deckId: BUILTIN_DECKS[0].id, qty: 1 },
          { ...BUILTIN_DECKS[1], deckId: BUILTIN_DECKS[1].id, qty: 1 }
        ],
        pileMode: 'split',
        maxPlayers: 10,
        tokensToWin: 3
      }
    });
    r2.players[0].isBot = true;
    addBotToRoom(r2);
    addBotToRoom(r2);
    this.rooms.set(r2.code, r2);
  }

  listRooms() {
    return [...this.rooms.values()]
      .filter(r => r.isPublic && r.players.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(getRoomListItem);
  }

  notifyLobby() {
    const list = this.listRooms();
    for (const cb of this.lobbyListeners) cb(list);
  }

  notifyRoom(code) {
    const room = this.rooms.get(code);
    const set = this.roomListeners.get(code);
    if (set && room) {
      for (const entry of set) {
        entry.cb(getPublicRoomState(room, entry.playerId));
      }
    }
    this.notifyLobby();
    this.scheduleBot(code);
  }

  scheduleBot(code) {
    if (this.botTimers.has(code)) {
      clearTimeout(this.botTimers.get(code));
      this.botTimers.delete(code);
    }
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.game) return;
    const g = room.game;
    if (g.phase === 'round-over' || g.phase === 'match-over') return;
    const isBotTurn = g.phase === 'pending-action' && g.pendingAction
      ? Boolean(g.players.find(p => p.id === g.pendingAction.playerId)?.isBot)
      : Boolean(g.players[g.turnIndex]?.isBot);
    if (isBotTurn) {
      const t = setTimeout(() => {
        this.botTimers.delete(code);
        const r = this.rooms.get(code);
        if (!r) return;
        if (stepBotIfNeeded(r)) this.notifyRoom(code);
      }, 2700);
      this.botTimers.set(code, t);
    }
  }
}

const CLOUDFLARE_API_BASE = 'https://power-hungry-pets.xenz-wora.workers.dev';

export class GameTransport {
  constructor() {
    this.mode = 'detecting'; // 'server' | 'local'
    this.serverKind = 'local';
    this.apiBase = '';
    this.local = null;
    this.lobbySource = null;
    this.roomSource = null;
  }

  _url(path) {
    return `${this.apiBase}${path}`;
  }

  async _probe(base) {
    try {
      const res = await fetch(`${base}/api/health`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.ok) return data;
      }
    } catch {}
    return null;
  }

  async init() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      // 1. Prefer same-origin backend (Cloudflare Workers or local Node server.js)
      const localHealth = await this._probe('');
      if (localHealth) {
        this.mode = 'server';
        this.apiBase = '';
        this.serverKind = localHealth.mode || 'server';
        return this.serverKind;
      }
      // 2. Static host (e.g. Vercel frontend) -> connect automatically to Cloudflare Durable Objects backend!
      const cfHealth = await this._probe(CLOUDFLARE_API_BASE);
      if (cfHealth) {
        this.mode = 'server';
        this.apiBase = CLOUDFLARE_API_BASE;
        this.serverKind = cfHealth.mode || 'cloudflare';
        return this.serverKind;
      }
    }
    this.mode = 'local';
    this.apiBase = '';
    this.serverKind = 'local';
    this.local = new LocalFallbackStore();
    return this.mode;
  }

  async _post(url, body) {
    const res = await fetch(this._url(url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
    }
    return data;
  }

  async listRooms() {
    if (this.mode === 'server') {
      const res = await fetch(this._url('/api/rooms'), { cache: 'no-store' });
      const data = await res.json();
      return data.rooms || [];
    }
    return this.local.listRooms();
  }

  subscribeLobby(cb) {
    this.unsubscribeLobby();
    if (this.mode === 'server') {
      const es = new EventSource(this._url('/api/lobby/stream'));
      es.onmessage = ev => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'rooms') cb(msg.rooms);
        } catch {}
      };
      this.lobbySource = es;
    } else {
      this.local.lobbyListeners.add(cb);
      cb(this.local.listRooms());
      this.lobbySource = () => this.local.lobbyListeners.delete(cb);
    }
  }

  unsubscribeLobby() {
    if (!this.lobbySource) return;
    if (typeof this.lobbySource === 'function') this.lobbySource();
    else this.lobbySource.close();
    this.lobbySource = null;
  }

  subscribeRoom(code, playerId, cb) {
    this.unsubscribeRoom();
    const normCode = code.toUpperCase();
    if (this.mode === 'server') {
      const es = new EventSource(this._url(`/api/rooms/${encodeURIComponent(normCode)}/stream?playerId=${encodeURIComponent(playerId)}`));
      es.onmessage = ev => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'room') cb(msg.room);
        } catch {}
      };
      this.roomSource = es;
    } else {
      if (!this.local.roomListeners.has(normCode)) this.local.roomListeners.set(normCode, new Set());
      const entry = { playerId, cb };
      this.local.roomListeners.get(normCode).add(entry);
      const room = this.local.rooms.get(normCode);
      if (room) cb(getPublicRoomState(room, playerId));
      this.roomSource = () => this.local.roomListeners.get(normCode)?.delete(entry);
    }
  }

  unsubscribeRoom() {
    if (!this.roomSource) return;
    if (typeof this.roomSource === 'function') this.roomSource();
    else this.roomSource.close();
    this.roomSource = null;
  }

  async createRoom({ roomName, player, config, isPublic }) {
    if (this.mode === 'server') {
      const data = await this._post('/api/rooms', { roomName, player, config, isPublic });
      return data.room;
    }
    const room = createRoom({ roomName, hostPlayer: player, config, isPublic });
    this.local.rooms.set(room.code, room);
    this.local.notifyLobby();
    return getPublicRoomState(room, player.id);
  }

  async joinRoom(code, player) {
    const normCode = code.trim().toUpperCase();
    if (this.mode === 'server') {
      const data = await this._post(`/api/rooms/${encodeURIComponent(normCode)}/join`, { player });
      return data.room;
    }
    const room = this.local.rooms.get(normCode);
    if (!room) throw new Error(`ไม่พบห้องรหัส ${normCode}`);
    const res = joinRoom(room, player);
    if (!res.ok) throw new Error(res.error);
    const currentHost = room.players.find(p => p.id === room.hostId);
    if (currentHost?.isBot && !player.isBot) {
      room.hostId = player.id;
      const joined = room.players.find(p => p.id === player.id);
      if (joined) joined.ready = true;
      pushChat(room, { system: true, text: `มอบสิทธิ์เจ้าของห้องให้ ${player.name} แล้ว` });
    }
    this.local.notifyRoom(normCode);
    return getPublicRoomState(room, player.id);
  }

  async _roomCall(code, action, payload, localFn) {
    const normCode = code.toUpperCase();
    if (this.mode === 'server') {
      const data = await this._post(`/api/rooms/${encodeURIComponent(normCode)}/${action}`, payload);
      return data.room;
    }
    const room = this.local.rooms.get(normCode);
    if (!room) throw new Error(`ไม่พบห้องรหัส ${normCode}`);
    const res = localFn(room);
    if (!res.ok) throw new Error(res.error);
    if (room.players.length === 0) {
      this.local.rooms.delete(normCode);
      this.local.notifyLobby();
      return null;
    }
    this.local.notifyRoom(normCode);
    return getPublicRoomState(room, payload.playerId);
  }

  addBot(code, playerId) {
    return this._roomCall(code, 'bot', { playerId }, r => addBotToRoom(r));
  }

  kickPlayer(code, playerId, targetId) {
    return this._roomCall(code, 'kick', { playerId, targetId }, r => removePlayerFromRoom(r, targetId));
  }

  leaveRoom(code, playerId) {
    return this._roomCall(code, 'leave', { playerId }, r => removePlayerFromRoom(r, playerId));
  }

  updateConfig(code, playerId, config) {
    return this._roomCall(code, 'config', { playerId, config }, r => updateRoomConfig(r, playerId, config));
  }

  toggleReady(code, playerId) {
    return this._roomCall(code, 'ready', { playerId }, r => togglePlayerReady(r, playerId));
  }

  sendChat(code, playerId, text) {
    return this._roomCall(code, 'chat', { playerId, text }, r => {
      const sender = r.players.find(p => p.id === playerId);
      if (!sender) return { ok: false, error: 'ไม่พบผู้เล่น' };
      pushChat(r, { senderId: sender.id, senderName: sender.name, text });
      r.updatedAt = Date.now();
      return { ok: true, room: r };
    });
  }

  startGame(code, playerId) {
    return this._roomCall(code, 'start', { playerId }, r => startGame(r, playerId));
  }

  nextRound(code, playerId) {
    return this._roomCall(code, 'next-round', { playerId }, r => startNextRound(r));
  }

  returnLobby(code, playerId) {
    return this._roomCall(code, 'return-lobby', { playerId }, r => returnToLobby(r, playerId));
  }

  chooseDrawPile(code, playerId, pileId) {
    return this._roomCall(code, 'draw-pile', { playerId, pileId }, r => chooseDrawPile(r, playerId, pileId));
  }

  playCard(code, playerId, move) {
    return this._roomCall(code, 'play', { playerId, ...move }, r => playCard(r, playerId, move));
  }

  resolvePending(code, playerId, decision) {
    return this._roomCall(code, 'resolve', { playerId, ...decision }, r => resolvePendingAction(r, playerId, decision));
  }
}

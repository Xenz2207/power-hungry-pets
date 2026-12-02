// Cloudflare Workers + Durable Objects Online Multiplayer Backend
// Reuses public/js/engine.js & public/js/decks.js directly with zero rule duplication!
// Supports real-time multi-device rooms, room codes, bots (2.7s pacing), chat, and SSE streaming.

import { DurableObject } from 'cloudflare:workers';
import { BUILTIN_DECKS } from '../public/js/decks.js';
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
} from '../public/js/engine.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResponse(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

export class GameHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = new Map();
    this.roomSubscribers = new Map(); // code -> Set<{ writer, playerId, timer }>
    this.lobbySubscribers = new Set(); // Set<{ writer, timer }>
    this.botTimers = new Map(); // code -> timeoutId
    this.encoder = new TextEncoder();
    this._seedDemoRooms();
  }

  _seedDemoRooms() {
    if (this.rooms.size > 0) return;
    const r1 = createRoom({
      roomName: 'โต๊ะมือใหม่ 1 กอง (Classic 21)',
      hostPlayer: { id: genId('bot'), name: 'เหมียวเจ้าโต๊ะ (Bot)', avatar: 'av:h0-t1-f0-o1-b6' },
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
      hostPlayer: { id: genId('bot'), name: 'กระต่ายสายบวก (Bot)', avatar: 'av:h1-t2-f3-o0-b0' },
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

  _cleanupStaleRooms() {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000; // 2 hours idle
    for (const [code, room] of this.rooms.entries()) {
      const hasHuman = room.players.some(p => !p.isBot);
      const hasSubs = (this.roomSubscribers.get(code)?.size || 0) > 0;
      if (hasHuman && !hasSubs && room.updatedAt < cutoff) {
        this.rooms.delete(code);
        if (this.botTimers.has(code)) {
          clearTimeout(this.botTimers.get(code));
          this.botTimers.delete(code);
        }
      }
    }
    if (this.rooms.size === 0) this._seedDemoRooms();
  }

  _getPublicRoomList() {
    this._cleanupStaleRooms();
    return [...this.rooms.values()]
      .filter(r => r.isPublic && r.players.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(getRoomListItem);
  }

  _writeSSE(sub, payloadStr, onDead) {
    sub.writer.write(this.encoder.encode(payloadStr)).catch(() => {
      if (sub.timer) clearInterval(sub.timer);
      onDead();
    });
  }

  _broadcastLobby() {
    const payload = `data: ${JSON.stringify({ type: 'rooms', rooms: this._getPublicRoomList() })}\n\n`;
    for (const sub of [...this.lobbySubscribers]) {
      this._writeSSE(sub, payload, () => this.lobbySubscribers.delete(sub));
    }
  }

  _broadcastRoom(code) {
    const room = this.rooms.get(code);
    const subs = this.roomSubscribers.get(code);
    if (subs && room) {
      for (const sub of [...subs]) {
        const state = getPublicRoomState(room, sub.playerId);
        const payload = `data: ${JSON.stringify({ type: 'room', room: state })}\n\n`;
        this._writeSSE(sub, payload, () => subs.delete(sub));
      }
    }
    this._broadcastLobby();
    this._scheduleBotIfNeeded(code);
  }

  _scheduleBotIfNeeded(code) {
    if (this.botTimers.has(code)) {
      clearTimeout(this.botTimers.get(code));
      this.botTimers.delete(code);
    }
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.game) return;
    const g = room.game;
    if (g.phase === 'round-over' || g.phase === 'match-over') return;

    let isBotTurn = false;
    if (g.phase === 'pending-action' && g.pendingAction) {
      isBotTurn = Boolean(g.players.find(p => p.id === g.pendingAction.playerId)?.isBot);
    } else {
      isBotTurn = Boolean(g.players[g.turnIndex]?.isBot);
    }

    if (isBotTurn) {
      const t = setTimeout(() => {
        this.botTimers.delete(code);
        const r = this.rooms.get(code);
        if (!r) return;
        const moved = stepBotIfNeeded(r);
        if (moved) this._broadcastRoom(code);
      }, 2700);
      this.botTimers.set(code, t);
    }
  }

  _createSSEStream(initialPayload, onRegister, onCleanup) {
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const sub = { writer, timer: null };

    // Send initial state immediately
    writer.write(this.encoder.encode(initialPayload)).catch(() => {
      onCleanup(sub);
    });

    // Heartbeat every 20s to keep Cloudflare SSE connection warm
    sub.timer = setInterval(() => {
      writer.write(this.encoder.encode(': ping\n\n')).catch(() => {
        clearInterval(sub.timer);
        onCleanup(sub);
      });
    }, 20000);

    onRegister(sub);

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        ...CORS_HEADERS
      }
    });
  }

  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const urlObj = new URL(request.url);
    const pathname = urlObj.pathname;

    // Health check
    if (request.method === 'GET' && pathname === '/api/health') {
      return jsonResponse(200, { ok: true, mode: 'cloudflare', roomsCount: this.rooms.size });
    }

    // Lobby SSE stream
    if (request.method === 'GET' && pathname === '/api/lobby/stream') {
      const initial = `data: ${JSON.stringify({ type: 'rooms', rooms: this._getPublicRoomList() })}\n\n`;
      return this._createSSEStream(
        initial,
        sub => this.lobbySubscribers.add(sub),
        sub => this.lobbySubscribers.delete(sub)
      );
    }

    // List public rooms
    if (request.method === 'GET' && pathname === '/api/rooms') {
      return jsonResponse(200, { ok: true, rooms: this._getPublicRoomList() });
    }

    // Create room
    if (request.method === 'POST' && pathname === '/api/rooms') {
      try {
        const body = await request.json().catch(() => ({}));
        if (!body.player?.id || !body.player?.name) {
          return jsonResponse(400, { ok: false, error: 'กรุณาระบุชื่อผู้เล่น' });
        }
        const room = createRoom({
          roomName: body.roomName,
          hostPlayer: body.player,
          config: body.config,
          isPublic: body.isPublic !== false
        });
        this.rooms.set(room.code, room);
        this._broadcastLobby();
        return jsonResponse(201, { ok: true, room: getPublicRoomState(room, body.player.id) });
      } catch (e) {
        return jsonResponse(400, { ok: false, error: e.message });
      }
    }

    // Room-specific routes: /api/rooms/:code/...
    const roomMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9-]+)(?:\/([a-z-]+))?$/);
    if (roomMatch) {
      const code = roomMatch[1].toUpperCase();
      const action = roomMatch[2] || '';
      const room = this.rooms.get(code);

      if (!room) {
        return jsonResponse(404, { ok: false, error: `ไม่พบห้องรหัส ${code}` });
      }

      // Room SSE stream
      if (request.method === 'GET' && action === 'stream') {
        const playerId = urlObj.searchParams.get('playerId') || '';
        const initial = `data: ${JSON.stringify({ type: 'room', room: getPublicRoomState(room, playerId) })}\n\n`;
        if (!this.roomSubscribers.has(code)) this.roomSubscribers.set(code, new Set());
        const subs = this.roomSubscribers.get(code);
        return this._createSSEStream(
          initial,
          sub => {
            sub.playerId = playerId;
            subs.add(sub);
          },
          sub => subs.delete(sub)
        );
      }

      // GET room state
      if (request.method === 'GET' && !action) {
        const playerId = urlObj.searchParams.get('playerId') || '';
        return jsonResponse(200, { ok: true, room: getPublicRoomState(room, playerId) });
      }

      if (request.method === 'POST') {
        try {
          const body = await request.json().catch(() => ({}));
          const playerId = body.playerId || body.player?.id || '';
          let result = { ok: false, error: 'ไม่รู้จักคำสั่ง' };

          if (action === 'join') {
            result = joinRoom(room, body.player);
            const currentHost = room.players.find(p => p.id === room.hostId);
            if (result.ok && currentHost?.isBot && !body.player?.isBot) {
              room.hostId = body.player.id;
              const joined = room.players.find(p => p.id === body.player.id);
              if (joined) joined.ready = true;
              pushChat(room, { system: true, text: `มอบสิทธิ์เจ้าของห้องให้ ${body.player.name} เพื่อเริ่มเกมหรือปรับกองไพ่ได้ทันที` });
            }
          } else if (action === 'bot') {
            if (room.hostId !== playerId) result = { ok: false, error: 'เฉพาะเจ้าของห้องเท่านั้นที่เพิ่มบอทได้' };
            else result = addBotToRoom(room);
          } else if (action === 'kick' || action === 'leave') {
            const targetId = action === 'kick' ? body.targetId : playerId;
            if (action === 'kick' && room.hostId !== playerId) {
              result = { ok: false, error: 'เฉพาะเจ้าของห้องเท่านั้นที่ลบผู้เล่นได้' };
            } else {
              result = removePlayerFromRoom(room, targetId);
              if (room.players.length === 0) this.rooms.delete(code);
            }
          } else if (action === 'config') {
            result = updateRoomConfig(room, playerId, body.config || {});
          } else if (action === 'ready') {
            result = togglePlayerReady(room, playerId);
          } else if (action === 'chat') {
            const sender = room.players.find(p => p.id === playerId);
            if (sender && body.text?.trim()) {
              pushChat(room, { senderId: sender.id, senderName: sender.name, text: body.text.trim() });
              room.updatedAt = Date.now();
              result = { ok: true, room };
            } else {
              result = { ok: false, error: 'ไม่สามารถส่งข้อความได้' };
            }
          } else if (action === 'start') {
            result = startGame(room, playerId);
          } else if (action === 'next-round') {
            if (room.hostId !== playerId) result = { ok: false, error: 'เฉพาะเจ้าของห้องเท่านั้นที่เริ่มรอบถัดไปได้' };
            else result = startNextRound(room);
          } else if (action === 'return-lobby') {
            result = returnToLobby(room, playerId);
          } else if (action === 'draw-pile') {
            result = chooseDrawPile(room, playerId, body.pileId);
          } else if (action === 'play') {
            result = playCard(room, playerId, body);
          } else if (action === 'resolve') {
            result = resolvePendingAction(room, playerId, body);
          }

          if (!result.ok) {
            return jsonResponse(400, { ok: false, error: result.error });
          }

          if (this.rooms.has(code)) {
            this._broadcastRoom(code);
            return jsonResponse(200, { ok: true, room: getPublicRoomState(room, playerId) });
          } else {
            this._broadcastLobby();
            return jsonResponse(200, { ok: true, room: null });
          }
        } catch (e) {
          return jsonResponse(400, { ok: false, error: e.message });
        }
      }
    }

    return jsonResponse(404, { ok: false, error: 'API route not found' });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const id = env.GAME_HUB.idFromName('global-hub-v1');
      const stub = env.GAME_HUB.get(id);
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};

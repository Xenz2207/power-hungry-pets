import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILTIN_DECKS } from './public/js/decks.js';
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
} from './public/js/engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3456;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

const rooms = new Map();
const roomSubscribers = new Map(); // code -> Set<{ res, playerId }>
const lobbySubscribers = new Set(); // Set<res>
const botTimers = new Map(); // code -> timeoutId

// Seed 2 lively sample rooms so the Online Lobby looks inviting right away
function seedDemoRooms() {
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
  rooms.set(r1.code, r1);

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
  rooms.set(r2.code, r2);
}

seedDemoRooms();

function getPublicRoomList() {
  return [...rooms.values()]
    .filter(r => r.isPublic && r.players.length > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(getRoomListItem);
}

function broadcastLobby() {
  const payload = `data: ${JSON.stringify({ type: 'rooms', rooms: getPublicRoomList() })}\n\n`;
  for (const res of lobbySubscribers) {
    try { res.write(payload); } catch { lobbySubscribers.delete(res); }
  }
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  const subs = roomSubscribers.get(code);
  if (subs && room) {
    for (const sub of subs) {
      const state = getPublicRoomState(room, sub.playerId);
      try {
        sub.res.write(`data: ${JSON.stringify({ type: 'room', room: state })}\n\n`);
      } catch {
        subs.delete(sub);
      }
    }
  }
  broadcastLobby();
  scheduleBotIfNeeded(code);
}

function scheduleBotIfNeeded(code) {
  if (botTimers.has(code)) {
    clearTimeout(botTimers.get(code));
    botTimers.delete(code);
  }
  const room = rooms.get(code);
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
      botTimers.delete(code);
      const r = rooms.get(code);
      if (!r) return;
      const moved = stepBotIfNeeded(r);
      if (moved) broadcastRoom(code);
    }, 2700);
    botTimers.set(code, t);
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1024 * 512) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!safePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(safePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(safePath).toLowerCase();
    const isAsset = pathname.startsWith('/assets/');
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isAsset ? 'public, max-age=86400' : 'no-cache'
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  // Health check
  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, mode: 'server', roomsCount: rooms.size });
  }

  // Lobby SSE stream
  if (req.method === 'GET' && pathname === '/api/lobby/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    lobbySubscribers.add(res);
    res.write(`data: ${JSON.stringify({ type: 'rooms', rooms: getPublicRoomList() })}\n\n`);
    req.on('close', () => lobbySubscribers.delete(res));
    return;
  }

  // List public rooms
  if (req.method === 'GET' && pathname === '/api/rooms') {
    return sendJson(res, 200, { ok: true, rooms: getPublicRoomList() });
  }

  // Create room
  if (req.method === 'POST' && pathname === '/api/rooms') {
    try {
      const body = await readBody(req);
      if (!body.player?.id || !body.player?.name) {
        return sendJson(res, 400, { ok: false, error: 'กรุณาระบุชื่อผู้เล่น' });
      }
      const room = createRoom({
        roomName: body.roomName,
        hostPlayer: body.player,
        config: body.config,
        isPublic: body.isPublic !== false
      });
      rooms.set(room.code, room);
      broadcastLobby();
      return sendJson(res, 201, { ok: true, room: getPublicRoomState(room, body.player.id) });
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: e.message });
    }
  }

  // Room-specific routes: /api/rooms/:code/...
  const roomMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9-]+)(?:\/([a-z-]+))?$/);
  if (roomMatch) {
    const code = roomMatch[1].toUpperCase();
    const action = roomMatch[2] || '';
    const room = rooms.get(code);

    if (!room) {
      return sendJson(res, 404, { ok: false, error: `ไม่พบห้องรหัส ${code}` });
    }

    // Room SSE stream
    if (req.method === 'GET' && action === 'stream') {
      const playerId = urlObj.searchParams.get('playerId') || '';
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      });
      if (!roomSubscribers.has(code)) roomSubscribers.set(code, new Set());
      const sub = { res, playerId };
      roomSubscribers.get(code).add(sub);
      res.write(`data: ${JSON.stringify({ type: 'room', room: getPublicRoomState(room, playerId) })}\n\n`);
      req.on('close', () => roomSubscribers.get(code)?.delete(sub));
      return;
    }

    // GET room state
    if (req.method === 'GET' && !action) {
      const playerId = urlObj.searchParams.get('playerId') || '';
      return sendJson(res, 200, { ok: true, room: getPublicRoomState(room, playerId) });
    }

    if (req.method === 'POST') {
      try {
        const body = await readBody(req);
        const playerId = body.playerId || body.player?.id || '';
        let result = { ok: false, error: 'ไม่รู้จักคำสั่ง' };

        if (action === 'join') {
          result = joinRoom(room, body.player);
          // If room host is a bot (seeded demo room), hand host to the joining human!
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
            if (room.players.length === 0) rooms.delete(code);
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
          return sendJson(res, 400, { ok: false, error: result.error });
        }

        if (rooms.has(code)) {
          broadcastRoom(code);
          return sendJson(res, 200, { ok: true, room: getPublicRoomState(room, playerId) });
        } else {
          broadcastLobby();
          return sendJson(res, 200, { ok: true, room: null });
        }
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: e.message });
      }
    }
  }

  return serveStatic(req, res, pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🐾 Power Hungry Pets Online Mockup running at:`);
  console.log(`   Local:   http://localhost:${PORT}`);
  console.log(`   Network: http://0.0.0.0:${PORT}\n`);
});

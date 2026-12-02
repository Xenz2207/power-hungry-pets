import {
  CARDS,
  CARD_VALUES_DESC,
  AVATARS,
  BUILTIN_DECKS,
  MAX_TOTAL_DECKS,
  getDeckCardCount,
  getMaxPlayersForDeckCount,
  getRecommendedTokens
} from './decks.js';
import { randomAvatar } from './avatar.js';

let uidCounter = 1;
export function genId(prefix = 'id') {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function genRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PET-${out}`;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function normalizeDeckSelection(selectedDecks = []) {
  const valid = [];
  let totalDecks = 0;
  for (const item of selectedDecks) {
    const qty = Math.max(0, Math.min(MAX_TOTAL_DECKS, Number(item.qty) || 0));
    if (qty <= 0) continue;
    const allowed = Math.min(qty, MAX_TOTAL_DECKS - totalDecks);
    if (allowed <= 0) break;
    const counts = {};
    for (const v of CARD_VALUES_DESC) {
      counts[v] = Math.max(0, Math.min(10, Number(item.counts?.[v]) || 0));
    }
    const totalCards = Object.values(counts).reduce((s, n) => s + n, 0);
    if (totalCards < 5) continue;
    valid.push({
      deckId: item.deckId || genId('deck'),
      name: String(item.name || 'Custom Deck').slice(0, 48),
      shortName: String(item.shortName || item.name || 'Deck').slice(0, 18),
      backColor: item.backColor || '#D9231E',
      backAccent: item.backAccent || '#FFC600',
      counts,
      qty: allowed
    });
    totalDecks += allowed;
  }

  if (valid.length === 0) {
    const base = BUILTIN_DECKS[0];
    valid.push({
      deckId: base.id,
      name: base.name,
      shortName: base.shortName,
      backColor: base.backColor,
      backAccent: base.backAccent,
      counts: { ...base.counts },
      qty: 1
    });
  }
  return valid;
}

export function summarizeDeckConfig(selectedDecks) {
  const normalized = normalizeDeckSelection(selectedDecks);
  let totalDecks = 0;
  let totalCards = 0;
  const combinedCounts = {};
  for (const v of CARD_VALUES_DESC) combinedCounts[v] = 0;

  for (const d of normalized) {
    totalDecks += d.qty;
    totalCards += getDeckCardCount(d) * d.qty;
    for (const v of CARD_VALUES_DESC) {
      combinedCounts[v] += (d.counts[v] || 0) * d.qty;
    }
  }
  return {
    normalized,
    totalDecks,
    totalCards,
    combinedCounts,
    maxPlayers: getMaxPlayersForDeckCount(totalDecks)
  };
}

export function createRoom({ roomName, hostPlayer, config = {}, isPublic = true }) {
  const summary = summarizeDeckConfig(config.selectedDecks);
  const code = genRoomCode();
  const maxPlayers = Math.max(2, Math.min(summary.maxPlayers, Number(config.maxPlayers) || summary.maxPlayers));
  const tokensToWin = config.tokensToWin === 'auto' || !config.tokensToWin
    ? 'auto'
    : Math.max(1, Math.min(7, Number(config.tokensToWin)));

  const room = {
    code,
    name: String(roomName || `ห้องของ ${hostPlayer.name}`).trim().slice(0, 40),
    isPublic: Boolean(isPublic),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    hostId: hostPlayer.id,
    status: 'lobby', // 'lobby' | 'playing'
    config: {
      selectedDecks: summary.normalized,
      pileMode: config.pileMode === 'split' && summary.totalDecks > 1 ? 'split' : 'merged',
      maxPlayers,
      tokensToWin
    },
    players: [
      {
        id: hostPlayer.id,
        name: String(hostPlayer.name || 'ผู้เล่น 1').trim().slice(0, 20),
        avatar: hostPlayer.avatar || AVATARS[0].id,
        isBot: false,
        ready: true,
        connected: true,
        tokens: 0
      }
    ],
    chat: [
      {
        id: genId('msg'),
        system: true,
        text: `สร้างห้อง ${code} เรียบร้อย (${summary.totalDecks} กอง • ${summary.totalCards} ใบ)`,
        ts: Date.now()
      }
    ],
    game: null
  };
  return room;
}

export function joinRoom(room, player) {
  const existing = room.players.find(p => p.id === player.id);
  if (existing) {
    existing.name = String(player.name || existing.name).trim().slice(0, 20);
    existing.avatar = player.avatar || existing.avatar;
    existing.connected = true;
    room.updatedAt = Date.now();
    return { ok: true, room };
  }
  if (room.status !== 'lobby') {
    return { ok: false, error: 'เกมในห้องนี้เริ่มเล่นไปแล้ว ไม่สามารถเข้าร่วมระหว่างรอบได้' };
  }
  if (room.players.length >= room.config.maxPlayers) {
    return { ok: false, error: `ห้องเต็มแล้ว (${room.players.length}/${room.config.maxPlayers} คน)` };
  }
  room.players.push({
    id: player.id,
    name: String(player.name || `ผู้เล่น ${room.players.length + 1}`).trim().slice(0, 20),
    avatar: player.avatar || AVATARS[room.players.length % AVATARS.length].id,
    isBot: Boolean(player.isBot),
    ready: Boolean(player.isBot),
    connected: true,
    tokens: 0
  });
  pushChat(room, { system: true, text: `${player.name} เข้าร่วมห้องแล้ว` });
  room.updatedAt = Date.now();
  return { ok: true, room };
}

export function addBotToRoom(room) {
  if (room.status !== 'lobby') return { ok: false, error: 'เพิ่มบอทได้เฉพาะในหน้า Lobby' };
  if (room.players.length >= room.config.maxPlayers) {
    return { ok: false, error: 'ห้องเต็มแล้ว' };
  }
  const botNames = ['น้องแมวเจ้าเล่ห์', 'กระต่ายสายบวก', 'งูเขียวจอมเวท', 'ปูเสฉวนนักแลก', 'หมาขุดหลุม', 'หุ่นดูดฝุ่นโหด', 'หนูกับดัก', 'เต่ากระดองเหล็ก', 'เจ้าเหมียวซ่า', 'บอทสายปั่น'];
  const used = new Set(room.players.map(p => p.name));
  const pickedName = botNames.find(n => !used.has(n)) || `Bot #${room.players.length + 1}`;
  const avatar = randomAvatar(room.players.length);
  return joinRoom(room, {
    id: genId('bot'),
    name: pickedName,
    avatar,
    isBot: true
  });
}

export function removePlayerFromRoom(room, targetId) {
  const idx = room.players.findIndex(p => p.id === targetId);
  if (idx === -1) return { ok: false, error: 'ไม่พบผู้เล่น' };
  const removed = room.players[idx];
  room.players.splice(idx, 1);
  pushChat(room, { system: true, text: `${removed.name} ออกจากห้องแล้ว` });
  if (room.hostId === targetId && room.players.length > 0) {
    const nextHuman = room.players.find(p => !p.isBot) || room.players[0];
    room.hostId = nextHuman.id;
    pushChat(room, { system: true, text: `${nextHuman.name} เป็นเจ้าของห้องคนใหม่` });
  }
  if (room.status === 'playing' && room.game) {
    const gp = room.game.players.find(p => p.id === targetId);
    if (gp && !gp.eliminated) {
      eliminatePlayer(room, gp, 'ออกจากห้องระหว่างเกม');
      checkPostActionState(room);
    }
  }
  room.updatedAt = Date.now();
  return { ok: true, room };
}

export function updateRoomConfig(room, actorId, newConfig) {
  if (room.hostId !== actorId) return { ok: false, error: 'เฉพาะเจ้าของห้องเท่านั้นที่ปรับตั้งค่าได้' };
  if (room.status !== 'lobby') return { ok: false, error: 'ไม่สามารถเปลี่ยนกองไพ่ขณะกำลังเล่นได้' };

  const summary = summarizeDeckConfig(newConfig.selectedDecks || room.config.selectedDecks);
  const requestedMax = Number(newConfig.maxPlayers) || summary.maxPlayers;
  const maxPlayers = Math.max(
    Math.max(2, room.players.length),
    Math.min(summary.maxPlayers, requestedMax)
  );
  room.config = {
    selectedDecks: summary.normalized,
    pileMode: newConfig.pileMode === 'split' && summary.totalDecks > 1 ? 'split' : 'merged',
    maxPlayers,
    tokensToWin: newConfig.tokensToWin === 'auto' || !newConfig.tokensToWin
      ? 'auto'
      : Math.max(1, Math.min(7, Number(newConfig.tokensToWin)))
  };
  if (newConfig.roomName) {
    room.name = String(newConfig.roomName).trim().slice(0, 40) || room.name;
  }
  if (typeof newConfig.isPublic === 'boolean') {
    room.isPublic = newConfig.isPublic;
  }
  pushChat(room, {
    system: true,
    text: `อัปเดตกองไพ่: ${summary.totalDecks} กอง (${summary.totalCards} ใบ) • โหมด${room.config.pileMode === 'split' ? 'แยกหลายกองบนโต๊ะ' : 'รวมเป็นกองสูงเดียว'}`
  });
  room.updatedAt = Date.now();
  return { ok: true, room };
}

export function togglePlayerReady(room, playerId) {
  const p = room.players.find(pl => pl.id === playerId);
  if (!p) return { ok: false, error: 'ไม่พบผู้เล่น' };
  p.ready = !p.ready;
  room.updatedAt = Date.now();
  return { ok: true, room };
}

export function pushChat(room, { senderId = null, senderName = null, text, system = false }) {
  room.chat.push({
    id: genId('msg'),
    senderId,
    senderName,
    system,
    text: String(text || '').slice(0, 240),
    ts: Date.now()
  });
  if (room.chat.length > 60) room.chat = room.chat.slice(-60);
}

// =========================================================
// GAMEPLAY ENGINE
// =========================================================

function buildCardInstance(value, deckMeta, copyIndex) {
  const def = CARDS[value];
  return {
    uid: genId('c'),
    value: Number(value),
    name: def.name,
    nameTh: def.nameTh,
    deckId: deckMeta.deckId,
    deckLabel: deckMeta.shortName,
    backColor: deckMeta.backColor,
    backAccent: deckMeta.backAccent,
    copyIndex
  };
}

function buildDrawPiles(config) {
  const summary = summarizeDeckConfig(config.selectedDecks);
  const splitPiles = [];
  let pileNum = 1;

  for (const d of summary.normalized) {
    for (let copy = 1; copy <= d.qty; copy++) {
      const pileCards = [];
      for (const v of CARD_VALUES_DESC) {
        const count = d.counts[v] || 0;
        for (let k = 0; k < count; k++) {
          pileCards.push(buildCardInstance(v, d, copy));
        }
      }
      splitPiles.push({
        id: `pile_${pileNum}`,
        index: pileNum,
        label: d.qty > 1 ? `${d.shortName} #${copy}` : d.shortName,
        deckName: d.name,
        backColor: d.backColor,
        backAccent: d.backAccent,
        initialCount: pileCards.length,
        cards: shuffle(pileCards)
      });
      pileNum++;
    }
  }

  if (config.pileMode === 'split' && splitPiles.length > 1) {
    return { piles: splitPiles, summary };
  }

  // Merged tall stack
  const allCards = shuffle(splitPiles.flatMap(p => p.cards));
  return {
    piles: [
      {
        id: 'pile_main',
        index: 1,
        label: summary.totalDecks > 1
          ? `กองรวม (${summary.totalDecks} กอง)`
          : splitPiles[0].label,
        deckName: summary.normalized.map(d => `${d.shortName}×${d.qty}`).join(' + '),
        backColor: splitPiles[0].backColor,
        backAccent: splitPiles[0].backAccent,
        initialCount: allCards.length,
        cards: allCards
      }
    ],
    summary
  };
}

function totalRemainingCards(game) {
  return game.drawPiles.reduce((sum, p) => sum + p.cards.length, 0);
}

function drawFromPile(game, pileId = null) {
  let pile = null;
  if (pileId) {
    pile = game.drawPiles.find(p => p.id === pileId && p.cards.length > 0);
  }
  if (!pile) {
    pile = game.drawPiles.find(p => p.cards.length > 0);
  }
  if (!pile) return { card: null, pile: null };
  return { card: pile.cards.shift(), pile };
}

function addLog(game, text, type = 'info') {
  game.log.push({ id: genId('log'), text, type, ts: Date.now() });
  if (game.log.length > 80) game.log = game.log.slice(-80);
}

export function startGame(room, actorId) {
  if (room.hostId !== actorId) return { ok: false, error: 'เฉพาะเจ้าของห้องเท่านั้นที่เริ่มเกมได้' };
  if (room.players.length < 2) return { ok: false, error: 'ต้องมีผู้เล่นอย่างน้อย 2 คน (กดเพิ่มบอทได้เลย!)' };
  const summary = summarizeDeckConfig(room.config.selectedDecks);
  if (summary.totalCards < room.players.length + 3) {
    return { ok: false, error: 'จำนวนไพ่ในกองน้อยเกินไปสำหรับจำนวนผู้เล่น กรุณาเพิ่มกองไพ่' };
  }

  for (const p of room.players) p.tokens = 0;
  room.status = 'playing';
  const tokensToWin = room.config.tokensToWin === 'auto'
    ? getRecommendedTokens(room.players.length)
    : Number(room.config.tokensToWin);

  room.game = {
    round: 0,
    tokensToWin,
    totalDecks: summary.totalDecks,
    totalCardsPerRound: summary.totalCards,
    combinedCounts: summary.combinedCounts,
    pileMode: room.config.pileMode,
    firstPlayerIndex: 0,
    phase: 'playing', // 'choose-draw-pile' | 'play-card' | 'pending-action' | 'round-over' | 'match-over'
    turnIndex: 0,
    drawPiles: [],
    graveCard: null,
    faceUpRemoved: [],
    players: [],
    pendingAction: null,
    lastEvent: null,
    privateEvents: {}, // playerId -> event object (for Battle Bunny duel, Grave Digger, Mouse Trapper)
    roundWinnerIds: [],
    roundWinReason: '',
    matchWinnerIds: [],
    log: []
  };

  startNextRound(room);
  return { ok: true, room };
}

export function startNextRound(room) {
  const game = room.game;
  if (!game) return { ok: false, error: 'ยังไม่ได้เริ่มเกม' };
  if (game.phase === 'match-over') return { ok: false, error: 'เกมจบแล้ว' };

  game.round += 1;
  const { piles, summary } = buildDrawPiles(room.config);
  game.drawPiles = piles;
  game.totalDecks = summary.totalDecks;
  game.totalCardsPerRound = summary.totalCards;
  game.combinedCounts = summary.combinedCounts;
  game.faceUpRemoved = [];
  game.pendingAction = null;
  game.privateEvents = {};
  game.roundWinnerIds = [];
  game.roundWinReason = '';
  game.playSeq = (game.playSeq || 0);
  game.lastPlayed = null;
  game.lastEvent = {
    type: 'round-start',
    title: `เริ่มรอบที่ ${game.round}!`,
    detail: `แจกไพ่คนละ 1 ใบ จาก ${summary.totalDecks} กอง (${summary.totalCards} ใบ)`
  };

  // Setup: Remove 1 face-down card (and 2 face-up if 2-player game per official PDF!)
  const { card: grave } = drawFromPile(game);
  game.graveCard = grave;

  if (room.players.length === 2) {
    for (let i = 0; i < 2; i++) {
      const targetPile = piles[i % piles.length];
      const { card } = drawFromPile(game, targetPile.id);
      if (card) game.faceUpRemoved.push(card);
    }
  }

  // Deal 1 card to each player round-robin across piles
  game.players = room.players.map((rp, idx) => {
    const targetPile = piles[idx % piles.length];
    const { card } = drawFromPile(game, targetPile.id);
    return {
      id: rp.id,
      name: rp.name,
      avatar: rp.avatar,
      isBot: rp.isBot,
      tokens: rp.tokens,
      hand: card ? [card] : [],
      playedCards: [],
      eliminated: false,
      elimInfo: null,
      shielded: false
    };
  });

  // Rotate starting player or let previous round winner go first
  game.turnIndex = game.firstPlayerIndex % game.players.length;
  addLog(game, `--- รอบที่ ${game.round} เริ่มต้น! (${summary.totalDecks} กอง • เหลือในกองจั่ว ${totalRemainingCards(game)} ใบ) ---`, 'round');
  if (game.faceUpRemoved.length > 0) {
    const names = game.faceUpRemoved.map(c => `${c.value} ${c.name}`).join(', ');
    addLog(game, `กติกา 2 ผู้เล่น: เปิดไพ่ที่คัดออก 2 ใบ (${names}) และคว่ำพักไว้ 1 ใบ`, 'info');
  }

  beginTurn(room);
  room.updatedAt = Date.now();
  return { ok: true, room };
}

function beginTurn(room) {
  const game = room.game;
  const active = game.players[game.turnIndex];
  if (!active || active.eliminated) {
    advanceTurn(room);
    return;
  }

  // Shield lasts until start of player's next turn
  if (active.shielded) {
    active.shielded = false;
    addLog(game, `โล่ของ ${active.name} หมดผลเมื่อเข้าสู่เทิร์นของตัวเอง`, 'info');
  }

  const remaining = totalRemainingCards(game);
  if (remaining === 0) {
    resolveShowdown(room);
    return;
  }

  const nonEmptyPiles = game.drawPiles.filter(p => p.cards.length > 0);
  if (game.pileMode === 'split' && nonEmptyPiles.length > 1) {
    game.phase = 'choose-draw-pile';
    addLog(game, `ถึงเทิร์นของ ${active.name} — เลือกกองไพ่ที่จะจั่ว (${nonEmptyPiles.length} กองพร้อมจั่ว)`, 'turn');
  } else {
    const { card, pile } = drawFromPile(game, nonEmptyPiles[0].id);
    active.hand.push(card);
    game.phase = 'play-card';
    addLog(game, `ถึงเทิร์นของ ${active.name} จั่วไพ่ 1 ใบจาก ${pile.label}`, 'turn');
  }
}

export function chooseDrawPile(room, playerId, pileId) {
  const game = room.game;
  if (!game || game.phase !== 'choose-draw-pile') {
    return { ok: false, error: 'ตอนนี้ไม่ใช่ขั้นตอนเลือกกองจั่ว' };
  }
  const active = game.players[game.turnIndex];
  if (!active || active.id !== playerId) {
    return { ok: false, error: 'ยังไม่ถึงเทิร์นของคุณ' };
  }
  const pile = game.drawPiles.find(p => p.id === pileId && p.cards.length > 0);
  if (!pile) {
    return { ok: false, error: 'กองไพ่ที่เลือกหมดแล้ว กรุณาเลือกกองอื่น' };
  }
  const card = pile.cards.shift();
  active.hand.push(card);
  game.phase = 'play-card';
  game.lastEvent = {
    type: 'draw',
    title: `${active.name} เลือกจั่วจาก ${pile.label}`,
    detail: `เหลือกองนี้ ${pile.cards.length} ใบ`
  };
  addLog(game, `${active.name} เลือกจั่วจาก "${pile.label}" (เหลือ ${pile.cards.length} ใบ)`, 'turn');
  room.updatedAt = Date.now();
  return { ok: true, room };
}

function getValidTargets(game, actorId, allowSelf = false) {
  return game.players.filter(p => {
    if (p.eliminated) return false;
    if (!allowSelf && p.id === actorId) return false;
    if (p.shielded && p.id !== actorId) return false;
    return true;
  });
}

function eliminatePlayer(room, player, reason, extra = {}) {
  if (player.eliminated) return;
  player.eliminated = true;
  player.shielded = false;
  if (room.game?.lastPlayed) {
    if (!Array.isArray(room.game.lastPlayed.eliminatedIds)) room.game.lastPlayed.eliminatedIds = [];
    if (!room.game.lastPlayed.eliminatedIds.includes(player.id)) {
      room.game.lastPlayed.eliminatedIds.push(player.id);
    }
  }
  const dropped = player.hand[0] || null;
  const lp = room.game?.lastPlayed || null;
  player.elimInfo = {
    reason,
    byPlayerId: extra.byPlayerId ?? lp?.playerId ?? null,
    byPlayerName: extra.byPlayerName ?? lp?.playerName ?? null,
    byCardValue: extra.byCardValue ?? lp?.value ?? null,
    byCardNameTh: (extra.byCardValue ?? lp?.value) != null ? CARDS[extra.byCardValue ?? lp?.value]?.nameTh : null,
    droppedCardValue: extra.droppedCardValue ?? dropped?.value ?? null,
    droppedCardNameTh: (extra.droppedCardValue ?? dropped?.value) != null ? CARDS[extra.droppedCardValue ?? dropped?.value]?.nameTh : null,
    secretWinnerCard: extra.secretWinnerCard || null,
    ts: Date.now()
  };
  while (player.hand.length > 0) {
    const c = player.hand.shift();
    player.playedCards.push(c);
  }
  addLog(room.game, `💀 ${player.name} ถูกคัดออก! (${reason})`, 'elim');
}

export function playCard(room, playerId, { cardUid, targetId = null, guessValue = null, pileId = null }) {
  const game = room.game;
  if (!game || game.phase !== 'play-card') {
    return { ok: false, error: 'ตอนนี้ไม่สามารถเล่นไพ่ได้' };
  }
  const active = game.players[game.turnIndex];
  if (!active || active.id !== playerId) {
    return { ok: false, error: 'ยังไม่ถึงเทิร์นของคุณ' };
  }
  const cardIdx = active.hand.findIndex(c => c.uid === cardUid);
  if (cardIdx === -1) {
    return { ok: false, error: 'ไม่พบไพ่ใบนี้ในมือของคุณ' };
  }

  const played = active.hand[cardIdx];
  const val = played.value;

  // Validate target & guess BEFORE mutating hand
  if (val === 1 || val === 3 || val === 5 || val === 8) {
    const others = getValidTargets(game, active.id, false);
    const allowSelf = val === 5 && others.length === 0;
    const validTargets = allowSelf ? getValidTargets(game, active.id, true) : others;

    if (validTargets.length > 0) {
      if (!targetId || !validTargets.some(t => t.id === targetId)) {
        return { ok: false, error: 'กรุณาเลือกผู้เล่นเป้าหมายที่ยังไม่ตกรอบและไม่ได้ติดโล่' };
      }
      if (val === 1) {
        const g = Number(guessValue);
        if (!Number.isInteger(g) || g < 0 || g > 10 || g === 1) {
          return { ok: false, error: 'Crystal Bowl ต้องทายเลข 0 หรือ 2–10 (ห้ามทาย 1)' };
        }
      }
    } else {
      targetId = null; // All other players are shielded -> fizzles gracefully!
    }
  }

  // Move played card from hand to face-up playedCards in front of player
  active.hand.splice(cardIdx, 1);
  active.playedCards.push(played);
  game.playSeq = (game.playSeq || 0) + 1;
  const targetObj = targetId ? game.players.find(p => p.id === targetId) : null;
  game.lastPlayed = {
    seq: game.playSeq,
    value: val,
    uid: played.uid,
    playerId: active.id,
    playerName: active.name,
    targetId: targetObj?.id || null,
    targetName: targetObj?.name || null,
    swappedPlayerIds: [],
    eliminatedIds: [],
    ts: Date.now()
  };
  addLog(game, `${active.name} เล่นไพ่ [${val}] ${played.name} (${played.nameTh})`, 'play');

  // Execute card action
  switch (val) {
    case 10: {
      // King Cat: immediately eliminated if played face-up for any reason!
      game.lastEvent = {
        type: 'elim',
        title: `👑 ${active.name} วาง King Cat (10)!`,
        detail: 'ถูกคัดออกจากรอบนี้ทันทีตามกฎ King Cat'
      };
      eliminatePlayer(room, active, 'วางราชาแมวคลั่งอำนาจ (10) หงายหน้าตัวเอง', {
        byCardValue: 10,
        droppedCardValue: 10
      });
      break;
    }

    case 9: {
      // Not A Pet!: Any unshielded other player holding King Cat (10) swaps with active player
      const n = game.players.length;
      let victim = null;
      for (let offset = 1; offset < n; offset++) {
        const candidate = game.players[(game.turnIndex + offset) % n];
        if (!candidate.eliminated && !candidate.shielded && candidate.hand.some(c => c.value === 10)) {
          victim = candidate;
          break;
        }
      }
      if (victim && active.hand.length > 0 && !active.hand.some(c => c.value === 10)) {
        const tmp = active.hand[0];
        active.hand[0] = victim.hand[0];
        victim.hand[0] = tmp;
        if (game.lastPlayed) {
          game.lastPlayed.targetId = victim.id;
          game.lastPlayed.targetName = victim.name;
          game.lastPlayed.swappedPlayerIds = [active.id, victim.id];
        }
        game.lastEvent = {
          type: 'swap',
          title: `😱 Not A Pet! แย่ง King Cat สำเร็จ!`,
          detail: `${active.name} บังคับ ${victim.name} สลับไพ่ King Cat ในมือ!`
        };
        addLog(game, `🔄 ${active.name} ใช้ Not A Pet! แย่ง King Cat (10) มาจาก ${victim.name}!`, 'action');
      } else {
        game.lastEvent = {
          type: 'fizzle',
          title: `Not A Pet! ไม่มีผล`,
          detail: 'ไม่มีผู้เล่นอื่น (ที่ไม่ได้กางโล่) ถือ King Cat อยู่'
        };
        addLog(game, `Not A Pet! ไม่มีใครถือ King Cat ที่สลับได้`, 'info');
      }
      break;
    }

    case 8: {
      // Hermit Home Swap
      const target = targetId ? game.players.find(p => p.id === targetId) : null;
      if (target && target.hand.length > 0 && active.hand.length > 0) {
        const tmp = active.hand[0];
        active.hand[0] = target.hand[0];
        target.hand[0] = tmp;
        if (game.lastPlayed) {
          game.lastPlayed.swappedPlayerIds = [active.id, target.id];
        }
        game.lastEvent = {
          type: 'swap',
          title: `🐚 Hermit Home Swap!`,
          detail: `${active.name} สลับไพ่ในมือกับ ${target.name}`
        };
        addLog(game, `🔄 ${active.name} สลับไพ่ในมือกับ ${target.name}`, 'action');
      } else {
        game.lastEvent = {
          type: 'fizzle',
          title: 'Hermit Home Swap ไม่มีผล',
          detail: 'ผู้เล่นคนอื่นทุกคนกำลังติดโล่ป้องกันอยู่'
        };
        addLog(game, 'Hermit Home Swap ไม่มีเป้าหมายที่ใช้ได้ (ติดโล่ทั้งหมด)', 'info');
      }
      break;
    }

    case 7: {
      // Jittery Juggler: All non-eliminated, non-shielded players return hand to draw pile, shuffle, deal new
      const participants = game.players.filter(p => !p.eliminated && !p.shielded);
      const targetPile = game.drawPiles.find(p => p.cards.length > 0) || game.drawPiles[0];
      for (const p of participants) {
        if (p.hand.length > 0) {
          targetPile.cards.push(p.hand.shift());
        }
      }
      targetPile.cards = shuffle(targetPile.cards);
      for (const p of participants) {
        const nextCard = targetPile.cards.shift();
        if (nextCard) p.hand.push(nextCard);
      }
      const shieldedNames = game.players.filter(p => !p.eliminated && p.shielded).map(p => p.name);
      const shieldNote = shieldedNames.length > 0 ? ` (ยกเว้น ${shieldedNames.join(', ')} ที่ติดโล่)` : '';
      game.lastEvent = {
        type: 'juggle',
        title: `🤹 Jittery Juggler สับไพ่ทั้งโต๊ะ!`,
        detail: `ผู้เล่น ${participants.length} คนคืนไพ่เข้ากอง สับใหม่ และแจกคนละ 1 ใบ${shieldNote}`
      };
      addLog(game, `🤹 Jittery Juggler! ผู้เล่น ${participants.length} คนคืนไพ่ สับกองใหม่ แล้วรับไพ่ใหม่${shieldNote}`, 'action');
      break;
    }

    case 6: {
      // Doggy Grave Digger: Secretly look at face-down set-aside card and optionally swap
      if (!game.graveCard) {
        game.lastEvent = {
          type: 'fizzle',
          title: 'Doggy Grave Digger ไม่มีไพ่ให้ขุด',
          detail: 'ไพ่ที่คว่ำพักไว้ถูกดึงไปใช้แล้วก่อนหน้านี้'
        };
        addLog(game, 'ไม่มีไพ่คว่ำพักเหลือให้ Doggy Grave Digger ดู', 'info');
      } else {
        game.phase = 'pending-action';
        game.pendingAction = {
          type: 'grave-digger',
          playerId: active.id,
          graveCard: game.graveCard,
          handCard: active.hand[0]
        };
        game.lastEvent = {
          type: 'peek',
          title: `🐶 ${active.name} กำลังแอบดูไพ่หลุมลับ...`,
          detail: 'รอตัดสินใจว่าจะสลับกับไพ่ในมือหรือไม่'
        };
        room.updatedAt = Date.now();
        return { ok: true, room };
      }
      break;
    }

    case 5: {
      // Snake Sorcerer: Force target to discard hand face-up without action, then draw new card
      const target = targetId ? game.players.find(p => p.id === targetId) : null;
      if (target && target.hand.length > 0) {
        const discarded = target.hand.shift();
        target.playedCards.push(discarded);
        addLog(game, `🐍 ${active.name} บังคับ ${target.name} ทิ้งไพ่ [${discarded.value}] ${discarded.name}`, 'action');

        if (discarded.value === 10) {
          game.lastEvent = {
            type: 'elim',
            title: `🐍 Snake Sorcerer โค่น King Cat!`,
            detail: `${target.name} ถูกบังคับทิ้ง King Cat (10) และตกรอบทันที!`
          };
          eliminatePlayer(room, target, `ถูก ${active.name} ใช้ งูจอมเวท (5) บังคับทิ้งราชาแมว (10)`, {
            byPlayerId: active.id,
            byPlayerName: active.name,
            byCardValue: 5,
            droppedCardValue: 10
          });
        } else {
          const { card: drawn, pile } = drawFromPile(game);
          if (drawn) {
            target.hand.push(drawn);
            game.lastEvent = {
              type: 'action',
              title: `🐍 Snake Sorcerer!`,
              detail: `${target.name} ทิ้ง ${discarded.value} ${discarded.name} และจั่วใหม่จาก ${pile.label}`
            };
          } else if (game.graveCard) {
            target.hand.push(game.graveCard);
            game.graveCard = null;
            game.lastEvent = {
              type: 'action',
              title: `🐍 Snake Sorcerer (จั่วไพ่หลุมลับ)!`,
              detail: `${target.name} ทิ้ง ${discarded.value} ${discarded.name} และจั่วไพ่คว่ำที่พักไว้เพราะกองหมด`
            };
            addLog(game, `กองจั่วหมด! ${target.name} จั่วไพ่ที่คว่ำพักไว้ตอนต้นรอบแทน`, 'info');
          }
        }
      } else {
        game.lastEvent = {
          type: 'fizzle',
          title: 'Snake Sorcerer ไม่มีผล',
          detail: 'ไม่มีเป้าหมายที่ใช้ได้'
        };
      }
      break;
    }

    case 4: {
      // Shell Shield
      active.shielded = true;
      game.lastEvent = {
        type: 'shield',
        title: `🛡️ ${active.name} กาง Shell Shield!`,
        detail: 'ป้องกันทุกเอฟเฟกต์ (1, 3, 5, 7, 8, 9) จนถึงเทิร์นถัดไป'
      };
      addLog(game, `🛡️ ${active.name} ได้รับเกราะ Shell Shield จนถึงเทิร์นหน้า`, 'action');
      break;
    }

    case 3: {
      // Battle Bunny: Secretly compare hand values, lower is eliminated.
      // Loser's hand card is revealed face-up to everyone; ONLY the loser sees the winner's card!
      const target = targetId ? game.players.find(p => p.id === targetId) : null;
      if (target && target.hand.length > 0 && active.hand.length > 0) {
        const myCard = active.hand[0];
        const theirCard = target.hand[0];

        if (myCard.value !== theirCard.value) {
          const attackerWon = myCard.value > theirCard.value;
          const winner = attackerWon ? active : target;
          const loser = attackerWon ? target : active;
          const winnerCard = attackerWon ? myCard : theirCard;
          const loserCard = attackerWon ? theirCard : myCard;

          // Public duel result: shows loser's face-up card ONLY (never leaks winner's card)
          if (game.lastPlayed) {
            game.lastPlayed.duel = {
              outcome: 'decided',
              winnerId: winner.id,
              winnerName: winner.name,
              loserId: loser.id,
              loserName: loser.name,
              loserCard: { value: loserCard.value, name: loserCard.name, nameTh: loserCard.nameTh }
            };
          }

          // Private duel reveal: ONLY the loser gets to see the winner's hand card
          game.privateEvents[loser.id] = {
            type: 'duel-loser',
            playSeq: game.playSeq,
            winnerId: winner.id,
            winnerName: winner.name,
            winnerCard: { value: winnerCard.value, name: winnerCard.name, nameTh: winnerCard.nameTh },
            loserId: loser.id,
            loserName: loser.name,
            loserCard: { value: loserCard.value, name: loserCard.name, nameTh: loserCard.nameTh },
            ts: Date.now()
          };

          game.lastEvent = {
            type: 'elim',
            title: attackerWon
              ? `⚔️ กระต่ายสายบวก: ${winner.name} ชนะดวล!`
              : `⚔️ กระต่ายสายบวก: ${winner.name} สวนกลับชนะ!`,
            detail: `${loser.name} ถือ [${loserCard.value}] ${loserCard.nameTh} แต้มน้อยกว่า ตกรอบทันที!`
          };
          eliminatePlayer(room, loser, `แพ้ดวลกระต่ายสายบวกกับ ${winner.name} ด้วยไพ่ [${loserCard.value}] ${loserCard.nameTh}`, {
            byPlayerId: winner.id,
            byPlayerName: winner.name,
            byCardValue: 3,
            droppedCardValue: loserCard.value,
            secretWinnerCard: { value: winnerCard.value, name: winnerCard.name, nameTh: winnerCard.nameTh }
          });
        } else {
          if (game.lastPlayed) {
            game.lastPlayed.duel = {
              outcome: 'tie',
              attackerName: active.name,
              defenderName: target.name
            };
          }
          const tieEvent = {
            type: 'duel-tie',
            playSeq: game.playSeq,
            attackerName: active.name,
            defenderName: target.name,
            tiedCard: { value: myCard.value, name: myCard.name, nameTh: myCard.nameTh },
            ts: Date.now()
          };
          game.privateEvents[active.id] = tieEvent;
          game.privateEvents[target.id] = tieEvent;

          game.lastEvent = {
            type: 'tie',
            title: `⚔️ กระต่ายสายบวก เสมอ!`,
            detail: `${active.name} และ ${target.name} ถือไพ่แต้มเท่ากัน ทั้งคู่รอด!`
          };
          addLog(game, `⚔️ ${active.name} ดวลกระต่ายสายบวกกับ ${target.name} — แต้มเท่ากัน ไม่มีใครตกรอบ`, 'action');
        }
      } else {
        game.lastEvent = {
          type: 'fizzle',
          title: 'Battle Bunny ไม่มีผล',
          detail: 'ผู้เล่นคนอื่นทุกคนกำลังติดโล่ป้องกันอยู่'
        };
        addLog(game, 'Battle Bunny ไม่มีเป้าหมายที่ใช้ได้ (ติดโล่ทั้งหมด)', 'info');
      }
      break;
    }

    case 2: {
      // Mouse Trapper: Peek top card from draw pile, put back anywhere secretly
      const nonEmpty = game.drawPiles.filter(p => p.cards.length > 0);
      if (nonEmpty.length === 0) {
        game.lastEvent = {
          type: 'fizzle',
          title: 'Mouse Trapper ไม่มีไพ่ให้ดู',
          detail: 'กองจั่วไม่มีไพ่เหลืออยู่แล้ว'
        };
        addLog(game, 'กองจั่วว่างเปล่า — Mouse Trapper ไม่มีผล', 'info');
      } else {
        const chosenPile = (pileId && nonEmpty.find(p => p.id === pileId)) || nonEmpty[0];
        const topCard = chosenPile.cards.shift();
        game.phase = 'pending-action';
        game.pendingAction = {
          type: 'mouse-trapper',
          playerId: active.id,
          pileId: chosenPile.id,
          pileLabel: chosenPile.label,
          peekedCard: topCard,
          pileSizeAfterDraw: chosenPile.cards.length
        };
        game.lastEvent = {
          type: 'peek',
          title: `🐭 ${active.name} แอบดูไพ่บนสุดของ ${chosenPile.label}...`,
          detail: 'กำลังเลือกตำแหน่งที่จะเสียบไพ่กลับเข้าไปในกอง'
        };
        room.updatedAt = Date.now();
        return { ok: true, room };
      }
      break;
    }

    case 1: {
      // Crystal Bowl: Guess target's hand (not 1)
      const target = targetId ? game.players.find(p => p.id === targetId) : null;
      if (target && target.hand.length > 0) {
        const g = Number(guessValue);
        const guessedDef = CARDS[g];
        const isHit = target.hand[0].value === g;
        if (game.lastPlayed) {
          game.lastPlayed.guess = {
            targetId: target.id,
            targetName: target.name,
            value: g,
            name: guessedDef.name,
            nameTh: guessedDef.nameTh,
            hit: isHit
          };
        }
        if (isHit) {
          game.lastEvent = {
            type: 'elim',
            title: `🔮 ทายเลข [${g}] ${guessedDef.nameTh} — ถูกเป๊ะ!`,
            detail: `${active.name} ทายว่า ${target.name} ถือ [${g}] ${guessedDef.nameTh} — ถูกต้อง! ${target.name} ตกรอบทันที!`
          };
          eliminatePlayer(room, target, `ถูก ${active.name} ทายไพ่ [${g}] ${guessedDef.nameTh} ถูก`);
        } else {
          game.lastEvent = {
            type: 'miss',
            title: `🔮 ทายเลข [${g}] ${guessedDef.nameTh} — ผิด!`,
            detail: `${active.name} ทายว่า ${target.name} ถือ [${g}] ${guessedDef.nameTh} — ทายพลาด!`
          };
          addLog(game, `🔮 ${active.name} ทายว่า ${target.name} ถือ [${g}] ${guessedDef.nameTh} — ผิด!`, 'info');
        }
      } else {
        game.lastEvent = {
          type: 'fizzle',
          title: 'Crystal Bowl ไม่มีผล',
          detail: 'ผู้เล่นคนอื่นทุกคนกำลังติดโล่ป้องกันอยู่'
        };
        addLog(game, 'Crystal Bowl ไม่มีเป้าหมายที่ใช้ได้ (ติดโล่ทั้งหมด)', 'info');
      }
      break;
    }

    case 0: {
      // Royal Robovac played (no immediate action)
      game.lastEvent = {
        type: 'info',
        title: `🤖 ${active.name} ทิ้ง Royal Robovac (0)`,
        detail: 'ไม่มีเอฟเฟกต์เมื่อทิ้ง — พลังโค่นราชาจะทำงานเฉพาะตอนถือจบตาเท่านั้น'
      };
      break;
    }
  }

  checkPostActionState(room);
  room.updatedAt = Date.now();
  return { ok: true, room };
}

export function resolvePendingAction(room, playerId, decision = {}) {
  const game = room.game;
  if (!game || game.phase !== 'pending-action' || !game.pendingAction) {
    return { ok: false, error: 'ไม่มีการกระทำที่รอการยืนยัน' };
  }
  if (game.pendingAction.playerId !== playerId) {
    return { ok: false, error: 'ไม่ใช่คิวตัดสินใจของคุณ' };
  }

  const active = game.players.find(p => p.id === playerId);
  const pa = game.pendingAction;

  if (pa.type === 'grave-digger') {
    if (decision.swap && active.hand.length > 0 && game.graveCard) {
      const oldHand = active.hand[0];
      active.hand[0] = game.graveCard;
      game.graveCard = oldHand;
      game.lastEvent = {
        type: 'action',
        title: `🐶 ${active.name} แอบสลับไพ่กับหลุมลับ!`,
        detail: 'ไม่มีใครรู้ว่าไพ่ที่สลับคือใบไหน...'
      };
      addLog(game, `🐶 ${active.name} แอบดูไพ่หลุมลับแล้วเลือก "สลับ" กับไพ่ในมือ`, 'action');
    } else {
      game.lastEvent = {
        type: 'action',
        title: `🐶 ${active.name} ดูไพ่หลุมลับแล้วไม่สลับ`,
        detail: 'เก็บไพ่ในมือใบเดิมไว้'
      };
      addLog(game, `🐶 ${active.name} แอบดูไพ่หลุมลับแล้วเลือก "ไม่สลับ"`, 'action');
    }
    game.pendingAction = null;
    checkPostActionState(room);
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  if (pa.type === 'mouse-trapper') {
    const pile = game.drawPiles.find(p => p.id === pa.pileId) || game.drawPiles[0];
    const maxPos = pile.cards.length;
    const insertIndex = Math.max(0, Math.min(maxPos, Number(decision.insertIndex) || 0));
    pile.cards.splice(insertIndex, 0, pa.peekedCard);
    game.lastEvent = {
      type: 'action',
      title: `🐭 ${active.name} วางไพ่กลับลง ${pile.label}`,
      detail: 'แอบเสียบกลับเข้าไปในกองอย่างลับๆ แล้ว'
    };
    addLog(game, `🐭 ${active.name} แอบดูไพ่บนสุดของ ${pile.label} และเสียบกลับเข้าไปอย่างลับๆ`, 'action');
    game.pendingAction = null;
    checkPostActionState(room);
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  return { ok: false, error: 'ไม่รู้จักประเภทการกระทำ' };
}

function checkPostActionState(room) {
  const game = room.game;
  const survivors = game.players.filter(p => !p.eliminated);
  if (survivors.length <= 1) {
    if (survivors.length === 1) {
      awardRoundWinners(room, [survivors[0]], `${survivors[0].name} เป็นผู้รอดชีวิตคนสุดท้าย!`);
    } else {
      awardRoundWinners(room, [], 'ไม่มีผู้รอดชีวิตในรอบนี้');
    }
    return;
  }
  advanceTurn(room);
}

function advanceTurn(room) {
  const game = room.game;
  const n = game.players.length;
  for (let i = 1; i <= n; i++) {
    const nextIdx = (game.turnIndex + i) % n;
    if (!game.players[nextIdx].eliminated) {
      game.turnIndex = nextIdx;
      beginTurn(room);
      return;
    }
  }
  resolveShowdown(room);
}

function resolveShowdown(room) {
  const game = room.game;
  const survivors = game.players.filter(p => !p.eliminated);
  addLog(game, `📣 กองจั่วหมดแล้ว! เปิดไพ่ตัดสินผู้ชนะ (${survivors.length} คน)`, 'round');

  const someoneHasKingCat = survivors.some(p => p.hand[0]?.value === 10);
  const robovacHolders = survivors.filter(p => p.hand[0]?.value === 0);

  let contenders = [];
  let reason = '';

  if (someoneHasKingCat && robovacHolders.length > 0) {
    contenders = robovacHolders;
    reason = '🤖 Royal Robovac (0) พลิกล็อกโค่น King Cat (10) ชนะทันที!';
  } else {
    const maxHand = Math.max(...survivors.map(p => p.hand[0]?.value ?? -1));
    contenders = survivors.filter(p => (p.hand[0]?.value ?? -1) === maxHand);
    const winningCard = CARDS[maxHand];
    reason = `ถือไพ่แต้มสูงสุด [${maxHand}] ${winningCard?.name || ''}`;
  }

  if (contenders.length > 1) {
    // Official PDF Tie-breaker: highest face-up card in front of each tied player!
    const scoreOf = p => {
      if (!p.playedCards.length) return -1;
      return Math.max(...p.playedCards.map(c => c.value));
    };
    const bestPlayed = Math.max(...contenders.map(scoreOf));
    const tiedAfterMax = contenders.filter(p => scoreOf(p) === bestPlayed);
    if (tiedAfterMax.length < contenders.length) {
      contenders = tiedAfterMax;
      reason += ` (ชนะ Tie-breaker ด้วยไพ่หงายหน้าสูงสุด [${bestPlayed}])`;
    } else {
      reason += ' (เสมอร่วมกัน!)';
    }
  }

  awardRoundWinners(room, contenders, reason);
}

function awardRoundWinners(room, winners, reason) {
  const game = room.game;
  game.roundWinnerIds = winners.map(w => w.id);
  game.roundWinReason = reason;

  for (const w of winners) {
    w.tokens += 1;
    const rp = room.players.find(p => p.id === w.id);
    if (rp) rp.tokens = w.tokens;
  }

  if (winners.length > 0) {
    const firstWinIdx = game.players.findIndex(p => p.id === winners[0].id);
    if (firstWinIdx >= 0) game.firstPlayerIndex = firstWinIdx;
    const names = winners.map(w => w.name).join(', ');
    addLog(game, `🏆 ผู้ชนะรอบที่ ${game.round}: ${names} (+1 Token) — ${reason}`, 'win');
    game.lastEvent = {
      type: 'win',
      title: `🏆 ${names} ชนะรอบที่ ${game.round}!`,
      detail: reason
    };
  }

  const champions = game.players.filter(p => p.tokens >= game.tokensToWin);
  if (champions.length > 0) {
    game.phase = 'match-over';
    game.matchWinnerIds = champions.map(c => c.id);
    addLog(game, `🎉 จบเกม! แชมป์เปี้ยนคือ ${champions.map(c => c.name).join(', ')} (ครบ ${game.tokensToWin} Tokens)`, 'win');
  } else {
    game.phase = 'round-over';
  }
}

export function returnToLobby(room, actorId) {
  if (room.hostId !== actorId) return { ok: false, error: 'เฉพาะเจ้าของห้องเท่านั้นที่กลับหน้า Lobby ได้' };
  room.status = 'lobby';
  room.game = null;
  for (const p of room.players) {
    p.tokens = 0;
    p.ready = p.id === room.hostId || p.isBot;
  }
  pushChat(room, { system: true, text: 'กลับสู่หน้า Lobby แล้ว สามารถเปลี่ยนกองไพ่หรือเริ่มใหม่ได้' });
  room.updatedAt = Date.now();
  return { ok: true, room };
}

// =========================================================
// SANITIZED VIEW FOR A SPECIFIC PLAYER (no secret leaks)
// =========================================================

export function getPublicRoomState(room, viewerId) {
  const summary = summarizeDeckConfig(room.config.selectedDecks);
  const base = {
    code: room.code,
    name: room.name,
    isPublic: room.isPublic,
    hostId: room.hostId,
    status: room.status,
    config: {
      ...room.config,
      totalDecks: summary.totalDecks,
      totalCards: summary.totalCards,
      combinedCounts: summary.combinedCounts
    },
    players: room.players.map(p => ({ ...p })),
    chat: room.chat.slice(-40),
    updatedAt: room.updatedAt,
    game: null
  };

  if (!room.game) return base;

  const g = room.game;
  const revealAll = g.phase === 'round-over' || g.phase === 'match-over';

  base.game = {
    round: g.round,
    tokensToWin: g.tokensToWin,
    totalDecks: g.totalDecks,
    totalCardsPerRound: g.totalCardsPerRound,
    combinedCounts: g.combinedCounts,
    pileMode: g.pileMode,
    phase: g.phase,
    turnIndex: g.turnIndex,
    activePlayerId: g.players[g.turnIndex]?.id || null,
    drawPiles: g.drawPiles.map(p => ({
      id: p.id,
      index: p.index,
      label: p.label,
      deckName: p.deckName,
      backColor: p.backColor,
      backAccent: p.backAccent,
      initialCount: p.initialCount,
      remaining: p.cards.length
    })),
    totalRemaining: totalRemainingCards(g),
    hasGraveCard: Boolean(g.graveCard),
    graveCardRevealed: revealAll ? g.graveCard : null,
    faceUpRemoved: g.faceUpRemoved,
    players: g.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isBot: p.isBot,
      tokens: p.tokens,
      eliminated: p.eliminated,
      elimInfo: p.elimInfo ? {
        reason: p.elimInfo.reason,
        byPlayerId: p.elimInfo.byPlayerId,
        byPlayerName: p.elimInfo.byPlayerName,
        byCardValue: p.elimInfo.byCardValue,
        byCardNameTh: p.elimInfo.byCardNameTh,
        droppedCardValue: p.elimInfo.droppedCardValue,
        droppedCardNameTh: p.elimInfo.droppedCardNameTh,
        secretWinnerCard: (p.id === viewerId || revealAll) ? p.elimInfo.secretWinnerCard : null,
        ts: p.elimInfo.ts
      } : null,
      shielded: p.shielded,
      handCount: p.hand.length,
      hand: (p.id === viewerId || revealAll) ? p.hand : [],
      playedCards: p.playedCards
    })),
    pendingAction: g.pendingAction
      ? {
          type: g.pendingAction.type,
          playerId: g.pendingAction.playerId,
          pileId: g.pendingAction.pileId || null,
          pileLabel: g.pendingAction.pileLabel || null,
          pileSizeAfterDraw: g.pendingAction.pileSizeAfterDraw ?? null,
          // Secret card only visible to the acting player!
          graveCard: g.pendingAction.playerId === viewerId ? g.pendingAction.graveCard : null,
          handCard: g.pendingAction.playerId === viewerId ? g.pendingAction.handCard : null,
          peekedCard: g.pendingAction.playerId === viewerId ? g.pendingAction.peekedCard : null
        }
      : null,
    lastEvent: g.lastEvent,
    playSeq: g.playSeq || 0,
    lastPlayed: g.lastPlayed || null,
    privateEvent: g.privateEvents[viewerId] || null,
    roundWinnerIds: g.roundWinnerIds,
    roundWinReason: g.roundWinReason,
    matchWinnerIds: g.matchWinnerIds,
    log: g.log.slice(-30)
  };

  return base;
}

export function getRoomListItem(room) {
  const summary = summarizeDeckConfig(room.config.selectedDecks);
  const host = room.players.find(p => p.id === room.hostId);
  return {
    code: room.code,
    name: room.name,
    hostName: host?.name || 'Host',
    playerCount: room.players.length,
    maxPlayers: room.config.maxPlayers,
    status: room.status,
    totalDecks: summary.totalDecks,
    totalCards: summary.totalCards,
    pileMode: room.config.pileMode,
    deckNames: summary.normalized.map(d => `${d.shortName}×${d.qty}`),
    updatedAt: room.updatedAt
  };
}

// =========================================================
// SMART BOT AI
// =========================================================

export function stepBotIfNeeded(room) {
  const game = room.game;
  if (!game || room.status !== 'playing') return false;
  if (game.phase === 'round-over' || game.phase === 'match-over') return false;

  if (game.phase === 'pending-action' && game.pendingAction) {
    const bot = game.players.find(p => p.id === game.pendingAction.playerId && p.isBot);
    if (!bot) return false;
    if (game.pendingAction.type === 'grave-digger') {
      const graveVal = game.pendingAction.graveCard?.value ?? 0;
      const handVal = bot.hand[0]?.value ?? 0;
      resolvePendingAction(room, bot.id, { swap: graveVal > handVal });
      return true;
    }
    if (game.pendingAction.type === 'mouse-trapper') {
      const peekVal = game.pendingAction.peekedCard?.value ?? 5;
      const maxPos = game.pendingAction.pileSizeAfterDraw || 0;
      // High card -> bury at bottom; low card -> leave on top for opponent!
      const insertIndex = peekVal >= 6 ? maxPos : 0;
      resolvePendingAction(room, bot.id, { insertIndex });
      return true;
    }
    return false;
  }

  const active = game.players[game.turnIndex];
  if (!active || !active.isBot || active.eliminated) return false;

  if (game.phase === 'choose-draw-pile') {
    const nonEmpty = game.drawPiles.filter(p => p.cards.length > 0);
    if (nonEmpty.length > 0) {
      const pick = nonEmpty[Math.floor(Math.random() * nonEmpty.length)];
      chooseDrawPile(room, active.id, pick.id);
      return true;
    }
    return false;
  }

  if (game.phase === 'play-card' && active.hand.length >= 2) {
    const [c1, c2] = active.hand;
    // Never voluntarily play King Cat (10) unless both are 10 (in multi-deck!)
    let chosen;
    if (c1.value === 10 && c2.value !== 10) chosen = c2;
    else if (c2.value === 10 && c1.value !== 10) chosen = c1;
    else if (c1.value === 4 && c2.value >= 7) chosen = c1; // Play shield to protect high card
    else if (c2.value === 4 && c1.value >= 7) chosen = c2;
    else chosen = c1.value <= c2.value ? c1 : c2;

    const kept = chosen.uid === c1.uid ? c2 : c1;
    const validOthers = getValidTargets(game, active.id, false);
    let targetId = null;
    let guessValue = null;

    if (validOthers.length > 0 && [1, 3, 5, 8].includes(chosen.value)) {
      const pick = validOthers[Math.floor(Math.random() * validOthers.length)];
      targetId = pick.id;
    } else if (chosen.value === 5 && validOthers.length === 0) {
      targetId = active.id;
    }

    if (chosen.value === 1 && targetId) {
      // Smart guess: pick from values still unaccounted for (excluding 1)
      const seen = {};
      for (const pl of game.players) {
        for (const pc of pl.playedCards) seen[pc.value] = (seen[pc.value] || 0) + 1;
      }
      for (const fc of game.faceUpRemoved) seen[fc.value] = (seen[fc.value] || 0) + 1;
      seen[kept.value] = (seen[kept.value] || 0) + 1;

      const candidates = [];
      for (const v of [10, 9, 8, 7, 6, 5, 4, 3, 2, 0]) {
        const left = (game.combinedCounts[v] || 0) - (seen[v] || 0);
        for (let i = 0; i < Math.max(0, left); i++) candidates.push(v);
      }
      guessValue = candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : 3;
    }

    const nonEmpty = game.drawPiles.filter(p => p.cards.length > 0);
    const pileId = nonEmpty.length > 0 ? nonEmpty[0].id : null;
    playCard(room, active.id, { cardUid: chosen.uid, targetId, guessValue, pileId });
    return true;
  }
  return false;
}

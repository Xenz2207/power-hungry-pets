// UNO-Style Party Game Table Renderer for Power Hungry Pets
// Places 1..15 opponents cleanly around the central cartoon island ellipse,
// shows stacked draw piles, set-aside grave card, center last-played card,
// personal face-up played rows (NO shared discard per PDF), and fanned hand.

import { CARDS } from './decks.js';
import { CARD_BACK_URL, renderCard, renderCardMini } from './cardview.js';
import { renderAvatarSVGMarkup, getAvatarBgInfo } from './avatar.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Distinct seat background themes for up to 16 players so every player stands out on the grey table!
const PLAYER_SEAT_THEMES = [
  { bg: 'rgba(239, 68, 68, 0.28)',   border: '#F87171', pill: '#DC2626' }, // Coral Red
  { bg: 'rgba(14, 165, 233, 0.28)',  border: '#38BDF8', pill: '#0284C7' }, // Sky Blue
  { bg: 'rgba(168, 85, 247, 0.28)',  border: '#C084FC', pill: '#7C3AED' }, // Violet
  { bg: 'rgba(16, 185, 129, 0.28)',  border: '#34D399', pill: '#059669' }, // Emerald
  { bg: 'rgba(249, 115, 22, 0.28)',  border: '#FB923C', pill: '#EA580C' }, // Tangerine
  { bg: 'rgba(236, 72, 153, 0.28)',  border: '#F472B6', pill: '#DB2777' }, // Hot Pink
  { bg: 'rgba(234, 179, 8, 0.30)',   border: '#FACC15', pill: '#B45309' }, // Amber Gold
  { bg: 'rgba(20, 184, 166, 0.28)',  border: '#2DD4BF', pill: '#0F766E' }, // Teal
  { bg: 'rgba(99, 102, 241, 0.28)',  border: '#818CF8', pill: '#4338CA' }, // Indigo
  { bg: 'rgba(225, 29, 72, 0.28)',   border: '#FB7185', pill: '#BE123C' }, // Rose
  { bg: 'rgba(132, 204, 22, 0.28)',  border: '#A3E635', pill: '#4D7C0F' }, // Lime
  { bg: 'rgba(6, 182, 212, 0.28)',   border: '#22D3EE', pill: '#0E7490' }, // Cyan
  { bg: 'rgba(217, 70, 239, 0.28)',  border: '#E879F9', pill: '#A21CAF' }, // Fuchsia
  { bg: 'rgba(245, 158, 11, 0.28)',  border: '#FBBF24', pill: '#B45309' }, // Marigold
  { bg: 'rgba(59, 130, 246, 0.28)',  border: '#60A5FA', pill: '#1D4ED8' }, // Cobalt
  { bg: 'rgba(34, 197, 94, 0.28)',   border: '#4ADE80', pill: '#15803D' }  // Mint Green
];

function getSeatTheme(playerIndex) {
  return PLAYER_SEAT_THEMES[playerIndex % PLAYER_SEAT_THEMES.length];
}

/**
 * Compute polar positions (%) around the UNO table ellipse for N opponents (1..15).
 * Clockwise from left -> top -> right so turn order flows naturally clockwise!
 */
function computeOpponentSeats(count, isMobile) {
  const seats = [];
  if (count <= 0) return seats;

  if (count === 1) {
    seats.push({ left: 50, top: isMobile ? 16 : 16, side: 'top' });
    return seats;
  }
  if (count === 2) {
    seats.push({ left: isMobile ? 24 : 18, top: isMobile ? 18 : 34, side: 'left' });
    seats.push({ left: isMobile ? 76 : 82, top: isMobile ? 18 : 34, side: 'right' });
    return seats;
  }
  if (count === 3) {
    // Classic 4-player UNO layout: Left, Top-Center, Right!
    seats.push({ left: isMobile ? 16 : 13, top: isMobile ? 25 : 44, side: 'left' });
    seats.push({ left: 50, top: isMobile ? 14 : 14, side: 'top' });
    seats.push({ left: isMobile ? 84 : 87, top: isMobile ? 25 : 44, side: 'right' });
    return seats;
  }

  // General N opponents (4..15): spread along an upper arc from 198 deg (left) -> 270 deg (top) -> 342 deg (right)
  const startDeg = isMobile ? 196 : 188;
  const endDeg = isMobile ? 344 : 352;
  const cx = 50;
  const cy = isMobile ? 41 : 48;
  const rx = isMobile ? 40 : 40;
  const ry = isMobile ? 26 : 34;

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const deg = startDeg + t * (endDeg - startDeg);
    const rad = (deg * Math.PI) / 180;
    const left = Math.max(9, Math.min(91, cx + rx * Math.cos(rad)));
    const top = Math.max(12, Math.min(isMobile ? 34 : 56, cy + ry * Math.sin(rad)));
    const side = left < 34 ? 'left' : left > 66 ? 'right' : 'top';
    seats.push({ left, top, side });
  }
  return seats;
}

// Round timer state
let timerInterval = null;
let timerRoundKey = null;
let roundStartedAt = Date.now();

function ensureRoundTimer(roomCode, round) {
  const key = `${roomCode}:${round}`;
  if (timerRoundKey !== key) {
    timerRoundKey = key;
    roundStartedAt = Date.now();
  }
  const updateText = () => {
    const el = document.getElementById('uno-timer-text');
    if (!el) return;
    const sec = Math.max(0, Math.floor((Date.now() - roundStartedAt) / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    el.textContent = `${mm}:${ss}`;
  };
  updateText();
  if (!timerInterval) {
    timerInterval = setInterval(updateText, 1000);
  }
}

// Zone render signature cache to skip redundant innerHTML DOM rebuilds (0 flicker, 60fps!)
const _zoneSigs = {
  opps: '',
  piles: '',
  lastPlayed: '',
  grave: '',
  selfProfile: '',
  myPlayed: '',
  hand: ''
};

// Single delegated click handler on #uno-arena (bound once -> zero listener leaks / GC churn)
let _arenaBound = false;
let _latestCallbacks = {};
function ensureArenaDelegation() {
  if (_arenaBound) return;
  const arena = document.getElementById('uno-arena');
  if (!arena) return;
  _arenaBound = true;
  arena.addEventListener('click', e => {
    const elimEl = e.target.closest('[data-open-elim]');
    if (elimEl) {
      e.stopPropagation();
      _latestCallbacks.onOpenElim?.(elimEl.dataset.openElim);
      return;
    }
    const discardEl = e.target.closest('[data-open-discard]');
    if (discardEl) {
      e.stopPropagation();
      _latestCallbacks.onOpenDiscard?.();
      return;
    }
    const inspectEl = e.target.closest('[data-inspect-card]');
    if (inspectEl) {
      e.stopPropagation();
      const v = Number(inspectEl.dataset.inspectCard);
      if (Number.isInteger(v)) _latestCallbacks.onInspectCard?.(v);
    }
  });
}

export function stopRoundTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerRoundKey = null;
  for (const k of Object.keys(_zoneSigs)) _zoneSigs[k] = '';
}

/**
 * Render the entire UNO-style game table into #view-game containers.
 */
export function renderUnoTable(room, viewerId, callbacks) {
  const g = room?.game;
  if (!g) return;

  ensureRoundTimer(room.code, g.round);

  // Top-left & Top-right HUD chips
  const codeEl = document.getElementById('game-room-code');
  const roundEl = document.getElementById('game-round-badge');
  const deckEl = document.getElementById('game-deck-badge');
  const goalEl = document.getElementById('game-tokens-goal');
  if (codeEl) codeEl.textContent = room.code;
  if (roundEl) roundEl.textContent = `รอบที่ ${g.round}`;
  if (deckEl) deckEl.textContent = `${g.totalDecks} กอง • ${g.totalCardsPerRound} ใบ`;
  if (goalEl) goalEl.textContent = `🏆 เป้า ${g.tokensToWin}`;

  // Order seats clockwise starting right after `me` so clockwise arrow matches turn flow
  const myIndex = Math.max(0, g.players.findIndex(p => p.id === viewerId));
  const me = g.players[myIndex] || g.players[0];
  const orderedOpponents = [];
  for (let offset = 1; offset < g.players.length; offset++) {
    orderedOpponents.push(g.players[(myIndex + offset) % g.players.length]);
  }

  const isMobile = window.innerWidth <= 760;
  const useMobileStrip = isMobile && orderedOpponents.length >= 4;
  const seatCoords = computeOpponentSeats(orderedOpponents.length, isMobile);
  const densityClass = orderedOpponents.length >= 9 ? 'micro'
    : (orderedOpponents.length >= 5 || isMobile) ? 'compact'
    : '';

  // 1. Render Opponents around ellipse (skip DOM write if unchanged!)
  const oppLayer = document.getElementById('uno-opponents-layer');
  const oppSig = `${isMobile}|${useMobileStrip}|${g.activePlayerId}|${g.phase}|${g.tokensToWin}|` +
    orderedOpponents.map(p => `${p.id}:${p.avatar}:${p.tokens}:${p.eliminated}:${p.shielded}:${p.handCount}:${p.playedCards.map(c => c.uid).join(',')}`).join(';');
  if (oppLayer && oppSig !== _zoneSigs.opps) {
    _zoneSigs.opps = oppSig;
    oppLayer.classList.toggle('mobile-strip', useMobileStrip);
    oppLayer.innerHTML = orderedOpponents.map((p, idx) => {
      const pos = seatCoords[idx] || { left: 50, top: 16, side: 'top' };
      const isTurn = g.activePlayerId === p.id && g.phase !== 'round-over' && g.phase !== 'match-over';
      const origIndex = Math.max(0, g.players.findIndex(pl => pl.id === p.id));
      const seatTheme = getSeatTheme(origIndex);
      const avBg = getAvatarBgInfo(p.avatar);
      const tokensHtml = Array.from({ length: g.tokensToWin }, (_, i) => i < p.tokens ? '🏆' : '⚪').join('');

      // Fanned card backs matching handCount (1 or 2)
      const fanCount = Math.max(0, p.handCount || 0);
      const fanHtml = Array.from({ length: fanCount }, (_, ci) => {
        const tilt = fanCount === 1 ? (pos.side === 'left' ? 8 : pos.side === 'right' ? -8 : 0)
          : (ci === 0 ? -12 : 12);
        return `
          <div class="uno-opp-card-back" style="transform:rotate(${tilt}deg);">
            <img src="${CARD_BACK_URL}" alt="ไพ่คว่ำ" draggable="false" />
          </div>
        `;
      }).join('');

      // Personal face-up played cards (last 6 shown compactly to prevent overflow)
      const visiblePlayed = p.playedCards.slice(-6);
      const playedHtml = visiblePlayed.map(c => renderCardMini(c.value)).join('');
      const posStyle = useMobileStrip
        ? `--seat-bg:${seatTheme.bg};--seat-border:${seatTheme.border};--seat-pill:${seatTheme.pill};`
        : `left:${pos.left}%;top:${pos.top}%;--seat-bg:${seatTheme.bg};--seat-border:${seatTheme.border};--seat-pill:${seatTheme.pill};`;

      return `
        <div class="uno-seat side-${pos.side} ${densityClass} ${isTurn ? 'active-turn' : ''} ${p.eliminated ? 'eliminated' : ''} ${p.shielded ? 'shielded' : ''}"
             data-seat-id="${esc(p.id)}"
             style="${posStyle}">
          <div class="uno-seat-core">
            <div class="uno-avatar-wrap">
              <div class="uno-avatar-frame" style="background:${avBg.bg};border-color:${seatTheme.border};">
                ${isTurn ? `
                  <svg class="uno-countdown-svg" viewBox="0 0 88 88">
                    <rect class="uno-countdown-rect" x="4" y="4" width="80" height="80" rx="20"/>
                  </svg>
                ` : ''}
                <div class="uno-avatar-inner">
                  ${renderAvatarSVGMarkup(p.avatar)}
                </div>
                ${p.eliminated ? `<button type="button" class="uno-elim-stamp clickable" data-open-elim="${esc(p.id)}" title="กดดูสาเหตุที่ตกรอบ">💀 ตกรอบ • ดูสาเหตุ</button>` : ''}
              </div>
              <div class="uno-nameplate">
                <span class="uno-seat-name" title="${esc(p.name)}">${esc(p.name)}</span>
                <span class="uno-seat-tokens" title="Tokens ${p.tokens}/${g.tokensToWin}">${tokensHtml}</span>
              </div>
            </div>
            ${!p.eliminated && fanCount > 0 ? `<div class="uno-opp-fan">${fanHtml}</div>` : ''}
          </div>
          ${playedHtml ? `<div class="uno-seat-played">${playedHtml}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  // 2. Center Draw Piles (1 tall stack OR up to 5 clickable split piles)
  const isMyDrawChoice = g.phase === 'choose-draw-pile' && g.activePlayerId === me.id && !me.eliminated;
  const pilesEl = document.getElementById('draw-piles-container');
  if (pilesEl) {
    pilesEl.innerHTML = g.drawPiles.map(pile => {
      const canPick = isMyDrawChoice && pile.remaining > 0;
      if (pile.remaining <= 0) {
        return `
          <div class="uno-pile-btn" data-pile-id="${esc(pile.id)}">
            <div class="uno-pile-empty">หมดแล้ว<br/>${esc(pile.label)}</div>
          </div>
        `;
      }
      const layers = Math.min(6, Math.max(1, Math.ceil(pile.remaining / 8)));
      let stackHtml = '';
      for (let i = 0; i < layers; i++) {
        stackHtml += `<div class="uno-pile-layer" style="bottom:${i * 2.5}px;"></div>`;
      }
      const topOffset = layers * 2.5;
      return `
        <button type="button" class="uno-pile-btn ${canPick ? 'selectable' : ''}" data-pile-id="${esc(pile.id)}" ${canPick ? '' : 'disabled'}>
          ${canPick ? `
            <svg class="uno-draw-diamond" viewBox="0 0 36 46">
              <polygon points="18,2 34,20 18,44 2,20" fill="#FACC15" stroke="#18120F" stroke-width="3"/>
              <polygon points="18,2 34,20 18,24" fill="#FEF08A"/>
            </svg>
          ` : ''}
          <div class="uno-pile-stack" style="height:${118 + topOffset}px;">
            ${stackHtml}
            <div class="uno-pile-top" style="bottom:${topOffset}px; border-color:${esc(pile.backColor || '#18120F')};">
              <img src="${CARD_BACK_URL}" alt="กองจั่ว" draggable="false" />
              <span class="uno-pile-count-badge">${pile.remaining}</span>
            </div>
          </div>
          <span class="uno-pile-label">${canPick ? '👆 แตะจั่ว!' : esc(pile.label)}</span>
        </button>
      `;
    }).join('');

    if (isMyDrawChoice) {
      pilesEl.querySelectorAll('.uno-pile-btn.selectable').forEach(btn => {
        btn.addEventListener('click', () => callbacks.onChooseDrawPile?.(btn.dataset.pileId));
      });
    }
  }

  // 3. Center Last-Played Card Showcase (clickable to open full Discard History!)
  const totalPlayedCards = g.players.reduce((s, p) => s + (p.playedCards?.length || 0), 0)
    + (g.faceUpRemoved?.length || 0);
  const discardCountEl = document.getElementById('game-discard-count');
  if (discardCountEl) discardCountEl.textContent = String(totalPlayedCards);

  const lastPlayedSlot = document.getElementById('uno-last-played-slot');
  if (lastPlayedSlot) {
    const lp = g.lastPlayed;
    if (lp && CARDS[lp.value]) {
      // Deterministic playful slight rotation based on playSeq
      const rot = ((lp.seq * 13) % 15) - 7;
      const ghostRot1 = rot - 9;
      const ghostRot2 = rot + 8;
      lastPlayedSlot.innerHTML = `
        <div class="uno-last-played-wrap" data-open-discard="1" style="transform:rotate(${rot}deg);" title="แตะเพื่อดูไพ่ทั้งหมดที่ลงทิ้งไปแล้วในรอบนี้">
          <div class="uno-last-played-ghost" style="transform:rotate(${ghostRot1}deg) translate(-5px, 4px);"></div>
          <div class="uno-last-played-ghost" style="transform:rotate(${ghostRot2}deg) translate(5px, 2px);"></div>
          ${renderCard(lp.value, { size: 'sm', showQuip: false })}
        </div>
        <button type="button" class="uno-last-played-by uno-discard-trigger" data-open-discard="1">
          📋 ดูไพ่ทิ้งทั้งหมด (${totalPlayedCards} ใบ)
        </button>
      `;
    } else {
      lastPlayedSlot.innerHTML = `
        <div class="uno-center-placeholder" data-open-discard="1" style="cursor:pointer;" title="แตะเพื่อดูกองไพ่ที่ทิ้งแล้ว">
          <span style="font-size:28px;">🐾</span>
          <span>รอบที่ ${g.round}<br/>${totalPlayedCards > 0 ? `ทิ้งแล้ว ${totalPlayedCards} ใบ` : 'พร้อมลุย!'}</span>
        </div>
      `;
    }
  }

  // 4. Set-Aside Face-Down Grave Card + 2-Player Removed Face-Up Cards
  const graveEl = document.getElementById('grave-area');
  if (graveEl) {
    let html = g.hasGraveCard
      ? `<div class="uno-grave-back" title="ไพ่คว่ำที่พักไว้ตอนต้นรอบ — ใช้ หมาขุดหลุมความลับ (6) แอบดู/สลับได้">
           <span style="font-size:20px;">🦴</span>
           <span>หลุมลับ<br/>1 ใบ</span>
         </div>`
      : `<div class="uno-grave-back used"><span>หลุมลับ<br/>ถูกใช้แล้ว</span></div>`;

    if (g.faceUpRemoved?.length) {
      html += g.faceUpRemoved.map(c => renderCardMini(c.value, 'removed-2p')).join('');
    }
    graveEl.innerHTML = html;
  }

  // 5. Center Live Event Pill
  const eventPill = document.getElementById('event-banner');
  if (eventPill) {
    const evType = g.lastEvent?.type || 'info';
    eventPill.className = `uno-event-pill ${evType}`;
    const titleEl = document.getElementById('event-title');
    const detailEl = document.getElementById('event-detail');
    if (titleEl) titleEl.textContent = g.lastEvent?.title || `รอบที่ ${g.round}`;
    if (detailEl) detailEl.textContent = g.lastEvent?.detail || 'จั่วไพ่แล้วเลือกเล่น 1 ใบเพื่อใช้ความสามารถ';
  }

  // 6. Bottom-Left Self Avatar & Profile (with its own distinct seat color!)
  const isMyPlayTurn = g.phase === 'play-card' && g.activePlayerId === me.id && !me.eliminated;
  const isMyTurnAny = isMyPlayTurn || isMyDrawChoice;
  const selfProfileEl = document.getElementById('uno-self-profile');
  if (selfProfileEl) {
    const myTheme = getSeatTheme(myIndex);
    const myBg = getAvatarBgInfo(me.avatar);
    const myTokensHtml = Array.from({ length: g.tokensToWin }, (_, i) => i < me.tokens ? '🏆' : '⚪').join('');
    selfProfileEl.className = `uno-self-profile ${isMyTurnAny ? 'my-turn' : ''} ${me.eliminated ? 'eliminated' : ''} ${me.shielded ? 'shielded' : ''}`;
    selfProfileEl.dataset.seatId = me.id;
    selfProfileEl.style.setProperty('--seat-bg', myTheme.bg);
    selfProfileEl.style.setProperty('--seat-border', myTheme.border);
    selfProfileEl.style.setProperty('--seat-pill', myTheme.pill);
    selfProfileEl.innerHTML = `
      <div class="uno-self-avatar-box" style="background:${myBg.bg};border-color:${myTheme.border};">
        ${isMyTurnAny ? `
          <svg class="uno-countdown-svg" viewBox="0 0 96 96">
            <rect class="uno-countdown-rect" x="4" y="4" width="88" height="88" rx="22"/>
          </svg>
        ` : ''}
        <div class="uno-avatar-inner">
          ${renderAvatarSVGMarkup(me.avatar)}
        </div>
        ${me.eliminated ? `<button type="button" class="uno-elim-stamp clickable" data-open-elim="${esc(me.id)}" title="กดดูว่าคุณตายเพราะอะไร">💀 ตกรอบ • ดูสาเหตุ</button>` : ''}
      </div>
      <div class="uno-nameplate">
        <span class="uno-seat-name">${esc(me.name)} (คุณ)</span>
        <span class="uno-seat-tokens">${myTokensHtml}</span>
      </div>
    `;
  }

  // 7. Bottom-Right My Face-Up Played Cards
  const myPlayedRow = document.getElementById('uno-self-played-row');
  if (myPlayedRow) {
    myPlayedRow.innerHTML = me.playedCards.length
      ? me.playedCards.map(c => renderCardMini(c.value)).join('')
      : `<span style="font-size:11px;color:rgba(255,255,255,0.8);padding:2px 6px;">ยังไม่ได้ลงไพ่</span>`;
  }

  // 8. Bottom-Center My Fanned Hand
  const turnBanner = document.getElementById('uno-turn-banner');
  if (turnBanner) {
    let hint = '⏳ รอผู้เล่นอื่น...';
    if (me.eliminated) hint = '💀 คุณตกรอบแล้ว — รอชมผลรอบนี้';
    else if (isMyDrawChoice) hint = '👆 เทิร์นคุณ! แตะกองไพ่ตรงกลางเพื่อจั่ว 1 ใบ';
    else if (isMyPlayTurn) hint = '🔥 เทิร์นคุณ! แตะเลือกไพ่ 1 ใบที่จะเล่น';
    else if (g.phase === 'pending-action' && g.pendingAction?.playerId === me.id) hint = '🤫 รอการตัดสินใจลับของคุณ';
    turnBanner.textContent = hint;
    turnBanner.className = `uno-turn-banner ${isMyTurnAny ? 'my-turn' : ''}`;
  }

  const handFan = document.getElementById('uno-hand-fan');
  const handSig = `${me.id}|${me.eliminated}|${isMyPlayTurn}|${me.hand.map(c => c.uid).join(',')}`;
  if (handFan && handSig !== _zoneSigs.hand) {
    _zoneSigs.hand = handSig;
    if (me.eliminated) {
      handFan.innerHTML = `
        <div class="uno-gameover-dock">
          <div class="uno-gameover-msg">💀 คุณตกรอบในรอบนี้แล้ว — รอชมผลจนจบตา</div>
          <button type="button" class="btn btn-red btn-sm" data-open-elim="${esc(me.id)}">🔍 กดดูว่าตายเพราะอะไร</button>
        </div>
      `;
    } else if (!me.hand.length) {
      handFan.innerHTML = `<div class="uno-turn-banner" style="opacity:0.85;">ไม่มีไพ่ในมือ</div>`;
    } else {
      const count = me.hand.length;
      handFan.innerHTML = me.hand.map((card, idx) => {
        const tilt = count === 1 ? 0 : (idx === 0 ? -5.5 : 5.5);
        const lift = count === 1 ? 0 : 4;
        const ribbonText = isMyPlayTurn
          ? (card.value === 10 ? '⚠️ ทิ้งใบนี้ = ตกรอบ!' : '▶ แตะเพื่อเล่นใบนี้')
          : '';
        const cardHtml = renderCard(card.value, {
          size: 'lg',
          playable: isMyPlayTurn,
          glow: isMyPlayTurn,
          cardUid: card.uid,
          interactive: true,
          playRibbon: ribbonText
        });
        return `<div class="uno-hand-slot" style="--hand-tilt:${tilt}deg;--hand-lift:${lift}px;">${cardHtml}</div>`;
      }).join('');

      if (isMyPlayTurn) {
        handFan.querySelectorAll('.php-card--playable').forEach(el => {
          el.addEventListener('click', () => {
            const uid = el.dataset.cardUid;
            const card = me.hand.find(c => c.uid === uid);
            if (card) callbacks.onCardClick?.(room, me, card);
          });
        });
      }
    }
  }

  // Store latest callbacks & bind single delegated listener once
  _latestCallbacks = callbacks || {};
  ensureArenaDelegation();
}

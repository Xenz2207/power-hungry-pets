// Motion & Cinematic Card FX Engine for Power Hungry Pets
// Diffs consecutive public room states (without leaking any hidden hands!)
// to trigger: deal flight, draw flight, play slam + per-card cinematic overlay,
// swap arcs, elimination shakes, round confetti + flying token, match fireworks.

import { CARDS } from './decks.js';
import { CARD_BACK_URL, renderCard } from './cardview.js';
import { audio } from './audio.js';

const CARD_CINEMATICS = {
  10: { slam: 'ข้าคือราชา!!', elimSlam: 'ราชาตกบัลลังก์!! 💀', color: '#F59E0B', particle: 'crown' },
  9:  { slam: 'เอ๊ะ! ไม่ใช่สัตว์เลี้ยง!!', color: '#EF4444', particle: 'alarm', theme: 'fx-theme-alarm' },
  8:  { slam: 'ย้ายบ้านด่วน!', color: '#F97316', particle: 'swirl' },
  7:  { slam: 'โยนนนนน!!', color: '#A855F7', particle: 'juggle' },
  6:  { slam: 'ขุดๆๆ โฮ่ง!', color: '#EAB308', particle: 'dirt' },
  5:  { slam: 'ฟ่อออ~ เสกทิ้ง!', color: '#10B981', particle: 'magic' },
  4:  { slam: 'หดหัว! กันเต็มที่!', color: '#38BDF8', particle: 'shield', shieldRing: true },
  3:  { slam: 'ต่อยยยย!!', color: '#F43F5E', particle: 'punch', vs: true },
  2:  { slam: 'จี๊ดๆ แอบส่อง...', color: '#14B8A6', particle: 'spark', spotlight: true },
  1:  { slam: 'บุ๋งๆ ทายใจ!', color: '#EC4899', particle: 'crystal' },
  0:  { slam: 'บี๊บๆ ดูดราชา!', color: '#38BDF8', particle: 'electric' }
};

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

class FxEngine {
  constructor() {
    this.prevKey = null;
    this.prevGame = null;
    this.particles = [];
    this.rafId = null;
    this.activeOverlay = null;
    this.overlayTimer = null;
  }

  _ensureStage() {
    let layer = document.getElementById('php-fx-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'php-fx-layer';
      document.body.appendChild(layer);
    }
    let canvas = document.getElementById('php-fx-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'php-fx-canvas';
      document.body.appendChild(canvas);
    }
    const dpr = window.innerWidth <= 760 ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    return { layer, canvas, dpr };
  }

  reset() {
    this.prevKey = null;
    this.prevGame = null;
    this.dismissCinematic();
  }

  /**
   * Call right AFTER rendering the game table with `room`.
   */
  onRoomUpdate(room, viewerId = null) {
    if (!room || room.status !== 'playing' || !room.game) {
      this.reset();
      return;
    }

    const g = room.game;
    const prev = this.prevGame;
    const sameRoom = this.prevKey === room.code;

    // 1. Fresh round started -> staggered deal animation + shuffle sound!
    if (!sameRoom || !prev || g.round !== prev.round) {
      this.dismissCinematic();
      audio.play('shuffle');
      requestAnimationFrame(() => this._animateDeal(g));
      this._snapshot(room.code, g);
      return;
    }

    // 2. Card was played (playSeq incremented)
    if ((g.playSeq || 0) > (prev.playSeq || 0) && g.lastPlayed) {
      const lp = g.lastPlayed;
      const actorEliminated = (lp.eliminatedIds || []).includes(lp.playerId);
      const anyEliminated = (lp.eliminatedIds || []).length > 0;

      // Flying card from actor seat -> center table
      this._flyCardBetween(
        this._seatRect(lp.playerId),
        this._centerRect(),
        null
      );

      // Swap arcs between two players (8 Hermit Swap or 9 Not A Pet!)
      if (lp.swappedPlayerIds?.length === 2) {
        const [aId, bId] = lp.swappedPlayerIds;
        setTimeout(() => {
          this._flyCardBetween(this._seatRect(aId), this._seatRect(bId), null, 520, -45);
          this._flyCardBetween(this._seatRect(bId), this._seatRect(aId), null, 520, 45);
        }, 160);
      }

      // Trigger signature card audio + cinematic overlay!
      audio.playCardPower(lp.value, anyEliminated);
      this.showCardCinematic(lp, g.lastEvent, actorEliminated, viewerId, g.privateEvent);

      // Elimination shake & seat slam
      if (anyEliminated) {
        setTimeout(() => {
          this._shakeArena();
          for (const eid of lp.eliminatedIds) {
            const seatEl = document.querySelector(`[data-seat-id="${CSS.escape(eid)}"]`);
            if (seatEl) {
              seatEl.classList.remove('fx-seat-elim');
              void seatEl.offsetWidth;
              seatEl.classList.add('fx-seat-elim');
            }
          }
        }, 320);
      }
    } else if (g.totalRemaining < prev.totalRemaining) {
      // 3. Draw happened (e.g. split-pile manual draw)
      audio.play('draw');
      this._flyCardBetween(this._pileRect(), this._seatRect(g.activePlayerId), null, 360);
    }

    // 4. Round over / Match over celebrations
    if (g.phase === 'round-over' && prev.phase !== 'round-over') {
      setTimeout(() => {
        audio.play('win');
        this.spawnConfetti(110);
        for (const wid of g.roundWinnerIds || []) {
          this._flyTokenToWinner(wid);
        }
      }, 450);
    } else if (g.phase === 'match-over' && prev.phase !== 'match-over') {
      setTimeout(() => {
        audio.play('matchWin');
        this.spawnFireworks();
      }, 380);
    }

    this._snapshot(room.code, g);
  }

  _snapshot(code, g) {
    this.prevKey = code;
    this.prevGame = {
      round: g.round,
      phase: g.phase,
      playSeq: g.playSeq || 0,
      totalRemaining: g.totalRemaining,
      activePlayerId: g.activePlayerId
    };
  }

  // ---- Geometry helpers ----
  _rectCenter(rect) {
    if (!rect) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  _seatRect(playerId) {
    if (!playerId) return this._centerRect();
    const el = document.querySelector(`[data-seat-id="${CSS.escape(playerId)}"]`);
    return el ? this._rectCenter(el.getBoundingClientRect()) : this._centerRect();
  }

  _pileRect() {
    const el = document.querySelector('#draw-piles-container .uno-pile-top') || document.getElementById('draw-piles-container');
    return el ? this._rectCenter(el.getBoundingClientRect()) : this._centerRect();
  }

  _centerRect() {
    const el = document.getElementById('uno-last-played-slot');
    return el ? this._rectCenter(el.getBoundingClientRect()) : { x: window.innerWidth / 2, y: window.innerHeight * 0.46 };
  }

  _shakeArena() {
    if (prefersReducedMotion()) return;
    const arena = document.querySelector('.uno-arena');
    if (!arena) return;
    arena.classList.remove('fx-shake');
    void arena.offsetWidth;
    arena.classList.add('fx-shake');
  }

  // ---- Staggered Deal Animation ----
  _animateDeal(g) {
    if (prefersReducedMotion()) return;
    const origin = this._pileRect();
    g.players.forEach((p, idx) => {
      setTimeout(() => {
        this._flyCardBetween(origin, this._seatRect(p.id), null, 380, -24);
      }, idx * 85);
    });
  }

  // ---- Flying Card using Web Animations API ----
  _flyCardBetween(from, to, imgSrc = null, duration = 420, arcHeight = -34) {
    if (prefersReducedMotion() || !from || !to) return;
    const { layer } = this._ensureStage();
    const card = document.createElement('div');
    card.className = 'fx-flying-card';
    card.innerHTML = `<img src="${imgSrc || CARD_BACK_URL}" alt="" />`;
    layer.appendChild(card);

    const w = 80;
    const h = 118;
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2 + arcHeight;

    const anim = card.animate([
      { transform: `translate(${from.x - w / 2}px, ${from.y - h / 2}px) scale(0.75) rotate(-14deg)`, opacity: 0.95 },
      { transform: `translate(${midX - w / 2}px, ${midY - h / 2}px) scale(1.06) rotate(8deg)`, opacity: 1, offset: 0.52 },
      { transform: `translate(${to.x - w / 2}px, ${to.y - h / 2}px) scale(0.85) rotate(0deg)`, opacity: 0 }
    ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });

    anim.onfinish = () => card.remove();
  }

  _flyTokenToWinner(winnerId) {
    if (prefersReducedMotion()) return;
    const { layer } = this._ensureStage();
    const from = this._centerRect();
    const to = this._seatRect(winnerId);
    const el = document.createElement('div');
    el.className = 'fx-flying-token';
    el.textContent = '🏆';
    layer.appendChild(el);

    const anim = el.animate([
      { transform: `translate(${from.x - 20}px, ${from.y - 20}px) scale(0.4) rotate(-25deg)`, opacity: 0 },
      { transform: `translate(${from.x - 20}px, ${from.y - 50}px) scale(1.45) rotate(12deg)`, opacity: 1, offset: 0.32 },
      { transform: `translate(${to.x - 20}px, ${to.y - 20}px) scale(1) rotate(0deg)`, opacity: 0 }
    ], { duration: 920, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
    anim.onfinish = () => el.remove();
  }

  // ---- Per-Card Cinematic Cut-In Overlay ----
  showCardCinematic(lp, lastEvent, actorEliminated = false, viewerId = null, privateEvent = null) {
    const val = lp.value;
    const meta = CARD_CINEMATICS[val];
    const def = CARDS[val];
    if (!meta || !def) return;

    this.dismissCinematic();
    const { layer } = this._ensureStage();
    const reduced = prefersReducedMotion();

    const slamText = (val === 10 && actorEliminated) ? meta.elimSlam : meta.slam;
    const subText = lastEvent?.detail || `${lp.playerName} ใช้ [${val}] ${def.nameTh}`;

    const backdrop = document.createElement('div');
    backdrop.className = `fx-cinema-backdrop ${meta.theme || ''}`;
    backdrop.style.setProperty('--fx-color', meta.color);

    const vsHtml = (meta.vs && lp.targetName) ? `
      <div class="fx-vs-banner">
        <span>${esc(lp.playerName)}</span>
        <span class="fx-vs-bolt">VS</span>
        <span>${esc(lp.targetName)}</span>
      </div>
    ` : '';

    // Build center visual:
    // - Card 3 (Battle Bunny decided duel): Show LOSER'S hand card to EVERYONE,
    //   and show WINNER'S hand card ONLY to the LOSER (everyone else sees secret card-back!).
    // - Card 1 (Crystal Bowl guess): Show Crystal Bowl + GUESSED number card + HIT/MISS badge!
    // - All other cards: Big zooming XL card!
    let centerVisualHtml = `
      <div class="fx-cinema-card-wrap">
        ${renderCard(val, { size: 'xl', glow: true, showQuip: false })}
      </div>
    `;
    let customDurationMs = 1650;

    if (val === 3 && lp.duel?.outcome === 'decided') {
      const d = lp.duel;
      const isLoserViewer = Boolean(
        viewerId &&
        viewerId === d.loserId &&
        privateEvent?.type === 'duel-loser' &&
        privateEvent.playSeq === lp.seq &&
        privateEvent.winnerCard
      );

      const winnerCardHtml = isLoserViewer
        ? renderCard(privateEvent.winnerCard.value, { size: 'md', glow: true, showQuip: false })
        : renderCard(0, { size: 'md', faceDown: true });

      const winnerFoot = isLoserViewer
        ? `<div class="fx-duel-secret-tag">👁️ เห็นได้เฉพาะคุณ (ผู้แพ้ดวล): [${privateEvent.winnerCard.value}] ${esc(privateEvent.winnerCard.nameTh)}</div>`
        : `<div class="fx-duel-secret-tag muted">🔒 ไพ่คนชนะเป็นความลับ (เห็นได้เฉพาะคนแพ้)</div>`;

      centerVisualHtml = `
        <div class="fx-duel-stage">
          <div class="fx-duel-side loser">
            <div class="fx-duel-badge loser">💀 แพ้ดวล ตกรอบ!</div>
            <div class="fx-duel-player">${esc(d.loserName)}</div>
            ${renderCard(d.loserCard.value, { size: 'md', showQuip: false })}
            <div class="fx-duel-secret-tag loser">ไพ่ในมือคนแพ้: [${d.loserCard.value}] ${esc(d.loserCard.nameTh)}</div>
          </div>
          <div class="fx-duel-vs-mid">VS</div>
          <div class="fx-duel-side winner">
            <div class="fx-duel-badge winner">🏆 ชนะดวล!</div>
            <div class="fx-duel-player">${esc(d.winnerName)}</div>
            ${winnerCardHtml}
            ${winnerFoot}
          </div>
        </div>
      `;
      customDurationMs = 2350;
    } else if (val === 1 && lp.guess) {
      const g = lp.guess;
      const resultBadge = g.hit
        ? `<div class="fx-guess-result hit">✅ ทายถูกเป๊ะ! ${esc(g.targetName)} ตกรอบทันที!</div>`
        : `<div class="fx-guess-result miss">❌ ทายผิด! ${esc(g.targetName)} รอด!</div>`;

      centerVisualHtml = `
        <div class="fx-guess-banner">
          🎯 ${esc(lp.playerName)} ทายว่า <strong>${esc(g.targetName)}</strong> ถือเลข <span class="fx-guess-num-chip">${g.value}</span> <strong>${esc(g.nameTh)}</strong>!
        </div>
        <div class="fx-duel-stage">
          <div class="fx-duel-side">
            <div class="fx-duel-badge">🔮 ใช้การ์ด</div>
            ${renderCard(1, { size: 'md', showQuip: false })}
          </div>
          <div class="fx-duel-vs-mid">➔</div>
          <div class="fx-duel-side ${g.hit ? 'winner' : ''}">
            <div class="fx-duel-badge ${g.hit ? 'winner' : ''}">เลขที่ทาย: ${g.value}</div>
            ${renderCard(g.value, { size: 'md', glow: g.hit, showQuip: false })}
          </div>
        </div>
        ${resultBadge}
      `;
      customDurationMs = 2150;
    }

    backdrop.innerHTML = `
      <div class="fx-speedlines"></div>
      ${meta.shieldRing ? '<div class="fx-shield-ring"></div>' : ''}
      ${meta.spotlight ? '<div class="fx-spotlight-beam"></div>' : ''}
      ${vsHtml}
      ${centerVisualHtml}
      <div class="fx-slam-text">${esc(slamText)}</div>
      <div class="fx-slam-sub">${esc(subText)}</div>
      <div class="fx-skip-hint">แตะที่ใดก็ได้เพื่อข้าม</div>
    `;

    backdrop.addEventListener('click', () => this.dismissCinematic());
    layer.appendChild(backdrop);
    this.activeOverlay = backdrop;

    // Launch card-themed particle burst on canvas
    if (!reduced) {
      this._spawnCardParticles(meta.particle, meta.color);
    }

    const durationMs = reduced ? 650 : customDurationMs;
    this.overlayTimer = setTimeout(() => this.dismissCinematic(), durationMs);
  }

  dismissCinematic() {
    if (this.overlayTimer) {
      clearTimeout(this.overlayTimer);
      this.overlayTimer = null;
    }
    if (this.activeOverlay) {
      const el = this.activeOverlay;
      this.activeOverlay = null;
      el.classList.add('closing');
      setTimeout(() => el.remove(), 220);
    }
  }

  // ---- High-FPS Canvas Particle Engine ----
  _spawnCardParticles(kind, mainColor) {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;

    if (kind === 'crown') {
      this._burst(cx, cy, 42, ['#FACC15', '#FEF08A', '#F59E0B', '#FFFFFF'], { shape: 'star', speed: 11, gravity: 0.16 });
    } else if (kind === 'alarm') {
      this._burst(cx, cy, 38, ['#EF4444', '#FCA5A5', '#FFFFFF', '#FACC15'], { shape: 'spark', speed: 13, gravity: 0.06 });
    } else if (kind === 'swirl') {
      this._burst(cx, cy, 46, ['#FB923C', '#FDBA74', '#FEF08A', '#EA580C'], { shape: 'circle', speed: 9, gravity: 0, swirl: 0.09 });
    } else if (kind === 'juggle') {
      this._burst(cx, cy, 34, ['#EF4444', '#FACC15', '#3B82F6', '#22C55E', '#A855F7'], { shape: 'card', speed: 12, gravity: 0.24 });
    } else if (kind === 'dirt') {
      this._burst(cx, cy + 80, 44, ['#92400E', '#78350F', '#CA8A04', '#FDE047'], { shape: 'rect', speed: 12, gravity: 0.34, upward: true });
    } else if (kind === 'magic') {
      this._burst(cx, cy, 52, ['#4ADE80', '#10B981', '#A7F3D0', '#FDE047'], { shape: 'star', speed: 10, gravity: -0.04 });
    } else if (kind === 'shield') {
      this._burst(cx, cy, 42, ['#38BDF8', '#7DD3FC', '#E0F2FE', '#FFFFFF'], { shape: 'ring', speed: 8, gravity: 0 });
    } else if (kind === 'punch') {
      this._burst(cx, cy, 56, ['#F43F5E', '#FACC15', '#FFFFFF', '#FB7185'], { shape: 'spark', speed: 16, gravity: 0.12 });
    } else if (kind === 'crystal') {
      this._burst(cx, cy, 46, ['#EC4899', '#F472B6', '#FBCFE8', '#C084FC', '#FFFFFF'], { shape: 'star', speed: 8.5, gravity: -0.03 });
    } else if (kind === 'electric') {
      this._burst(cx, cy, 50, ['#38BDF8', '#22D3EE', '#FEF08A', '#FFFFFF'], { shape: 'spark', speed: 15, gravity: 0.04 });
    } else {
      this._burst(cx, cy, 36, [mainColor, '#FEF08A', '#FFFFFF'], { shape: 'star', speed: 9, gravity: 0.08 });
    }
  }

  spawnConfetti(count = 100) {
    if (prefersReducedMotion()) return;
    const colors = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#A855F7', '#F97316', '#EC4899'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * window.innerWidth,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2.5 + Math.random() * 5.2,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[i % colors.length],
        shape: 'rect',
        life: 1,
        decay: 0.007 + Math.random() * 0.006,
        gravity: 0.06,
        swirl: 0
      });
    }
    this._startLoop();
  }

  spawnFireworks() {
    if (prefersReducedMotion()) return;
    this.spawnConfetti(120);
    const colors = ['#FACC15', '#F43F5E', '#38BDF8', '#4ADE80', '#C084FC', '#FB923C'];
    [0, 340, 680, 1050].forEach(delay => {
      setTimeout(() => {
        const bx = window.innerWidth * (0.2 + Math.random() * 0.6);
        const by = window.innerHeight * (0.18 + Math.random() * 0.4);
        this._burst(bx, by, 54, colors, { shape: 'star', speed: 11, gravity: 0.14 });
      }, delay);
    });
  }

  _burst(cx, cy, count, colors, opts = {}) {
    const { shape = 'circle', speed = 10, gravity = 0.1, swirl = 0, upward = false } = opts;
    const scaledCount = window.innerWidth <= 760 ? Math.min(28, Math.ceil(count * 0.55)) : count;
    for (let i = 0; i < scaledCount; i++) {
      const ang = upward
        ? (-Math.PI * 0.85 + Math.random() * Math.PI * 0.7)
        : (Math.random() * Math.PI * 2);
      const sp = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 24,
        y: cy + (Math.random() - 0.5) * 24,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        size: shape === 'card' ? (16 + Math.random() * 10) : (6 + Math.random() * 8),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.26,
        color: colors[i % colors.length],
        shape,
        life: 1,
        decay: 0.016 + Math.random() * 0.014,
        gravity,
        swirl
      });
    }
    this._startLoop();
  }

  _startLoop() {
    if (this.rafId) return;
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(2.5, Math.max(0.25, (now - lastTs) / 16.6667));
      lastTs = now;

      const { canvas, dpr } = this._ensureStage();
      const ctx = canvas.getContext('2d', { alpha: true });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        if (p.swirl) {
          const ang = p.swirl * dt;
          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          const nvx = p.vx * cos - p.vy * sin;
          const nvy = p.vx * sin + p.vy * cos;
          p.vx = nvx;
          p.vy = nvy;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.vx *= Math.pow(0.985, dt);
        p.rot += p.vrot * dt;
        p.life -= p.decay * dt;

        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === 'card') {
          ctx.fillRect(-p.size * 0.36, -p.size * 0.52, p.size * 0.72, p.size * 1.04);
        } else if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        } else if (p.shape === 'spark') {
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.1, 0);
          ctx.lineTo(0, -p.size * 0.3);
          ctx.lineTo(p.size * 1.1, 0);
          ctx.lineTo(0, p.size * 0.3);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'ring') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === 'star') {
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a1 = (k * 2 * Math.PI) / 5 - Math.PI / 2;
            const a2 = a1 + Math.PI / 5;
            ctx.lineTo(Math.cos(a1) * p.size, Math.sin(a1) * p.size);
            ctx.lineTo(Math.cos(a2) * p.size * 0.45, Math.sin(a2) * p.size * 0.45);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (this.particles.length > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

export const fx = new FxEngine();

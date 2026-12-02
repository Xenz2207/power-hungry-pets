// Card rendering component for Power Hungry Pets
// Uses full-bleed Neon cartoon card art (640x954 JPG) with crisp HTML Thai overlays.
// Gracefully falls back to decks.js comic SVG art if any image (e.g. card-0) is missing.

import { CARDS, renderCardArtSVG } from './decks.js';

export const CARD_BACK_URL = './assets/cards/card-back.svg';

export function getCardArtUrl(value) {
  return `./assets/cards/card-${value}.jpg`;
}

function escHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Per-card dark floor colors for seamless fallback matching Neon's card composition
const FALLBACK_PALETTES = {
  10: { sky: '#F59E0B', ray: '#FDE047', floor: '#854D0E' },
  9:  { sky: '#DC2626', ray: '#F87171', floor: '#450A0A' },
  8:  { sky: '#EA580C', ray: '#FDBA74', floor: '#7C2D12' },
  7:  { sky: '#7C3AED', ray: '#C4B5FD', floor: '#2E1065' },
  6:  { sky: '#CA8A04', ray: '#FDE047', floor: '#713F12' },
  5:  { sky: '#059669', ray: '#6EE7B7', floor: '#064E3B' },
  4:  { sky: '#0284C7', ray: '#7DD3FC', floor: '#0C4A6E' },
  3:  { sky: '#E11D48', ray: '#FDA4AF', floor: '#6B0F2B' },
  2:  { sky: '#0D9488', ray: '#5EEAD4', floor: '#134E4A' },
  1:  { sky: '#DB2777', ray: '#F9A8D4', floor: '#500724' },
  0:  { sky: '#475569', ray: '#94A3B8', floor: '#0F172A' }
};

export function renderFallbackArtHTML(value) {
  const pal = FALLBACK_PALETTES[value] || FALLBACK_PALETTES[0];
  return `
    <div class="php-art-fallback" style="--fb-sky:${pal.sky};--fb-ray:${pal.ray};--fb-floor:${pal.floor};">
      <div class="php-art-fallback-burst"></div>
      <div class="php-art-fallback-arc"></div>
      <div class="php-art-fallback-pet">${renderCardArtSVG(value, 'php-fallback-svg')}</div>
      <div class="php-art-fallback-floor"></div>
    </div>
  `;
}

// Preload & GPU-decode all card art once so cut-ins & hand renders hit 60/120fps with zero decode hitch
const _preloadedImages = [];
if (typeof window !== 'undefined') {
  const preloadAll = () => {
    const urls = [CARD_BACK_URL, ...Array.from({ length: 10 }, (_, i) => getCardArtUrl(i + 1))];
    for (const url of urls) {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      if (img.decode) img.decode().catch(() => {});
      _preloadedImages.push(img);
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(preloadAll, { timeout: 1500 });
  else setTimeout(preloadAll, 300);
}

// Register global image onerror handler once so inline HTML cards fall back cleanly
if (typeof window !== 'undefined' && !window.__phpCardFallback) {
  window.__phpCardFallback = function (imgEl, value) {
    if (!imgEl || imgEl.dataset.fallbackApplied) return;
    imgEl.dataset.fallbackApplied = '1';
    const host = imgEl.parentElement;
    if (!host) return;
    imgEl.remove();
    host.insertAdjacentHTML('afterbegin', renderFallbackArtHTML(Number(value)));
  };
}

/**
 * Render a full-bleed Thai Power Hungry Pets card.
 * @param {number} value 0..10
 * @param {object} opts
 */
export function renderCard(value, opts = {}) {
  const {
    size = 'md',           // 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    faceDown = false,
    glow = false,
    playable = false,
    showQty = false,
    qty = null,
    cardUid = '',
    extraClass = '',
    interactive = false,
    showQuip = true,
    deckColor = null,
    deckLabel = null,
    playRibbon = ''
  } = opts;

  const sizeClass = `php-card--${size}`;
  const stateClasses = [
    'php-card',
    sizeClass,
    faceDown ? 'php-card--back' : 'php-card--face',
    glow ? 'php-card--glow' : '',
    playable ? 'php-card--playable' : '',
    interactive ? 'php-card--interactive' : '',
    extraClass
  ].filter(Boolean).join(' ');

  const uidAttr = cardUid ? ` data-card-uid="${escHtml(cardUid)}"` : '';

  if (faceDown) {
    const rimStyle = deckColor ? ` style="--card-color:${escHtml(deckColor)};"` : '';
    return `
      <div class="${stateClasses}"${uidAttr}${rimStyle}>
        <img class="php-card-back-img" src="${CARD_BACK_URL}" alt="หลังไพ่ Power Hungry Pets" draggable="false" />
        ${deckLabel ? `<span class="php-card-deck-tag">${escHtml(deckLabel)}</span>` : ''}
      </div>
    `;
  }

  const def = CARDS[value];
  if (!def) return '';

  const qtyVal = qty ?? def.defaultQty;
  const imgUrl = getCardArtUrl(value);

  return `
    <div class="${stateClasses}"${uidAttr} data-card-value="${value}"
         style="--card-color:${def.color};--card-accent:${def.accent};--card-bg:${def.bg};"
         title="[${def.value}] ${escHtml(def.nameTh)} (${escHtml(def.name)}) — ${escHtml(def.shortRule)}">
      <div class="php-card-art-layer">
        <img class="php-card-art" src="${imgUrl}" alt="${escHtml(def.nameTh)} (${escHtml(def.name)})"
             decoding="async" draggable="false" onerror="window.__phpCardFallback(this, ${value})" />
      </div>

      <div class="php-card-top-scrim"></div>
      <div class="php-card-bottom-scrim"></div>

      <!-- Top-left big stroked comic number badge -->
      <div class="php-card-num" aria-label="แต้ม ${def.value}">${def.value}</div>

      <!-- Top-right quantity chip (optional, e.g. manual / reference) -->
      ${showQty ? `<div class="php-card-qty">×${qtyVal} ใบ</div>` : ''}

      <!-- Name banner -->
      <div class="php-card-banner">
        <div class="php-card-name-th">${escHtml(def.nameTh)}</div>
        <div class="php-card-name-en">${escHtml(def.name)}</div>
      </div>

      <!-- Bottom Thai effect & funny quip -->
      <div class="php-card-footer">
        <div class="php-card-rule">${escHtml(def.shortRule)}</div>
        ${showQuip ? `<div class="php-card-quip">${escHtml(def.quip)}</div>` : ''}
      </div>

      <!-- Small mirrored bottom-right corner number -->
      <div class="php-card-num-mirror" aria-hidden="true">${def.value}</div>

      ${playRibbon ? `<div class="php-card-play-ribbon">${escHtml(playRibbon)}</div>` : ''}
      ${deckLabel ? `<span class="php-card-deck-tag">${escHtml(deckLabel)}</span>` : ''}
    </div>
  `;
}

/**
 * Compact played-card chip for the face-up row in front of each seat on the UNO table.
 */
export function renderCardMini(value, extraClass = '') {
  const def = CARDS[value];
  if (!def) return '';
  return `
    <button type="button" class="php-mini-card ${extraClass}" data-inspect-card="${value}"
            style="--card-color:${def.color};--card-accent:${def.accent};"
            title="[${def.value}] ${escHtml(def.nameTh)} (${escHtml(def.name)}): ${escHtml(def.shortRule)}">
      <div class="php-mini-art-wrap">
        <img class="php-mini-art" src="${getCardArtUrl(value)}" alt="${escHtml(def.nameTh)}"
             draggable="false" onerror="window.__phpCardFallback(this, ${value})" />
      </div>
      <span class="php-mini-num">${def.value}</span>
      <span class="php-mini-name">${escHtml(def.nameTh)}</span>
    </button>
  `;
}

/**
 * Render an avatar badge using the real generated card art (cropped nicely to pet face!).
 */
export function renderPetAvatar(avatarId, sizeClass = '') {
  const map = {
    cat:   { v: 10, bg: '#FEF3C7', label: 'ราชาแมว' },
    bunny: { v: 3,  bg: '#FFE4E6', label: 'กระต่ายบวก' },
    snake: { v: 5,  bg: '#D1FAE5', label: 'งูจอมเวท' },
    turtle:{ v: 4,  bg: '#E0F2FE', label: 'เต่าเกราะ' },
    crab:  { v: 8,  bg: '#FFEDD5', label: 'ปูยึดบ้าน' },
    dog:   { v: 6,  bg: '#FEF9C3', label: 'หมาขุดหลุม' },
    fish:  { v: 1,  bg: '#FCE7F3', label: 'ปลาตาทิพย์' },
    robo:  { v: 0,  bg: '#E2E8F0', label: 'หุ่นดูดฝุ่น' },
    raccoon:{ v: 9, bg: '#FEE2E2', label: 'แรคคูนปลอม' },
    mouse: { v: 2,  bg: '#CCFBF1', label: 'หนูสายลับ' }
  };
  const item = map[avatarId] || map.cat;
  return `
    <span class="php-pet-avatar ${sizeClass}" style="background:${item.bg};" title="${escHtml(item.label)}">
      <img src="${getCardArtUrl(item.v)}" alt="${escHtml(item.label)}" draggable="false"
           onerror="window.__phpCardFallback(this, ${item.v})" />
    </span>
  `;
}

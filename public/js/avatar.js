// Customizable Cartoon Avatar System for Power Hungry Pets
// Completely distinct from card art! Players customize:
// Head/Species + Hat/Hair + Face/Expression + Outfit + Background Color.
// Encoded as compact string: "av:h0-t1-f2-o3-b4" (works over JSON/SSE with zero schema changes!)

export const AVATAR_HEADS = [
  { id: 0, label: 'คนกวนๆ',    skin: '#FDBA74', shade: '#FB923C', ears: 'human' },
  { id: 1, label: 'หมีนุ่ม',    skin: '#D6A276', shade: '#B07B4F', ears: 'bear' },
  { id: 2, label: 'เอเลี่ยน',   skin: '#86EFAC', shade: '#4ADE80', ears: 'antenna' },
  { id: 3, label: 'หุ่นยนต์',   skin: '#CBD5E1', shade: '#94A3B8', ears: 'robot' },
  { id: 4, label: 'ปีศาจจิ๋ว',  skin: '#FCA5A5', shade: '#F87171', ears: 'horns' },
  { id: 5, label: 'ชิบะซ่า',    skin: '#FDE68A', shade: '#F59E0B', ears: 'shiba' }
];

export const AVATAR_HATS = [
  { id: 0, label: 'ผมตั้งซ่า' },
  { id: 1, label: 'มงกุฎจิ๋ว' },
  { id: 2, label: 'หมวกแก๊ป' },
  { id: 3, label: 'หมวกพ่อมด' },
  { id: 4, label: 'หูฟังเกม' },
  { id: 5, label: 'หมวกเชฟ' },
  { id: 6, label: 'โบว์น่ารัก' }
];

export const AVATAR_FACES = [
  { id: 0, label: 'ยิ้มกวน' },
  { id: 1, label: 'แว่นดำเท่' },
  { id: 2, label: 'ตาโตตกใจ' },
  { id: 3, label: 'ขยิบตา' },
  { id: 4, label: 'ตาวิบวับ' },
  { id: 5, label: 'หน้านิ่ง' }
];

export const AVATAR_OUTFITS = [
  { id: 0, label: 'ฮู้ดดี้แดง',    c1: '#EF4444', c2: '#991B1B', style: 'hoodie' },
  { id: 1, label: 'สูทเนกไท',      c1: '#1E293B', c2: '#FACC15', style: 'suit' },
  { id: 2, label: 'เสื้อลายทาง',   c1: '#2563EB', c2: '#FFFFFF', style: 'stripe' },
  { id: 3, label: 'ผ้าคลุมฮีโร่',  c1: '#7C3AED', c2: '#FDE047', style: 'hero' },
  { id: 4, label: 'ชุดอวกาศ',      c1: '#E2E8F0', c2: '#0EA5E9', style: 'space' },
  { id: 5, label: 'แจ็กเก็ตเขียว', c1: '#059669', c2: '#FEF08A', style: 'jacket' }
];

export const AVATAR_BGS = [
  { id: 0, label: 'แดงปะการัง',  bg: '#FCA5A5', dark: '#DC2626' },
  { id: 1, label: 'ฟ้าสดใส',     bg: '#7DD3FC', dark: '#0284C7' },
  { id: 2, label: 'ม่วงพาสเทล',  bg: '#C4B5FD', dark: '#7C3AED' },
  { id: 3, label: 'เขียวมิ้นต์', bg: '#6EE7B7', dark: '#059669' },
  { id: 4, label: 'ส้มพีช',      bg: '#FDBA74', dark: '#EA580C' },
  { id: 5, label: 'ชมพูบับเบิล', bg: '#F9A8D4', dark: '#DB2777' },
  { id: 6, label: 'เหลืองเลมอน', bg: '#FDE047', dark: '#CA8A04' },
  { id: 7, label: 'ครามเท่ๆ',    bg: '#A5B4FC', dark: '#4F46E5' },
  { id: 8, label: 'เทอร์ควอยซ์', bg: '#5EEAD4', dark: '#0D9488' },
  { id: 9, label: 'โรสโกลด์',    bg: '#FDA4AF', dark: '#E11D48' }
];

// Map legacy string IDs ('cat', 'bunny', etc.) to distinct custom presets
const LEGACY_MAP = {
  cat:     { h: 0, t: 1, f: 0, o: 1, b: 6 },
  bunny:   { h: 1, t: 2, f: 3, o: 0, b: 0 },
  snake:   { h: 2, t: 3, f: 1, o: 3, b: 3 },
  turtle:  { h: 3, t: 4, f: 5, o: 4, b: 1 },
  crab:    { h: 4, t: 0, f: 2, o: 5, b: 4 },
  dog:     { h: 5, t: 5, f: 4, o: 2, b: 2 },
  fish:    { h: 0, t: 6, f: 4, o: 3, b: 5 },
  robo:    { h: 3, t: 4, f: 1, o: 4, b: 7 }
};

function clampIdx(n, len) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return ((Math.floor(v) % len) + len) % len;
}

export function parseAvatar(raw) {
  if (raw && typeof raw === 'object') {
    return {
      h: clampIdx(raw.h, AVATAR_HEADS.length),
      t: clampIdx(raw.t, AVATAR_HATS.length),
      f: clampIdx(raw.f, AVATAR_FACES.length),
      o: clampIdx(raw.o, AVATAR_OUTFITS.length),
      b: clampIdx(raw.b, AVATAR_BGS.length)
    };
  }
  const str = String(raw || '');
  const m = str.match(/^av:h(\d+)-t(\d+)-f(\d+)-o(\d+)-b(\d+)$/);
  if (m) {
    return {
      h: clampIdx(m[1], AVATAR_HEADS.length),
      t: clampIdx(m[2], AVATAR_HATS.length),
      f: clampIdx(m[3], AVATAR_FACES.length),
      o: clampIdx(m[4], AVATAR_OUTFITS.length),
      b: clampIdx(m[5], AVATAR_BGS.length)
    };
  }
  if (LEGACY_MAP[str]) return { ...LEGACY_MAP[str] };
  return { h: 0, t: 2, f: 0, o: 0, b: 1 };
}

export function encodeAvatar(cfg) {
  const c = parseAvatar(cfg);
  return `av:h${c.h}-t${c.t}-f${c.f}-o${c.o}-b${c.b}`;
}

export function randomAvatar(preferredBgIndex = null) {
  const pick = arr => Math.floor(Math.random() * arr.length);
  return encodeAvatar({
    h: pick(AVATAR_HEADS),
    t: pick(AVATAR_HATS),
    f: pick(AVATAR_FACES),
    o: pick(AVATAR_OUTFITS),
    b: preferredBgIndex !== null ? clampIdx(preferredBgIndex, AVATAR_BGS.length) : pick(AVATAR_BGS)
  });
}

export function getAvatarBgInfo(raw) {
  const c = parseAvatar(raw);
  return AVATAR_BGS[c.b] || AVATAR_BGS[0];
}

function renderEars(head) {
  const k = '#18120F';
  if (head.ears === 'bear') {
    return `
      <circle cx="30" cy="36" r="12" fill="${head.skin}" stroke="${k}" stroke-width="4"/>
      <circle cx="30" cy="36" r="6" fill="${head.shade}"/>
      <circle cx="90" cy="36" r="12" fill="${head.skin}" stroke="${k}" stroke-width="4"/>
      <circle cx="90" cy="36" r="6" fill="${head.shade}"/>
    `;
  }
  if (head.ears === 'antenna') {
    return `
      <line x1="42" y1="30" x2="32" y2="12" stroke="${k}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="31" cy="11" r="6" fill="#FDE047" stroke="${k}" stroke-width="3.5"/>
      <line x1="78" y1="30" x2="88" y2="12" stroke="${k}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="89" cy="11" r="6" fill="#FDE047" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  if (head.ears === 'robot') {
    return `
      <rect x="17" y="48" width="10" height="22" rx="4" fill="#64748B" stroke="${k}" stroke-width="3.5"/>
      <rect x="93" y="48" width="10" height="22" rx="4" fill="#64748B" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  if (head.ears === 'horns') {
    return `
      <path d="M34,38 Q22,18 36,12 Q42,24 44,32 Z" fill="#991B1B" stroke="${k}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M86,38 Q98,18 84,12 Q78,24 76,32 Z" fill="#991B1B" stroke="${k}" stroke-width="3.5" stroke-linejoin="round"/>
    `;
  }
  if (head.ears === 'shiba') {
    return `
      <polygon points="26,44 28,16 48,32" fill="${head.skin}" stroke="${k}" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="94,44 92,16 72,32" fill="${head.skin}" stroke="${k}" stroke-width="4" stroke-linejoin="round"/>
    `;
  }
  // human ears
  return `
    <circle cx="24" cy="58" r="8" fill="${head.skin}" stroke="${k}" stroke-width="3.5"/>
    <circle cx="96" cy="58" r="8" fill="${head.skin}" stroke="${k}" stroke-width="3.5"/>
  `;
}

function renderOutfit(outfit) {
  const k = '#18120F';
  const baseBody = `<path d="M18,120 C20,88 38,80 60,80 C82,80 100,88 102,120 Z" fill="${outfit.c1}" stroke="${k}" stroke-width="4.5" stroke-linejoin="round"/>`;
  if (outfit.style === 'suit') {
    return `
      ${baseBody}
      <polygon points="48,81 60,104 72,81" fill="#FFFFFF" stroke="${k}" stroke-width="3"/>
      <polygon points="56,86 64,86 62,112 60,117 58,112" fill="${outfit.c2}" stroke="${k}" stroke-width="2.5"/>
    `;
  }
  if (outfit.style === 'stripe') {
    return `
      ${baseBody}
      <path d="M27,96 L93,96 M22,107 L98,107" stroke="${outfit.c2}" stroke-width="5" opacity="0.9"/>
    `;
  }
  if (outfit.style === 'hero') {
    return `
      <path d="M10,120 L24,84 L96,84 L110,120 Z" fill="#DC2626" stroke="${k}" stroke-width="4"/>
      ${baseBody}
      <polygon points="60,88 64,97 74,97 66,103 69,112 60,106 51,112 54,103 46,97 56,97" fill="${outfit.c2}" stroke="${k}" stroke-width="2.5"/>
    `;
  }
  if (outfit.style === 'space') {
    return `
      ${baseBody}
      <rect x="44" y="92" width="32" height="18" rx="5" fill="${outfit.c2}" stroke="${k}" stroke-width="3"/>
      <circle cx="52" cy="101" r="3" fill="#FEF08A"/>
      <circle cx="62" cy="101" r="3" fill="#EF4444"/>
    `;
  }
  if (outfit.style === 'jacket') {
    return `
      ${baseBody}
      <line x1="60" y1="81" x2="60" y2="120" stroke="${outfit.c2}" stroke-width="4"/>
      <path d="M44,82 L55,96 L48,100" fill="none" stroke="${k}" stroke-width="3"/>
      <path d="M76,82 L65,96 L72,100" fill="none" stroke="${k}" stroke-width="3"/>
    `;
  }
  // hoodie
  return `
    ${baseBody}
    <path d="M45,82 Q60,94 75,82" fill="none" stroke="${outfit.c2}" stroke-width="4" stroke-linecap="round"/>
    <line x1="52" y1="88" x2="52" y2="105" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>
    <line x1="68" y1="88" x2="68" y2="105" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>
  `;
}

function renderFace(faceId) {
  const k = '#18120F';
  if (faceId === 1) {
    // Cool sunglasses
    return `
      <rect x="33" y="48" width="24" height="15" rx="4" fill="#0F172A" stroke="${k}" stroke-width="3.5"/>
      <rect x="63" y="48" width="24" height="15" rx="4" fill="#0F172A" stroke="${k}" stroke-width="3.5"/>
      <line x1="57" y1="54" x2="63" y2="54" stroke="${k}" stroke-width="3.5"/>
      <line x1="38" y1="52" x2="46" y2="52" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
      <line x1="68" y1="52" x2="76" y2="52" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
      <path d="M48,72 Q60,80 73,70" fill="none" stroke="${k}" stroke-width="3.8" stroke-linecap="round"/>
    `;
  }
  if (faceId === 2) {
    // Shocked bug eyes
    return `
      <circle cx="46" cy="54" r="9.5" fill="#FFF" stroke="${k}" stroke-width="3.5"/>
      <circle cx="74" cy="54" r="9.5" fill="#FFF" stroke="${k}" stroke-width="3.5"/>
      <circle cx="47" cy="54" r="3.5" fill="${k}"/>
      <circle cx="73" cy="54" r="3.5" fill="${k}"/>
      <ellipse cx="60" cy="73" rx="7" ry="8" fill="#991B1B" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  if (faceId === 3) {
    // Cheeky wink
    return `
      <circle cx="46" cy="54" r="6" fill="${k}"/>
      <circle cx="44" cy="52" r="2" fill="#FFF"/>
      <path d="M67,55 Q74,48 81,55" fill="none" stroke="${k}" stroke-width="4" stroke-linecap="round"/>
      <path d="M46,70 Q60,82 74,70 Z" fill="#FFF" stroke="${k}" stroke-width="3.5" stroke-linejoin="round"/>
    `;
  }
  if (faceId === 4) {
    // Starry sparkling eyes
    return `
      <circle cx="46" cy="54" r="8" fill="#18120F"/>
      <circle cx="74" cy="54" r="8" fill="#18120F"/>
      <circle cx="43" cy="51" r="3" fill="#FFF"/>
      <circle cx="49" cy="57" r="1.6" fill="#FDE047"/>
      <circle cx="71" cy="51" r="3" fill="#FFF"/>
      <circle cx="77" cy="57" r="1.6" fill="#FDE047"/>
      <circle cx="36" cy="64" r="4.5" fill="#FB7185" opacity="0.65"/>
      <circle cx="84" cy="64" r="4.5" fill="#FB7185" opacity="0.65"/>
      <path d="M51,71 Q60,79 69,71" fill="none" stroke="${k}" stroke-width="3.8" stroke-linecap="round"/>
    `;
  }
  if (faceId === 5) {
    // Deadpan serious
    return `
      <line x1="38" y1="53" x2="53" y2="53" stroke="${k}" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="67" y1="53" x2="82" y2="53" stroke="${k}" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="46" cy="57" r="3.5" fill="${k}"/>
      <circle cx="74" cy="57" r="3.5" fill="${k}"/>
      <line x1="49" y1="73" x2="71" y2="73" stroke="${k}" stroke-width="4" stroke-linecap="round"/>
    `;
  }
  // 0: Goofy grin
  return `
    <circle cx="46" cy="54" r="7.5" fill="#FFF" stroke="${k}" stroke-width="3"/>
    <circle cx="74" cy="54" r="7.5" fill="#FFF" stroke="${k}" stroke-width="3"/>
    <circle cx="47" cy="54" r="3.8" fill="${k}"/>
    <circle cx="75" cy="54" r="3.8" fill="${k}"/>
    <path d="M44,69 Q60,83 76,69" fill="none" stroke="${k}" stroke-width="4" stroke-linecap="round"/>
  `;
}

function renderHat(hatId) {
  const k = '#18120F';
  if (hatId === 1) {
    // Mini Crown
    return `
      <path d="M38,31 L34,11 L50,22 L60,7 L70,22 L86,11 L82,31 Z" fill="#FACC15" stroke="${k}" stroke-width="3.8" stroke-linejoin="round"/>
      <circle cx="60" cy="23" r="3.5" fill="#EF4444"/>
    `;
  }
  if (hatId === 2) {
    // Street Cap
    return `
      <path d="M30,36 C32,16 88,16 90,36 Z" fill="#EF4444" stroke="${k}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M26,36 L102,36 C102,42 86,43 60,41 C38,40 26,40 26,36 Z" fill="#B91C1C" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  if (hatId === 3) {
    // Wizard Hat
    return `
      <ellipse cx="60" cy="34" rx="40" ry="9" fill="#7C3AED" stroke="${k}" stroke-width="3.8"/>
      <path d="M36,33 L62,4 L84,33 Z" fill="#8B5CF6" stroke="${k}" stroke-width="3.8" stroke-linejoin="round"/>
      <circle cx="60" cy="20" r="3.5" fill="#FDE047"/>
    `;
  }
  if (hatId === 4) {
    // Gamer Headphones
    return `
      <path d="M22,56 C22,16 98,16 98,56" fill="none" stroke="#0F172A" stroke-width="7" stroke-linecap="round"/>
      <rect x="14" y="45" width="12" height="24" rx="5" fill="#38BDF8" stroke="${k}" stroke-width="3.5"/>
      <rect x="94" y="45" width="12" height="24" rx="5" fill="#38BDF8" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  if (hatId === 5) {
    // Chef Hat
    return `
      <circle cx="44" cy="20" r="12" fill="#FFF" stroke="${k}" stroke-width="3.5"/>
      <circle cx="60" cy="15" r="14" fill="#FFF" stroke="${k}" stroke-width="3.5"/>
      <circle cx="76" cy="20" r="12" fill="#FFF" stroke="${k}" stroke-width="3.5"/>
      <rect x="36" y="24" width="48" height="12" rx="3" fill="#FFF" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  if (hatId === 6) {
    // Cute Bow
    return `
      <path d="M60,26 L40,15 L44,33 Z M60,26 L80,15 L76,33 Z" fill="#EC4899" stroke="${k}" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="60" cy="25" r="6" fill="#F472B6" stroke="${k}" stroke-width="3.5"/>
    `;
  }
  // 0: Spiky cartoon hair
  return `
    <path d="M32,39 L36,20 L48,30 L60,14 L72,30 L84,20 L88,39 Q60,31 32,39 Z" fill="#292524" stroke="${k}" stroke-width="3.5" stroke-linejoin="round"/>
  `;
}

/**
 * Return standalone inline SVG string for any encoded or legacy avatar.
 */
export function renderAvatarSVGMarkup(raw) {
  const c = parseAvatar(raw);
  const head = AVATAR_HEADS[c.h];
  const outfit = AVATAR_OUTFITS[c.o];
  const bgInfo = AVATAR_BGS[c.b];

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="custom-avatar-svg" aria-hidden="true">
      <rect width="120" height="120" fill="${bgInfo.bg}"/>
      <circle cx="60" cy="60" r="54" fill="#FFFFFF" opacity="0.22"/>
      ${renderOutfit(outfit)}
      ${renderEars(head)}
      <rect x="27" y="29" width="66" height="58" rx="28" fill="${head.skin}" stroke="#18120F" stroke-width="4.5"/>
      ${head.ears === 'shiba' ? '<ellipse cx="60" cy="67" rx="18" ry="13" fill="#FFFBEB"/>' : ''}
      ${renderFace(c.f)}
      ${renderHat(c.t)}
    </svg>
  `;
}

/**
 * Render wrapped avatar badge matching existing sizeClass ('xs', 'sm', 'md', 'lg').
 */
export function renderCustomAvatar(raw, sizeClass = '') {
  const bgInfo = getAvatarBgInfo(raw);
  return `<span class="php-pet-avatar custom-av-wrap ${sizeClass}" style="background:${bgInfo.bg};border-color:${bgInfo.dark};">${renderAvatarSVGMarkup(raw)}</span>`;
}

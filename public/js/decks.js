// Official Power Hungry Pets (2024 Exploding Kittens x Love Letter) card catalog
// Exact 21-card distribution & rules from EK_Power-Hunger-Pets_Instructions_2024.pdf
// Enhanced with hilarious Thai card names, flavor quips, and quirky comic SVG art!

export const CARDS = {
  10: {
    value: 10,
    name: 'King Cat',
    nameTh: 'ราชาแมวคลั่งอำนาจ',
    quip: '“ข้าคือเจ้าของบ้าน! แตะต้องข้า = ตกรอบ!”',
    defaultQty: 1,
    color: '#D97706',
    bg: '#FEF3C7',
    accent: '#92400E',
    badge: 'สูงสุดแต่ห้ามทิ้ง!',
    shortRule: 'หากวางไพ่ใบนี้หงายหน้าตัวเองไม่ว่าด้วยเหตุใด คุณจะตกรอบทันที!',
    fullRule: 'You are immediately eliminated if you put this card face up in front of you for any reason.',
    needsTarget: false,
    icon: 'king-cat'
  },
  9: {
    value: 9,
    name: 'Not A Pet!',
    nameTh: 'เอ๊ะ! นี่ไม่ใช่สัตว์เลี้ยง!',
    quip: '“เหมียวครับ... (ผมไม่ใช่แมวจริงๆ นะ)”',
    defaultQty: 1,
    color: '#DC2626',
    bg: '#FEE2E2',
    accent: '#991B1B',
    badge: 'ปล้นราชาแมว',
    shortRule: 'ใครถือราชาแมว (10) อยู่ ต้องสลับไพ่ในมือกับคุณทันที! (ไม่มีคนถือ = ไม่มีผล)',
    fullRule: 'Any player with the King Cat in their hand must swap the card in their hand (the King Cat) with the card in your hand. Does nothing if no one holds King Cat or if you hold it.',
    needsTarget: false,
    icon: 'not-a-pet'
  },
  8: {
    value: 8,
    name: 'Hermit Home Swap',
    nameTh: 'ปูเสฉวนยึดบ้าน',
    quip: '“บ้านนายสวยดี ขอสลับหน่อยนะ!”',
    defaultQty: 1,
    color: '#EA580C',
    bg: '#FFEDD5',
    accent: '#9A3412',
    badge: 'บังคับสลับมือ',
    shortRule: 'เลือกผู้เล่นที่ยังไม่ตกรอบ 1 คน บังคับสลับไพ่ในมือกับคุณทันที',
    fullRule: 'Pick a non-eliminated player and force them to trade the card in their hand with the card in your hand.',
    needsTarget: true,
    allowSelf: false,
    icon: 'hermit-swap'
  },
  7: {
    value: 7,
    name: 'Jittery Juggler',
    nameTh: 'แมวคาเฟอีนโยนไพ่',
    quip: '“อ๊าากก! กาแฟ 5 แก้ว โยนไพ่ทั้งโต๊ะเลยละกัน!”',
    defaultQty: 1,
    color: '#7C3AED',
    bg: '#EDE9FE',
    accent: '#5B21B6',
    badge: 'สับใหม่ทั้งโต๊ะ',
    shortRule: 'ทุกคนที่รอดและไม่ติดโล่ คืนไพ่เข้ากองจั่ว สับใหม่ แล้วแจกใหม่คนละ 1 ใบ',
    fullRule: 'All non-eliminated players (including you) put their card into the Draw Pile. Shuffle the Draw Pile, and deal all non-eliminated players a new card. Shielded players keep their card.',
    needsTarget: false,
    icon: 'jittery-juggler'
  },
  6: {
    value: 6,
    name: 'Doggy Grave Digger',
    nameTh: 'หมาขุดหลุมความลับ',
    quip: '“โฮ่ง! ขุดเจออะไรใต้โต๊ะไม่รู้ ขอแอบดูก่อน!”',
    defaultQty: 1,
    color: '#A16207',
    bg: '#FEF9C3',
    accent: '#713F12',
    badge: 'แอบสลับไพ่หลุมลับ',
    shortRule: 'แอบดูไพ่คว่ำที่พักไว้ตอนต้นรอบ และเลือกได้ว่าจะสลับกับไพ่ในมือหรือไม่',
    fullRule: 'Secretly look at the face down card set aside at the beginning of the round. You may choose to swap it with the card in your hand.',
    needsTarget: false,
    icon: 'doggy-digger'
  },
  5: {
    value: 5,
    name: 'Snake Sorcerer',
    nameTh: 'งูจอมเวทสายเสกทิ้ง',
    quip: '“ฟ่ออ~ จงทิ้งไพ่ในมือซะ! (ถ้าทิ้ง 10 ก็บาย~)”',
    defaultQty: 2,
    color: '#059669',
    bg: '#D1FAE5',
    accent: '#065F46',
    badge: 'บังคับทิ้ง + จั่วใหม่',
    shortRule: 'เลือกผู้เล่น 1 คน บังคับทิ้งไพ่ในมือ (ไม่เกิดเอฟเฟกต์) แล้วจั่วใหม่ (ทิ้ง 10 ตกรอบ!)',
    fullRule: 'Pick a non-eliminated player and force them to play their hand face up without its action, then immediately draw a new card. If they discard King Cat, they are eliminated. If Draw Pile is empty, they draw the face-down set-aside card.',
    needsTarget: true,
    allowSelf: false,
    icon: 'snake-sorcerer'
  },
  4: {
    value: 4,
    name: 'Shell Shield',
    nameTh: 'เต่ากระดองกันกระสุน',
    quip: '“หดหัวเข้ากระดองแป๊บ ห้ามใครมายุ่งนะ!”',
    defaultQty: 2,
    color: '#0284C7',
    bg: '#E0F2FE',
    accent: '#075985',
    badge: 'เกราะกันแกล้ง 1 รอบ',
    shortRule: 'กางโล่ป้องกันไพ่ในมือจนถึงเทิร์นถัดไป (กันเอฟเฟกต์ 1, 3, 5, 7, 8, 9)',
    fullRule: 'After playing this card, shield the card in your hand. No one can take it, look at it, or force you into any action until your next turn.',
    needsTarget: false,
    icon: 'shell-shield'
  },
  3: {
    value: 3,
    name: 'Battle Bunny',
    nameTh: 'กระต่ายกล้ามสายบวก',
    quip: '“อย่ามองว่าน่ารัก! มางัดเลขไพ่กันตัวๆ เลย!”',
    defaultQty: 3,
    color: '#E11D48',
    bg: '#FFE4E6',
    accent: '#9F1239',
    badge: 'ดวลแต้มคัดออก',
    shortRule: 'เลือกผู้เล่น 1 คน แอบเทียบเลขไพ่กัน ใครแต้มน้อยกว่าตกรอบทันที! (เท่ากันรอดคู่)',
    fullRule: 'Pick a non-eliminated player, secretly compare your hand with theirs. The player with the lower card is eliminated. If tied, nothing happens.',
    needsTarget: true,
    allowSelf: false,
    icon: 'battle-bunny'
  },
  2: {
    value: 2,
    name: 'Mouse Trapper',
    nameTh: 'หนูสายลับแอบส่องกอง',
    quip: '“จี๊ดๆ แอบดูใบบนสุดแล้วซุกไว้ตรงไหนดีน้า~”',
    defaultQty: 3,
    color: '#0D9488',
    bg: '#CCFBF1',
    accent: '#115E59',
    badge: 'ส่อง + ยัดกลับกอง',
    shortRule: 'แอบดูไพ่ใบบนสุดของกองจั่ว แล้วเสียบกลับตำแหน่งไหนก็ได้ในกองอย่างลับๆ',
    fullRule: 'Draw the top card from the Draw Pile and look at it. Put it back into the Draw Pile anywhere you like in secret without changing the order of other cards.',
    needsTarget: false,
    icon: 'mouse-trapper'
  },
  1: {
    value: 1,
    name: 'Crystal Bowl',
    nameTh: 'ปลาทองอ่างคริสตัล',
    quip: '“บุ๋งๆ... ข้าเห็นเลขในมือเจ้าแล้ว! (มั้ง)”',
    defaultQty: 5,
    color: '#DB2777',
    bg: '#FCE7F3',
    accent: '#9D174D',
    badge: 'ทายเลขสไนเปอร์',
    shortRule: 'เลือกผู้เล่น 1 คน แล้วทายเลขไพ่ในมือ (ห้ามทาย 1) ถ้าทายถูกอีกฝ่ายตกรอบ!',
    fullRule: 'Pick a non-eliminated player and guess the number of their card (other than 1). If correct, they are eliminated.',
    needsTarget: true,
    allowSelf: false,
    icon: 'crystal-bowl'
  },
  0: {
    value: 0,
    name: 'Royal Robovac',
    nameTh: 'หุ่นดูดฝุ่นโค่นราชา',
    quip: '“บี๊บ! ตรวจพบราชาแมว กำลังพุ่งชนบัลลังก์!”',
    defaultQty: 1,
    color: '#475569',
    bg: '#F1F5F9',
    accent: '#1E293B',
    badge: 'โค่น 10 ชนะทันที!',
    shortRule: 'หากถือจบตาและมีคนอื่นถือราชาแมว (10) อยู่ คุณชนะรอบทันที! (ถ้าไม่มี 10 จะแพ้)',
    fullRule: 'If this card is in your hand at the end of the round and the King Cat (10) is in someone else\'s hand, this card wins regardless of what any other player has. It loses if King Cat is not in anyone\'s hand.',
    needsTarget: false,
    icon: 'royal-robovac'
  }
};

export const CARD_VALUES_DESC = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

export const FUNNY_NICKNAMES = [
  'แมวส้มจอมปั่น',
  'กระต่ายถือแครอท',
  'หุ่นดูดฝุ่นติดมีด',
  'ปลาทองตาทิพย์',
  'ปูเสฉวนยึดห้อง',
  'งูเขียวใส่หมวกเวท',
  'เต่าหดหัวหนีเพื่อน',
  'หมาขุดหลุมหลังบ้าน',
  'หนูสายลับกินชีส',
  'ราชาแมวขี้โมโห',
  'พี่แมวไม่ยอมแพ้',
  'เจ้าตูบสายบลัฟ'
];

export const AVATARS = [
  { id: 'cat', label: 'ราชาแมว', emoji: '🐱', color: '#FEF3C7', cardValue: 10 },
  { id: 'bunny', label: 'กระต่ายบวก', emoji: '🐰', color: '#FFE4E6', cardValue: 3 },
  { id: 'snake', label: 'งูจอมเวท', emoji: '🐍', color: '#D1FAE5', cardValue: 5 },
  { id: 'turtle', label: 'เต่าเกราะ', emoji: '🐢', color: '#E0F2FE', cardValue: 4 },
  { id: 'crab', label: 'ปูยึดบ้าน', emoji: '🦀', color: '#FFEDD5', cardValue: 8 },
  { id: 'dog', label: 'หมาขุดหลุม', emoji: '🐶', color: '#FEF9C3', cardValue: 6 },
  { id: 'fish', label: 'ปลาตาทิพย์', emoji: '🐠', color: '#FCE7F3', cardValue: 1 },
  { id: 'robo', label: 'หุ่นดูดฝุ่น', emoji: '🤖', color: '#E2E8F0', cardValue: 0 }
];

export function renderAvatarSVG(avatarId, sizeClass = '') {
  const av = AVATARS.find(a => a.id === avatarId) || AVATARS[0];
  return `<span class="avatar-svg-wrap ${sizeClass}" style="background:${av.color};" title="${av.label}">${renderCardArtSVG(av.cardValue, 'avatar-mini-svg')}</span>`;
}

export const BUILTIN_DECKS = [
  {
    id: 'classic-2024',
    name: 'Power Hungry Pets (Classic 2024)',
    shortName: 'Classic 21',
    tag: 'มาตรฐาน PDF',
    description: 'กองไพ่แท้ 21 ใบตามคู่มือ 2024 สมดุลครบทุกกลยุทธ์ ซ้อนได้สูงสุด 5 กอง',
    backColor: '#D9231E',
    backAccent: '#FFC600',
    counts: { 10: 1, 9: 1, 8: 1, 7: 1, 6: 1, 5: 2, 4: 2, 3: 3, 2: 3, 1: 5, 0: 1 }
  },
  {
    id: 'royal-chaos',
    name: 'Royal Chaos Pack',
    shortName: 'Chaos 21',
    tag: 'สายหักหลัง',
    description: 'เพิ่มไพ่สลับมือและสับโต๊ะ (7, 8, 9, 5) เพื่อความโกลาหลระดับสูงสุดในห้องใหญ่',
    backColor: '#7C3AED',
    backAccent: '#FDE047',
    counts: { 10: 1, 9: 2, 8: 2, 7: 2, 6: 2, 5: 3, 4: 2, 3: 2, 2: 2, 1: 2, 0: 1 }
  },
  {
    id: 'assassin-blitz',
    name: 'Assassin Blitz Pack',
    shortName: 'Blitz 21',
    tag: 'สายคัดออกไว',
    description: 'เน้นปลาทองอ่างคริสตัล (1) และกระต่ายสายบวก (3) พร้อมเต่าเกราะ (4) ดวลเดือดทุกเทิร์น',
    backColor: '#E11D48',
    backAccent: '#FFF1F2',
    counts: { 10: 1, 9: 1, 8: 1, 7: 0, 6: 1, 5: 2, 4: 3, 3: 5, 2: 1, 1: 6, 0: 0 }
  },
  {
    id: 'robovac-uprising',
    name: 'Robovac Uprising Pack',
    shortName: 'Robo 21',
    tag: 'สายพลิกล็อก',
    description: 'มีราชาแมว 2 ใบ และหุ่นดูดฝุ่น 2 ใบ พร้อมหนูสายลับจัดเรียงกองจั่วสุดปั่น',
    backColor: '#0F766E',
    backAccent: '#5EEAD4',
    counts: { 10: 2, 9: 1, 8: 1, 7: 1, 6: 2, 5: 2, 4: 2, 3: 2, 2: 4, 1: 2, 0: 2 }
  }
];

export const MAX_TOTAL_DECKS = 5;

export function getDeckCardCount(deck) {
  return Object.values(deck.counts || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

export function getMaxPlayersForDeckCount(totalDecks) {
  if (totalDecks <= 1) return 6;
  if (totalDecks === 2) return 10;
  if (totalDecks === 3) return 14;
  return 16;
}

export function getRecommendedTokens(playerCount) {
  if (playerCount <= 3) return 3;
  if (playerCount <= 6) return 2;
  return 2;
}

// Hilarious, quirky Exploding-Kittens-style comic SVG illustrations for all 11 cards (0-10)
export function renderCardArtSVG(value, extraClass = 'card-svg') {
  const c = CARDS[value];
  const color = c ? c.color : '#333';
  switch (Number(value)) {
    case 10: // King Cat — Smug chonky dictator cat with lopsided crown, angry brows, glowing aura & tiny fishbone!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <circle cx="60" cy="52" r="40" fill="#FDE68A" opacity="0.7"/>
        <path d="M18,22 L24,28 M102,22 L96,28 M60,4 L60,11" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
        <!-- Royal cape -->
        <path d="M22,88 Q60,64 98,88 Z" fill="#D9231E" stroke="#181615" stroke-width="3" stroke-linejoin="round"/>
        <!-- Chonky cat head & ears -->
        <path d="M28,46 L23,22 L44,33 Q60,28 76,33 L97,22 L92,46 Q99,74 60,82 Q21,74 28,46 Z" fill="#FFEDD5" stroke="#181615" stroke-width="3.2" stroke-linejoin="round"/>
        <!-- Tabby stripes -->
        <path d="M55,31 L55,39 M60,30 L60,40 M65,31 L65,39" stroke="#EA580C" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Lopsided oversized crown -->
        <g transform="rotate(-7 60 22)">
          <polygon points="35,30 40,10 53,22 60,7 67,22 80,10 85,30" fill="#FFC600" stroke="#181615" stroke-width="3" stroke-linejoin="round"/>
          <circle cx="60" cy="18" r="3.5" fill="#D9231E" stroke="#181615" stroke-width="1.8"/>
        </g>
        <!-- Smug googly angry eyes -->
        <circle cx="44" cy="52" r="7.5" fill="#FFF" stroke="#181615" stroke-width="2.6"/>
        <circle cx="76" cy="52" r="8.5" fill="#FFF" stroke="#181615" stroke-width="2.6"/>
        <circle cx="46" cy="53" r="2.8" fill="#181615"/>
        <circle cx="74" cy="51" r="3.4" fill="#181615"/>
        <path d="M35,42 L52,47 M86,42 L68,47" stroke="#181615" stroke-width="3.4" stroke-linecap="round"/>
        <!-- Smug mouth + tiny fang -->
        <polygon points="56,59 64,59 60,64" fill="#FB7185" stroke="#181615" stroke-width="2"/>
        <path d="M47,70 Q54,65 60,69 Q66,65 73,70" fill="none" stroke="#181615" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="65,68 69,68 67,74" fill="#FFF" stroke="#181615" stroke-width="1.8"/>
        <!-- Whiskers -->
        <path d="M12,56 L29,58 M12,65 L29,64 M108,56 L91,58 M108,65 L91,64" stroke="#181615" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;

    case 9: // Not A Pet! — A suspicious potato/guy wearing terrible taped-on cardboard cat ears sweating bullets!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Fake cardboard cat ears with tape -->
        <polygon points="32,30 26,8 48,22" fill="#D6A972" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
        <polygon points="88,30 94,8 72,22" fill="#D6A972" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M30,24 L42,20 M90,24 L78,20" stroke="#93C5FD" stroke-width="4.5" opacity="0.85"/>
        <!-- Headband -->
        <path d="M29,34 Q60,18 91,34" fill="none" stroke="#DC2626" stroke-width="4.5" stroke-linecap="round"/>
        <!-- Suspicious blocky toaster/potato imposter body -->
        <rect x="28" y="28" width="64" height="58" rx="16" fill="#FDE68A" stroke="#181615" stroke-width="3.2"/>
        <!-- Panic sweat drops -->
        <path d="M98,28 Q106,38 98,42 Q90,38 98,28 Z" fill="#38BDF8" stroke="#181615" stroke-width="2.2"/>
        <!-- Huge mismatched nervous googly eyes -->
        <circle cx="46" cy="50" r="9" fill="#FFF" stroke="#181615" stroke-width="2.8"/>
        <circle cx="74" cy="50" r="6.5" fill="#FFF" stroke="#181615" stroke-width="2.8"/>
        <circle cx="49" cy="50" r="2.5" fill="#181615"/>
        <circle cx="72" cy="51" r="2.2" fill="#181615"/>
        <!-- Fake drawn mustache & awkward smile -->
        <path d="M40,66 Q50,60 60,65 Q70,60 80,66" fill="none" stroke="#181615" stroke-width="4" stroke-linecap="round"/>
        <path d="M48,74 Q60,77 72,74" fill="none" stroke="#181615" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Speech bubble "เหมียว?" -->
        <rect x="76" y="4" width="40" height="19" rx="7" fill="#FFF" stroke="#181615" stroke-width="2.2"/>
        <text x="96" y="17" text-anchor="middle" font-size="10.5" font-weight="800" fill="#DC2626">เหมียว?</text>
      </svg>`;

    case 8: // Hermit Home Swap — Cheeky crab living inside a fancy boot/house waving claws & swap arrows!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Swap arrows above -->
        <path d="M22,16 L46,16 M40,10 L46,16 L40,22" fill="none" stroke="#EA580C" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M98,16 L74,16 M80,10 L74,16 L80,22" fill="none" stroke="#007294" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Quirky house-shell with roof & tiny window -->
        <path d="M36,68 C32,32 76,20 96,44 C106,56 98,78 76,80 L38,80 Z" fill="#FB923C" stroke="#181615" stroke-width="3.2" stroke-linejoin="round"/>
        <rect x="64" y="45" width="16" height="16" rx="3" fill="#FEF08A" stroke="#181615" stroke-width="2.4"/>
        <path d="M72,45 L72,61 M64,53 L80,53" stroke="#181615" stroke-width="2"/>
        <!-- Cheeky crab poking out -->
        <circle cx="38" cy="64" r="16" fill="#EF4444" stroke="#181615" stroke-width="3"/>
        <!-- Eye stalks -->
        <path d="M31,51 L26,38 M44,50 L46,37" stroke="#181615" stroke-width="3" stroke-linecap="round"/>
        <circle cx="25" cy="36" r="6" fill="#FFF" stroke="#181615" stroke-width="2.4"/>
        <circle cx="46" cy="35" r="6" fill="#FFF" stroke="#181615" stroke-width="2.4"/>
        <circle cx="26" cy="36" r="2.3" fill="#181615"/>
        <circle cx="45" cy="35" r="2.3" fill="#181615"/>
        <!-- Mischievous grin -->
        <path d="M30,66 Q38,74 47,66" fill="none" stroke="#181615" stroke-width="2.8" stroke-linecap="round"/>
        <!-- Snappy claw waving -->
        <path d="M22,66 L10,56 C4,50 14,44 19,52 L22,47 C26,52 24,62 22,66 Z" fill="#EF4444" stroke="#181615" stroke-width="2.6" stroke-linejoin="round"/>
        <!-- Tiny running legs -->
        <path d="M28,79 L20,88 M38,80 L35,89 M50,80 L54,89" stroke="#181615" stroke-width="3" stroke-linecap="round"/>
      </svg>`;

    case 7: // Jittery Juggler — Hyper caffeinated cat with spiral crazy eyes juggling cards, fish & coffee!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Juggling arc -->
        <path d="M18,40 Q60,2 102,40" fill="none" stroke="#7C3AED" stroke-width="2.5" stroke-dasharray="5 5"/>
        <!-- Flying card, fish & coffee cup -->
        <rect x="14" y="16" width="16" height="22" rx="3" transform="rotate(-20 22 27)" fill="#FFC600" stroke="#181615" stroke-width="2.4"/>
        <circle cx="60" cy="14" r="10" fill="#E11D48" stroke="#181615" stroke-width="2.5"/>
        <text x="60" y="18" text-anchor="middle" font-size="11" font-weight="900" fill="#FFF">★</text>
        <rect x="90" y="16" width="16" height="22" rx="3" transform="rotate(20 98 27)" fill="#38BDF8" stroke="#181615" stroke-width="2.4"/>
        <!-- Shaking motion lines -->
        <path d="M26,58 L18,54 M25,68 L17,70 M94,58 L102,54 M95,68 L103,70" stroke="#7C3AED" stroke-width="2.8" stroke-linecap="round"/>
        <!-- Wild jittery head -->
        <path d="M36,52 L32,32 L49,42 Q60,38 71,42 L88,32 L84,52 Q88,82 60,84 Q32,82 36,52 Z" fill="#DDD6FE" stroke="#181615" stroke-width="3.2"/>
        <!-- Crazy spiral / unequal eyes -->
        <circle cx="48" cy="56" r="8.5" fill="#FFF" stroke="#181615" stroke-width="2.6"/>
        <circle cx="72" cy="56" r="7" fill="#FFF" stroke="#181615" stroke-width="2.6"/>
        <circle cx="48" cy="56" r="4" fill="none" stroke="#181615" stroke-width="2"/>
        <circle cx="48" cy="56" r="1.5" fill="#181615"/>
        <circle cx="73" cy="55" r="2.6" fill="#181615"/>
        <!-- Screaming wavy mouth -->
        <path d="M47,72 Q53,66 60,72 Q67,78 73,71" fill="none" stroke="#181615" stroke-width="3" stroke-linecap="round"/>
      </svg>`;

    case 6: // Doggy Grave Digger — Derpy tongue-out dog with headlamp & shovel digging up a glowing secret card!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Dirt mound -->
        <path d="M12,78 Q60,60 108,78 L108,90 L12,90 Z" fill="#A16207" stroke="#181615" stroke-width="3"/>
        <!-- Secret card sticking out of dirt -->
        <rect x="80" y="48" width="22" height="28" rx="4" transform="rotate(14 91 62)" fill="#FFC600" stroke="#181615" stroke-width="2.6"/>
        <text x="90" y="66" text-anchor="middle" font-size="14" font-weight="900" fill="#181615" transform="rotate(14 91 62)">?</text>
        <!-- Shovel -->
        <path d="M68,26 L80,68" stroke="#78350F" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M74,64 L87,60 L86,78 L73,74 Z" fill="#94A3B8" stroke="#181615" stroke-width="2.4" stroke-linejoin="round"/>
        <!-- Floppy ears -->
        <ellipse cx="22" cy="52" rx="8" ry="18" transform="rotate(12 22 52)" fill="#92400E" stroke="#181615" stroke-width="2.8"/>
        <ellipse cx="68" cy="52" rx="8" ry="18" transform="rotate(-12 68 52)" fill="#92400E" stroke="#181615" stroke-width="2.8"/>
        <!-- Derpy dog face -->
        <rect x="24" y="28" width="42" height="44" rx="17" fill="#FDE68A" stroke="#181615" stroke-width="3.2"/>
        <!-- Mining headlamp -->
        <path d="M25,35 L65,35" stroke="#D9231E" stroke-width="4.5"/>
        <circle cx="45" cy="34" r="6" fill="#FEF08A" stroke="#181615" stroke-width="2.4"/>
        <!-- Derpy eyes looking opposite ways -->
        <circle cx="36" cy="48" r="5" fill="#FFF" stroke="#181615" stroke-width="2.2"/>
        <circle cx="54" cy="48" r="5" fill="#FFF" stroke="#181615" stroke-width="2.2"/>
        <circle cx="34" cy="48" r="2.2" fill="#181615"/>
        <circle cx="56" cy="48" r="2.2" fill="#181615"/>
        <!-- Big boop nose & giant silly tongue -->
        <ellipse cx="45" cy="56" rx="5.5" ry="4" fill="#181615"/>
        <path d="M40,62 Q45,79 52,62 Z" fill="#FB7185" stroke="#181615" stroke-width="2.4"/>
      </svg>`;

    case 5: // Snake Sorcerer — Dramatic noodle snake in giant starry wizard hat zapping magic lightning!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Lightning zaps -->
        <polyline points="88,26 102,16 96,30 112,24" fill="none" stroke="#FFC600" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
        <!-- Coiled noodle snake body -->
        <path d="M32,82 C16,72 24,52 50,54 C76,56 80,40 58,36 C42,34 40,54 58,64 C78,74 74,84 52,84" fill="none" stroke="#10B981" stroke-width="15" stroke-linecap="round"/>
        <path d="M32,82 C16,72 24,52 50,54 C76,56 80,40 58,36 C42,34 40,54 58,64 C78,74 74,84 52,84" fill="none" stroke="#181615" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Snake head -->
        <ellipse cx="58" cy="38" rx="16" ry="12" fill="#34D399" stroke="#181615" stroke-width="3"/>
        <!-- Oversized wizard hat -->
        <polygon points="36,30 58,4 78,29" fill="#5B21B6" stroke="#181615" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="57" cy="30" rx="25" ry="5.5" fill="#7C3AED" stroke="#181615" stroke-width="2.8"/>
        <text x="58" y="23" text-anchor="middle" font-size="11" fill="#FFC600">★</text>
        <!-- Scheming eyes & forked tongue -->
        <circle cx="53" cy="37" r="3.6" fill="#FEF08A" stroke="#181615" stroke-width="2"/>
        <circle cx="65" cy="37" r="3.6" fill="#FEF08A" stroke="#181615" stroke-width="2"/>
        <circle cx="54" cy="37" r="1.4" fill="#181615"/>
        <circle cx="66" cy="37" r="1.4" fill="#181615"/>
        <path d="M74,41 L88,39 M84,39 L90,35 M84,39 L90,44" stroke="#EF4444" stroke-width="2.5" stroke-linecap="round"/>
        <!-- Magic wand -->
        <line x1="78" y1="68" x2="98" y2="42" stroke="#78350F" stroke-width="4" stroke-linecap="round"/>
        <circle cx="99" cy="40" r="5" fill="#FFC600" stroke="#181615" stroke-width="2"/>
      </svg>`;

    case 4: // Shell Shield — Cool shades-wearing turtle inside bolted tank-shell deflecting lasers!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Bouncing sparkles -->
        <path d="M12,26 L26,34 L18,44" fill="none" stroke="#FFC600" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M108,26 L94,34 L102,44" fill="none" stroke="#FFC600" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Steel-plated turtle shell shield -->
        <path d="M60,12 L96,26 L91,58 C86,78 60,88 60,88 C60,88 34,78 29,58 L24,26 Z" fill="#0284C7" stroke="#181615" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M60,22 L85,32 L81,56 C77,70 60,78 60,78 C60,78 43,70 39,56 L35,32 Z" fill="#22C55E" stroke="#181615" stroke-width="2.6"/>
        <!-- Cool turtle head peeking out with sunglasses -->
        <circle cx="60" cy="46" r="15" fill="#86EFAC" stroke="#181615" stroke-width="2.8"/>
        <rect x="46" y="40" width="12" height="8" rx="2" fill="#181615"/>
        <rect x="62" y="40" width="12" height="8" rx="2" fill="#181615"/>
        <line x1="58" y1="43" x2="62" y2="43" stroke="#181615" stroke-width="3"/>
        <line x1="48" y1="42" x2="53" y2="42" stroke="#FFF" stroke-width="1.8"/>
        <line x1="64" y1="42" x2="69" y2="42" stroke="#FFF" stroke-width="1.8"/>
        <!-- Smug chill smirk -->
        <path d="M54,54 Q61,58 67,53" fill="none" stroke="#181615" stroke-width="2.6" stroke-linecap="round"/>
        <!-- "NOPE" badge -->
        <rect x="40" y="65" width="40" height="15" rx="6" fill="#FFC600" stroke="#181615" stroke-width="2.2"/>
        <text x="60" y="76" text-anchor="middle" font-size="10" font-weight="900" fill="#181615">ห้ามยุ่ง!</text>
      </svg>`;

    case 3: // Battle Bunny — Fluffy rage bunny with martial-arts headband & giant carrot sword!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Giant carrot sword -->
        <g transform="rotate(24 94 46)">
          <polygon points="86,16 102,16 94,68" fill="#F97316" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M90,16 L84,6 M94,16 L94,4 M98,16 L104,6" stroke="#16A34A" stroke-width="3" stroke-linecap="round"/>
          <rect x="82" y="58" width="24" height="6" rx="2" fill="#FFC600" stroke="#181615" stroke-width="2.2"/>
        </g>
        <!-- Bunny ears -->
        <ellipse cx="42" cy="24" rx="8" ry="18" transform="rotate(-12 42 24)" fill="#FFF" stroke="#181615" stroke-width="3"/>
        <ellipse cx="42" cy="25" rx="4" ry="11" transform="rotate(-12 42 25)" fill="#FDA4AF"/>
        <ellipse cx="68" cy="24" rx="8" ry="18" transform="rotate(12 68 24)" fill="#FFF" stroke="#181615" stroke-width="3"/>
        <ellipse cx="68" cy="25" rx="4" ry="11" transform="rotate(12 68 25)" fill="#FDA4AF"/>
        <!-- Buff fluffy bunny head -->
        <circle cx="55" cy="58" r="24" fill="#FFF" stroke="#181615" stroke-width="3.2"/>
        <!-- Red martial-arts headband + flying tail -->
        <path d="M31,48 Q55,42 79,48 L79,54 Q55,49 31,54 Z" fill="#E11D48" stroke="#181615" stroke-width="2.4"/>
        <path d="M31,50 L14,44 L18,54 L10,58" fill="none" stroke="#E11D48" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Raging anime eyes & yelling mouth -->
        <path d="M40,56 L51,60 M70,56 L59,60" stroke="#181615" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="46" cy="63" r="3.2" fill="#E11D48"/>
        <circle cx="64" cy="63" r="3.2" fill="#E11D48"/>
        <rect x="47" y="70" width="16" height="8" rx="3" fill="#181615"/>
        <rect x="51" y="70" width="4" height="4" fill="#FFF"/>
        <rect x="56" y="70" width="4" height="4" fill="#FFF"/>
      </svg>`;

    case 2: // Mouse Trapper — Sneaky spy mouse with giant dark shades & cheese trap!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Big round mouse ears -->
        <circle cx="32" cy="30" r="15" fill="#CBD5E1" stroke="#181615" stroke-width="3"/>
        <circle cx="32" cy="30" r="8" fill="#FDA4AF"/>
        <circle cx="80" cy="30" r="15" fill="#CBD5E1" stroke="#181615" stroke-width="3"/>
        <circle cx="80" cy="30" r="8" fill="#FDA4AF"/>
        <!-- Sneaky mouse head -->
        <ellipse cx="56" cy="54" rx="25" ry="22" fill="#E2E8F0" stroke="#181615" stroke-width="3.2"/>
        <!-- Spy binoculars / dark glasses -->
        <circle cx="45" cy="49" r="9.5" fill="#181615"/>
        <circle cx="67" cy="49" r="9.5" fill="#181615"/>
        <circle cx="45" cy="49" r="5.5" fill="#2DD4BF"/>
        <circle cx="67" cy="49" r="5.5" fill="#2DD4BF"/>
        <circle cx="43" cy="47" r="2" fill="#FFF"/>
        <circle cx="65" cy="47" r="2" fill="#FFF"/>
        <line x1="54" y1="49" x2="58" y2="49" stroke="#181615" stroke-width="4"/>
        <!-- Pink nose & sneaky smirk -->
        <circle cx="56" cy="61" r="4.5" fill="#F43F5E" stroke="#181615" stroke-width="2.2"/>
        <path d="M47,69 Q56,74 66,68" fill="none" stroke="#181615" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Giant Swiss cheese wedge -->
        <polygon points="72,82 110,66 106,88" fill="#FACC15" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="94" cy="79" r="3" fill="#CA8A04"/>
        <circle cx="101" cy="74" r="2" fill="#CA8A04"/>
      </svg>`;

    case 1: // Crystal Bowl — Wide-eyed psychic goldfish in glowing bowl with fortune-teller turban!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Psychic brainwaves -->
        <path d="M18,24 Q26,14 34,24 M86,24 Q94,14 102,24" fill="none" stroke="#DB2777" stroke-width="3" stroke-linecap="round"/>
        <text x="20" y="42" font-size="14" font-weight="900" fill="#DB2777">?</text>
        <text x="94" y="42" font-size="14" font-weight="900" fill="#DB2777">?</text>
        <!-- Glowing glass bowl -->
        <ellipse cx="60" cy="52" rx="31" ry="27" fill="#FBCFE8" stroke="#181615" stroke-width="3.2"/>
        <path d="M32,52 Q60,40 88,52 Q86,74 60,76 Q34,74 32,52 Z" fill="#67E8F9" stroke="#181615" stroke-width="2.4"/>
        <!-- Psychic turban on top of bowl -->
        <path d="M42,27 Q60,10 78,27 Z" fill="#9D174D" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="60" cy="21" r="4.5" fill="#FFC600" stroke="#181615" stroke-width="2"/>
        <!-- Derpy big-eyed goldfish -->
        <ellipse cx="56" cy="58" rx="13" ry="9" fill="#FB923C" stroke="#181615" stroke-width="2.6"/>
        <polygon points="68,58 80,50 80,66" fill="#FB923C" stroke="#181615" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="50" cy="56" r="4.5" fill="#FFF" stroke="#181615" stroke-width="2"/>
        <circle cx="49" cy="56" r="2" fill="#181615"/>
        <circle cx="41" cy="60" r="2.2" fill="#F43F5E"/>
        <!-- Bowl stand -->
        <path d="M42,78 L78,78 L83,86 L37,86 Z" fill="#DB2777" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
      </svg>`;

    case 0: // Royal Robovac — Menacing Roomba with angry googly eyes, duct-taped spatula/crown & turbo sparks!
      return `<svg viewBox="0 0 120 96" class="${extraClass}" aria-hidden="true">
        <!-- Speed lines -->
        <path d="M8,52 L22,52 M12,62 L24,62" stroke="#FFC600" stroke-width="3.5" stroke-linecap="round"/>
        <!-- Duct-taped cardboard sword/fork on top! -->
        <path d="M84,42 L108,24 L112,30 L88,48 Z" fill="#CBD5E1" stroke="#181615" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="78" y="38" width="14" height="10" transform="rotate(-25 85 43)" fill="#94A3B8" stroke="#181615" stroke-width="2"/>
        <!-- Tiny stolen crown -->
        <polygon points="44,34 50,18 60,28 70,18 76,34" fill="#FFC600" stroke="#181615" stroke-width="2.8" stroke-linejoin="round"/>
        <!-- Robovac disc body -->
        <ellipse cx="60" cy="62" rx="38" ry="22" fill="#334155" stroke="#181615" stroke-width="3.4"/>
        <ellipse cx="60" cy="56" rx="33" ry="16" fill="#64748B" stroke="#181615" stroke-width="2.6"/>
        <!-- Angry taped-on googly eyes -->
        <circle cx="48" cy="54" r="7" fill="#FFF" stroke="#181615" stroke-width="2.4"/>
        <circle cx="72" cy="54" r="7" fill="#FFF" stroke="#181615" stroke-width="2.4"/>
        <circle cx="50" cy="55" r="2.6" fill="#EF4444"/>
        <circle cx="70" cy="55" r="2.6" fill="#EF4444"/>
        <path d="M40,46 L55,51 M80,46 L65,51" stroke="#181615" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Glowing power button & spinning brushes -->
        <circle cx="60" cy="64" r="4" fill="#22C55E" stroke="#181615" stroke-width="2"/>
        <path d="M24,74 L14,84 M96,74 L106,84" stroke="#FFC600" stroke-width="4" stroke-linecap="round"/>
      </svg>`;

    default:
      return `<svg viewBox="0 0 120 96" class="${extraClass}"><circle cx="60" cy="48" r="28" fill="${color}" stroke="#181615" stroke-width="3"/></svg>`;
  }
}

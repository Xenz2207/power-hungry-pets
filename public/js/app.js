import {
  CARDS,
  CARD_VALUES_DESC,
  AVATARS,
  FUNNY_NICKNAMES,
  BUILTIN_DECKS,
  MAX_TOTAL_DECKS,
  getDeckCardCount,
  getMaxPlayersForDeckCount
} from './decks.js';
import { summarizeDeckConfig, genId } from './engine.js';
import { GameTransport } from './transport.js';
import { renderCard } from './cardview.js';
import {
  AVATAR_HEADS,
  AVATAR_HATS,
  AVATAR_FACES,
  AVATAR_OUTFITS,
  AVATAR_BGS,
  parseAvatar,
  encodeAvatar,
  randomAvatar,
  renderCustomAvatar
} from './avatar.js';
import { renderUnoTable, stopRoundTimer } from './table.js';
import { fx } from './fx.js';
import { audio } from './audio.js';

// Render customizable comic character avatar (distinct from card illustrations!)
const renderAvatarSVG = (avatarStr, sizeClass = '') => renderCustomAvatar(avatarStr, sizeClass);

const STORAGE_PROFILE = 'php_player_profile_v1';
const STORAGE_CUSTOM_DECKS = 'php_custom_decks_v1';
const STORAGE_TUTORIAL_SEEN = 'php_tutorial_seen_v1';

const transport = new GameTransport();

const state = {
  view: 'portal', // 'portal' | 'create' | 'lobby' | 'game'
  player: loadPlayerProfile(),
  customDecks: loadCustomDecks(),
  publicRooms: [],
  currentRoom: null,
  soloDraft: {
    decks: 1,
    bots: 3
  },
  createDraft: {
    roomName: '',
    isPublic: true,
    deckQty: { 'classic-2024': 1 },
    pileMode: 'merged', // 'merged' | 'split'
    maxPlayers: 6,
    tokensToWin: 'auto'
  },
  tutorialStep: 0,
  lastPrivateEventTs: 0,
  deckBuilderTarget: 'create'
};

function randomFunnyName() {
  const base = FUNNY_NICKNAMES[Math.floor(Math.random() * FUNNY_NICKNAMES.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${base}${num}`.slice(0, 20);
}

function loadPlayerProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PROFILE) || 'null');
    if (saved?.id && saved?.name) {
      saved.avatar = encodeAvatar(saved.avatar);
      return saved;
    }
  } catch {}
  const fresh = {
    id: genId('p'),
    name: randomFunnyName(),
    avatar: randomAvatar()
  };
  localStorage.setItem(STORAGE_PROFILE, JSON.stringify(fresh));
  return fresh;
}

function savePlayerProfile() {
  localStorage.setItem(STORAGE_PROFILE, JSON.stringify(state.player));
  renderTopbarProfile();
}

function loadCustomDecks() {
  try {
    const arr = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_DECKS) || '[]');
    if (Array.isArray(arr)) return arr;
  } catch {}
  return [];
}

function saveCustomDecks() {
  localStorage.setItem(STORAGE_CUSTOM_DECKS, JSON.stringify(state.customDecks));
}

function getAllDecks() {
  return [...BUILTIN_DECKS, ...state.customDecks];
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toast(message, kind = 'info') {
  const box = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

function switchView(nextView) {
  state.view = nextView;
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  document.getElementById(`view-${nextView}`)?.classList.add('active');
  document.body.classList.toggle('in-game-mode', nextView === 'game');
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (nextView !== 'game') {
    stopRoundTimer();
    fx.reset();
    document.getElementById('game-sidebar')?.classList.remove('open');
  }

  if (nextView === 'portal') {
    transport.unsubscribeRoom();
    state.currentRoom = null;
    transport.subscribeLobby(rooms => {
      state.publicRooms = rooms;
      renderPublicRooms();
    });
  } else {
    transport.unsubscribeLobby();
  }

  if (nextView === 'create') renderCreateView();
  if (nextView === 'lobby') renderLobbyView();
  if (nextView === 'game') renderGameView();
}

function renderHeroShowcase() {
  const el = document.getElementById('hero-card-showcase');
  if (!el) return;
  el.innerHTML = [10, 3, 9].map(v => renderCard(v, { size: 'sm', showQuip: false })).join('');
}

function renderSoloQuickBar() {
  const decks = state.soloDraft.decks;
  const maxBots = Math.min(15, getMaxPlayersForDeckCount(decks) - 1);
  if (state.soloDraft.bots > maxBots) state.soloDraft.bots = maxBots;
  if (state.soloDraft.bots < 1) state.soloDraft.bots = 1;

  const dVal = document.getElementById('solo-deck-val');
  const dMeta = document.getElementById('solo-deck-meta');
  const bVal = document.getElementById('solo-bot-val');
  const bMeta = document.getElementById('solo-bot-meta');
  if (dVal) dVal.textContent = String(decks);
  if (dMeta) dMeta.textContent = `${decks * 21} ใบ`;
  if (bVal) bVal.textContent = String(state.soloDraft.bots);
  if (bMeta) bMeta.textContent = `${state.soloDraft.bots + 1} คน`;

  const dMin = document.getElementById('solo-deck-minus');
  const dMax = document.getElementById('solo-deck-plus');
  const bMin = document.getElementById('solo-bot-minus');
  const bMax = document.getElementById('solo-bot-plus');
  if (dMin) dMin.disabled = decks <= 1;
  if (dMax) dMax.disabled = decks >= MAX_TOTAL_DECKS;
  if (bMin) bMin.disabled = state.soloDraft.bots <= 1;
  if (bMax) bMax.disabled = state.soloDraft.bots >= maxBots;
}

async function handleQuickSoloPlay(decksOverride = null, botsOverride = null) {
  const decks = Math.max(1, Math.min(MAX_TOTAL_DECKS, Number(decksOverride ?? state.soloDraft.decks) || 1));
  const maxP = getMaxPlayersForDeckCount(decks);
  const bots = Math.max(1, Math.min(maxP - 1, Number(botsOverride ?? state.soloDraft.bots) || 3));
  const classic = BUILTIN_DECKS[0];
  try {
    const room = await transport.createRoom({
      roomName: `โต๊ะซ้อมบอท ${decks} กอง`,
      player: state.player,
      isPublic: false,
      config: {
        selectedDecks: [{
          deckId: classic.id,
          name: classic.name,
          shortName: classic.shortName,
          backColor: classic.backColor,
          backAccent: classic.backAccent,
          counts: classic.counts,
          qty: decks
        }],
        pileMode: decks > 1 ? 'split' : 'merged',
        maxPlayers: maxP,
        tokensToWin: 'auto'
      }
    });
    for (let i = 0; i < bots; i++) {
      await transport.addBot(room.code, state.player.id);
    }
    const started = await transport.startGame(room.code, state.player.id);
    enterRoomSession(started);
  } catch (e) {
    toast(e.message, 'error');
  }
}

function syncAudioUI() {
  const p = audio.prefs;
  const topBtn = document.getElementById('btn-topbar-mute');
  if (topBtn) topBtn.textContent = p.muted ? '🔇' : '🔊';
  const sBgm = document.getElementById('slider-bgm');
  const sSfx = document.getElementById('slider-sfx');
  const vBgm = document.getElementById('val-bgm');
  const vSfx = document.getElementById('val-sfx');
  const mBtn = document.getElementById('btn-settings-mute');
  if (sBgm) sBgm.value = String(Math.round(p.bgmVolume * 100));
  if (sSfx) sSfx.value = String(Math.round(p.sfxVolume * 100));
  if (vBgm) vBgm.textContent = `${Math.round(p.bgmVolume * 100)}%`;
  if (vSfx) vSfx.textContent = `${Math.round(p.sfxVolume * 100)}%`;
  if (mBtn) {
    mBtn.textContent = p.muted
      ? '🔇 เสียงปิดอยู่ (กดเพื่อเปิดเสียง)'
      : '🔊 เสียงเปิดอยู่ (กดเพื่อปิดเสียงทั้งหมด)';
  }
}

// =========================================================
// INITIALIZATION
// =========================================================
async function init() {
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const mode = await transport.init();
  const pill = document.getElementById('connection-pill');
  if (mode === 'cloudflare') {
    pill.textContent = '☁️ Cloudflare Online';
    pill.className = 'pill pill-green hide-xs';
  } else if (mode === 'server') {
    pill.textContent = '🟢 Online Server';
    pill.className = 'pill pill-green hide-xs';
  } else {
    pill.textContent = '🟡 Local Mode';
    pill.className = 'pill pill-gold hide-xs';
  }

  bindStaticEvents();
  renderHeroShowcase();
  renderSoloQuickBar();
  syncAudioUI();
  audio.onChange(syncAudioUI);
  renderTopbarProfile();
  renderProfileBox();
  switchView('portal');

  const params = new URLSearchParams(window.location.search);
  const demoMode = params.get('demo');

  // Demo mode: ?demo=table auto-starts a 4-player bot game directly on the UNO table
  if (demoMode === 'table') {
    const demoDecks = Number(params.get('decks')) || 1;
    const demoBots = Number(params.get('bots')) || 3;
    await handleQuickSoloPlay(demoDecks, demoBots);
    return;
  }

  if (demoMode === 'portal') {
    return; // Skip first-visit tutorial for clean portal display
  }

  // Auto-join if URL has ?room=PET-XXXX
  const joinCode = params.get('room');
  if (joinCode) {
    document.getElementById('input-join-code').value = joinCode.toUpperCase();
    try {
      await handleJoinRoom(joinCode);
      return;
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  // First-time visit: show quick interactive tutorial automatically!
  if (!localStorage.getItem(STORAGE_TUTORIAL_SEEN)) {
    openTutorialModal(0);
  }
}

function bindStaticEvents() {
  document.getElementById('brand-home').addEventListener('click', () => {
    if (state.currentRoom) confirmLeaveRoom();
    else switchView('portal');
  });

  // Warn before accidentally closing/refreshing tab while mid-game
  window.addEventListener('beforeunload', e => {
    if (state.view === 'game' && state.currentRoom) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // Profile inputs
  const nameInput = document.getElementById('input-player-name');
  nameInput.value = state.player.name;
  nameInput.addEventListener('input', e => {
    const val = e.target.value.trim();
    if (val) {
      state.player.name = val.slice(0, 20);
      savePlayerProfile();
    }
  });

  document.getElementById('btn-random-name').addEventListener('click', () => {
    state.player.name = randomFunnyName();
    nameInput.value = state.player.name;
    savePlayerProfile();
    toast(`สุ่มชื่อใหม่: ${state.player.name}`, 'ok');
  });

  document.getElementById('btn-open-profile-modal').addEventListener('click', openProfileModal);
  document.getElementById('btn-close-profile').addEventListener('click', () => closeModal('modal-profile'));

  // Tutorial triggers
  document.getElementById('btn-open-tutorial').addEventListener('click', () => openTutorialModal(0));
  document.getElementById('btn-hero-tutorial').addEventListener('click', () => openTutorialModal(0));
  document.getElementById('btn-close-tutorial').addEventListener('click', () => {
    localStorage.setItem(STORAGE_TUTORIAL_SEEN, '1');
    closeModal('modal-tutorial');
  });

  // Portal actions
  document.getElementById('btn-go-create').addEventListener('click', () => switchView('create'));
  document.getElementById('btn-back-portal').addEventListener('click', () => switchView('portal'));

  document.getElementById('form-quick-join').addEventListener('submit', async e => {
    e.preventDefault();
    const code = document.getElementById('input-join-code').value.trim();
    if (!code) return toast('กรุณาใส่รหัสห้องก่อนเข้าร่วม', 'error');
    try { await handleJoinRoom(code); }
    catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('btn-refresh-rooms').addEventListener('click', async () => {
    state.publicRooms = await transport.listRooms();
    renderPublicRooms();
    toast('รีเฟรชรายการห้องแล้ว', 'ok');
  });

  // Create room inputs & quick 1-5 deck presets
  document.getElementById('quick-deck-presets').addEventListener('click', e => {
    const btn = e.target.closest('button[data-preset]');
    if (!btn) return;
    const p = Number(btn.dataset.preset);
    if (p === 1) {
      state.createDraft.deckQty = { 'classic-2024': 1 };
      state.createDraft.pileMode = 'merged';
      state.createDraft.maxPlayers = 6;
    } else if (p === 2) {
      state.createDraft.deckQty = { 'classic-2024': 1, 'royal-chaos': 1 };
      state.createDraft.pileMode = 'split';
      state.createDraft.maxPlayers = 10;
    } else if (p === 3) {
      state.createDraft.deckQty = { 'classic-2024': 1, 'royal-chaos': 1, 'assassin-blitz': 1 };
      state.createDraft.pileMode = 'split';
      state.createDraft.maxPlayers = 14;
    } else if (p === 5) {
      state.createDraft.deckQty = {
        'classic-2024': 2,
        'royal-chaos': 1,
        'assassin-blitz': 1,
        'robovac-uprising': 1
      };
      state.createDraft.pileMode = 'split';
      state.createDraft.maxPlayers = 16;
    }
    renderCreateView();
    toast(`ตั้งค่าด่วน ${p} กองเรียบร้อย!`, 'ok');
  });

  document.getElementById('create-room-name').addEventListener('input', e => {
    state.createDraft.roomName = e.target.value;
  });
  document.getElementById('create-is-public').addEventListener('change', e => {
    state.createDraft.isPublic = e.target.checked;
  });
  document.getElementById('create-pile-mode').addEventListener('click', e => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || btn.disabled) return;
    state.createDraft.pileMode = btn.dataset.mode;
    renderCreateView();
  });
  document.getElementById('create-max-players').addEventListener('input', e => {
    state.createDraft.maxPlayers = Number(e.target.value);
    document.getElementById('create-max-players-val').textContent = state.createDraft.maxPlayers;
  });
  document.getElementById('create-tokens-win').addEventListener('change', e => {
    state.createDraft.tokensToWin = e.target.value;
  });

  document.getElementById('btn-submit-create').addEventListener('click', handleCreateRoom);
  document.getElementById('btn-open-deck-builder').addEventListener('click', () => openDeckBuilder('create'));
  document.getElementById('btn-lobby-deck-builder').addEventListener('click', () => openDeckBuilder('lobby'));

  // Lobby actions
  document.getElementById('btn-copy-invite').addEventListener('click', copyInviteLink);
  document.getElementById('btn-leave-lobby').addEventListener('click', confirmLeaveRoom);
  document.getElementById('btn-add-bot').addEventListener('click', async () => {
    if (!state.currentRoom) return;
    try { await transport.addBot(state.currentRoom.code, state.player.id); }
    catch (e) { toast(e.message, 'error'); }
  });
  document.getElementById('btn-toggle-ready').addEventListener('click', async () => {
    if (!state.currentRoom) return;
    try { await transport.toggleReady(state.currentRoom.code, state.player.id); }
    catch (e) { toast(e.message, 'error'); }
  });
  document.getElementById('btn-start-game').addEventListener('click', async () => {
    if (!state.currentRoom) return;
    try { await transport.startGame(state.currentRoom.code, state.player.id); }
    catch (e) { toast(e.message, 'error'); }
  });
  document.getElementById('form-lobby-chat').addEventListener('submit', async e => {
    e.preventDefault();
    const input = document.getElementById('input-lobby-chat');
    const text = input.value.trim();
    if (!text || !state.currentRoom) return;
    input.value = '';
    try { await transport.sendChat(state.currentRoom.code, state.player.id, text); }
    catch (err) { toast(err.message, 'error'); }
  });

  // Game table actions (UNO slide-over Log & Chat drawer + Settings + Inspector)
  const drawer = document.getElementById('game-sidebar');
  document.getElementById('btn-toggle-sidebar')?.addEventListener('click', () => {
    audio.play('click');
    drawer?.classList.toggle('open');
  });
  document.getElementById('btn-close-sidebar')?.addEventListener('click', () => {
    drawer?.classList.remove('open');
  });

  // Topbar mute & In-Game Settings modal
  document.getElementById('btn-topbar-mute')?.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
  });
  document.getElementById('btn-open-settings')?.addEventListener('click', () => {
    audio.play('click');
    syncAudioUI();
    openModal('modal-settings');
  });
  document.getElementById('btn-close-settings')?.addEventListener('click', () => closeModal('modal-settings'));
  document.getElementById('slider-bgm')?.addEventListener('input', e => {
    audio.unlock();
    audio.setBgmVolume(Number(e.target.value) / 100);
  });
  document.getElementById('slider-sfx')?.addEventListener('input', e => {
    audio.unlock();
    audio.setSfxVolume(Number(e.target.value) / 100);
  });
  document.getElementById('slider-sfx')?.addEventListener('change', () => audio.play('click'));
  document.getElementById('btn-settings-mute')?.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
  });
  document.getElementById('btn-settings-tracker')?.addEventListener('click', () => {
    closeModal('modal-settings');
    openRulesModal(true);
  });
  document.getElementById('btn-settings-tutorial')?.addEventListener('click', () => {
    closeModal('modal-settings');
    openTutorialModal(0);
  });
  document.getElementById('btn-settings-lobby')?.addEventListener('click', () => {
    closeModal('modal-settings');
    document.getElementById('btn-game-return-lobby')?.click();
  });

  // Card zoom inspector modal & Discard pile history modal
  document.getElementById('btn-close-inspect')?.addEventListener('click', () => closeModal('modal-inspect'));
  document.getElementById('modal-inspect')?.addEventListener('click', e => {
    if (e.target.id === 'modal-inspect') closeModal('modal-inspect');
  });
  document.getElementById('btn-open-discard')?.addEventListener('click', () => {
    audio.play('click');
    openDiscardHistoryModal();
  });
  document.getElementById('btn-close-discard')?.addEventListener('click', () => closeModal('modal-discard'));
  document.getElementById('modal-discard')?.addEventListener('click', e => {
    if (e.target.id === 'modal-discard') closeModal('modal-discard');
  });
  document.getElementById('btn-close-elim')?.addEventListener('click', () => closeModal('modal-elim'));
  document.getElementById('modal-elim')?.addEventListener('click', e => {
    if (e.target.id === 'modal-elim') closeModal('modal-elim');
  });

  // Portal Quick Solo Bot controls
  document.getElementById('solo-deck-minus')?.addEventListener('click', () => {
    audio.play('click');
    state.soloDraft.decks = Math.max(1, state.soloDraft.decks - 1);
    renderSoloQuickBar();
  });
  document.getElementById('solo-deck-plus')?.addEventListener('click', () => {
    audio.play('click');
    state.soloDraft.decks = Math.min(MAX_TOTAL_DECKS, state.soloDraft.decks + 1);
    renderSoloQuickBar();
  });
  document.getElementById('solo-bot-minus')?.addEventListener('click', () => {
    audio.play('click');
    state.soloDraft.bots = Math.max(1, state.soloDraft.bots - 1);
    renderSoloQuickBar();
  });
  document.getElementById('solo-bot-plus')?.addEventListener('click', () => {
    audio.play('click');
    const maxBots = Math.min(15, getMaxPlayersForDeckCount(state.soloDraft.decks) - 1);
    state.soloDraft.bots = Math.min(maxBots, state.soloDraft.bots + 1);
    renderSoloQuickBar();
  });
  document.getElementById('btn-quick-solo')?.addEventListener('click', () => {
    audio.unlock();
    audio.play('click');
    handleQuickSoloPlay();
  });

  // Prominent Create Room 1-5 Deck Count Stepper
  document.getElementById('create-deck-plus')?.addEventListener('click', () => {
    audio.play('click');
    const summary = summarizeDeckConfig(getDraftSelectedDecks());
    if (summary.totalDecks >= MAX_TOTAL_DECKS) return;
    state.createDraft.deckQty['classic-2024'] = Number(state.createDraft.deckQty['classic-2024'] || 0) + 1;
    const nextSummary = summarizeDeckConfig(getDraftSelectedDecks());
    state.createDraft.maxPlayers = nextSummary.maxPlayers;
    renderCreateView();
  });
  document.getElementById('create-deck-minus')?.addEventListener('click', () => {
    audio.play('click');
    const selected = getDraftSelectedDecks();
    const summary = summarizeDeckConfig(selected);
    if (summary.totalDecks <= 1) return;
    // Decrement last non-zero deck
    for (let i = selected.length - 1; i >= 0; i--) {
      const id = selected[i].deckId;
      if ((state.createDraft.deckQty[id] || 0) > 0) {
        state.createDraft.deckQty[id] -= 1;
        break;
      }
    }
    const nextSummary = summarizeDeckConfig(getDraftSelectedDecks());
    state.createDraft.maxPlayers = Math.min(state.createDraft.maxPlayers, nextSummary.maxPlayers);
    renderCreateView();
  });

  // Responsive table re-layout on viewport resize
  let resizeT = null;
  window.addEventListener('resize', () => {
    if (state.view !== 'game' || !state.currentRoom) return;
    clearTimeout(resizeT);
    resizeT = setTimeout(() => renderGameView(), 120);
  });

  document.getElementById('btn-game-return-lobby').addEventListener('click', () => {
    if (!state.currentRoom) return;
    audio.play('click');
    if (state.currentRoom.hostId === state.player.id) {
      openConfirmActionModal(
        '🏠 ต้องการกลับหน้า Lobby ไหม?',
        `<p>คุณเป็นเจ้าของห้อง <strong>${esc(state.currentRoom.name)}</strong> (${esc(state.currentRoom.code)})</p>
         <p class="panel-hint" style="margin-top:6px;">หากยืนยัน ผู้เล่นทุกคนในโต๊ะจะกลับไปยังหน้า Lobby เพื่อปรับตั้งค่าหรือเริ่มเกมใหม่</p>`,
        'ยืนยันกลับ Lobby',
        async () => {
          closeModal('modal-action');
          try { await transport.returnLobby(state.currentRoom.code, state.player.id); }
          catch (e) { toast(e.message, 'error'); }
        }
      );
    } else {
      confirmLeaveRoom();
    }
  });
  document.getElementById('form-game-chat').addEventListener('submit', async e => {
    e.preventDefault();
    const input = document.getElementById('input-game-chat');
    const text = input.value.trim();
    if (!text || !state.currentRoom) return;
    input.value = '';
    try { await transport.sendChat(state.currentRoom.code, state.player.id, text); }
    catch (err) { toast(err.message, 'error'); }
  });

  // Sidebar tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.sidebar-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`)?.classList.add('active');
    });
  });

  // Modals
  document.getElementById('btn-open-rules').addEventListener('click', () => openRulesModal(false));
  document.getElementById('btn-open-tracker').addEventListener('click', () => openRulesModal(true));
  document.getElementById('btn-close-rules').addEventListener('click', () => closeModal('modal-rules'));
  document.getElementById('btn-close-action-modal').addEventListener('click', () => closeModal('modal-action'));
  document.getElementById('btn-close-deck-builder').addEventListener('click', () => closeModal('modal-deck-builder'));
}

// =========================================================
// PROFILE & AVATAR PICKER
// =========================================================
function renderTopbarProfile() {
  document.getElementById('topbar-avatar').innerHTML = renderAvatarSVG(state.player.avatar, 'xs');
  document.getElementById('topbar-nickname').textContent = state.player.name;
}

function renderAvatarPickerInto(containerEl, onSelect) {
  if (!containerEl) return;
  const cfg = parseAvatar(state.player.avatar);

  const rows = [
    { key: 'h', label: '👤 หัว',      list: AVATAR_HEADS },
    { key: 't', label: '🎩 หมวก/ผม',  list: AVATAR_HATS },
    { key: 'f', label: '😜 สีหน้า',   list: AVATAR_FACES },
    { key: 'o', label: '👕 ชุด',      list: AVATAR_OUTFITS }
  ];

  containerEl.className = 'avatar-customizer';
  containerEl.innerHTML = `
    <div class="av-cust-top">
      <div class="av-cust-preview">
        ${renderCustomAvatar(state.player.avatar, 'xl')}
      </div>
      <div class="av-cust-rows">
        ${rows.map(r => `
          <div class="av-cust-row">
            <span class="av-cust-lbl">${r.label}</span>
            <div class="av-cust-stepper">
              <button type="button" class="av-step-btn" data-part="${r.key}" data-delta="-1" aria-label="ก่อนหน้า">‹</button>
              <span class="av-step-name">${esc(r.list[cfg[r.key]].label)}</span>
              <button type="button" class="av-step-btn" data-part="${r.key}" data-delta="1" aria-label="ถัดไป">›</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="av-cust-bg-row">
      <span class="av-cust-lbl">🎨 สีพื้นหลัง</span>
      <div class="av-bg-swatches">
        ${AVATAR_BGS.map(bg => `
          <button type="button" class="av-bg-dot ${cfg.b === bg.id ? 'active' : ''}"
                  data-bg="${bg.id}" style="background:${bg.bg};border-color:${bg.dark};"
                  title="${esc(bg.label)}" aria-label="${esc(bg.label)}"></button>
        `).join('')}
      </div>
      <button type="button" class="btn btn-gold btn-xs av-rand-btn">🎲 สุ่มลุค</button>
    </div>
  `;

  containerEl.querySelectorAll('.av-step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.play('click');
      const key = btn.dataset.part;
      const delta = Number(btn.dataset.delta);
      const next = { ...parseAvatar(state.player.avatar) };
      const lenMap = { h: AVATAR_HEADS.length, t: AVATAR_HATS.length, f: AVATAR_FACES.length, o: AVATAR_OUTFITS.length };
      next[key] = ((next[key] + delta) % lenMap[key] + lenMap[key]) % lenMap[key];
      state.player.avatar = encodeAvatar(next);
      savePlayerProfile();
      onSelect();
    });
  });

  containerEl.querySelectorAll('.av-bg-dot').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.play('click');
      const next = { ...parseAvatar(state.player.avatar), b: Number(btn.dataset.bg) };
      state.player.avatar = encodeAvatar(next);
      savePlayerProfile();
      onSelect();
    });
  });

  containerEl.querySelector('.av-rand-btn')?.addEventListener('click', () => {
    audio.play('click');
    state.player.avatar = randomAvatar();
    savePlayerProfile();
    onSelect();
  });
}

function renderProfileBox() {
  const input = document.getElementById('input-player-name');
  if (input && input.value !== state.player.name) input.value = state.player.name;
  renderAvatarPickerInto(document.getElementById('avatar-picker'), () => renderProfileBox());
}

function openProfileModal() {
  const body = document.getElementById('profile-modal-body');
  function render() {
    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;padding:10px;background:var(--paper-warm);border:2px solid var(--ink);border-radius:11px;">
        ${renderAvatarSVG(state.player.avatar, 'lg')}
        <div style="flex:1;">
          <div style="font-size:12px;color:var(--muted);font-weight:700;">ตัวอย่างบนโต๊ะ</div>
          <strong style="font-size:18px;">${esc(state.player.name)}</strong>
        </div>
        <button type="button" class="btn btn-gold btn-xs" id="pm-random">🎲 สุ่มชื่อ</button>
      </div>
      <label class="field-label" for="pm-name">ชื่อเล่นของคุณ</label>
      <input id="pm-name" class="text-input" type="text" maxlength="20" value="${esc(state.player.name)}" />
      <div class="field-label" style="margin-top:12px;">เลือกอวาตาร์สัตว์เลี้ยง</div>
      <div id="pm-avatars" class="avatar-picker" style="margin-bottom:14px;"></div>
      <button type="button" class="btn btn-red btn-full" id="pm-done">✓ บันทึกโปรไฟล์</button>
    `;

    body.querySelector('#pm-name').addEventListener('input', e => {
      const v = e.target.value.trim();
      if (v) {
        state.player.name = v.slice(0, 20);
        savePlayerProfile();
        renderProfileBox();
      }
    });
    body.querySelector('#pm-random').addEventListener('click', () => {
      state.player.name = randomFunnyName();
      savePlayerProfile();
      renderProfileBox();
      render();
    });
    renderAvatarPickerInto(body.querySelector('#pm-avatars'), () => {
      renderProfileBox();
      render();
    });
    body.querySelector('#pm-done').addEventListener('click', () => {
      closeModal('modal-profile');
      toast('บันทึกชื่อเล่นและอวาตาร์แล้ว!', 'ok');
    });
  }
  render();
  openModal('modal-profile');
}

// =========================================================
// INTERACTIVE 5-STEP TUTORIAL MODAL
// =========================================================
const TUTORIAL_SLIDES = [
  {
    title: '1. เป้าหมายเกม: ถือไพ่แค่ 1 ใบ ใครแต้มสูงสุดชนะ!',
    render: () => `
      <p style="margin:0 0 10px;line-height:1.55;">
        ทุกคนจะได้ไพ่ลับคนละ <strong>1 ใบ</strong> (แต้ม <strong>0 ถึง 10</strong>)
        จบรอบเมื่อ<strong>กองจั่วหมด</strong> หรือ<strong>เหลือรอดคนเดียว</strong> — ผู้ชนะรอบจะได้ <strong>🏆 1 Token</strong>
        (2–3 คน ชนะที่ 3 Tokens • 4+ คน ชนะที่ 2 Tokens)
      </p>
      <div class="tut-cards-showcase">
        ${renderCard(10, { size: 'sm', showQuip: false })}
        ${renderCard(0, { size: 'sm', showQuip: false })}
      </div>
    `
  },
  {
    title: '2. ใน 1 เทิร์นต้องทำแค่ 3 ขั้นตอนง่ายๆ',
    render: () => `
      <div class="tut-steps-row">
        <div class="tut-step-card">
          <div class="tut-step-num">1</div>
          <div><strong>จั่วไพ่ 1 ใบ</strong></div>
          <small style="color:var(--muted);">ตอนนี้ในมือจะมีไพ่ 2 ใบ (ถ้าเป็นโหมดแยกหลายกอง ให้จิ้มเลือกกองที่จะจั่วก่อน!)</small>
        </div>
        <div class="tut-step-card">
          <div class="tut-step-num">2</div>
          <div><strong>เลือกทิ้ง 1 ใบ</strong></div>
          <small style="color:var(--muted);">เก็บใบที่อยากถือไว้ แล้วแตะอีก 1 ใบเพื่อวางหงายหน้าตัวเองให้ทุกคนเห็น</small>
        </div>
        <div class="tut-step-card">
          <div class="tut-step-num">3</div>
          <div><strong>ใช้ความสามารถ!</strong></div>
          <small style="color:var(--muted);">ไพ่ที่วางหงายจะทำงานทันที เช่น ทายเลขคัดออก ดวลเลข สลับมือ หรือกางโล่</small>
        </div>
      </div>
      <p class="panel-hint" style="margin-top:12px;">
        💡 <strong>เคล็ดลับ:</strong> ไพ่ที่เล่นไปแล้วจะหงายเรียงไว้หน้าแต่ละคน (ไม่มีกองทิ้งรวม) กดปุ่ม <strong>📊 นับไพ่</strong> เพื่อเดาไพ่ในมือเพื่อนได้!
      </p>
    `
  },
  {
    title: '3. รู้จัก 4 ตัวปั่นยอดฮิตประจำโต๊ะ!',
    render: () => `
      <div class="tut-cards-showcase">
        ${renderCard(1, { size: 'sm', showQuip: false })}
        ${renderCard(3, { size: 'sm', showQuip: false })}
        ${renderCard(4, { size: 'sm', showQuip: false })}
        ${renderCard(9, { size: 'sm', showQuip: false })}
      </div>
    `
  },
  {
    title: '4. พิเศษ! เลือกกองไพ่ได้สูงสุดถึง 5 กอง (105+ ใบ)',
    render: () => `
      <p style="margin:0 0 10px;line-height:1.55;">
        ตอนสร้างห้อง (หรือในหน้า Lobby) เจ้าของห้องสามารถซ้อนหรือผสมกองไพ่ได้ตั้งแต่ <strong>1 ถึง 5 กอง</strong>
        รองรับผู้เล่นสูงสุดถึง <strong>16 คน</strong> และเลือกสไตล์การจั่วได้ 2 แบบ:
      </p>
      <div class="tut-grid-cards">
        <div class="tut-mini-box" style="background:#FFFBEB;text-align:left;">
          <div style="font-size:22px;">🗼</div>
          <strong>โหมดรวมเป็นกองสูงเดียว</strong>
          <p style="margin:4px 0 0;font-size:13px;color:var(--muted);">สับทุกกองที่เลือกรวมกันเป็นกองเดียวสูงๆ เล่นได้ยาวและลุ้นยิ่งขึ้น</p>
        </div>
        <div class="tut-mini-box" style="background:#E0F2FE;text-align:left;">
          <div style="font-size:22px;">📚</div>
          <strong>โหมดแยกหลายกองบนโต๊ะ</strong>
          <p style="margin:4px 0 0;font-size:13px;color:var(--muted);">วางแยกสูงสุด 5 กองกลางโต๊ะ! ถึงตาคุณคลิกเลือกจั่วจากกองไหนก็ได้ (เช่น กอง Chaos หรือ Classic)</p>
        </div>
      </div>
    `
  },
  {
    title: '5. พร้อมชิงบัลลังก์ราชาแมวแล้ว!',
    render: () => `
      <p style="margin:0 0 12px;line-height:1.6;">
        คุณสามารถลองกดเข้า <strong>ห้องออนไลน์ตัวอย่าง</strong> เพื่อซ้อมมือกับบอท AI ได้ทันที
        หรือกด <strong>สร้างห้องใหม่</strong> เลือก 1–5 กอง แล้วส่งรหัสห้อง/ลิงก์ให้เพื่อนเปิดเล่นบนมือถือได้เลย!
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-red" id="tut-go-create">➕ สร้างห้อง (เลือก 1–5 กอง)</button>
        <button type="button" class="btn btn-gold" id="tut-start-browse">🐾 ดูห้องสาธารณะ &amp; ตั้งชื่อเล่น</button>
      </div>
    `
  }
];

function openTutorialModal(stepIndex = 0) {
  state.tutorialStep = Math.max(0, Math.min(TUTORIAL_SLIDES.length - 1, stepIndex));
  renderTutorialSlide();
  openModal('modal-tutorial');
}

function renderTutorialSlide() {
  const step = state.tutorialStep;
  const slide = TUTORIAL_SLIDES[step];
  const isFirst = step === 0;
  const isLast = step === TUTORIAL_SLIDES.length - 1;
  const body = document.getElementById('tutorial-body');

  body.innerHTML = `
    <div class="tutorial-dots">
      ${TUTORIAL_SLIDES.map((_, i) => `<button type="button" class="tut-dot ${i === step ? 'active' : ''}" data-step="${i}" aria-label="หน้า ${i + 1}"></button>`).join('')}
    </div>
    <div class="tut-stage">
      <h4 class="tut-title">${slide.title}</h4>
      ${slide.render()}
    </div>
    <div class="tut-footer">
      <span class="panel-hint">หน้า ${step + 1} / ${TUTORIAL_SLIDES.length}</span>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn btn-paper btn-sm" id="tut-prev" ${isFirst ? 'disabled' : ''}>← ย้อนกลับ</button>
        ${isLast
          ? `<button type="button" class="btn btn-red btn-sm" id="tut-finish">เข้าใจแล้ว เริ่มเลย! ✓</button>`
          : `<button type="button" class="btn btn-gold btn-sm" id="tut-next">ถัดไป →</button>`}
      </div>
    </div>
  `;

  body.querySelectorAll('.tut-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      state.tutorialStep = Number(dot.dataset.step);
      renderTutorialSlide();
    });
  });
  body.querySelector('#tut-prev')?.addEventListener('click', () => {
    state.tutorialStep = Math.max(0, state.tutorialStep - 1);
    renderTutorialSlide();
  });
  body.querySelector('#tut-next')?.addEventListener('click', () => {
    state.tutorialStep = Math.min(TUTORIAL_SLIDES.length - 1, state.tutorialStep + 1);
    renderTutorialSlide();
  });
  const finishTut = () => {
    localStorage.setItem(STORAGE_TUTORIAL_SEEN, '1');
    closeModal('modal-tutorial');
  };
  body.querySelector('#tut-finish')?.addEventListener('click', finishTut);
  body.querySelector('#tut-start-browse')?.addEventListener('click', finishTut);
  body.querySelector('#tut-go-create')?.addEventListener('click', () => {
    finishTut();
    switchView('create');
  });
}

// =========================================================
// PORTAL PUBLIC ROOMS
// =========================================================
function renderPublicRooms() {
  const container = document.getElementById('public-rooms-list');
  if (!state.publicRooms.length) {
    container.innerHTML = `<div class="panel-hint">ยังไม่มีห้องสาธารณะ — กด "สร้างห้องใหม่" เพื่อเปิดโต๊ะแรกได้เลย!</div>`;
    return;
  }
  container.innerHTML = state.publicRooms.map(r => `
    <article class="room-card">
      <div>
        <div class="room-card-top">
          <span class="room-code-badge">${esc(r.code)}</span>
          <span class="pill ${r.status === 'lobby' ? 'pill-green' : 'pill-gold'}">
            ${r.status === 'lobby' ? 'รอผู้เล่น' : 'กำลังเล่น'}
          </span>
        </div>
        <h3 class="room-card-name">${esc(r.name)}</h3>
        <div class="panel-hint">โฮสต์: ${esc(r.hostName)} • ${r.playerCount}/${r.maxPlayers} คน</div>
        <div class="room-card-decks">
          <span class="deck-chip">🃏 ${r.totalDecks} กอง (${r.totalCards} ใบ)</span>
          <span class="deck-chip">${r.pileMode === 'split' ? '📚 แยกกองบนโต๊ะ' : '🗼 รวมกองสูง'}</span>
          ${r.deckNames.map(dn => `<span class="deck-chip">${esc(dn)}</span>`).join('')}
        </div>
      </div>
      <div class="room-card-foot">
        <span class="panel-hint">${r.totalDecks > 1 ? `เล่นแบบ ${r.totalDecks} กอง!` : '1 กองมาตรฐาน'}</span>
        <button class="btn btn-gold btn-sm btn-join-public" data-code="${esc(r.code)}" ${r.status !== 'lobby' || r.playerCount >= r.maxPlayers ? 'disabled' : ''}>
          ${r.status !== 'lobby' ? 'เริ่มแล้ว' : r.playerCount >= r.maxPlayers ? 'เต็มแล้ว' : 'เข้าร่วมห้อง →'}
        </button>
      </div>
    </article>
  `).join('');

  container.querySelectorAll('.btn-join-public').forEach(btn => {
    btn.addEventListener('click', async () => {
      try { await handleJoinRoom(btn.dataset.code); }
      catch (e) { toast(e.message, 'error'); }
    });
  });
}

// =========================================================
// CREATE ROOM & MULTI-DECK UI (UP TO 5 DECKS)
// =========================================================
function getDraftSelectedDecks() {
  const all = getAllDecks();
  const list = [];
  for (const d of all) {
    const qty = Number(state.createDraft.deckQty[d.id] || 0);
    if (qty > 0) {
      list.push({
        deckId: d.id,
        name: d.name,
        shortName: d.shortName,
        backColor: d.backColor,
        backAccent: d.backAccent,
        counts: d.counts,
        qty
      });
    }
  }
  return list;
}

function renderDeckPickerCards(containerEl, qtyMap, onAdjust, readOnly = false) {
  const all = getAllDecks();
  const totalSelected = Object.values(qtyMap).reduce((s, n) => s + (Number(n) || 0), 0);

  containerEl.innerHTML = all.map(d => {
    const qty = Number(qtyMap[d.id] || 0);
    const cardCount = getDeckCardCount(d);
    return `
      <div class="deck-card ${qty > 0 ? 'active' : ''}">
        <div class="deck-card-head">
          <div class="deck-swatch" style="background:${d.backColor}; color:${d.backAccent};">
            ${qty > 0 ? `×${qty}` : cardCount}
          </div>
          <div>
            <h4 class="deck-card-title">${esc(d.name)}</h4>
            <span class="deck-chip">${esc(d.tag || 'Custom')} • ${cardCount} ใบ/กอง</span>
            <p class="deck-card-desc">${esc(d.description || 'กองไพ่ที่สร้างเอง')}</p>
          </div>
        </div>
        <div class="deck-card-footer">
          <span class="panel-hint">${qty > 0 ? `รวม ${qty * cardCount} ใบ` : 'ยังไม่ได้เลือก'}</span>
          ${readOnly ? `<span class="pill pill-paper">${qty} กอง</span>` : `
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-deck="${d.id}" data-delta="-1" ${qty <= 0 || (qty === 1 && totalSelected <= 1) ? 'disabled' : ''}>−</button>
              <span class="qty-val">${qty}</span>
              <button type="button" class="qty-btn" data-deck="${d.id}" data-delta="1" ${totalSelected >= MAX_TOTAL_DECKS ? 'disabled' : ''}>+</button>
            </div>
          `}
        </div>
      </div>
    `;
  }).join('');

  if (!readOnly) {
    containerEl.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => onAdjust(btn.dataset.deck, Number(btn.dataset.delta)));
    });
  }
}

function renderVisualStack(containerEl, summary, pileMode) {
  const piles = [];
  if (pileMode === 'split' && summary.totalDecks > 1) {
    for (const d of summary.normalized) {
      for (let i = 1; i <= d.qty; i++) {
        piles.push({
          label: d.qty > 1 ? `${d.shortName} #${i}` : d.shortName,
          cards: getDeckCardCount(d),
          layers: 3,
          color: d.backColor,
          accent: d.backAccent
        });
      }
    }
  } else {
    const first = summary.normalized[0];
    piles.push({
      label: summary.totalDecks > 1 ? `กองรวมสูง ${summary.totalDecks} ชั้น` : first.shortName,
      cards: summary.totalCards,
      layers: Math.min(10, summary.totalDecks * 2 + 1),
      color: first.backColor,
      accent: first.backAccent
    });
  }

  containerEl.innerHTML = piles.map(p => {
    const height = 92 + p.layers * 4;
    let layersHtml = '';
    for (let i = 0; i < p.layers; i++) {
      const bottom = i * 4;
      const isTop = i === p.layers - 1;
      layersHtml += `
        <div class="visual-card-layer" style="bottom:${bottom}px; background:${isTop ? p.color : '#FFFBF2'}; color:${p.accent};">
          ${isTop ? `${p.cards} ใบ` : ''}
        </div>
      `;
    }
    return `
      <div class="visual-pile">
        <div class="visual-pile-cards" style="height:${height}px;">${layersHtml}</div>
        <span class="visual-pile-label">${esc(p.label)}</span>
      </div>
    `;
  }).join('');
}

function renderCreateView() {
  const selected = getDraftSelectedDecks();
  const summary = summarizeDeckConfig(selected);
  const maxAllowedPlayers = getMaxPlayersForDeckCount(summary.totalDecks);

  if (summary.totalDecks <= 1) state.createDraft.pileMode = 'merged';
  if (state.createDraft.maxPlayers > maxAllowedPlayers) state.createDraft.maxPlayers = maxAllowedPlayers;

  // Update prominent 1-5 Deck Count Stepper
  const bigCountEl = document.getElementById('create-deck-count-big');
  const descEl = document.getElementById('create-stepper-desc');
  const minusBtn = document.getElementById('create-deck-minus');
  const plusBtn = document.getElementById('create-deck-plus');
  if (bigCountEl) bigCountEl.textContent = String(summary.totalDecks);
  if (descEl) {
    descEl.textContent = `${summary.totalDecks} กอง • รวม ${summary.totalCards} ใบ • รองรับผู้เล่นสูงสุด ${maxAllowedPlayers} คน`;
  }
  if (minusBtn) minusBtn.disabled = summary.totalDecks <= 1;
  if (plusBtn) plusBtn.disabled = summary.totalDecks >= MAX_TOTAL_DECKS;

  renderDeckPickerCards(
    document.getElementById('create-deck-grid'),
    state.createDraft.deckQty,
    (deckId, delta) => {
      const cur = Number(state.createDraft.deckQty[deckId] || 0);
      state.createDraft.deckQty[deckId] = Math.max(0, cur + delta);
      const newSummary = summarizeDeckConfig(getDraftSelectedDecks());
      state.createDraft.maxPlayers = Math.min(
        newSummary.maxPlayers,
        Math.max(state.createDraft.maxPlayers, newSummary.totalDecks > 1 ? 8 : 6)
      );
      renderCreateView();
    }
  );

  document.querySelectorAll('#create-pile-mode .seg-btn').forEach(btn => {
    const isSplit = btn.dataset.mode === 'split';
    btn.disabled = isSplit && summary.totalDecks <= 1;
    btn.classList.toggle('active', state.createDraft.pileMode === btn.dataset.mode);
  });

  const rangeEl = document.getElementById('create-max-players');
  rangeEl.max = String(maxAllowedPlayers);
  rangeEl.value = String(state.createDraft.maxPlayers);
  document.getElementById('create-max-players-val').textContent = state.createDraft.maxPlayers;
  document.getElementById('create-max-players-hint').textContent =
    `จำนวน ${summary.totalDecks} กอง รองรับได้สูงสุด ${maxAllowedPlayers} คน (สูงสุด 5 กอง = 16 คน)`;

  renderVisualStack(document.getElementById('create-stack-visual'), summary, state.createDraft.pileMode);
  document.getElementById('create-stack-stats').innerHTML = `
    <div class="stat-box"><div class="stat-num">${summary.totalDecks}/${MAX_TOTAL_DECKS}</div><div class="stat-lbl">จำนวนกอง</div></div>
    <div class="stat-box"><div class="stat-num">${summary.totalCards}</div><div class="stat-lbl">ไพ่รวมทั้งหมด</div></div>
    <div class="stat-box"><div class="stat-num">${state.createDraft.maxPlayers}</div><div class="stat-lbl">ผู้เล่นสูงสุด</div></div>
  `;

  document.getElementById('create-card-breakdown').innerHTML = CARD_VALUES_DESC.map(v => {
    const cnt = summary.combinedCounts[v] || 0;
    if (cnt === 0) return '';
    return `<span class="mini-card-pill" style="background:${CARDS[v].bg};">${v}: ×${cnt}</span>`;
  }).join('');
}

async function handleCreateRoom() {
  const selected = getDraftSelectedDecks();
  try {
    const room = await transport.createRoom({
      roomName: state.createDraft.roomName || `โต๊ะของ ${state.player.name}`,
      player: state.player,
      isPublic: state.createDraft.isPublic,
      config: {
        selectedDecks: selected,
        pileMode: state.createDraft.pileMode,
        maxPlayers: state.createDraft.maxPlayers,
        tokensToWin: state.createDraft.tokensToWin
      }
    });
    enterRoomSession(room);
    toast(`สร้างห้อง ${room.code} เรียบร้อย!`, 'ok');
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function handleJoinRoom(code) {
  const room = await transport.joinRoom(code, state.player);
  enterRoomSession(room);
  toast(`เข้าร่วมห้อง ${room.code} แล้ว!`, 'ok');
}

function enterRoomSession(room) {
  state.currentRoom = room;
  const url = new URL(window.location.href);
  url.searchParams.set('room', room.code);
  window.history.replaceState({}, '', url);

  transport.subscribeRoom(room.code, state.player.id, updatedRoom => {
    state.currentRoom = updatedRoom;
    if (updatedRoom.status === 'playing') {
      if (state.view !== 'game') switchView('game');
      else renderGameView();
    } else {
      closeModal('modal-showdown');
      closeModal('modal-pending');
      closeModal('modal-action');
      if (state.view !== 'lobby') switchView('lobby');
      else renderLobbyView();
    }
  });

  switchView(room.status === 'playing' ? 'game' : 'lobby');
}

function confirmLeaveRoom() {
  const room = state.currentRoom;
  if (!room) {
    switchView('portal');
    return;
  }
  audio.play('click');
  const inGameNote = room.status === 'playing'
    ? '<p class="panel-hint" style="margin-top:6px;color:#B91C1C;">⚠️ เกมกำลังดำเนินอยู่ หากออกตอนนี้คุณจะหลุดออกจากรอบนี้ทันที</p>'
    : '<p class="panel-hint" style="margin-top:6px;">หากออกแล้วสามารถใช้รหัสห้องเข้าร่วมใหม่ได้ภายหลัง</p>';

  openConfirmActionModal(
    '🚪 ต้องการออกจากห้องไหม?',
    `<p>คุณกำลังจะออกจากห้อง <strong>${esc(room.name)}</strong> (<span class="room-code-badge sm">${esc(room.code)}</span>)</p>${inGameNote}`,
    'ยืนยันออกจากห้อง',
    async () => {
      closeModal('modal-action');
      await handleLeaveRoom();
    }
  );
}

async function handleLeaveRoom() {
  const code = state.currentRoom?.code;
  transport.unsubscribeRoom();
  if (code) {
    try { await transport.leaveRoom(code, state.player.id); } catch {}
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('room');
  window.history.replaceState({}, '', url);
  closeModal('modal-showdown');
  closeModal('modal-pending');
  closeModal('modal-action');
  switchView('portal');
}

function copyInviteLink() {
  if (!state.currentRoom) return;
  const code = state.currentRoom.code;
  const shareText = window.location.protocol.startsWith('http')
    ? `${window.location.origin}${window.location.pathname}?room=${code}`
    : code;
  navigator.clipboard?.writeText(shareText).then(
    () => toast(`คัดลอกลิงก์เชิญแล้ว: ${shareText}`, 'ok'),
    () => toast(`รหัสห้องของคุณคือ ${code}`, 'info')
  );
}

// =========================================================
// LOBBY VIEW RENDERING
// =========================================================
function renderLobbyView() {
  const room = state.currentRoom;
  if (!room) return;
  const isHost = room.hostId === state.player.id;

  document.getElementById('lobby-room-code').textContent = room.code;
  document.getElementById('lobby-room-name').textContent = room.name;
  document.getElementById('lobby-room-meta').textContent =
    `${room.isPublic ? 'ห้องสาธารณะ' : 'ห้องส่วนตัว'} • ${room.config.totalDecks} กอง (${room.config.totalCards} ใบ) • โหมด${room.config.pileMode === 'split' ? 'แยกหลายกองบนโต๊ะ' : 'รวมกองสูงเดียว'}`;

  document.getElementById('lobby-player-count').textContent = `${room.players.length}/${room.config.maxPlayers}`;
  document.getElementById('btn-add-bot').style.display = isHost ? 'inline-flex' : 'none';
  document.getElementById('btn-lobby-deck-builder').style.display = isHost ? 'inline-flex' : 'none';
  document.getElementById('btn-start-game').style.display = isHost ? 'inline-flex' : 'none';
  document.getElementById('btn-start-game').disabled = room.players.length < 2;
  document.getElementById('lobby-deck-hint').textContent = isHost
    ? 'เจ้าของห้องกด + / − เพิ่มกองไพ่ได้สูงสุด 5 กอง หรือเปลี่ยนโหมดกองจั่วก่อนเริ่มเกม'
    : 'รอเจ้าของห้องปรับตั้งค่ากองไพ่และกดเริ่มเกม';

  const listEl = document.getElementById('lobby-players-list');
  listEl.innerHTML = room.players.map(p => `
    <div class="player-row">
      <div class="player-row-left">
        ${renderAvatarSVG(p.avatar)}
        <div style="min-width:0;">
          <strong style="word-break:break-word;">${esc(p.name)}</strong>
          ${p.id === room.hostId ? '<span class="pill pill-gold" style="margin-left:4px;font-size:11px;">👑 โฮสต์</span>' : ''}
          ${p.isBot ? '<span class="pill pill-info" style="margin-left:4px;font-size:11px;">🤖 Bot</span>' : ''}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
        <span class="pill ${p.ready ? 'pill-green' : 'pill-paper'}" style="font-size:12px;">
          ${p.ready ? '✓ พร้อม' : 'รอพร้อม'}
        </span>
        ${isHost && p.id !== state.player.id ? `<button class="btn btn-paper btn-xs btn-kick" data-id="${p.id}" title="ลบออกจากห้อง">✕</button>` : ''}
      </div>
    </div>
  `).join('');

  listEl.querySelectorAll('.btn-kick').forEach(btn => {
    btn.addEventListener('click', async () => {
      try { await transport.kickPlayer(room.code, state.player.id, btn.dataset.id); }
      catch (e) { toast(e.message, 'error'); }
    });
  });

  document.getElementById('lobby-stack-summary').innerHTML = `
    <span>🃏 กำลังใช้ <strong>${room.config.totalDecks}/${MAX_TOTAL_DECKS} กอง</strong> (รวม <strong>${room.config.totalCards} ใบ</strong>)</span>
    <span>รองรับสูงสุด ${room.config.maxPlayers} คน</span>
  `;

  const qtyMap = {};
  for (const sd of room.config.selectedDecks) qtyMap[sd.deckId] = sd.qty;

  // Prominent 1-5 Deck Stepper inside Lobby
  const lobbyStepper = document.getElementById('lobby-quick-stepper');
  if (lobbyStepper) {
    const curTotal = room.config.totalDecks;
    const maxP = getMaxPlayersForDeckCount(curTotal);
    lobbyStepper.innerHTML = `
      <div>
        <strong>🃏 ${curTotal} กอง (${room.config.totalCards} ใบ)</strong>
        <div class="panel-hint">รองรับผู้เล่นสูงสุด ${maxP} คน</div>
      </div>
      ${isHost ? `
        <div class="big-stepper">
          <button type="button" class="big-step-btn" id="lobby-step-minus" ${curTotal <= 1 ? 'disabled' : ''}>−</button>
          <div class="big-step-readout">
            <span class="big-step-num">${curTotal}</span>
            <span class="big-step-unit">กอง</span>
          </div>
          <button type="button" class="big-step-btn" id="lobby-step-plus" ${curTotal >= MAX_TOTAL_DECKS ? 'disabled' : ''}>+</button>
        </div>
      ` : `<span class="pill pill-gold">${curTotal} กอง</span>`}
    `;
    const applyLobbyDeckDelta = async (delta) => {
      audio.play('click');
      const nextMap = { ...qtyMap };
      if (delta > 0) {
        nextMap['classic-2024'] = (nextMap['classic-2024'] || 0) + 1;
      } else {
        const ids = Object.keys(nextMap).filter(k => nextMap[k] > 0);
        const lastId = ids[ids.length - 1];
        if (lastId) nextMap[lastId] -= 1;
      }
      const all = getAllDecks();
      const nextSelected = [];
      for (const d of all) {
        const q = nextMap[d.id] || 0;
        if (q > 0) {
          nextSelected.push({
            deckId: d.id, name: d.name, shortName: d.shortName,
            backColor: d.backColor, backAccent: d.backAccent, counts: d.counts, qty: q
          });
        }
      }
      const nextSummary = summarizeDeckConfig(nextSelected);
      try {
        await transport.updateConfig(room.code, state.player.id, {
          ...room.config,
          selectedDecks: nextSelected,
          pileMode: nextSummary.totalDecks <= 1 ? 'merged' : room.config.pileMode,
          maxPlayers: nextSummary.maxPlayers
        });
      } catch (e) { toast(e.message, 'error'); }
    };
    lobbyStepper.querySelector('#lobby-step-plus')?.addEventListener('click', () => applyLobbyDeckDelta(1));
    lobbyStepper.querySelector('#lobby-step-minus')?.addEventListener('click', () => applyLobbyDeckDelta(-1));
  }

  renderDeckPickerCards(
    document.getElementById('lobby-deck-editor'),
    qtyMap,
    async (deckId, delta) => {
      const nextMap = { ...qtyMap };
      nextMap[deckId] = Math.max(0, (nextMap[deckId] || 0) + delta);
      const all = getAllDecks();
      const nextSelected = [];
      for (const d of all) {
        const q = nextMap[d.id] || 0;
        if (q > 0) {
          nextSelected.push({
            deckId: d.id,
            name: d.name,
            shortName: d.shortName,
            backColor: d.backColor,
            backAccent: d.backAccent,
            counts: d.counts,
            qty: q
          });
        }
      }
      const nextSummary = summarizeDeckConfig(nextSelected);
      try {
        await transport.updateConfig(room.code, state.player.id, {
          ...room.config,
          selectedDecks: nextSelected,
          maxPlayers: nextSummary.maxPlayers
        });
      } catch (e) { toast(e.message, 'error'); }
    },
    !isHost
  );

  const modeRow = document.getElementById('lobby-pile-mode-row');
  if (isHost) {
    const canSplit = room.config.totalDecks > 1;
    modeRow.innerHTML = `
      <label class="field-label">รูปแบบกองจั่วบนโต๊ะ (${canSplit ? 'เลือกได้!' : 'เพิ่มเป็น 2–5 กองเพื่อปลดล็อกโหมดแยกกอง'})</label>
      <div class="segmented">
        <button type="button" class="seg-btn ${room.config.pileMode === 'merged' ? 'active' : ''}" data-lmode="merged">
          <strong>🗼 รวมเป็นกองสูงเดียว</strong>
          <small>สับทุกกองรวมกัน</small>
        </button>
        <button type="button" class="seg-btn ${room.config.pileMode === 'split' ? 'active' : ''}" data-lmode="split" ${!canSplit ? 'disabled' : ''}>
          <strong>📚 แยกหลายกองบนโต๊ะ</strong>
          <small>เลือกจั่วจากกองไหนก็ได้</small>
        </button>
      </div>
    `;
    modeRow.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        try {
          await transport.updateConfig(room.code, state.player.id, {
            ...room.config,
            pileMode: btn.dataset.lmode
          });
        } catch (e) { toast(e.message, 'error'); }
      });
    });
  } else {
    modeRow.innerHTML = '';
  }

  renderChatMessages('lobby-chat-messages', room.chat);
}

function renderChatMessages(elId, chatList) {
  const box = document.getElementById(elId);
  if (!box) return;
  box.innerHTML = chatList.map(m => m.system
    ? `<div class="chat-msg system">• ${esc(m.text)}</div>`
    : `<div class="chat-msg"><strong>${esc(m.senderName)}:</strong> ${esc(m.text)}</div>`
  ).join('');
  box.scrollTop = box.scrollHeight;
}

// =========================================================
// GAME TABLE VIEW RENDERING (Delegated to UNO-style table.js + fx.js)
// =========================================================
function renderGameView() {
  const room = state.currentRoom;
  if (!room || !room.game) return;
  const g = room.game;

  if (g.privateEvent && g.privateEvent.ts > state.lastPrivateEventTs) {
    state.lastPrivateEventTs = g.privateEvent.ts;
    const pe = g.privateEvent;
    if (pe.type === 'duel-loser') {
      toast(`⚔️ คุณแพ้ดวล! ไพ่ของคุณ [${pe.loserCard.value} ${pe.loserCard.nameTh}] แพ้ ${pe.winnerName} ที่ถือ [${pe.winnerCard.value} ${pe.winnerCard.nameTh}]`, 'info');
    } else if (pe.type === 'duel-tie') {
      toast(`⚔️ ดวลเสมอ! ทั้ง ${pe.attackerName} และ ${pe.defenderName} ถือ [${pe.tiedCard.value} ${pe.tiedCard.nameTh}] เท่ากัน`, 'info');
    }
  }

  renderUnoTable(room, state.player.id, {
    onChooseDrawPile: async (pileId) => {
      audio.unlock();
      try { await transport.chooseDrawPile(room.code, state.player.id, pileId); }
      catch (e) { audio.play('error'); toast(e.message, 'error'); }
    },
    onCardClick: (rm, me, card) => {
      audio.unlock();
      audio.play('click');
      onCardClickedToPlay(rm, me, card);
    },
    onInspectCard: (val) => {
      audio.play('click');
      openInspectCardModal(val);
    },
    onOpenDiscard: () => {
      audio.play('click');
      openDiscardHistoryModal();
    },
    onOpenElim: (playerId) => {
      audio.play('click');
      openElimReasonModal(playerId);
    }
  });

  // Trigger state-diff animations, sound effects, & cinematic overlays!
  fx.onRoomUpdate(room, state.player.id);

  // Live-refresh discard modal if user currently has it open
  if (document.getElementById('modal-discard')?.classList.contains('open')) {
    renderDiscardHistoryContent();
  }

  const logBox = document.getElementById('game-log-list');
  if (logBox) {
    logBox.innerHTML = g.log.map(item => `<div class="log-item ${item.type}">${esc(item.text)}</div>`).join('');
    logBox.scrollTop = logBox.scrollHeight;
  }
  renderChatMessages('game-chat-messages', room.chat);

  const me = g.players.find(p => p.id === state.player.id) || g.players[0];
  if (g.phase === 'pending-action' && g.pendingAction?.playerId === me.id) {
    openPendingActionModal(room, g.pendingAction);
  } else {
    closeModal('modal-pending');
  }

  if (g.phase === 'round-over' || g.phase === 'match-over') {
    openShowdownModal(room);
  } else {
    closeModal('modal-showdown');
  }
}

function openInspectCardModal(value) {
  const def = CARDS[value];
  if (!def) return;
  document.getElementById('modal-inspect-title').textContent = `[${def.value}] ${def.nameTh}`;
  const body = document.getElementById('modal-inspect-body');
  body.innerHTML = `
    ${renderCard(value, { size: 'xl', showQty: true, qty: def.defaultQty })}
    <p class="panel-hint" style="margin:0;text-align:center;">${esc(def.shortRule)}</p>
  `;
  openModal('modal-inspect');
}

function renderDiscardHistoryContent() {
  const g = state.currentRoom?.game;
  const titleEl = document.getElementById('modal-discard-title');
  const body = document.getElementById('modal-discard-body');
  if (!g || !body) return;

  const counts = {};
  let totalPlayed = 0;
  for (const p of g.players) {
    for (const c of p.playedCards || []) {
      counts[c.value] = (counts[c.value] || 0) + 1;
      totalPlayed++;
    }
  }
  const removed2p = g.faceUpRemoved || [];
  for (const c of removed2p) {
    counts[c.value] = (counts[c.value] || 0) + 1;
    totalPlayed++;
  }

  if (titleEl) {
    titleEl.textContent = `📋 กองไพ่ที่ทิ้งแล้วทั้งหมด — รอบที่ ${g.round} (${totalPlayed} ใบ)`;
  }

  const summaryChips = CARD_VALUES_DESC
    .filter(v => (counts[v] || 0) > 0)
    .map(v => {
      const def = CARDS[v];
      const maxInDeck = g.combinedCounts?.[v] || def.defaultQty;
      return `
        <button type="button" class="discard-summary-chip" data-inspect-discard="${v}" style="--chip-col:${def.color};">
          <span class="discard-chip-num">${v}</span>
          <span>${esc(def.nameTh)}</span>
          <strong>×${counts[v]}/${maxInDeck}</strong>
        </button>
      `;
    }).join('');

  const playersHtml = g.players.map(p => {
    const cards = p.playedCards || [];
    const maxVal = cards.length ? Math.max(...cards.map(c => c.value)) : null;
    return `
      <div class="discard-player-block ${p.eliminated ? 'eliminated' : ''}">
        <div class="discard-player-head">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            ${renderAvatarSVG(p.avatar, 'xs')}
            <strong>${esc(p.name)}${p.id === state.player.id ? ' (คุณ)' : ''}</strong>
            ${p.eliminated ? '<span class="pill pill-red" style="font-size:11px;">💀 ตกรอบ</span>' : ''}
            ${p.shielded ? '<span class="pill pill-info" style="font-size:11px;">🛡️ มีโล่</span>' : ''}
          </div>
          <span class="pill pill-paper" style="font-size:11.5px;">
            ${cards.length} ใบ${maxVal !== null ? ` • สูงสุด [${maxVal}]` : ''}
          </span>
        </div>
        <div class="discard-cards-row">
          ${cards.length
            ? cards.map((c, idx) => `
                <div class="discard-card-cell" data-inspect-discard="${c.value}" title="ใบที่ ${idx + 1}: [${c.value}] ${esc(CARDS[c.value].nameTh)} (แตะเพื่อดูใบใหญ่)">
                  <span class="discard-order-num">#${idx + 1}</span>
                  ${renderCard(c.value, { size: 'xs', showQuip: false })}
                </div>
              `).join('')
            : '<span class="panel-hint" style="font-size:12.5px;">ยังไม่ได้ทิ้งไพ่ในรอบนี้</span>'}
        </div>
      </div>
    `;
  }).join('');

  const removed2pHtml = removed2p.length ? `
    <div class="discard-player-block">
      <div class="discard-player-head">
        <strong>🃏 ไพ่ที่คัดออกหงายหน้าตอนต้นรอบ (กติกา 2 ผู้เล่น)</strong>
        <span class="pill pill-gold" style="font-size:11.5px;">${removed2p.length} ใบ</span>
      </div>
      <div class="discard-cards-row">
        ${removed2p.map(c => `
          <div class="discard-card-cell" data-inspect-discard="${c.value}">
            ${renderCard(c.value, { size: 'xs', showQuip: false })}
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  body.innerHTML = `
    <div class="discard-summary-box">
      <div class="field-label" style="margin-bottom:6px;">
        สรุปไพ่ที่ออกไปแล้วในรอบนี้ (${totalPlayed} ใบ • แตะที่การ์ดหรือชื่อเพื่อดูรายละเอียด)
      </div>
      <div class="discard-summary-chips">
        ${summaryChips || '<span class="panel-hint">ยังไม่มีไพ่ถูกทิ้งในรอบนี้</span>'}
      </div>
    </div>
    <div class="discard-players-list">
      ${playersHtml}
      ${removed2pHtml}
    </div>
  `;

  body.querySelectorAll('[data-inspect-discard]').forEach(el => {
    el.addEventListener('click', () => {
      audio.play('click');
      openInspectCardModal(Number(el.dataset.inspectDiscard));
    });
  });
}

function openDiscardHistoryModal() {
  if (!state.currentRoom?.game) return;
  renderDiscardHistoryContent();
  openModal('modal-discard');
}

function openElimReasonModal(playerId) {
  const g = state.currentRoom?.game;
  if (!g) return;
  const p = g.players.find(pl => pl.id === playerId);
  if (!p) return;

  const info = p.elimInfo;
  const isMe = p.id === state.player.id;
  document.getElementById('modal-elim-title').textContent = isMe
    ? '💀 ทำไมคุณถึงตกรอบ?'
    : `💀 สาเหตุที่ ${p.name} ตกรอบ`;

  const cards = [];
  if (info?.byCardValue != null && CARDS[info.byCardValue]) {
    cards.push(`
      <div class="elim-card-col">
        <span class="pill pill-red" style="font-size:11.5px;">⚡ การ์ดต้นเหตุ${info.byPlayerName ? ` (${esc(info.byPlayerName)})` : ''}</span>
        ${renderCard(info.byCardValue, { size: 'sm', showQuip: false })}
      </div>
    `);
  }
  if (info?.droppedCardValue != null && CARDS[info.droppedCardValue]) {
    cards.push(`
      <div class="elim-card-col">
        <span class="pill pill-paper" style="font-size:11.5px;">🃏 ไพ่ในมือตอนตกรอบ</span>
        ${renderCard(info.droppedCardValue, { size: 'sm', showQuip: false })}
      </div>
    `);
  }
  if (info?.secretWinnerCard && CARDS[info.secretWinnerCard.value]) {
    cards.push(`
      <div class="elim-card-col">
        <span class="pill pill-gold" style="font-size:11.5px;">🏆 ไพ่คนชนะดวล (เห็นเฉพาะคุณ)</span>
        ${renderCard(info.secretWinnerCard.value, { size: 'sm', glow: true, showQuip: false })}
      </div>
    `);
  }

  const body = document.getElementById('modal-elim-body');
  body.innerHTML = `
    <div class="elim-reason-head">
      ${renderAvatarSVG(p.avatar, 'md')}
      <div>
        <strong style="font-size:17px;">${esc(p.name)}${isMe ? ' (คุณ)' : ''}</strong>
        <div class="elim-reason-text">${esc(info?.reason || 'ถูกคัดออกจากรอบนี้')}</div>
      </div>
    </div>
    ${cards.length ? `<div class="elim-cards-grid">${cards.join('')}</div>` : ''}
    <div style="display:flex;justify-content:flex-end;margin-top:14px;">
      <button type="button" class="btn btn-gold btn-sm" id="elim-ok-btn">เข้าใจแล้ว</button>
    </div>
  `;
  body.querySelector('#elim-ok-btn')?.addEventListener('click', () => closeModal('modal-elim'));
  openModal('modal-elim');
}

function renderPlayableCardHTML(card, isPlayable) {
  return renderCard(card.value, {
    size: 'md',
    playable: isPlayable,
    cardUid: card.uid
  });
}

// =========================================================
// CARD ACTION INTERACTIONS
// =========================================================
async function onCardClickedToPlay(room, me, card) {
  const g = room.game;
  const val = card.value;

  if (val === 10) {
    openConfirmActionModal(
      '⚠️ คำเตือน ราชาแมวคลั่งอำนาจ (10)!',
      `<p>ตามกฎ <strong>ราชาแมวคลั่งอำนาจ</strong> หากวางไพ่ใบนี้หงายหน้าตัวเอง คุณจะ<strong>ตกรอบทันที!</strong> แน่ใจหรือไม่?</p>`,
      'ยืนยันวาง (ยอมตกรอบ)',
      async () => {
        closeModal('modal-action');
        await submitPlay(room.code, { cardUid: card.uid });
      }
    );
    return;
  }

  if ([1, 3, 5, 8].includes(val)) {
    const others = g.players.filter(p => p.id !== me.id && !p.eliminated && !p.shielded);
    const allowSelf = val === 5 && others.length === 0;
    const validTargets = allowSelf ? g.players.filter(p => !p.eliminated && (!p.shielded || p.id === me.id)) : others;

    if (validTargets.length === 0) {
      openConfirmActionModal(
        `เล่น [${val}] ${CARDS[val].nameTh}`,
        `<p>ผู้เล่นคนอื่นทุกคนกำลังติดโล่ <strong>เต่ากระดองกันกระสุน</strong> อยู่ ไพ่ใบนี้จะถูกวางโดยไม่เกิดเอฟเฟกต์</p>`,
        'วางไพ่ใบนี้',
        async () => {
          closeModal('modal-action');
          await submitPlay(room.code, { cardUid: card.uid });
        }
      );
      return;
    }

    openTargetPickerModal(room, card, validTargets, val === 1);
    return;
  }

  if (val === 2) {
    const nonEmpty = g.drawPiles.filter(p => p.remaining > 0);
    if (nonEmpty.length > 1) {
      openPilePickerForMouseTrapper(room, card, nonEmpty);
      return;
    }
  }

  await submitPlay(room.code, { cardUid: card.uid });
}

async function submitPlay(code, move) {
  try { await transport.playCard(code, state.player.id, move); }
  catch (e) { toast(e.message, 'error'); }
}

function openConfirmActionModal(title, html, btnText, onConfirm) {
  document.getElementById('modal-action-title').textContent = title;
  const body = document.getElementById('modal-action-body');
  body.innerHTML = `
    ${html}
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">
      <button type="button" class="btn btn-paper" id="act-cancel">ยกเลิก</button>
      <button type="button" class="btn btn-red" id="act-confirm">${esc(btnText)}</button>
    </div>
  `;
  body.querySelector('#act-cancel').addEventListener('click', () => closeModal('modal-action'));
  body.querySelector('#act-confirm').addEventListener('click', onConfirm);
  openModal('modal-action');
}

function openTargetPickerModal(room, card, validTargets, needsGuess) {
  const def = CARDS[card.value];
  let selectedTargetId = validTargets[0].id;
  let selectedGuess = needsGuess ? 3 : null;

  document.getElementById('modal-action-title').textContent = `[${card.value}] ${def.nameTh}`;
  const body = document.getElementById('modal-action-body');

  function render() {
    const targetHtml = validTargets.map(t => `
      <button type="button" class="target-btn ${selectedTargetId === t.id ? 'selected' : ''}" data-tid="${t.id}">
        ${renderAvatarSVG(t.avatar)}
        <span>${esc(t.name)}${t.id === state.player.id ? ' (ตัวเอง)' : ''}</span>
      </button>
    `).join('');

    const guessHtml = needsGuess ? `
      <div class="field-label">ทายเลขไพ่ในมือของเป้าหมาย (ห้ามทาย 1):</div>
      <div class="guess-grid">
        ${[10, 9, 8, 7, 6, 5, 4, 3, 2, 0].map(v => `
          <button type="button" class="guess-btn ${selectedGuess === v ? 'selected' : ''}" data-g="${v}">
            <span class="card-num" style="width:26px;height:26px;font-size:14px;background:${CARDS[v].color};">${v}</span>
            <span>${esc(CARDS[v].nameTh)}</span>
          </button>
        `).join('')}
      </div>
    ` : '';

    body.innerHTML = `
      <p class="panel-hint" style="margin-bottom:10px;">${esc(def.shortRule)}</p>
      <div class="field-label">เลือกผู้เล่นเป้าหมาย:</div>
      <div class="target-grid">${targetHtml}</div>
      ${guessHtml}
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="btn btn-paper" id="tp-cancel">ยกเลิก</button>
        <button type="button" class="btn btn-red" id="tp-confirm">ยืนยันเล่นไพ่!</button>
      </div>
    `;

    body.querySelectorAll('.target-btn').forEach(btn => {
      btn.addEventListener('click', () => { selectedTargetId = btn.dataset.tid; render(); });
    });
    body.querySelectorAll('.guess-btn').forEach(btn => {
      btn.addEventListener('click', () => { selectedGuess = Number(btn.dataset.g); render(); });
    });
    body.querySelector('#tp-cancel').addEventListener('click', () => closeModal('modal-action'));
    body.querySelector('#tp-confirm').addEventListener('click', async () => {
      closeModal('modal-action');
      await submitPlay(room.code, {
        cardUid: card.uid,
        targetId: selectedTargetId,
        guessValue: selectedGuess
      });
    });
  }

  render();
  openModal('modal-action');
}

function openPilePickerForMouseTrapper(room, card, nonEmptyPiles) {
  document.getElementById('modal-action-title').textContent = '🐭 หนูสายลับ — เลือกกองที่จะแอบส่อง';
  const body = document.getElementById('modal-action-body');
  body.innerHTML = `
    <p class="panel-hint" style="margin-bottom:12px;">ห้องนี้มีหลายกองจั่วบนโต๊ะ — แตะเลือกกองที่ต้องการแอบดูไพ่ใบบนสุด:</p>
    <div class="target-grid">
      ${nonEmptyPiles.map(p => `
        <button type="button" class="target-btn" data-pid="${p.id}">
          <span class="deck-swatch" style="background:${p.backColor};color:${p.backAccent};width:34px;height:44px;">${p.remaining}</span>
          <span>${esc(p.label)}</span>
        </button>
      `).join('')}
    </div>
  `;
  body.querySelectorAll('.target-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      closeModal('modal-action');
      await submitPlay(room.code, { cardUid: card.uid, pileId: btn.dataset.pid });
    });
  });
  openModal('modal-action');
}

// =========================================================
// PENDING SECRET ACTION MODAL (6 Grave Digger / 2 Mouse Trapper)
// =========================================================
function openPendingActionModal(room, pa) {
  const titleEl = document.getElementById('modal-pending-title');
  const body = document.getElementById('modal-pending-body');

  if (pa.type === 'grave-digger' && pa.graveCard) {
    titleEl.textContent = '🐶 หมาขุดหลุมความลับ — แอบดูไพ่ลับ!';
    body.innerHTML = `
      <p class="panel-hint" style="margin-bottom:12px;">เห็นได้แค่คุณคนเดียว! เลือกว่าจะสลับไพ่ในมือกับไพ่คว่ำที่พักไว้หรือไม่</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:16px;">
        <div>
          <div class="field-label" style="text-align:center;">ไพ่ในมือคุณตอนนี้</div>
          ${renderPlayableCardHTML(pa.handCard, false)}
        </div>
        <div>
          <div class="field-label" style="text-align:center;">🦴 ไพ่ในหลุมลับ</div>
          ${renderPlayableCardHTML(pa.graveCard, false)}
        </div>
      </div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-paper" id="gd-keep">เก็บไพ่เดิมในมือ</button>
        <button type="button" class="btn btn-gold" id="gd-swap">🔄 สลับเอาไพ่หลุมลับ!</button>
      </div>
    `;
    body.querySelector('#gd-keep').addEventListener('click', async () => {
      await transport.resolvePending(room.code, state.player.id, { swap: false });
    });
    body.querySelector('#gd-swap').addEventListener('click', async () => {
      await transport.resolvePending(room.code, state.player.id, { swap: true });
    });
    openModal('modal-pending');
  } else if (pa.type === 'mouse-trapper' && pa.peekedCard) {
    const maxIdx = pa.pileSizeAfterDraw || 0;
    titleEl.textContent = `🐭 หนูสายลับ — แอบส่องใบบนสุด (${pa.pileLabel})`;
    body.innerHTML = `
      <p class="panel-hint" style="margin-bottom:10px;">นี่คือไพ่ใบบนสุดของกอง เลื่อนเลือกตำแหน่งที่จะเสียบกลับเข้าไปอย่างลับๆ</p>
      <div style="display:flex;justify-content:center;margin-bottom:14px;">
        ${renderPlayableCardHTML(pa.peekedCard, false)}
      </div>
      <div class="comic-panel" style="padding:12px;margin-bottom:14px;background:var(--paper-warm);">
        <label class="field-label">ตำแหน่งที่เสียบกลับ: <strong id="mt-pos-label">ใบบนสุด (ใบที่ 1 จาก ${maxIdx + 1})</strong></label>
        <input id="mt-pos-slider" type="range" min="0" max="${maxIdx}" value="0" class="comic-range" />
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);">
          <span>บนสุด (คนถัดไปจั่วได้)</span>
          <span>ล่างสุดของกอง</span>
        </div>
      </div>
      <button type="button" class="btn btn-red btn-full" id="mt-confirm">ยืนยันเสียบไพ่กลับลงกอง</button>
    `;
    const slider = body.querySelector('#mt-pos-slider');
    const lbl = body.querySelector('#mt-pos-label');
    slider.addEventListener('input', () => {
      const idx = Number(slider.value);
      lbl.textContent = idx === 0
        ? `ใบบนสุด (ใบที่ 1 จาก ${maxIdx + 1})`
        : idx === maxIdx
          ? `ใบล่างสุด (ใบที่ ${maxIdx + 1} จาก ${maxIdx + 1})`
          : `ตำแหน่งที่ ${idx + 1} จาก ${maxIdx + 1}`;
    });
    body.querySelector('#mt-confirm').addEventListener('click', async () => {
      await transport.resolvePending(room.code, state.player.id, { insertIndex: Number(slider.value) });
    });
    openModal('modal-pending');
  }
}

// =========================================================
// ROUND / MATCH SHOWDOWN MODAL
// =========================================================
function openShowdownModal(room) {
  const g = room.game;
  const isMatchOver = g.phase === 'match-over';
  const isHost = room.hostId === state.player.id;

  document.getElementById('modal-showdown-title').textContent = isMatchOver
    ? '🎉 จบเกม! แชมป์เปี้ยนแห่ง Power Hungry Pets'
    : `🏆 สรุปผลรอบที่ ${g.round}`;

  const body = document.getElementById('modal-showdown-body');
  const cardsHtml = g.players.map(p => {
    const isWinner = g.roundWinnerIds.includes(p.id);
    const finalCard = p.hand[0];
    const maxPlayed = p.playedCards.length ? Math.max(...p.playedCards.map(c => c.value)) : null;
    return `
      <div class="showdown-card ${isWinner ? 'winner' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:6px;min-width:0;">
            ${renderAvatarSVG(p.avatar, 'xs')}
            <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name)}</strong>
          </div>
          <span>${'🏆'.repeat(p.tokens)}${'⚪'.repeat(Math.max(0, g.tokensToWin - p.tokens))}</span>
        </div>
        ${p.eliminated
          ? '<div class="pill pill-red" style="font-size:12px;">💀 ตกรอบก่อนจบตา</div>'
          : finalCard
            ? `<div class="showdown-card-visual">${renderCard(finalCard.value, { size: 'xs', showQuip: false })}</div>
               <div class="pill pill-gold" style="font-size:12px;">[${finalCard.value}] ${esc(CARDS[finalCard.value].nameTh)}</div>`
            : '<div class="panel-hint">-</div>'}
        <div class="panel-hint" style="margin-top:6px;">ไพ่หงายสูงสุดหน้าโต๊ะ: ${maxPlayed !== null ? `[${maxPlayed}]` : '-'}</div>
      </div>
    `;
  }).join('');

  const graveText = g.graveCardRevealed
    ? `🦴 ไพ่ในหลุมลับรอบนี้คือ: <strong>[${g.graveCardRevealed.value}] ${esc(CARDS[g.graveCardRevealed.value].nameTh)}</strong>`
    : '🦴 ไพ่หลุมลับถูกจั่วไปใช้ระหว่างรอบ';

  body.innerHTML = `
    <div class="comic-panel" style="background:var(--paper-warm);padding:12px;margin-bottom:12px;">
      <strong style="font-size:16px;">${esc(g.roundWinReason || 'จบรอบแล้ว!')}</strong>
      <div class="panel-hint" style="margin-top:4px;">${graveText}</div>
    </div>
    <div class="showdown-grid">${cardsHtml}</div>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px;">
      ${isHost
        ? (isMatchOver
            ? `<button type="button" class="btn btn-gold" id="sd-lobby">🏠 กลับ Lobby ปรับกองไพ่</button>
               <button type="button" class="btn btn-red" id="sd-rematch">🔄 เล่นเกมใหม่ทันที</button>`
            : `<button type="button" class="btn btn-paper" id="sd-lobby">🏠 กลับ Lobby</button>
               <button type="button" class="btn btn-red btn-lg" id="sd-next">▶ เริ่มรอบที่ ${g.round + 1}</button>`)
        : `<span class="panel-hint">รอเจ้าของห้องกดเริ่มรอบถัดไป...</span>`}
    </div>
  `;

  body.querySelector('#sd-next')?.addEventListener('click', async () => {
    try { await transport.nextRound(room.code, state.player.id); }
    catch (e) { toast(e.message, 'error'); }
  });
  body.querySelector('#sd-rematch')?.addEventListener('click', async () => {
    try { await transport.startGame(room.code, state.player.id); }
    catch (e) { toast(e.message, 'error'); }
  });
  body.querySelector('#sd-lobby')?.addEventListener('click', async () => {
    try { await transport.returnLobby(room.code, state.player.id); }
    catch (e) { toast(e.message, 'error'); }
  });

  openModal('modal-showdown');
}

// =========================================================
// CUSTOM DECK BUILDER MODAL
// =========================================================
function openDeckBuilder(targetContext) {
  state.deckBuilderTarget = targetContext;
  const counts = { ...BUILTIN_DECKS[0].counts };
  let name = `กองของ ${state.player.name}`;
  let backColor = '#0F766E';
  const colors = ['#D9231E', '#7C3AED', '#0F766E', '#EA580C', '#1D4ED8', '#BE185D', '#181615'];

  const body = document.getElementById('deck-builder-body');

  function render() {
    const total = Object.values(counts).reduce((s, n) => s + n, 0);
    body.innerHTML = `
      <div class="form-row-2" style="margin-bottom:12px;">
        <div>
          <label class="field-label">ชื่อกองไพ่ใหม่</label>
          <input id="db-name" class="text-input" type="text" maxlength="36" value="${esc(name)}" />
        </div>
        <div>
          <label class="field-label">สีหลังไพ่ประจำกอง</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${colors.map(c => `
              <button type="button" class="qty-btn db-color" data-c="${c}" style="background:${c};color:#FFF;width:36px;height:36px;${backColor === c ? 'box-shadow:0 0 0 3px var(--crown-gold);' : ''}">
                ${backColor === c ? '✓' : ''}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="lobby-stack-banner">
        <span>จำนวนไพ่ในกองนี้: <strong>${total} ใบ</strong> (ขั้นต่ำ 10 ใบ)</span>
        <button type="button" class="btn btn-paper btn-xs" id="db-reset">รีเซ็ต 21 ใบ</button>
      </div>

      <div class="ref-table-wrap">
        <table class="ref-table">
          <thead>
            <tr><th>เลข</th><th>ชื่อไพ่</th><th>จำนวน</th></tr>
          </thead>
          <tbody>
            ${CARD_VALUES_DESC.map(v => `
              <tr>
                <td><span class="card-num" style="width:28px;height:28px;font-size:15px;background:${CARDS[v].color};">${v}</span></td>
                <td><strong>${esc(CARDS[v].nameTh)}</strong><br/><small style="color:var(--muted);">${esc(CARDS[v].name)}</small></td>
                <td>
                  <div class="qty-stepper">
                    <button type="button" class="qty-btn db-qty" data-v="${v}" data-d="-1" ${counts[v] <= 0 ? 'disabled' : ''}>−</button>
                    <span class="qty-val">${counts[v]}</span>
                    <button type="button" class="qty-btn db-qty" data-v="${v}" data-d="1" ${counts[v] >= 10 ? 'disabled' : ''}>+</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
        <button type="button" class="btn btn-paper" id="db-cancel">ยกเลิก</button>
        <button type="button" class="btn btn-red" id="db-save" ${total < 10 ? 'disabled' : ''}>💾 บันทึกกองไพ่</button>
      </div>
    `;

    body.querySelector('#db-name').addEventListener('input', e => { name = e.target.value; });
    body.querySelectorAll('.db-color').forEach(btn => {
      btn.addEventListener('click', () => { backColor = btn.dataset.c; render(); });
    });
    body.querySelectorAll('.db-qty').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = Number(btn.dataset.v);
        counts[v] = Math.max(0, Math.min(10, counts[v] + Number(btn.dataset.d)));
        render();
      });
    });
    body.querySelector('#db-reset').addEventListener('click', () => {
      for (const v of CARD_VALUES_DESC) counts[v] = BUILTIN_DECKS[0].counts[v];
      render();
    });
    body.querySelector('#db-cancel').addEventListener('click', () => closeModal('modal-deck-builder'));
    body.querySelector('#db-save').addEventListener('click', () => {
      const newDeck = {
        id: genId('custom'),
        name: name.trim() || 'Custom Deck',
        shortName: (name.trim() || 'Custom').slice(0, 14),
        tag: 'สร้างเอง',
        description: `กองกำหนดเอง (${total} ใบ)`,
        backColor,
        backAccent: '#FFC600',
        counts: { ...counts }
      };
      state.customDecks.push(newDeck);
      saveCustomDecks();
      closeModal('modal-deck-builder');
      toast(`บันทึกกอง "${newDeck.name}" แล้ว! กด + เพื่อนำไปใช้ได้เลย`, 'ok');
      if (state.deckBuilderTarget === 'create') renderCreateView();
      else renderLobbyView();
    });
  }

  render();
  openModal('modal-deck-builder');
}

// =========================================================
// RULES FIELD GUIDE & LIVE CARD COUNTER MODAL
// =========================================================
function openRulesModal(isLiveTracker) {
  const g = state.currentRoom?.game;
  const showTracker = Boolean(isLiveTracker && g);
  document.getElementById('modal-rules-title').textContent = showTracker
    ? `📊 ตารางนับไพ่รอบที่ ${g.round} (${g.totalDecks} กอง • ${g.totalCardsPerRound} ใบ)`
    : '📖 คู่มือไพ่ Power Hungry Pets (0–10)';

  const seen = {};
  if (showTracker) {
    for (const p of g.players) {
      for (const c of p.playedCards) seen[c.value] = (seen[c.value] || 0) + 1;
    }
    for (const c of g.faceUpRemoved || []) seen[c.value] = (seen[c.value] || 0) + 1;
  }

  const body = document.getElementById('modal-rules-body');
  body.innerHTML = `
    <div class="comic-panel" style="background:var(--paper-warm);padding:11px;margin-bottom:12px;font-size:13px;">
      <strong>กติกาหลัก:</strong>
      ถือไพ่ในมือ 1 ใบ • เข้าเทิร์นจั่ว 1 ใบ (รวม 2 ใบ) → เลือกเล่น 1 ใบหงายหน้าตัวเอง → ใช้เอฟเฟกต์
      • จบรอบเมื่อเหลือรอดคนเดียว หรือกองจั่วหมด (แต้มสูงสุดชนะ ยกเว้น <strong>0 หุ่นดูดฝุ่นโค่นราชา</strong> ชนะทันทีถ้ามีคนอื่นถือ <strong>10 ราชาแมว</strong>)
    </div>
    <div class="ref-table-wrap">
      <table class="ref-table">
        <thead>
          <tr>
            <th>ไพ่</th>
            <th>ชื่อไทย / อังกฤษ</th>
            <th>${showTracker ? 'เหลือ / ทั้งหมด' : '1 กองแท้'}</th>
            <th>ความสามารถ</th>
          </tr>
        </thead>
        <tbody>
          ${CARD_VALUES_DESC.map(v => {
            const def = CARDS[v];
            const total = showTracker ? (g.combinedCounts[v] || 0) : def.defaultQty;
            const visible = showTracker ? (seen[v] || 0) : 0;
            const unseen = Math.max(0, total - visible);
            return `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:8px;">
                    ${renderCard(v, { size: 'xs', showQuip: false })}
                  </div>
                </td>
                <td><strong>${esc(def.nameTh)}</strong><br/><small style="color:var(--muted);">${esc(def.name)}</small></td>
                <td>
                  ${showTracker
                    ? `<span class="pill ${unseen === 0 ? 'pill-paper' : 'pill-gold'}" style="font-size:12px;">${unseen} / ${total}</span>`
                    : `<strong>${total} ใบ</strong>`}
                </td>
                <td>${esc(def.shortRule)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
  openModal('modal-rules');
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  }
}

init();

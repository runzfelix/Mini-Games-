import { avatarImage, avatars } from './avatars.js';
import { youtubeMusicEmbedUrl, youtubeMusicItem } from './youtube.js';

const socket = window.io?.({ transports: ['websocket', 'polling'] });
const $ = (selector) => document.querySelector(selector);
const canvas = $('#gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const avatarFor = (id) => avatars.find((avatar) => avatar.id === id) ?? avatars[0];
const avatarImages = new Map(avatars.map(({ id }) => {
  const image = new Image();
  image.src = avatarImage(id);
  return [id, image];
}));
const query = new URLSearchParams(location.search);
let state = null;
let profile = null;
let sessionToken = null;
let selectedAvatar = avatars[0].id;
let playerIndex = -1;
let joined = false;
let everJoined = false;
let pendingBot = false;
let lastLobbyId = '';
let serverClockOffset = 0;
let lastPhase = '';
let lastCount = '';
let lastPulse = 0;
let lastGameId = '';
let gameIntroTimeout = 0;
let previousState = null;
let stateReceivedAt = 0;
let snapshotDuration = 100;
let audioContext = null;
let soundEnabled = true;
let toastTimeout = 0;
let adminToken = '';
let lastInputSent = 0;
let pointerPressed = false;
let pointerSecondary = false;
let pointerPressedAt = 0;
let pointerReleaseTimer = 0;
const activePointers = new Set();
let pointerPosition = { x: 0.5, y: 0.5 };
let particles = [];
let shake = 0;
let canvasWidth = 0;
let canvasHeight = 0;
let pixelRatio = 1;
let staticStars = [];
let lastFrame = 0;
let musicIds = [];
let musicIndex = 0;
const fonts = {
  space: '"Space Grotesk", system-ui, sans-serif',
  rajdhani: '"Rajdhani", system-ui, sans-serif',
  orbitron: '"Orbitron", system-ui, sans-serif'
};

const firstToSelect = $('#firstToSelect');
for (let points = 1; points <= 20; points += 1) {
  const option = document.createElement('option');
  option.value = String(points);
  option.textContent = `FIRST TO ${points} ${points === 1 ? 'PUNKT' : 'PUNKTE'}`;
  if (points === 5) option.selected = true;
  firstToSelect.append(option);
}

const avatarPicker = $('#avatarPicker');
for (const avatar of avatars) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'avatar-choice';
  button.dataset.avatar = avatar.id;
  button.setAttribute('role', 'radio');
  button.setAttribute('aria-label', avatar.name);
  button.setAttribute('aria-checked', String(avatar.id === selectedAvatar));
  const image = document.createElement('img');
  image.src = avatarImage(avatar.id);
  image.alt = '';
  button.append(image);
  if (avatar.id === selectedAvatar) button.classList.add('selected');
  button.addEventListener('click', () => selectAvatar(avatar.id));
  avatarPicker.append(button);
}
selectAvatar(selectedAvatar);

function selectAvatar(id) {
  selectedAvatar = id;
  const avatar = avatarFor(id);
  $('#avatarName').textContent = avatar.name;
  const preview = $('#avatarPreview');
  preview.style.setProperty('--avatar-accent', avatar.colors[0]);
  showAvatar(preview, avatar.id);
  for (const button of avatarPicker.children) {
    const active = button.dataset.avatar === id;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-checked', String(active));
    if (active) button.style.setProperty('--avatar-accent', avatar.colors[0]);
  }
}

function showAvatar(element, id) {
  if (!id) {
    if (element.dataset.avatarId === '') return;
    element.replaceChildren(document.createTextNode('✦'));
    element.dataset.avatarId = '';
    element.removeAttribute('aria-label');
    return;
  }
  const avatar = avatarFor(id);
  if (element.dataset.avatarId === avatar.id && element.querySelector('img')) return;
  const image = document.createElement('img');
  image.src = avatarImage(avatar.id);
  image.alt = avatar.name;
  image.className = 'avatar-portrait';
  element.replaceChildren(image);
  element.dataset.avatarId = avatar.id;
  element.setAttribute('aria-label', avatar.name);
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3_000);
}

function applyAppearance(theme, font) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty('--sans', fonts[font]);
  document.documentElement.style.setProperty('--display', fonts[font]);
}

function saveAppearance(event) {
  const isThemeChange = ['themeSelect', 'startThemeSelect'].includes(event.currentTarget.id);
  const theme = isThemeChange ? event.currentTarget.value : $('#themeSelect').value;
  const font = isThemeChange ? $('#fontSelect').value : event.currentTarget.value;
  $('#themeSelect').value = theme;
  $('#startThemeSelect').value = theme;
  $('#fontSelect').value = font;
  $('#startFontSelect').value = font;
  applyAppearance(theme, font);
  try {
    localStorage.setItem('neonArenaAppearance', JSON.stringify({ theme, font }));
  } catch (error) {
    console.warn('Could not save appearance preferences:', error.message);
  }
}

try {
  const savedAppearance = JSON.parse(localStorage.getItem('neonArenaAppearance') ?? 'null');
  const theme = ['neon', 'aurora', 'ember'].includes(savedAppearance?.theme) ? savedAppearance.theme : 'neon';
  const font = Object.hasOwn(fonts, savedAppearance?.font) ? savedAppearance.font : 'space';
  $('#themeSelect').value = theme;
  $('#startThemeSelect').value = theme;
  $('#fontSelect').value = font;
  $('#startFontSelect').value = font;
  applyAppearance(theme, font);
} catch (error) {
  console.warn('Could not restore appearance preferences:', error.message);
  applyAppearance('neon', 'space');
}

for (const id of ['themeSelect', 'startThemeSelect', 'fontSelect', 'startFontSelect']) {
  $(`#${id}`).addEventListener('change', saveAppearance);
}
$('#appearanceButton').addEventListener('click', () => {
  const panel = $('#appearancePanel');
  const isOpen = panel.classList.contains('is-hidden');
  panel.classList.toggle('is-hidden', !isOpen);
  $('#appearanceButton').setAttribute('aria-expanded', String(isOpen));
});
$('#appearanceClose').addEventListener('click', () => {
  $('#appearancePanel').classList.add('is-hidden');
  $('#appearanceButton').setAttribute('aria-expanded', 'false');
});

function tone(frequency, duration = 0.12, type = 'sine', volume = 0.07) {
  if (!soundEnabled) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === 'suspended') void audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.warn('Arcade audio unavailable:', error.message);
  }
}

function playCue(cue) {
  if (cue === 'GO!') {
    tone(740, 0.25, 'triangle', 0.09);
    setTimeout(() => tone(990, 0.32, 'sine', 0.06), 75);
  } else if (cue === '1') tone(420, 0.13, 'sine');
  else if (cue === '2') tone(510, 0.13, 'sine');
  else if (cue === '3') tone(610, 0.13, 'sine');
  else if (cue === 'win') {
    [523, 659, 784, 1047].forEach((frequency, index) => setTimeout(() => tone(frequency, 0.34, 'triangle', 0.07), index * 100));
  } else tone(185, 0.08, 'square', 0.035);
}

function setJoinError(message) {
  $('#joinError').textContent = message;
}

function emitJoin() {
  if (!socket || !profile || joined) return;
  socket.emit('join', profile, (response) => {
    if (!response?.ok) {
      if (response?.error) setJoinError(response.error);
      return;
    }
    joined = true;
    everJoined = true;
    playerIndex = response.playerIndex;
    sessionToken = response.sessionToken;
    profile.sessionToken = sessionToken;
    lastLobbyId = response.lobbyId;
    try { localStorage.setItem('neonArenaProfile', JSON.stringify(profile)); }
    catch (error) { console.warn('Could not save player profile:', error.message); }
    $('#joinScreen').classList.add('is-hidden');
    $('#waitingScreen').classList.remove('is-hidden');
    if (pendingBot) {
      pendingBot = false;
      socket.emit('bot:request', (result) => {
        if (!result?.ok && result?.error) showToast(result.error);
      });
    }
  });
}

function submitJoin(wantsBot = false) {
  if (!socket) {
    setJoinError('Keine Serververbindung. Bitte lade die Seite erneut.');
    return;
  }
  const name = $('#playerName').value.trim();
  if (name.length < 2) {
    setJoinError('Dein Name braucht mindestens 2 Zeichen.');
    $('#playerName').focus();
    return;
  }
  profile = { name, avatar: selectedAvatar, ...(sessionToken ? { sessionToken } : {}) };
  pendingBot = wantsBot;
  try {
    localStorage.setItem('neonArenaProfile', JSON.stringify(profile));
  } catch (error) {
    console.warn('Could not save player profile:', error.message);
  }
  setJoinError('');
  $('#joinButton').disabled = true;
  socket.emit('join', profile, (response) => {
    $('#joinButton').disabled = false;
    if (!response?.ok) {
      pendingBot = false;
      setJoinError(response?.error ?? 'Beitritt fehlgeschlagen.');
      return;
    }
    joined = true;
    everJoined = true;
    playerIndex = response.playerIndex;
    sessionToken = response.sessionToken;
    profile.sessionToken = sessionToken;
    lastLobbyId = response.lobbyId;
    try { localStorage.setItem('neonArenaProfile', JSON.stringify(profile)); }
    catch (error) { console.warn('Could not save player profile:', error.message); }
    $('#joinScreen').classList.add('is-hidden');
    $('#waitingScreen').classList.remove('is-hidden');
    if (pendingBot) {
      pendingBot = false;
      socket.emit('bot:request', (result) => {
        if (!result?.ok && result?.error) showToast(result.error);
      });
    }
  });
}

$('#joinForm').addEventListener('submit', (event) => {
  event.preventDefault();
  submitJoin(false);
});
$('#previewButton').addEventListener('click', () => submitJoin(true));
$('#waitingBotButton').addEventListener('click', () => {
  if (!socket || !joined) return;
  socket.emit('bot:request', (response) => {
    if (!response?.ok) showToast(response?.error ?? 'Bot-Match konnte nicht gestartet werden.');
  });
});

$('#startMatchButton').addEventListener('click', () => {
  socket?.emit('match:start', { firstTo: Number(firstToSelect.value) }, (response) => {
    if (!response?.ok) showToast(response?.error ?? 'Das Duell konnte nicht gestartet werden.');
  });
});

$('#liveButton').addEventListener('click', () => {
  if (!socket) return;
  if (state?.live) {
    socket.emit('live:set', { enabled: false, token: adminToken }, (response) => {
      if (!response?.ok) showToast(response?.error ?? 'Live-Modus konnte nicht beendet werden.');
    });
    return;
  }
  if (!adminToken && query.has('admin')) adminToken = query.get('admin') ?? '';
  if (!adminToken) {
    const token = window.prompt('Admin-Token (nur nötig, wenn ADMIN_TOKEN auf dem Server gesetzt ist):');
    if (token === null) return;
    adminToken = token;
  }
  socket.emit('live:set', { enabled: true, token: adminToken }, (response) => {
    if (!response?.ok) {
      showToast(response?.error ?? 'Live-Modus konnte nicht aktiviert werden.');
      adminToken = '';
    }
  });
});

$('#soundButton').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('#soundButton').classList.toggle('active', soundEnabled);
  $('#soundButton').setAttribute('aria-label', soundEnabled ? 'Sound ausschalten' : 'Sound einschalten');
  if (soundEnabled) tone(660, 0.12);
});
$('#soundButton').classList.add('active');

try {
  const savedProfile = JSON.parse(localStorage.getItem('neonArenaProfile') ?? 'null');
  if (savedProfile?.name) {
    $('#playerName').value = savedProfile.name;
    sessionToken = typeof savedProfile.sessionToken === 'string' ? savedProfile.sessionToken : null;
  }
  if (savedProfile?.avatar && avatars.some((avatar) => avatar.id === savedProfile.avatar)) selectAvatar(savedProfile.avatar);
} catch (error) {
  console.warn('Could not restore player profile:', error.message);
}

$('#adminButton').addEventListener('click', () => $('#adminScreen').classList.remove('is-hidden'));
$('#adminClose').addEventListener('click', () => $('#adminScreen').classList.add('is-hidden'));

function adminHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-Admin-Token': $('#adminToken').value.trim()
  };
}

function renderMusicList() {
  const list = $('#musicList');
  list.replaceChildren();
  musicIds.forEach((id, index) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const isPlaylist = id.startsWith('playlist:');
    const itemId = isPlaylist ? id.slice('playlist:'.length) : id;
    link.href = isPlaylist
      ? `https://www.youtube.com/playlist?list=${encodeURIComponent(itemId)}`
      : `https://youtu.be/${itemId}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${isPlaylist ? 'Playlist' : 'Track'} ${index + 1} · ${itemId}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Track ${index + 1} entfernen`);
    remove.addEventListener('click', () => {
      musicIds.splice(index, 1);
      renderMusicList();
    });
    item.append(link, remove);
    list.append(item);
  });
}

async function loadAdminSettings() {
  $('#adminError').textContent = '';
  try {
    const response = await fetch('/api/admin/settings', { headers: adminHeaders() });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Einstellungen konnten nicht geladen werden.');
    $('#twitchChannel').value = result.channel;
    $('#oauthStatus').textContent = result.oauthConfigured ? 'TOKEN GESPEICHERT' : 'NICHT KONFIGURIERT';
    musicIds = result.music;
    renderMusicList();
  } catch (error) {
    $('#adminError').textContent = error.message;
  }
}

$('#adminToken').addEventListener('change', loadAdminSettings);
$('#adminToken').addEventListener('input', () => {
  adminToken = $('#adminToken').value.trim();
});
$('#saveSettings').addEventListener('click', async () => {
  $('#adminError').textContent = '';
  try {
    const response = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: adminHeaders(),
      body: JSON.stringify({
        channel: $('#twitchChannel').value,
        oauth: $('#twitchOAuth').value,
        music: musicIds.map((id) => id.startsWith('playlist:')
          ? `https://www.youtube.com/playlist?list=${encodeURIComponent(id.slice('playlist:'.length))}`
          : `https://youtu.be/${id}`)
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Speichern fehlgeschlagen.');
    $('#twitchOAuth').value = '';
    $('#oauthStatus').textContent = result.oauthConfigured ? 'TOKEN GESPEICHERT' : 'NICHT KONFIGURIERT';
    musicIds = result.music;
    renderMusicList();
    showToast('Einstellungen sicher gespeichert.');
  } catch (error) {
    $('#adminError').textContent = error.message;
  }
});

$('#addMusic').addEventListener('click', () => {
  const url = $('#youtubeUrl').value.trim();
  const id = youtubeMusicItem(url);
  if (!id) {
    $('#adminError').textContent = 'Bitte einen gültigen YouTube-Video- oder Playlist-Link einfügen.';
    return;
  }
  if (!musicIds.includes(id)) musicIds.push(id);
  $('#youtubeUrl').value = '';
  renderMusicList();
});

$('#adminLiveStart').addEventListener('click', () => {
  socket?.emit('live:set', { enabled: true, token: $('#adminToken').value.trim() }, (response) => {
    if (!response?.ok) $('#adminError').textContent = response?.error ?? 'Live-Modus konnte nicht gestartet werden.';
  });
});
$('#adminLiveStop').addEventListener('click', () => {
  socket?.emit('live:set', { enabled: false, token: $('#adminToken').value.trim() }, (response) => {
    if (!response?.ok) $('#adminError').textContent = response?.error ?? 'Live-Modus konnte nicht gestoppt werden.';
  });
});

function loadMusicTrack() {
  if (!musicIds.length) return;
  const item = musicIds[musicIndex % musicIds.length];
  const embedUrl = youtubeMusicEmbedUrl(item, musicIds.filter((track) => !track.startsWith('playlist:')));
  if (!embedUrl) return;
  const isPlaylist = item.startsWith('playlist:');
  const id = isPlaylist ? item.slice('playlist:'.length) : item;
  $('#musicFrame').src = embedUrl;
  $('#openMusicTrack').href = isPlaylist
    ? `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`
    : `https://www.youtube.com/watch?v=${id}`;
}

$('#musicToggle').addEventListener('click', () => {
  const player = $('.music-player');
  player.classList.toggle('open');
  if (player.classList.contains('open')) loadMusicTrack();
});
$('#nextTrack').addEventListener('click', () => {
  if (musicIds.length < 2) return;
  musicIndex = (musicIndex + 1) % musicIds.length;
  loadMusicTrack();
});

fetch('/api/public-settings')
  .then((response) => response.json())
  .then((settings) => {
    musicIds = settings.music ?? [];
    if (settings.latestRequest) {
      const requestedIndex = musicIds.indexOf(settings.latestRequest);
      if (requestedIndex >= 0) musicIndex = requestedIndex;
    }
    if (musicIds.length) {
      $('#musicDock').classList.remove('is-hidden');
      if ($('.music-player').classList.contains('open')) loadMusicTrack();
    }
  })
  .catch((error) => console.warn('Could not load music settings:', error.message));

function updateLobbyScreen() {
  if (!state) return;
  const players = state.players ?? [];
  const mine = players.findIndex((player) => profile && player.name.toLowerCase() === profile.name.toLowerCase());
  if (mine >= 0) playerIndex = mine;
  const left = players[0];
  const right = players[1];
  $('#leftName').textContent = left?.name?.toUpperCase() ?? 'SPIELER 01';
  $('#rightName').textContent = right?.name?.toUpperCase() ?? 'SPIELER 02';
  showAvatar($('#leftAvatar'), left?.avatar);
  showAvatar($('#rightAvatar'), right?.avatar);
  $('#leftScore').textContent = state.score?.[0] ?? 0;
  $('#rightScore').textContent = state.score?.[1] ?? 0;
  $('#leftStatus').textContent = left ? (left.isBot ? 'KI ONLINE' : 'CHALLENGER ONLINE') : 'SLOT FREI';
  $('#rightStatus').textContent = right ? (right.isBot ? 'KI ONLINE' : 'CHALLENGER ONLINE') : 'SLOT FREI';
  $('.pip-left').classList.toggle('ready', Boolean(left));
  $('.pip-right').classList.toggle('ready', Boolean(right));
  $('#lobbyTag').textContent = `LOBBY — ${state.lobbyId?.toUpperCase() ?? '— —'}`;
  $('#liveLabel').textContent = state.live ? 'LIVE' : 'LIVE GEHEN';
  $('#liveButton').classList.toggle('is-live', Boolean(state.live));
  if (state.firstTo && document.activeElement !== firstToSelect) firstToSelect.value = String(state.firstTo);

  const isMatch = ['countdown', 'playing', 'roundOver', 'victory'].includes(state.phase);
  if (joined && isMatch) $('#waitingScreen').classList.add('is-hidden');
  else if (joined && state.phase === 'lobby') {
    $('#waitingScreen').classList.remove('is-hidden');
    showAvatar($('#waitingAvatar'), profile?.avatar);
    $('#waitingPlayerOne').textContent = `${players[0]?.name?.toUpperCase() ?? 'PLAYER 01'} · ${players[0]?.name?.toLowerCase() === profile?.name?.toLowerCase() ? 'DU' : 'ONLINE'}`;
    $('#waitingPlayerTwo').textContent = players[1] ? `${players[1].name.toUpperCase()} · ONLINE` : 'PLAYER 02 · OFFEN';
    $('#waitingBotButton').classList.toggle('is-hidden', players.length !== 1);
    $('#startMatchButton').classList.toggle('is-hidden', players.length !== 2 || playerIndex !== 0);
    const ownStats = players.find((player) => player.name.toLowerCase() === profile?.name?.toLowerCase());
    if (ownStats) {
      $('#profileElo').textContent = `${ownStats.elo} ELO`;
      $('#profileBadge').textContent = ownStats.badge;
      $('#profileRecord').textContent = `${ownStats.wins} SIEGE · ${ownStats.matches} MATCHES`;
      $('#profilePoints').textContent = `${ownStats.points} PUNKTE`;
    }
  }
  if (state.music) {
    musicIds = state.music;
    $('#musicDock').classList.toggle('is-hidden', musicIds.length === 0);
  }
  if (!joined && everJoined && state.phase === 'lobby' && state.lobbyId !== lastLobbyId) {
    lastLobbyId = state.lobbyId;
    emitJoin();
  }

  $('#roundLabel').textContent = state.phase === 'lobby'
    ? 'WARTERAUM'
    : `ROUND ${String(state.round ?? 0).padStart(2, '0')} · GAME ${state.game?.number ?? '—'}/50`;
  const gameId = state.game?.id ?? '';
  if (!gameId) {
    lastGameId = '';
  }
  else if (gameId !== lastGameId) {
    lastGameId = gameId;
    lastPulse = 0;
    if (state.phase === 'countdown') showGameIntro(state.game);
  }
  if (state.game) {
    $('#gameName').textContent = state.game.name.toUpperCase();
    $('#objective').textContent = state.game.objective;
    $('#controlsLabel').textContent = state.game.controls;
  } else {
    $('#gameName').textContent = state.phase === 'lobby' ? 'DIE ARENA WARTET' : 'GG!';
    $('#objective').textContent = state.phase === 'lobby' ? 'Tritt bei und sichere dir deinen Platz im Duell.' : 'Das nächste Match wird vorbereitet …';
    $('#controlsLabel').textContent = `50 SPIELE · FIRST TO ${state.firstTo ?? 5} · GLHF`;
  }

  if (state.phase !== lastPhase) {
    if (state.phase === 'countdown') lastCount = '';
    if (lastPhase === 'countdown' && state.phase === 'playing') {
      showCountdown('GO!');
      playCue('GO!');
    }
    if (state.phase === 'roundOver') {
      const progress = state.gameState?.progress ?? [0, 0];
      const winnerIndex = progress[0] === progress[1] ? -1 : progress[0] > progress[1] ? 0 : 1;
      const roundWinner = winnerIndex >= 0 ? players[winnerIndex]?.name : null;
      showBanner(roundWinner ? `${roundWinner.toUpperCase()} WINS ROUND` : 'DRAW · NEXT ROUND');
      playCue(roundWinner ? 'win' : 'tap');
    }
    if (state.phase === 'victory') {
      showBanner(`🏆 ${state.winner?.toUpperCase() ?? 'CHAMPION'} · CHAMPION`);
      playCue('win');
    }
    lastPhase = state.phase;
  }

  if (state.phase === 'countdown') {
    const count = Math.max(0, Math.ceil((state.phaseEndsAt - Date.now() - serverClockOffset) / 1_000));
    const cue = count > 0 ? String(count) : 'GO!';
    if (cue !== lastCount) {
      lastCount = cue;
      showCountdown(cue);
      playCue(cue);
    }
  }

  if (state.gameState) {
    const pulse = Number(state.gameState.pulse) || 0;
    if (pulse > lastPulse + 0.25) burstParticles();
    lastPulse = pulse;
  }
}

function showCountdown(text) {
  const el = $('#countdown');
  el.textContent = text;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

function showBanner(text) {
  const el = $('#roundBanner');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function showGameIntro(game) {
  $('#gameIntroName').textContent = `GAME ${game.number} · ${game.name.toUpperCase()}`;
  $('#gameIntroObjective').textContent = game.objective;
  $('#gameIntroControls').textContent = `${game.controls} · ZIEHEN ZUM STEUERN`;
  const intro = $('#gameIntro');
  intro.classList.remove('show');
  void intro.offsetWidth;
  intro.classList.add('show');
  clearTimeout(gameIntroTimeout);
  gameIntroTimeout = setTimeout(() => intro.classList.remove('show'), 3_000);
}

function burstParticles() {
  if (!state?.gameState) return;
  for (let i = 0; i < 22; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 3;
    particles.push({
      x: canvasWidth * 0.5 + (Math.random() - 0.5) * 70,
      y: canvasHeight * 0.5 + (Math.random() - 0.5) * 55,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + Math.random() * 0.5,
      color: Math.random() > 0.5 ? '#41e9ff' : '#ff4dc4'
    });
  }
  shake = 5;
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvasWidth = Math.max(1, rect.width);
  canvasHeight = Math.max(1, rect.height);
  canvas.width = Math.floor(canvasWidth * pixelRatio);
  canvas.height = Math.floor(canvasHeight * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  staticStars = Array.from({ length: Math.floor((canvasWidth * canvasHeight) / 5_500) + 32 }, (_, i) => ({
    x: ((i * 197 + 31) % 997) / 997 * canvasWidth,
    y: ((i * 389 + 17) % 991) / 991 * canvasHeight,
    size: 0.4 + (i % 5) * 0.18,
    alpha: 0.15 + (i % 4) * 0.12
  }));
}

function roundedRect(x, y, w, h, radius) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  const r = Math.max(0, Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(time) {
  const gradient = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
  gradient.addColorStop(0, '#0b1020');
  gradient.addColorStop(0.5, '#0a0c1a');
  gradient.addColorStop(1, '#160b21');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  for (const star of staticStars) {
    ctx.globalAlpha = star.alpha * (0.7 + Math.sin(time * 0.001 + star.x) * 0.3);
    ctx.fillStyle = '#b7cfff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  const grid = Math.max(26, canvasWidth / 28);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(116, 135, 255, .055)';
  ctx.beginPath();
  for (let x = 0; x < canvasWidth; x += grid) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvasHeight);
  }
  for (let y = 0; y < canvasHeight; y += grid) {
    ctx.moveTo(0, y);
    ctx.lineTo(canvasWidth, y);
  }
  ctx.stroke();
  const glow = ctx.createRadialGradient(canvasWidth / 2, canvasHeight / 2, 0, canvasWidth / 2, canvasHeight / 2, canvasWidth * 0.58);
  glow.addColorStop(0, 'rgba(44, 49, 112, .23)');
  glow.addColorStop(1, 'rgba(4, 5, 12, .12)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
}

function drawStage(time, displayState = state) {
  const game = displayState?.game;
  const gameState = displayState?.gameState;
  const gameId = game?.id ?? '';
  if (canvas.dataset.gameId !== gameId) {
    canvas.dataset.gameId = gameId;
    particles = [];
    shake = 0;
  }
  const accent = game?.accent ?? (game?.id ? gameAccent(game.id) : '#41e9ff');
  const middle = canvasWidth / 2;
  ctx.save();
  if (shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= 0.82;
  }
  drawBackground(time);
  drawArenaHud(game, gameState);

  const pulse = gameState?.pulse ?? 0;
  ctx.strokeStyle = `rgba(131, 143, 255, ${0.14 + pulse * 0.16})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(middle, 18);
  ctx.lineTo(middle, canvasHeight - 18);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < 2; i += 1) {
    const x0 = i * middle;
    const hue = i ? '#ff4dc4' : '#41e9ff';
    ctx.save();
    ctx.strokeStyle = i ? 'rgba(255,77,196,.16)' : 'rgba(65,233,255,.16)';
    ctx.shadowColor = hue;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 1;
    roundedRect(x0 + 14, 14, middle - 28, canvasHeight - 28, 12);
    ctx.stroke();
    ctx.restore();

    const target = gameState?.showTargets ? gameState.targets?.[i] : null;
    if (target) {
      const tx = x0 + middle * target.x;
      const ty = target.y * canvasHeight;
      const ring = 12 + Math.sin(time / 190 + i) * 3;
      ctx.save();
      ctx.strokeStyle = hue;
      ctx.fillStyle = hue;
      ctx.shadowColor = hue;
      ctx.shadowBlur = 18;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tx, ty, ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, ty, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(tx, ty, ring * 1.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const actor = gameState?.actors?.[i];
    const actorX = x0 + middle * (actor?.x ?? 0.5);
    const actorY = (actor?.y ?? 0.5) * canvasHeight;
    drawActor(actorX, actorY, hue, i, time, displayState?.players?.[i]?.avatar);

    const score = gameState?.progress?.[i] ?? 0;
    const barX = x0 + 22;
    const barY = canvasHeight - 26;
    const barW = middle - 44;
    roundedRect(barX, barY, barW, 4, 3);
    ctx.fillStyle = 'rgba(190,198,255,.12)';
    ctx.fill();
    roundedRect(barX, barY, barW * score / 100, 4, 3);
    ctx.fillStyle = hue;
    ctx.shadowColor = hue;
    ctx.shadowBlur = 9;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(218,224,255,.5)';
    ctx.font = '8px "DM Mono", monospace';
    ctx.textAlign = i ? 'right' : 'left';
    ctx.fillText(`${Math.round(score)}%`, i ? barX + barW : barX, barY - 6);
  }

  drawGameObjects(gameState?.objects, accent);
  drawMechanic(time, game?.mechanic, accent, middle);
  updateParticles();
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life * 1.5);
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 10;
    ctx.fillRect(particle.x, particle.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawGameObjects(objects, accent) {
  if (!Array.isArray(objects)) return;
  for (const object of objects) {
    if (!Number.isFinite(object?.x) || !Number.isFinite(object?.y)) continue;
    const x = object.x * canvasWidth;
    const y = object.y * canvasHeight;
    const size = Math.max(3, Math.min(42, (Number(object.size) || 0.025) * Math.min(canvasWidth, canvasHeight)));
    const color = object.owner === 1 ? '#ff4dc4' : object.owner === 0 ? '#41e9ff' : accent;
    const kind = String(object.kind || 'orb');
    const linear = /wall|rope|beam|gate|hoop|frame|grid|board|pipe|pad|ring|trail|territory|dial/.test(kind);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = Math.max(1.2, size * 0.075);
    if (/puck|ball|football|basketball|volleyball|golf-ball|tennis-ball|breakout-ball|pool-ball|stone|bobber|fish|asteroid|meteor|fruit|virus|rock|bomb|cannonball|arrow|torpedo|laser|shuriken|knife$/.test(kind)) {
      drawArcadeOrb(kind, x, y, size, color);
    } else if (/knife-wheel|dartboard|curling-house|raid-boss|safe-dial|sonar-contact/.test(kind)) {
      drawArcadeTarget(kind, x, y, size, color);
    } else if (/car|ship|rocket|bird|hammer|goalkeeper|boxer|sumo|guard/.test(kind)) {
      drawArcadeActor(kind, x, y, size, color, object.owner);
    } else if (/nought|cross|connect-token|paper|hidden-choice|rock$|scissors|simon-/.test(kind)) {
      drawArcadeToken(kind, x, y, size, color);
    } else if (linear || /brick|pipe|territory|stack|memory-grid|net|pad|rope|corridor|block/.test(kind)) {
      drawArcadeStructure(kind, x, y, size, color);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, size * 1.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawArenaHud(game, gameState) {
  if (!game) return;
  const compact = canvasWidth < 520;
  const title = game.name.toUpperCase();
  const label = compact && title.length > 21 ? `${title.slice(0, 19)}…` : title;
  const x = 20;
  const y = 20;
  ctx.save();
  ctx.font = `500 ${compact ? 8 : 9}px "DM Mono", monospace`;
  const width = Math.max(1, Math.min(canvasWidth - 40, ctx.measureText(label).width + 26));
  roundedRect(x, y, width, 25, 6);
  ctx.fillStyle = 'rgba(7, 9, 20, .76)';
  ctx.fill();
  ctx.strokeStyle = `${game.accent ?? '#41e9ff'}66`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = game.accent ?? '#41e9ff';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 9;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 12, y + 13, width - 24);
  ctx.shadowBlur = 0;

  if (gameState?.scene) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(211, 220, 255, .46)';
    ctx.font = '8px "DM Mono", monospace';
    ctx.fillText(`SIM // ${gameState.scene.toUpperCase()}`, canvasWidth - 20, y + 13, Math.max(80, canvasWidth * 0.42));
  }
  ctx.restore();
}

function drawArcadeOrb(kind, x, y, size, color) {
  if (/laser|arrow|torpedo/.test(kind)) {
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, size * 0.42);
    ctx.beginPath();
    ctx.moveTo(x - size * 1.8, y + size * 0.45);
    ctx.lineTo(x + size * 1.8, y - size * 0.45);
    ctx.stroke();
    return;
  }
  if (/shuriken|knife$/.test(kind)) {
    ctx.translate(x, y);
    ctx.rotate(performance.now() / 360);
    ctx.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const radius = point % 2 ? size * 0.38 : size;
      const angle = point * Math.PI / 4;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }
  const gradient = ctx.createRadialGradient(x - size * 0.35, y - size * 0.38, 1, x, y, size);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.25, color);
  gradient.addColorStop(1, `${color}22`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size * 1.24, 0, Math.PI * 2);
  ctx.stroke();
  if (/basketball|volleyball|pool-ball/.test(kind)) {
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x + size, y);
    ctx.moveTo(x, y - size);
    ctx.lineTo(x, y + size);
    ctx.stroke();
  }
  if (/bomb/.test(kind)) {
    ctx.beginPath();
    ctx.moveTo(x + size * 0.35, y - size * 0.8);
    ctx.quadraticCurveTo(x + size, y - size * 1.6, x + size * 1.15, y - size * 1.1);
    ctx.stroke();
  }
}

function drawArcadeTarget(kind, x, y, size, color) {
  ctx.beginPath();
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.globalAlpha = 1 - ring * 0.12;
    ctx.beginPath();
    ctx.arc(x, y, size * ring * 0.38, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.1, 0, Math.PI * 2);
  ctx.fill();
  if (/sonar/.test(kind)) {
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.arc(x, y, size * 1.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawArcadeActor(kind, x, y, size, color, owner) {
  if (/goalkeeper|guard|boxer|sumo/.test(kind)) {
    roundedRect(x - size * 1.1, y - size * 0.45, size * 2.2, size * 0.9, size * 0.3);
    ctx.fill();
    ctx.stroke();
    return;
  }
  ctx.translate(x, y);
  ctx.rotate(owner === 1 ? Math.PI : 0);
  ctx.beginPath();
  ctx.moveTo(size * 1.25, 0);
  ctx.lineTo(-size * 0.7, -size * 0.78);
  ctx.lineTo(-size * 0.42, 0);
  ctx.lineTo(-size * 0.7, size * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawArcadeToken(kind, x, y, size, color) {
  if (/cross|shuriken/.test(kind)) {
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, size * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - size * 0.65, y - size * 0.65);
    ctx.lineTo(x + size * 0.65, y + size * 0.65);
    ctx.moveTo(x + size * 0.65, y - size * 0.65);
    ctx.lineTo(x - size * 0.65, y + size * 0.65);
    ctx.stroke();
  } else if (/nought/.test(kind)) {
    ctx.beginPath();
    ctx.arc(x, y, size * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    roundedRect(x - size * 0.7, y - size * 0.7, size * 1.4, size * 1.4, size * 0.35);
    ctx.fill();
    ctx.stroke();
  }
}

function drawArcadeStructure(kind, x, y, size, color) {
  if (/territory|connect|memory-grid|brick|pipe|stack/.test(kind)) {
    roundedRect(x - size, y - size, size * 2, size * 2, Math.max(2, size * 0.18));
    ctx.globalAlpha = 0.34;
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.stroke();
    return;
  }
  if (/hoop|ring|dial|house/.test(kind)) {
    for (let ring = 1; ring <= 3; ring += 1) {
      ctx.globalAlpha = 0.9 - ring * 0.2;
      ctx.beginPath();
      ctx.arc(x, y, size * ring * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  const horizontal = !/gate|pipe|pad|corridor/.test(kind);
  ctx.lineCap = 'round';
  ctx.lineWidth = /trail/.test(kind) ? Math.max(2, size * 0.26) : Math.max(2, size * 0.16);
  ctx.globalAlpha = /trail/.test(kind) ? 0.72 : 0.56;
  ctx.beginPath();
  if (horizontal) {
    ctx.moveTo(x - size * 1.4, y);
    ctx.lineTo(x + size * 1.4, y);
  } else {
    ctx.moveTo(x, y - size * 1.4);
    ctx.lineTo(x, y + size * 1.4);
  }
  ctx.stroke();
  if (/laser|corridor|beam/.test(kind)) {
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = size * 0.85;
    ctx.stroke();
  }
}

function gameAccent(id) {
  const playerColor = id === 'game02' || id === 'game13' ? '#b55cff' : '#41e9ff';
  return playerColor;
}

function drawActor(x, y, color, index, time, avatarId) {
  const radius = Math.max(16, Math.min(25, canvasWidth * 0.024));
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#090b18';
  ctx.fill();
  const image = avatarImages.get(avatarId);
  if (image?.complete && image.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  } else {
    const gradient = ctx.createRadialGradient(x - radius * .25, y - radius * .3, 1, x, y, radius);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(.24, color);
    gradient.addColorStop(1, index ? 'rgba(255,77,196,.06)' : 'rgba(65,233,255,.06)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.globalAlpha = .5;
  ctx.beginPath();
  ctx.arc(x, y, radius + 7 + Math.sin(time / 240 + index) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawMechanic(time, mechanic, color, middle) {
  const cx = middle;
  const cy = canvasHeight * .5;
  const phase = time / 480;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = .62;
  ctx.shadowColor = color;
  ctx.shadowBlur = 15;
  ctx.lineWidth = 1.5;
  if (['aim', 'precision', 'shoot', 'throw'].includes(mechanic)) {
    const radius = Math.min(canvasHeight * .16, 68);
    for (let n = 0; n < 3; n += 1) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.38 + n * .31), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-radius, 0); ctx.lineTo(radius, 0);
    ctx.moveTo(0, -radius); ctx.lineTo(0, radius);
    ctx.stroke();
  } else if (mechanic === 'tug') {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-Math.min(middle * .3, 110), 0);
    ctx.lineTo(Math.min(middle * .3, 110), 0);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    for (const x of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.arc(x + Math.sin(phase) * 5, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (['timing', 'rhythm'].includes(mechanic)) {
    const radius = Math.min(canvasHeight * .18, 74);
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI * .83, Math.PI * .83);
    ctx.stroke();
    const angle = phase % (Math.PI * 1.66) - Math.PI * .83;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (mechanic === 'balance') {
    const width = Math.min(middle * .55, 180);
    ctx.beginPath();
    ctx.moveTo(-width / 2, 20 + Math.sin(phase) * 8);
    ctx.lineTo(width / 2, -20 + Math.sin(phase) * 8);
    ctx.moveTo(-10, 34);
    ctx.lineTo(10, 34);
    ctx.lineTo(0, 20);
    ctx.closePath();
    ctx.stroke();
  } else if (['dodge', 'survival'].includes(mechanic)) {
    const radius = Math.min(canvasHeight * .22, 94);
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.rotate(phase * .4);
    for (let n = 0; n < 4; n += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(radius * .65, 0);
      ctx.lineTo(radius, 0);
      ctx.stroke();
    }
    ctx.restore();
  } else if (mechanic === 'race') {
    const width = Math.min(middle * .55, 180);
    ctx.beginPath();
    ctx.moveTo(-width / 2, -canvasHeight * .22);
    ctx.lineTo(-width / 2, canvasHeight * .22);
    ctx.moveTo(width / 2, -canvasHeight * .22);
    ctx.lineTo(width / 2, canvasHeight * .22);
    ctx.stroke();
    for (let n = -2; n <= 2; n += 1) {
      const offset = (phase * 16 + n * 24) % 96 - 48;
      ctx.globalAlpha = .2 + (n + 2) * .06;
      ctx.beginPath();
      ctx.moveTo(-30, offset); ctx.lineTo(30, offset);
      ctx.stroke();
    }
  } else if (mechanic === 'tap') {
    for (let n = 0; n < 4; n += 1) {
      const angle = n * Math.PI / 2 + phase * .2;
      const x = Math.cos(angle) * 34;
      const y = Math.sin(angle) * 34;
      const radius = 5 + (n === Math.floor(phase) % 4 ? 5 : 0);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (['memory', 'sequence'].includes(mechanic)) {
    const active = Math.floor(phase) % 5;
    ctx.beginPath();
    for (let n = 0; n < 5; n += 1) {
      const x = (n - 2) * 25;
      const y = Math.sin(n * 1.1) * 22;
      if (n === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      ctx.globalAlpha = n === active ? .95 : .25;
      ctx.beginPath();
      ctx.arc(x, y, n === active ? 7 : 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  } else if (['strategy', 'choice'].includes(mechanic)) {
    const cell = 23;
    for (let x = -cell; x <= cell; x += cell) {
      for (let y = -cell; y <= cell; y += cell) {
        ctx.strokeRect(x - 9, y - 9, 18, 18);
      }
    }
  } else if (['combat', 'boxing', 'duel', 'soccer'].includes(mechanic)) {
    const radius = Math.min(canvasHeight * .15, 60);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-radius * .55, -radius * .2);
    ctx.lineTo(radius * .55, radius * .2);
    ctx.moveTo(-radius * .55, radius * .2);
    ctx.lineTo(radius * .55, -radius * .2);
    ctx.stroke();
  } else {
    const radius = Math.min(canvasHeight * .14, 58);
    ctx.rotate(phase * .24);
    for (let n = 0; n < 6; n += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(radius * .35, 0);
      ctx.lineTo(radius, 0);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * .3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function updateParticles() {
  particles = particles.filter((particle) => particle.life > 0);
  for (const particle of particles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vx *= .97;
    particle.vy *= .97;
    particle.life -= .018;
  }
}

function interpolateValue(previous, current, amount) {
  return Number.isFinite(previous) && Number.isFinite(current)
    ? previous + (current - previous) * amount
    : current;
}

function interpolateArray(previous, current, amount, fields) {
  if (!Array.isArray(previous) || !Array.isArray(current)) return current;
  return current.map((item, index) => {
    const oldItem = previous[index];
    if (oldItem === undefined || oldItem === null || item === undefined || item === null) return item;
    if (typeof item === 'number') return interpolateValue(oldItem, item, amount);
    if (fields.includes('kind') && (oldItem.kind !== item.kind || oldItem.owner !== item.owner)) return item;
    const result = { ...item };
    for (const field of fields) result[field] = interpolateValue(oldItem[field], item[field], amount);
    return result;
  });
}

function renderStateAt(time) {
  if (!previousState || !state?.gameState || state.phase !== 'playing' || previousState.phase !== 'playing' ||
      previousState.game?.id !== state.game?.id || !previousState.gameState) return state;
  const amount = Math.max(0, Math.min(1, (time - stateReceivedAt) / snapshotDuration));
  const previous = previousState.gameState;
  const current = state.gameState;
  return {
    ...state,
    gameState: {
      ...current,
      actors: interpolateArray(previous.actors, current.actors, amount, ['x', 'y']),
      targets: interpolateArray(previous.targets, current.targets, amount, ['x', 'y']),
      progress: interpolateArray(previous.progress, current.progress, amount, []),
      objects: interpolateArray(previous.objects, current.objects, amount, ['kind', 'x', 'y', 'size'])
    }
  };
}

function frame(time) {
  const dt = Math.min(.05, (time - lastFrame) / 1_000 || .016);
  lastFrame = time;
  drawStage(time, renderStateAt(time));
  if (pointerPressed || pointerSecondary) sendInput();
  requestAnimationFrame(frame);
}

function sendInput(force = false) {
  if (!socket || !joined || state?.phase !== 'playing' || playerIndex < 0) return;
  const now = performance.now();
  if (!force && now - lastInputSent < 35) return;
  lastInputSent = now;
  socket.emit('input', {
    x: pointerPosition.x,
    y: pointerPosition.y,
    primary: pointerPressed,
    secondary: pointerSecondary
  });
}

function releasePointerInput(force = false) {
  clearTimeout(pointerReleaseTimer);
  const remaining = 100 - (performance.now() - pointerPressedAt);
  if (!force && pointerPressed && remaining > 0) {
    pointerReleaseTimer = setTimeout(() => releasePointerInput(true), remaining);
    return;
  }
  pointerPressed = false;
  pointerSecondary = false;
  sendInput(true);
}

function updatePointer(event) {
  const bounds = canvas.getBoundingClientRect();
  const screenX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  const screenY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
  pointerPosition = {
    x: playerIndex === 1 ? Math.max(0, Math.min(1, (screenX - .5) * 2)) : Math.max(0, Math.min(1, screenX * 2)),
    y: screenY
  };
}

canvas.addEventListener('pointerdown', (event) => {
  if (state?.phase !== 'playing' || !joined) return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  if (!activePointers.size && (pointerPressed || pointerSecondary)) releasePointerInput(true);
  const isSecondary = event.button === 2 || event.shiftKey
    || (event.pointerType === 'touch' && activePointers.size > 0);
  activePointers.add(event.pointerId);
  updatePointer(event);
  clearTimeout(pointerReleaseTimer);
  if (isSecondary) pointerSecondary = true;
  else {
    pointerSecondary = false;
    pointerPressed = true;
    pointerPressedAt = performance.now();
  }
  tone(250, .035, 'sine', .02);
  sendInput(true);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') event.preventDefault();
  updatePointer(event);
  if (pointerPressed || pointerSecondary) sendInput();
});
canvas.addEventListener('pointerup', (event) => {
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  activePointers.delete(event.pointerId);
  if (activePointers.size) return;
  releasePointerInput();
});
canvas.addEventListener('pointercancel', (event) => {
  activePointers.delete(event.pointerId);
  if (activePointers.size) return;
  releasePointerInput(true);
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    pointerPressed = true;
    sendInput(true);
  }
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
    pointerSecondary = true;
    sendInput(true);
  }
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') pointerPressed = false;
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') pointerSecondary = false;
  sendInput(true);
});
window.addEventListener('blur', () => {
  activePointers.clear();
  releasePointerInput(true);
});

if (socket) {
  socket.on('connect', () => {
    $('#connectionText').textContent = 'ONLINE';
    $('.connection').classList.add('online');
    if (everJoined && profile) {
      joined = false;
      emitJoin();
    }
  });
  socket.on('disconnect', () => {
    $('#connectionText').textContent = 'RECONNECTING';
    $('.connection').classList.remove('online');
    joined = false;
  });
  socket.on('connect_error', () => {
    $('#connectionText').textContent = 'OFFLINE';
    $('.connection').classList.remove('online');
  });
  socket.on('state', (nextState) => {
    const previousLobbyId = lastLobbyId;
    if (state && state.phase === 'playing' && nextState.phase === 'playing' && state.game?.id === nextState.game?.id) {
      previousState = state;
      const interval = nextState.serverTime - state.serverTime;
      if (Number.isFinite(interval) && interval > 0) snapshotDuration = Math.max(50, Math.min(200, interval));
      stateReceivedAt = performance.now();
    } else {
      previousState = null;
    }
    state = nextState;
    serverClockOffset = (nextState.serverTime ?? Date.now()) - Date.now();
    if (state.lobbyId !== previousLobbyId) {
      lastLobbyId = state.lobbyId;
      if (everJoined && profile) {
        joined = false;
        emitJoin();
      }
    }
    updateLobbyScreen();
  });
  socket.on('settings:public', (settings) => {
    musicIds = settings.music ?? [];
    if (settings.latestRequest) {
      const requestedIndex = musicIds.indexOf(settings.latestRequest);
      if (requestedIndex >= 0) musicIndex = requestedIndex;
    }
    $('#musicDock').classList.toggle('is-hidden', musicIds.length === 0);
    if (!musicIds.length) $('#musicFrame').src = 'about:blank';
    else if ($('.music-player').classList.contains('open')) {
      musicIndex %= musicIds.length;
      loadMusicTrack();
    }
  });
}

window.addEventListener('resize', resizeCanvas, { passive: true });
window.visualViewport?.addEventListener('resize', resizeCanvas, { passive: true });
resizeCanvas();
requestAnimationFrame(frame);

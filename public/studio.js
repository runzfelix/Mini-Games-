import { youtubeMusicEmbedUrl, youtubeMusicItem } from './youtube.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#programCanvas');
const context = canvas.getContext('2d');
const video = $('#screenVideo');
const sceneList = $('#sceneList');
const sceneTitle = $('#sceneTitle');
const sceneSubtitle = $('#sceneSubtitle');
const accentColor = $('#accentColor');
const message = $('#studioMessage');
const status = $('.status');
const statusText = $('#statusText');
const screenAudioStatus = $('#screenAudioStatus');
const musicPlayer = $('#musicPlayer');
const youtubeMusicFrame = $('#youtubeMusicFrame');
const liveMessage = $('#liveMessage');
const liveStatus = $('#twitchStreamStatus');

const scenes = [
  { id: 'pause', name: 'PAUSENBILD', type: 'pause', title: 'BIN GLEICH ZURÜCK', subtitle: 'Kurze Pause — gleich geht es weiter', color: '#45e8ff' },
  { id: 'screen', name: 'BILDSCHIRM', type: 'screen', title: 'LIVE', subtitle: 'Neon Arena', color: '#45e8ff' }
];

let activeSceneId = scenes[0].id;
let displayStream = null;
let microphoneStream = null;
let audioContext = null;
let outputMix = null;
let microphoneGain = null;
let screenGain = null;
let musicGain = null;
let musicSource = null;
let recorder = null;
let liveRecorder = null;
let broadcastStream = null;
let broadcastSocket = null;
let broadcastChunkChain = Promise.resolve();
let pendingBroadcastChunks = 0;
let liveActive = false;
let stoppingLive = false;
let remoteBroadcastEnded = false;
let streamKeyConfigured = false;
let streamServerLive = false;
let recordedChunks = [];
let musicObjectUrl = null;
let recordingStartedAt = 0;

function activeScene() {
  return scenes.find((scene) => scene.id === activeSceneId) ?? scenes[0];
}

function setMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
}

function setStatus(text, mode = 'ready') {
  statusText.textContent = text;
  status.classList.toggle('ready', mode === 'ready');
  status.classList.toggle('recording', mode === 'recording');
  status.classList.toggle('live', mode === 'live');
}

function updateStudioStatus() {
  if (liveActive) {
    setStatus('LIVE AUF TWITCH', 'live');
    $('#previewBadge').textContent = 'LIVE';
  } else if (recorder && recorder.state !== 'inactive') {
    setStatus('AUFNAHME', 'recording');
    $('#previewBadge').textContent = 'AUFNAHME';
  } else {
    setStatus('BEREIT');
    $('#previewBadge').textContent = 'VORSCHAU';
  }
}

function setLiveMessage(text, isError = false) {
  liveMessage.textContent = text;
  liveMessage.classList.toggle('error', isError);
}

function updateLiveControls() {
  const tokenAvailable = Boolean($('#adminToken').value.trim());
  $('#saveStreamKeyButton').disabled = !tokenAvailable || liveActive;
  $('#removeStreamKeyButton').disabled = !tokenAvailable || !streamKeyConfigured || liveActive;
  $('#startLiveButton').disabled = !tokenAvailable || !streamKeyConfigured || streamServerLive;
  $('#stopLiveButton').disabled = !liveActive || stoppingLive;
}

function renderSceneList() {
  sceneList.replaceChildren();
  for (const scene of scenes) {
    const button = document.createElement('button');
    button.className = 'scene-item';
    button.type = 'button';
    button.setAttribute('aria-pressed', String(scene.id === activeSceneId));
    const typeLabel = document.createElement('span');
    typeLabel.textContent = scene.type === 'pause' ? 'PAUSEN-SZENE' : 'BILDSCHIRMQUELLE';
    const name = document.createElement('strong');
    name.textContent = scene.name;
    button.append(typeLabel, name);
    button.addEventListener('click', () => selectScene(scene.id));
    sceneList.append(button);
  }
}

function selectScene(id) {
  const scene = scenes.find((candidate) => candidate.id === id);
  if (!scene) return;
  activeSceneId = scene.id;
  sceneTitle.value = scene.title;
  sceneSubtitle.value = scene.subtitle;
  accentColor.value = scene.color;
  $('#activeSceneName').textContent = scene.name;
  renderSceneList();
}

function updateSceneText() {
  const scene = activeScene();
  scene.title = sceneTitle.value.trim();
  scene.subtitle = sceneSubtitle.value.trim();
  scene.color = accentColor.value;
}

function drawWrappedText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let lineIndex = 0;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width > maxWidth && line) {
      context.fillText(line, x, y + lineIndex * lineHeight);
      line = word;
      lineIndex += 1;
    } else line = candidate;
  }
  if (line) context.fillText(line, x, y + lineIndex * lineHeight);
}

function drawPauseScene(scene, time) {
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#11172b');
  gradient.addColorStop(0.55, '#080a14');
  gradient.addColorStop(1, '#1b1027');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.save();
  context.strokeStyle = `${scene.color}18`;
  context.lineWidth = 1;
  const offset = (time / 80) % 80;
  for (let x = -80; x < canvas.width + 80; x += 80) {
    context.beginPath();
    context.moveTo(x + offset, 0);
    context.lineTo(x + offset, canvas.height);
    context.stroke();
  }
  for (let y = -80; y < canvas.height + 80; y += 80) {
    context.beginPath();
    context.moveTo(0, y + offset);
    context.lineTo(canvas.width, y + offset);
    context.stroke();
  }
  context.restore();

  const glow = context.createRadialGradient(canvas.width / 2, canvas.height / 2, 20, canvas.width / 2, canvas.height / 2, 570);
  glow.addColorStop(0, `${scene.color}20`);
  glow.addColorStop(1, '#080a1200');
  context.fillStyle = glow;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = scene.color;
  context.font = '500 20px "DM Mono", monospace';
  context.fillText('NEON ARENA  /  PAUSE', canvas.width / 2, 237);
  context.shadowColor = `${scene.color}88`;
  context.shadowBlur = 35;
  context.fillStyle = '#f4f6ff';
  context.font = '700 64px "Space Grotesk", sans-serif';
  drawWrappedText(scene.title || 'BIN GLEICH ZURÜCK', canvas.width / 2, 335, 1000, 75);
  context.shadowBlur = 0;
  context.fillStyle = '#b7bfd3';
  context.font = '400 25px "Space Grotesk", sans-serif';
  drawWrappedText(scene.subtitle, canvas.width / 2, 430, 920, 34);
  context.fillStyle = `${scene.color}bb`;
  context.fillRect(canvas.width / 2 - 48, 488, 96, 3);
  context.textAlign = 'left';
}

function drawScreenScene(scene) {
  context.fillStyle = '#05070c';
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (displayStream && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
    const scale = Math.min(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
    const width = video.videoWidth * scale;
    const height = video.videoHeight * scale;
    context.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  } else {
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#eef1ff';
    context.font = '600 30px "Space Grotesk", sans-serif';
    context.fillText('BILDSCHIRMFREIGABE STARTEN', canvas.width / 2, canvas.height / 2 - 12);
    context.fillStyle = '#969db4';
    context.font = '400 18px "Space Grotesk", sans-serif';
    context.fillText('Wähle ein Fenster, einen Tab oder den gesamten Bildschirm.', canvas.width / 2, canvas.height / 2 + 28);
    context.textAlign = 'left';
  }

  const title = scene.title.trim();
  const subtitle = scene.subtitle.trim();
  if (!title && !subtitle) return;
  const panelHeight = subtitle ? 104 : 70;
  const gradient = context.createLinearGradient(0, canvas.height - panelHeight - 55, 0, canvas.height);
  gradient.addColorStop(0, '#080a1200');
  gradient.addColorStop(0.45, '#080a12bb');
  gradient.addColorStop(1, '#080a12f2');
  context.fillStyle = gradient;
  context.fillRect(0, canvas.height - panelHeight - 55, canvas.width, panelHeight + 55);
  context.fillStyle = scene.color;
  context.fillRect(56, canvas.height - panelHeight + 6, 4, panelHeight - 10);
  context.fillStyle = '#f4f6ff';
  context.textBaseline = 'middle';
  context.font = '700 30px "Space Grotesk", sans-serif';
  context.fillText(title, 78, canvas.height - panelHeight + (subtitle ? 34 : 34), canvas.width - 130);
  context.fillStyle = '#c0c6d9';
  context.font = '400 17px "Space Grotesk", sans-serif';
  context.fillText(subtitle, 78, canvas.height - 30, canvas.width - 130);
}

function drawFrame(time) {
  updateSceneText();
  const scene = activeScene();
  if (scene.type === 'pause') drawPauseScene(scene, time);
  else drawScreenScene(scene);
  requestAnimationFrame(drawFrame);
}

async function ensureAudioGraph() {
  if (!audioContext) {
    audioContext = new AudioContext();
    outputMix = audioContext.createMediaStreamDestination();

    microphoneGain = audioContext.createGain();
    microphoneGain.connect(outputMix);

    screenGain = audioContext.createGain();
    screenGain.connect(outputMix);

    musicGain = audioContext.createGain();
    musicGain.connect(outputMix);
    musicGain.connect(audioContext.destination);

    if (musicPlayer.src) connectMusicSource();
  }
  if (audioContext.state === 'suspended') await audioContext.resume();
}

function connectMusicSource() {
  if (!audioContext || musicSource || !musicPlayer.src) return;
  musicSource = audioContext.createMediaElementSource(musicPlayer);
  musicSource.connect(musicGain);
}

function updateGain(gainNode, sliderSelector, outputSelector) {
  const value = Number($(sliderSelector).value);
  $(outputSelector).value = `${value}%`;
  if (gainNode) gainNode.gain.value = value / 100;
}

function updateScreenAudioState() {
  const hasAudio = Boolean(displayStream?.getAudioTracks().some((track) => track.readyState === 'live'));
  screenAudioStatus.textContent = !displayStream ? 'Nicht geteilt' : hasAudio ? 'Aktiv' : 'Kein Ton ausgewählt';
  screenAudioStatus.classList.toggle('active', hasAudio);
  if (displayStream && !hasAudio) {
    setMessage('Bildschirm wird geteilt. Für Bildschirmton die Freigabe beenden und im Dialog „Tab-/Systemaudio teilen“ aktivieren.');
  }
}

async function startScreenShare() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    setMessage('Bildschirmfreigabe wird in diesem Browser oder Kontext nicht unterstützt. Nutze HTTPS oder localhost.', true);
    return;
  }
  try {
    const streamPromise = navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 30, max: 30 } },
      audio: true
    });
    const [stream] = await Promise.all([streamPromise, ensureAudioGraph()]);
    displayStream = stream;
    video.srcObject = stream;
    await video.play();

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length) {
      const source = audioContext.createMediaStreamSource(new MediaStream(audioTracks));
      source.connect(screenGain);
    }

    stream.getVideoTracks()[0]?.addEventListener('ended', stopScreenShare, { once: true });
    $('#shareScreenButton').disabled = true;
    $('#stopScreenButton').disabled = false;
    selectScene(scenes.find((scene) => scene.type === 'screen')?.id ?? activeSceneId);
    updateScreenAudioState();
    setMessage('Bildschirmfreigabe aktiv. Du kannst jederzeit zur Pausenszene wechseln.');
  } catch (error) {
    if (displayStream) {
      for (const track of displayStream.getTracks()) track.stop();
      displayStream = null;
      video.srcObject = null;
      $('#shareScreenButton').disabled = false;
      $('#stopScreenButton').disabled = true;
      updateScreenAudioState();
    }
    if (error.name === 'NotAllowedError') setMessage('Bildschirmfreigabe wurde abgebrochen oder nicht erlaubt.', true);
    else setMessage(`Bildschirmfreigabe fehlgeschlagen: ${error.message}`, true);
  }
}

function stopScreenShare() {
  if (!displayStream) return;
  for (const track of displayStream.getTracks()) track.stop();
  displayStream = null;
  video.srcObject = null;
  $('#shareScreenButton').disabled = false;
  $('#stopScreenButton').disabled = true;
  updateScreenAudioState();
  setMessage('Bildschirmfreigabe beendet.');
}

async function toggleMicrophone() {
  const button = $('#micButton');
  if (microphoneStream) {
    for (const track of microphoneStream.getTracks()) track.stop();
    microphoneStream = null;
    microphoneGain.gain.value = 0;
    button.textContent = 'Aktivieren';
    button.setAttribute('aria-pressed', 'false');
    setMessage('Mikrofon deaktiviert.');
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    setMessage('Mikrofonzugriff wird in diesem Browser oder Kontext nicht unterstützt. Nutze HTTPS oder localhost.', true);
    return;
  }
  try {
    await ensureAudioGraph();
    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    });
    audioContext.createMediaStreamSource(microphoneStream).connect(microphoneGain);
    updateGain(microphoneGain, '#micVolume', '#micVolumeValue');
    button.textContent = 'Deaktivieren';
    button.setAttribute('aria-pressed', 'true');
    setMessage('Mikrofon aktiv und in den Audiomix eingebunden.');
  } catch (error) {
    if (error.name === 'NotAllowedError') setMessage('Mikrofonzugriff wurde nicht erlaubt.', true);
    else setMessage(`Mikrofon konnte nicht aktiviert werden: ${error.message}`, true);
  }
}

function setMusicFile(file) {
  if (!file) return;
  if (musicObjectUrl) URL.revokeObjectURL(musicObjectUrl);
  musicObjectUrl = URL.createObjectURL(file);
  musicPlayer.src = musicObjectUrl;
  $('#musicStatus').textContent = file.name;
  $('#musicStatus').classList.add('active');
  if (audioContext) connectMusicSource();
  setMessage(`Musikquelle geladen: ${file.name}`);
}

function loadYoutubeMusic() {
  const item = youtubeMusicItem($('#youtubeMusicUrl').value.trim());
  const embedUrl = item && youtubeMusicEmbedUrl(item);
  if (!embedUrl) {
    setMessage('Bitte einen gültigen YouTube-Video- oder Playlist-Link einfügen.', true);
    return;
  }
  youtubeMusicFrame.src = embedUrl;
  setMessage('YouTube-Player geladen. Zum Streamen Tab-Audio in der Bildschirmfreigabe aktivieren; bei Bedarf im Player auf ▶ tippen.');
}

function createRecordingStream() {
  const canvasStream = canvas.captureStream(30);
  const audioTracks = outputMix?.stream.getAudioTracks().map((track) => track.clone()) ?? [];
  return new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);
}

function startRecording() {
  if (!window.MediaRecorder || !canvas.captureStream) {
    setMessage('Aufnahme wird in diesem Browser nicht unterstützt.', true);
    return;
  }
  const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) {
    setMessage('Dieser Browser bietet kein unterstütztes WebM-Aufnahmeformat.', true);
    return;
  }
  recordedChunks = [];
  try {
    recorder = new MediaRecorder(createRecordingStream(), { mimeType });
  } catch (error) {
    setMessage(`Aufnahme konnte nicht gestartet werden: ${error.message}`, true);
    return;
  }
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size) recordedChunks.push(event.data);
  });
  recorder.addEventListener('stop', downloadRecording, { once: true });
  recorder.addEventListener('error', (event) => setMessage(`Aufnahmefehler: ${event.error?.message ?? 'Unbekannter Fehler'}`, true));
  recorder.start(1000);
  recordingStartedAt = Date.now();
  $('#recordButton').setAttribute('aria-pressed', 'true');
  $('#recordButton span').textContent = 'Aufnahme stoppen';
  if (!liveActive) $('#previewBadge').textContent = 'AUFNAHME';
  updateStudioStatus();
  setMessage('Lokale Aufnahme läuft. Zum Beenden erneut auf „Aufnahme stoppen“ klicken.');
}

function stopRecording() {
  if (!recorder || recorder.state === 'inactive') return;
  recorder.stop();
}

function downloadRecording() {
  const blob = new Blob(recordedChunks, { type: recorder.mimeType || 'video/webm' });
  for (const track of recorder.stream.getTracks()) track.stop();
  if (!blob.size) {
    $('#recordButton').setAttribute('aria-pressed', 'false');
    $('#recordButton span').textContent = 'Aufnahme starten';
    setMessage('Die Aufnahme ist leer; es wurde keine Videodatei erzeugt.', true);
    updateStudioStatus();
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const timestamp = new Date(recordingStartedAt).toISOString().replaceAll(':', '-').replace(/\.\d{3}Z$/, 'Z');
  link.href = url;
  link.download = `neon-studio-${timestamp}.webm`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  $('#recordButton').setAttribute('aria-pressed', 'false');
  $('#recordButton span').textContent = 'Aufnahme starten';
  if (!liveActive) $('#previewBadge').textContent = 'VORSCHAU';
  updateStudioStatus();
  setMessage(`Aufnahme gespeichert (${Math.round(blob.size / 1024 / 1024)} MB).`);
}

async function requestStreamSettings(method = 'GET', body = null) {
  const token = $('#adminToken').value.trim();
  if (!token) throw new Error('Bitte gib zuerst das Admin-Token ein.');
  const headers = { 'X-Admin-Token': token };
  const options = { method, headers, cache: 'no-store' };
  if (body) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/admin/stream-settings', options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('Der Server hat keine gültige Antwort zurückgegeben.');
  }
  if (!response.ok) throw new Error(result.error ?? 'Stream-Einstellungen konnten nicht geladen werden.');
  return result;
}

function updateLiveSettingsView(result) {
  streamKeyConfigured = Boolean(result.streamKeyConfigured);
  streamServerLive = Boolean(result.live);
  liveStatus.classList.toggle('configured', streamKeyConfigured && !streamServerLive);
  liveStatus.classList.toggle('live', streamServerLive);
  liveStatus.classList.remove('error');
  liveStatus.textContent = streamServerLive
    ? (liveActive ? 'LIVE AUF TWITCH' : 'Stream bereits aktiv')
    : streamKeyConfigured ? 'Stream-Key gespeichert' : 'Nicht konfiguriert';
  updateLiveControls();
}

async function refreshStreamSettings() {
  if (!$('#adminToken').value.trim()) {
    streamKeyConfigured = false;
    streamServerLive = false;
    liveStatus.textContent = 'Admin-Token benötigt';
    liveStatus.classList.remove('configured', 'live', 'error');
    setLiveMessage('Gib dein Admin-Token ein, um den gespeicherten Twitch-Stream-Key zu prüfen.');
    updateLiveControls();
    return;
  }
  try {
    const result = await requestStreamSettings();
    updateLiveSettingsView(result);
    setLiveMessage(result.live && !liveActive
      ? 'Auf diesem Server läuft bereits eine Live-Übertragung. Beende sie in der ursprünglichen Studio-Sitzung.'
      : result.streamKeyConfigured
        ? 'Twitch-Ausgabe ist eingerichtet. Du kannst direkt aus dem Browser live gehen.'
        : 'Speichere deinen Twitch-Stream-Key einmalig und verschlüsselt auf dem Server.');
  } catch (error) {
    streamKeyConfigured = false;
    streamServerLive = false;
    liveStatus.textContent = 'Einstellung nicht verfügbar';
    liveStatus.classList.remove('configured', 'live');
    liveStatus.classList.add('error');
    setLiveMessage(error.message, true);
    updateLiveControls();
  }
}

async function saveStreamKey() {
  const streamKey = $('#streamKey').value.trim();
  if (!streamKey) {
    setLiveMessage('Füge deinen Twitch-Stream-Key ein. Er wird verschlüsselt auf dem Server gespeichert.', true);
    return;
  }
  $('#saveStreamKeyButton').disabled = true;
  try {
    const result = await requestStreamSettings('PUT', { streamKey });
    $('#streamKey').value = '';
    updateLiveSettingsView(result);
    setLiveMessage('Stream-Key sicher verschlüsselt gespeichert. Der Key wurde aus dem Formular entfernt.');
  } catch (error) {
    setLiveMessage(error.message, true);
  } finally {
    updateLiveControls();
  }
}

async function removeStreamKey() {
  if (!window.confirm('Gespeicherten Twitch-Stream-Key wirklich entfernen?')) return;
  $('#removeStreamKeyButton').disabled = true;
  try {
    const result = await requestStreamSettings('DELETE');
    updateLiveSettingsView({ ...result, live: false });
    setLiveMessage(result.streamKeyConfigured
      ? 'Der gespeicherte Key wurde entfernt. Ein serverseitig konfigurierter Key bleibt aktiv.'
      : 'Der gespeicherte Twitch-Stream-Key wurde entfernt.');
  } catch (error) {
    setLiveMessage(error.message, true);
  } finally {
    updateLiveControls();
  }
}

function connectBroadcastSocket() {
  if (!window.io) return Promise.reject(new Error('Die sichere Verbindung zum Streaming-Server ist nicht verfügbar.'));
  if (!broadcastSocket) {
    broadcastSocket = window.io({ autoConnect: false, transports: ['websocket'] });
    broadcastSocket.on('broadcast:ended', handleRemoteBroadcastEnded);
    broadcastSocket.on('disconnect', () => {
      if (liveActive && !stoppingLive) {
        handleRemoteBroadcastEnded({ error: true, message: 'Verbindung zum Streaming-Server unterbrochen.' });
      }
    });
  }
  if (broadcastSocket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const socket = broadcastSocket;
    const timeout = window.setTimeout(() => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
      reject(new Error('Verbindung zum Streaming-Server dauert zu lange.'));
    }, 10_000);
    const onConnect = () => {
      window.clearTimeout(timeout);
      socket.off('connect_error', onError);
      resolve();
    };
    const onError = () => {
      window.clearTimeout(timeout);
      socket.off('connect', onConnect);
      reject(new Error('Verbindung zum Streaming-Server fehlgeschlagen.'));
    };
    socket.once('connect', onConnect);
    socket.once('connect_error', onError);
    socket.connect();
  });
}

function emitBroadcastEvent(event, payload) {
  if (!broadcastSocket?.connected) return Promise.reject(new Error('Verbindung zum Streaming-Server besteht nicht.'));
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Der Streaming-Server antwortet nicht.')), 10_000);
    broadcastSocket.emit(event, payload, (response) => {
      window.clearTimeout(timeout);
      if (!response?.ok) reject(new Error(response?.error ?? 'Live-Übertragung fehlgeschlagen.'));
      else resolve(response);
    });
  });
}

function streamingMimeType() {
  if (!window.MediaRecorder || !canvas.captureStream) {
    throw new Error('Live-Streaming wird von diesem Browser nicht unterstützt.');
  }
  const formats = [
    { mimeType: 'video/webm;codecs=vp8,opus', inputFormat: 'webm' },
    { mimeType: 'video/webm;codecs=vp9,opus', inputFormat: 'webm' },
    { mimeType: 'video/webm', inputFormat: 'webm' },
    { mimeType: 'video/mp4;codecs="avc1.424028,mp4a.40.2"', inputFormat: 'mp4' },
    { mimeType: 'video/mp4', inputFormat: 'mp4' }
  ];
  const format = formats.find(({ mimeType }) => MediaRecorder.isTypeSupported(mimeType));
  if (!format) throw new Error('Dieser Browser bietet kein unterstütztes WebM- oder MP4-Streamingformat.');
  return format;
}

function queueBroadcastChunk(blob) {
  if (!liveActive || remoteBroadcastEnded || !blob.size) return;
  if (pendingBroadcastChunks >= 4) {
    setLiveMessage('Die Verbindung ist zu langsam für den Stream. Live-Übertragung wird beendet.', true);
    window.setTimeout(() => void stopLive(), 0);
    return;
  }
  pendingBroadcastChunks += 1;
  broadcastChunkChain = broadcastChunkChain.then(async () => {
    if (remoteBroadcastEnded) return;
    if (blob.size > 1_500_000) throw new Error('Ein Videopaket ist zu groß; die Übertragung wurde gestoppt.');
    await emitBroadcastEvent('broadcast:chunk', await blob.arrayBuffer());
  }).catch((error) => {
    setLiveMessage(error.message, true);
    if (liveActive && !stoppingLive) window.setTimeout(() => void stopLive(), 0);
  }).finally(() => {
    pendingBroadcastChunks -= 1;
  });
}

function cleanupBroadcastTracks() {
  if (broadcastStream) {
    for (const track of broadcastStream.getTracks()) track.stop();
  }
  broadcastStream = null;
  liveRecorder = null;
}

function handleRemoteBroadcastEnded(result) {
  if (stoppingLive && !result.error) {
    streamServerLive = false;
    liveStatus.textContent = streamKeyConfigured ? 'Stream-Key gespeichert' : 'Nicht konfiguriert';
    liveStatus.classList.remove('live');
    updateLiveControls();
    return;
  }
  if (!liveActive) {
    if (result.error) setLiveMessage(result.message, true);
    return;
  }
  remoteBroadcastEnded = true;
  liveActive = false;
  streamServerLive = false;
  if (liveRecorder && liveRecorder.state !== 'inactive') liveRecorder.stop();
  cleanupBroadcastTracks();
  if (broadcastSocket) {
    broadcastSocket.disconnect();
    broadcastSocket = null;
  }
  liveStatus.textContent = streamKeyConfigured ? 'Stream-Key gespeichert' : 'Nicht konfiguriert';
  liveStatus.classList.remove('live');
  $('#previewBadge').textContent = 'VORSCHAU';
  $('#startLiveButton').textContent = '🔴 LIVE GEHEN';
  updateLiveControls();
  updateStudioStatus();
  setLiveMessage(result.message, Boolean(result.error));
}

async function startLive() {
  const token = $('#adminToken').value.trim();
  if (!token) throw new Error('Bitte gib zuerst das Admin-Token ein.');
  if (!streamKeyConfigured) {
    await refreshStreamSettings();
    if (!streamKeyConfigured) {
      if (liveStatus.classList.contains('error')) throw new Error(liveMessage.textContent);
      throw new Error('Speichere zuerst deinen Twitch-Stream-Key.');
    }
  }
  const { mimeType, inputFormat } = streamingMimeType();
  await ensureAudioGraph();
  await connectBroadcastSocket();
  const response = await emitBroadcastEvent('broadcast:start', { token, format: inputFormat });
  streamServerLive = true;
  try {
    broadcastStream = createRecordingStream();
    liveRecorder = new MediaRecorder(broadcastStream, {
      mimeType,
      videoBitsPerSecond: 4_500_000,
      audioBitsPerSecond: 160_000
    });
    pendingBroadcastChunks = 0;
    broadcastChunkChain = Promise.resolve();
    remoteBroadcastEnded = false;
    liveActive = true;
    stoppingLive = false;
    liveRecorder.addEventListener('dataavailable', (event) => queueBroadcastChunk(event.data));
    liveRecorder.addEventListener('error', () => {
      setLiveMessage('Der Browser konnte den Live-Medienstrom nicht weiter codieren.', true);
      window.setTimeout(() => void stopLive(), 0);
    });
    liveRecorder.start(1000);
  } catch (error) {
    liveActive = false;
    if (broadcastSocket?.connected) {
      try {
        await emitBroadcastEvent('broadcast:stop', { token });
      } catch (stopError) {
        console.error('Broadcast cleanup failed:', stopError.message);
      }
    }
    cleanupBroadcastTracks();
    throw error;
  }
  streamServerLive = true;
  liveStatus.textContent = 'LIVE AUF TWITCH';
  liveStatus.classList.add('live');
  liveStatus.classList.remove('configured', 'error');
  $('#previewBadge').textContent = 'LIVE';
  $('#startLiveButton').textContent = '🔴 LIVE';
  updateLiveControls();
  updateStudioStatus();
  setLiveMessage(response.message ?? 'Live-Übertragung gestartet. Die Szenen werden direkt zum Twitch-Stream gesendet.');
}

async function stopLive() {
  if (!liveActive || stoppingLive) return;
  stoppingLive = true;
  updateLiveControls();
  const currentRecorder = liveRecorder;
  if (currentRecorder && currentRecorder.state !== 'inactive') {
    await new Promise((resolve) => {
      currentRecorder.addEventListener('stop', resolve, { once: true });
      currentRecorder.stop();
    });
  }
  await broadcastChunkChain;
  const token = $('#adminToken').value.trim();
  if (!remoteBroadcastEnded && broadcastSocket?.connected) {
    try {
      await emitBroadcastEvent('broadcast:stop', { token });
    } catch (error) {
      setLiveMessage(error.message, true);
      remoteBroadcastEnded = true;
    }
  }
  liveActive = false;
  cleanupBroadcastTracks();
  if (broadcastSocket) {
    broadcastSocket.disconnect();
    broadcastSocket = null;
  }
  streamServerLive = false;
  stoppingLive = false;
  remoteBroadcastEnded = false;
  liveStatus.textContent = streamKeyConfigured ? 'Stream-Key gespeichert' : 'Nicht konfiguriert';
  liveStatus.classList.remove('live');
  $('#previewBadge').textContent = 'VORSCHAU';
  $('#startLiveButton').textContent = '🔴 LIVE GEHEN';
  updateLiveControls();
  updateStudioStatus();
  if (!liveMessage.classList.contains('error')) setLiveMessage('Live-Übertragung beendet.');
  void refreshStreamSettings();
}

function addScene(type) {
  const number = scenes.filter((scene) => scene.type === type).length + 1;
  const scene = type === 'pause'
    ? { id: crypto.randomUUID(), name: `PAUSE ${number}`, type, title: 'BIN GLEICH ZURÜCK', subtitle: 'Kurze Pause — gleich geht es weiter', color: '#45e8ff' }
    : { id: crypto.randomUUID(), name: `BILDSCHIRM ${number}`, type, title: 'LIVE', subtitle: 'Neon Arena', color: '#45e8ff' };
  scenes.push(scene);
  selectScene(scene.id);
}

$('#addPauseScene').addEventListener('click', () => addScene('pause'));
$('#addScreenScene').addEventListener('click', () => addScene('screen'));
$('#shareScreenButton').addEventListener('click', startScreenShare);
$('#stopScreenButton').addEventListener('click', stopScreenShare);
$('#micButton').addEventListener('click', toggleMicrophone);
$('#musicFile').addEventListener('change', (event) => setMusicFile(event.currentTarget.files?.[0]));
$('#loadYoutubeMusicButton').addEventListener('click', loadYoutubeMusic);
$('#youtubeMusicUrl').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') loadYoutubeMusic();
});
$('#adminToken').addEventListener('input', updateLiveControls);
$('#adminToken').addEventListener('change', () => void refreshStreamSettings());
$('#saveStreamKeyButton').addEventListener('click', saveStreamKey);
$('#removeStreamKeyButton').addEventListener('click', removeStreamKey);
$('#startLiveButton').addEventListener('click', async () => {
  $('#startLiveButton').disabled = true;
  try {
    await startLive();
  } catch (error) {
    const failure = error.message;
    await refreshStreamSettings();
    setLiveMessage(failure, true);
    updateLiveControls();
  }
});
$('#stopLiveButton').addEventListener('click', async () => {
  try {
    await stopLive();
  } catch (error) {
    setLiveMessage(`Live-Übertragung konnte nicht sauber beendet werden: ${error.message}`, true);
  }
});
$('#recordButton').addEventListener('click', async () => {
  if (recorder && recorder.state !== 'inactive') stopRecording();
  else {
    try {
      await ensureAudioGraph();
      startRecording();
    } catch (error) {
      setMessage(`Audiomix konnte nicht gestartet werden: ${error.message}`, true);
    }
  }
});
$('#fullscreenButton').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('.preview-frame').requestFullscreen();
  } catch (error) {
    setMessage(`Vollbild konnte nicht aktiviert werden: ${error.message}`, true);
  }
});
$('#micVolume').addEventListener('input', () => updateGain(microphoneGain, '#micVolume', '#micVolumeValue'));
$('#screenVolume').addEventListener('input', () => updateGain(screenGain, '#screenVolume', '#screenVolumeValue'));
$('#musicVolume').addEventListener('input', () => updateGain(musicGain, '#musicVolume', '#musicVolumeValue'));
for (const input of [sceneTitle, sceneSubtitle, accentColor]) {
  input.addEventListener('input', updateSceneText);
}

musicPlayer.addEventListener('play', async () => {
  try {
    await ensureAudioGraph();
    connectMusicSource();
  } catch (error) {
    musicPlayer.pause();
    setMessage(`Musik konnte nicht gestartet werden: ${error.message}`, true);
  }
});
musicPlayer.addEventListener('error', () => {
  setMessage('Die gewählte Audiodatei konnte nicht abgespielt werden.', true);
});
window.addEventListener('beforeunload', () => {
  if (liveRecorder && liveRecorder.state !== 'inactive') liveRecorder.stop();
  if (broadcastSocket) broadcastSocket.disconnect();
  if (broadcastStream) for (const track of broadcastStream.getTracks()) track.stop();
  if (displayStream) for (const track of displayStream.getTracks()) track.stop();
  if (microphoneStream) for (const track of microphoneStream.getTracks()) track.stop();
  if (musicObjectUrl) URL.revokeObjectURL(musicObjectUrl);
});

renderSceneList();
selectScene(activeSceneId);
updateLiveControls();
requestAnimationFrame(drawFrame);

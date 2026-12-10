import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import express from 'express';
import { createClient } from '@libsql/client';
import { Server } from 'socket.io';
import tmi from 'tmi.js';
import { avatars as avatarOptions } from './public/avatars.js';
import { games } from './public/games/registry.js';
import { appendSongRequest, MAX_MUSIC_TRACKS, parseSongRequest } from './public/song-requests.js';
import { youtubeMusicItem } from './public/youtube.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const SETTINGS_ENCRYPTION_KEY = process.env.SETTINGS_ENCRYPTION_KEY;
const FFMPEG_PATH = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
const TICK_MS = 50;
const ROUND_LIMIT_MS = 22_000;
const MAX_PLAYERS = 2;
const MAX_BROADCAST_CHUNK_BYTES = 1_500_000;
const BROADCAST_IDLE_TIMEOUT_MS = 20_000;
const avatars = avatarOptions.map(({ id }) => id);

function shuffleGames() {
  const queue = [...games];
  for (let index = queue.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [queue[index], queue[swap]] = [queue[swap], queue[index]];
  }
  return queue;
}

if (!process.env.TURSO_DATABASE_URL) mkdirSync('./data', { recursive: true });
const client = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:./data/arena.db',
  authToken: process.env.TURSO_AUTH_TOKEN
});

for (const statement of [
  `CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    session_hash TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    avatar TEXT NOT NULL,
    elo INTEGER NOT NULL DEFAULT 1000,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    matches INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS player_games (
    player_id TEXT NOT NULL REFERENCES players(id),
    game_id TEXT NOT NULL,
    wins INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (player_id, game_id)
  )`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`
]) {
  await client.execute(statement);
}

async function settingGet(key) {
  const result = await client.execute({ sql: 'SELECT value FROM app_settings WHERE key = ?', args: [key] });
  return result.rows[0]?.value;
}

async function settingSet(key, value) {
  await client.execute({
    sql: `INSERT INTO app_settings(key, value) VALUES(?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [key, value]
  });
}

async function settingDelete(key) {
  await client.execute({ sql: 'DELETE FROM app_settings WHERE key = ?', args: [key] });
}

function encryptSecret(value) {
  if (!SETTINGS_ENCRYPTION_KEY) throw new Error('SETTINGS_ENCRYPTION_KEY fehlt auf dem Server.');
  const key = createHash('sha256').update(SETTINGS_ENCRYPTION_KEY).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return JSON.stringify({ iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: encrypted.toString('base64') });
}

function decryptSecret(value) {
  if (!SETTINGS_ENCRYPTION_KEY) throw new Error('SETTINGS_ENCRYPTION_KEY fehlt auf dem Server.');
  const payload = JSON.parse(value);
  const key = createHash('sha256').update(SETTINGS_ENCRYPTION_KEY).digest();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(payload.data, 'base64')), decipher.final()]).toString('utf8');
}

async function loadTwitchSettings() {
  const savedChannel = await settingGet('twitch_channel') ?? '';
  const savedOAuth = await settingGet('twitch_oauth') ?? '';
  let oauth = '';
  if (savedOAuth) {
    try {
      oauth = decryptSecret(savedOAuth);
    } catch (error) {
      console.error('Stored Twitch credentials could not be decrypted:', error.message);
    }
  } else oauth = process.env.TWITCH_OAUTH?.trim() ?? '';
  return {
    channel: (savedChannel || process.env.TWITCH_CHANNEL || '').trim().replace(/^#/, ''),
    oauth
  };
}

let twitchSettings = await loadTwitchSettings();

async function profileBySession(hash) {
  const result = await client.execute({ sql: 'SELECT * FROM players WHERE session_hash = ?', args: [hash] });
  return result.rows[0] ?? null;
}

async function profileByName(nameKey) {
  const result = await client.execute({ sql: 'SELECT id FROM players WHERE name_key = ?', args: [nameKey] });
  return result.rows[0] ?? null;
}

async function profileCreate(id, hash, name, nameKey, avatar) {
  await client.execute({
    sql: 'INSERT INTO players(id, session_hash, name, name_key, avatar) VALUES(?, ?, ?, ?, ?)',
    args: [id, hash, name, nameKey, avatar]
  });
}

async function profileUpdate(name, nameKey, avatar, id) {
  await client.execute({
    sql: 'UPDATE players SET name = ?, name_key = ?, avatar = ? WHERE id = ?',
    args: [name, nameKey, avatar, id]
  });
}

async function profileStats(id) {
  const result = await client.execute({
    sql: 'SELECT id, name, avatar, elo, wins, losses, matches, points FROM players WHERE id = ?',
    args: [id]
  });
  return result.rows[0] ?? null;
}

function sessionHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function playerBadge(elo) {
  if (elo >= 2_000) return 'CYBER LEGEND';
  if (elo >= 1_700) return 'NEON MASTER';
  if (elo >= 1_400) return 'GLITCH HUNTER';
  if (elo >= 1_150) return 'RISING STAR';
  return 'ROOKIE';
}

function publicPlayer(player) {
  if (player.isBot) return { name: player.name, avatar: player.avatar, isBot: true, elo: 1_000, wins: 0, matches: 0, points: 0, badge: 'NEON BOT' };
  const stats = player.stats;
  return {
    name: player.name,
    avatar: player.avatar,
    isBot: false,
    elo: stats?.elo ?? 1_000,
    wins: stats?.wins ?? 0,
    matches: stats?.matches ?? 0,
    points: stats?.points ?? 0,
    badge: playerBadge(stats?.elo ?? 1_000)
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const isStudioPage = /^\/studio(?:\.html)?\/?$/.test(req.path);
  res.setHeader('Permissions-Policy', isStudioPage
    ? 'camera=(), microphone=(self), display-capture=(self)'
    : 'camera=(), microphone=()');
  next();
});
app.use(express.static(path.join(ROOT, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  etag: true,
  setHeaders(res, filePath) {
    if (/\.(?:html|js|css)$/.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
  }
}));
app.get('/healthz', (_req, res) => res.json({ ok: true, service: 'neon-arena' }));
app.get('/api/public-settings', async (_req, res) => {
  try {
    res.json({
      music: JSON.parse(await settingGet('youtube_music') ?? '[]'),
      latestRequest: await settingGet('youtube_music_last_requested') ?? null
    });
  } catch (error) {
    console.error('Public settings could not be loaded:', error.message);
    res.status(503).json({ error: 'Einstellungen sind derzeit nicht verfügbar.' });
  }
});

function constantTimeAdminCheck(token) {
  if (!ADMIN_TOKEN || typeof token !== 'string') return false;
  const actual = Buffer.from(token);
  const expected = Buffer.from(ADMIN_TOKEN);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

app.get('/api/admin/settings', async (req, res) => {
  if (!constantTimeAdminCheck(req.get('x-admin-token'))) return res.status(401).json({ error: 'Admin-Token ungültig.' });
  try {
    res.json({
      channel: twitchSettings.channel,
      oauthConfigured: Boolean(twitchSettings.oauth),
      music: JSON.parse(await settingGet('youtube_music') ?? '[]')
    });
  } catch (error) {
    console.error('Admin settings could not be loaded:', error.message);
    res.status(503).json({ error: 'Einstellungen sind derzeit nicht verfügbar.' });
  }
});

app.put('/api/admin/settings', async (req, res) => {
  if (!constantTimeAdminCheck(req.get('x-admin-token'))) return res.status(401).json({ error: 'Admin-Token ungültig.' });
  const channel = typeof req.body?.channel === 'string' ? req.body.channel.trim().replace(/^#/, '') : twitchSettings.channel;
  const oauthInput = typeof req.body?.oauth === 'string' ? req.body.oauth.trim() : '';
  const musicInput = Array.isArray(req.body?.music) ? req.body.music : [];
  const music = [...new Set(musicInput.map((link) => typeof link === 'string' ? youtubeMusicItem(link) : null).filter(Boolean))].slice(0, MAX_MUSIC_TRACKS);
  if (channel && !/^[a-zA-Z0-9_]{1,25}$/.test(channel)) {
    return res.status(400).json({ error: 'Der Twitch-Kanalname ist ungültig.' });
  }
  if (oauthInput && !oauthInput.startsWith('oauth:')) {
    return res.status(400).json({ error: 'Der Twitch-Token muss mit „oauth:“ beginnen.' });
  }
  try {
    if (oauthInput) await settingSet('twitch_oauth', encryptSecret(oauthInput));
    await settingSet('twitch_channel', channel);
    await settingSet('youtube_music', JSON.stringify(music));
  } catch (error) {
    console.error('Admin settings could not be saved:', error.message);
    return res.status(503).json({ error: error.message });
  }
  twitchSettings = {
    channel,
    oauth: oauthInput || twitchSettings.oauth
  };
  await configureTwitch();
  io.emit('settings:public', { music });
  res.json({ ok: true, channel: twitchSettings.channel, oauthConfigured: Boolean(twitchSettings.oauth), music });
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  serveClient: true,
  maxHttpBufferSize: 2_000_000,
  pingInterval: 25_000,
  pingTimeout: 20_000,
  perMessageDeflate: false
});

function makeLobby({ botQueued = false } = {}) {
  return {
    id: randomUUID().slice(0, 8),
    players: [],
    live: false,
    botQueued,
    phase: 'lobby',
    score: [0, 0],
    firstTo: 5,
    round: 0,
    game: null,
    gameState: null,
    roundEndsAt: 0,
    phaseEndsAt: 0,
    gameQueue: shuffleGames(),
    winner: null
  };
}

let lobby = makeLobby();
let activeBroadcast = null;
let broadcastStartPending = false;
let streamSettingsUpdatePending = false;
const socketPlayers = new Map();
const inputState = new Map();
const songRequestCooldowns = new Map();
let songRequestQueue = Promise.resolve();
let twitchClient = null;
let lastTwitchPostAt = 0;
let lastBroadcastAt = 0;
let timer = null;

function isValidTwitchStreamKey(value) {
  return typeof value === 'string' && /^[\w-]{8,256}$/.test(value);
}

async function getTwitchStreamKey() {
  const savedKey = await settingGet('twitch_stream_key');
  const streamKey = savedKey ? decryptSecret(savedKey) : process.env.TWITCH_STREAM_KEY?.trim() ?? '';
  if (!streamKey) return '';
  if (!isValidTwitchStreamKey(streamKey)) throw new Error('Der Twitch-Stream-Key hat ein ungültiges Format.');
  return streamKey;
}

app.get('/api/admin/stream-settings', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!constantTimeAdminCheck(req.get('x-admin-token'))) return res.status(401).json({ error: 'Admin-Token ungültig.' });
  try {
    const savedKey = await settingGet('twitch_stream_key');
    res.json({
      streamKeyConfigured: Boolean(savedKey || isValidTwitchStreamKey(process.env.TWITCH_STREAM_KEY?.trim() ?? '')),
      live: Boolean(activeBroadcast || broadcastStartPending)
    });
  } catch (error) {
    console.error('Twitch stream settings could not be loaded:', error.message);
    res.status(503).json({ error: 'Stream-Einstellungen sind derzeit nicht verfügbar.' });
  }
});

app.put('/api/admin/stream-settings', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!constantTimeAdminCheck(req.get('x-admin-token'))) return res.status(401).json({ error: 'Admin-Token ungültig.' });
  if (activeBroadcast || broadcastStartPending || streamSettingsUpdatePending) {
    return res.status(409).json({ error: 'Beende zuerst die Live-Übertragung, bevor du den Stream-Key änderst.' });
  }
  const streamKey = typeof req.body?.streamKey === 'string' ? req.body.streamKey.trim() : '';
  if (!isValidTwitchStreamKey(streamKey)) {
    return res.status(400).json({ error: 'Der Twitch-Stream-Key hat ein ungültiges Format.' });
  }
  streamSettingsUpdatePending = true;
  try {
    await settingSet('twitch_stream_key', encryptSecret(streamKey));
  } catch (error) {
    console.error('Twitch stream key could not be saved:', error.message);
    return res.status(503).json({ error: error.message });
  } finally {
    streamSettingsUpdatePending = false;
  }
  res.json({ ok: true, streamKeyConfigured: true });
});

app.delete('/api/admin/stream-settings', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!constantTimeAdminCheck(req.get('x-admin-token'))) return res.status(401).json({ error: 'Admin-Token ungültig.' });
  if (activeBroadcast || broadcastStartPending || streamSettingsUpdatePending) {
    return res.status(409).json({ error: 'Beende zuerst die Live-Übertragung, bevor du den Stream-Key entfernst.' });
  }
  streamSettingsUpdatePending = true;
  try {
    await settingDelete('twitch_stream_key');
  } catch (error) {
    console.error('Twitch stream key could not be removed:', error.message);
    return res.status(503).json({ error: 'Der gespeicherte Stream-Key konnte nicht entfernt werden.' });
  } finally {
    streamSettingsUpdatePending = false;
  }
  res.json({ ok: true, streamKeyConfigured: isValidTwitchStreamKey(process.env.TWITCH_STREAM_KEY?.trim() ?? '') });
});

function resetBroadcastIdleTimeout(broadcast) {
  clearTimeout(broadcast.idleTimer);
  broadcast.idleTimer = setTimeout(() => {
    if (activeBroadcast !== broadcast) return;
    broadcast.socket.emit('broadcast:ended', { error: true, message: 'Seit 20 Sekunden kommen keine Mediendaten an.' });
    stopBroadcast(broadcast);
  }, BROADCAST_IDLE_TIMEOUT_MS);
  broadcast.idleTimer.unref();
}

function stopBroadcast(broadcast) {
  if (!broadcast || broadcast.stopping) return;
  broadcast.stopping = true;
  clearTimeout(broadcast.idleTimer);
  if (broadcast.child.stdin.writable) broadcast.child.stdin.end();
  broadcast.forceStopTimer = setTimeout(() => {
    if (broadcast.child.exitCode === null && broadcast.child.signalCode === null) {
      broadcast.child.kill('SIGTERM');
    }
  }, 8_000);
  broadcast.forceStopTimer.unref();
}

function launchBroadcast(socket, streamKey, inputFormat, reply) {
  const outputUrl = `rtmps://live.twitch.tv:443/app/${streamKey}`;
  const args = [
    '-hide_banner', '-loglevel', 'error',
    '-f', inputFormat, '-i', 'pipe:0',
    '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2',
    '-r', '30',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency',
    '-pix_fmt', 'yuv420p', '-g', '60',
    '-b:v', '4500k', '-maxrate', '5000k', '-bufsize', '9000k',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
    '-f', 'flv', outputUrl
  ];
  const child = spawn(FFMPEG_PATH, args, { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true });
  const broadcast = {
    socket,
    child,
    stopping: false,
    diagnostics: '',
    idleTimer: null,
    forceStopTimer: null
  };
  activeBroadcast = broadcast;
  let replied = false;
  const acknowledge = (result) => {
    if (replied) return;
    replied = true;
    reply(result);
  };

  child.stderr.on('data', (chunk) => {
    const safeText = chunk.toString('utf8')
      .replaceAll(streamKey, '[STREAM_KEY]')
      .replaceAll(outputUrl, '[TWITCH_INGEST]');
    broadcast.diagnostics = `${broadcast.diagnostics}${safeText}`.slice(-2_000);
  });
  child.stdin.on('error', (error) => {
    if (error.code !== 'EPIPE') console.error('FFmpeg input failed:', error.code ?? 'unknown error');
    if (activeBroadcast === broadcast) {
      socket.emit('broadcast:ended', { error: true, message: 'Der Encoder hat die Mediendaten nicht mehr angenommen.' });
      stopBroadcast(broadcast);
    }
  });
  child.once('spawn', () => {
    resetBroadcastIdleTimeout(broadcast);
    acknowledge({ ok: true });
  });
  child.once('error', (error) => {
    console.error('FFmpeg process could not start:', error.code ?? 'unknown error');
    if (activeBroadcast === broadcast) activeBroadcast = null;
    clearTimeout(broadcast.idleTimer);
    clearTimeout(broadcast.forceStopTimer);
    const message = error.code === 'ENOENT'
      ? 'FFmpeg ist auf dem Server nicht installiert.'
      : 'Der Streaming-Encoder konnte nicht gestartet werden.';
    acknowledge({ ok: false, error: message });
    broadcast.stopReply?.({ ok: false, error: message });
    broadcast.stopReply = null;
  });
  child.once('exit', (code) => {
    clearTimeout(broadcast.idleTimer);
    clearTimeout(broadcast.forceStopTimer);
    broadcast.stopReply?.({ ok: true, live: false });
    broadcast.stopReply = null;
    if (activeBroadcast !== broadcast) return;
    activeBroadcast = null;
    if (!broadcast.stopping) {
      const diagnostics = broadcast.diagnostics.trim();
      if (diagnostics) console.error('FFmpeg broadcast failed:', diagnostics);
      socket.emit('broadcast:ended', { error: true, message: 'Die Twitch-Verbindung wurde beendet. Prüfe Stream-Key und Server-Logs.' });
    } else socket.emit('broadcast:ended', { error: false, message: 'Live-Übertragung beendet.' });
    if (code !== 0 && !broadcast.stopping && !broadcast.diagnostics.trim()) {
      console.error('FFmpeg broadcast exited without diagnostic output.');
    }
  });
}

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 18);
}

function getPublicState() {
  return {
    lobbyId: lobby.id,
    players: lobby.players.map(publicPlayer),
    live: lobby.live,
    botQueued: lobby.botQueued,
    phase: lobby.phase,
    firstTo: lobby.firstTo,
    serverTime: Date.now(),
    score: lobby.score,
    round: lobby.round,
    game: lobby.game ? {
      id: lobby.game.id,
      number: lobby.game.number,
      name: lobby.game.name,
      objective: lobby.game.objective,
      mechanic: lobby.game.mechanic,
      controls: lobby.game.controls,
      accent: lobby.game.accent
    } : null,
    gameState: lobby.gameState,
    phaseEndsAt: lobby.phaseEndsAt,
    winner: lobby.winner
  };
}

function broadcastState() {
  io.emit('state', getPublicState());
}

function twitchReady() {
  return twitchClient && twitchSettings.channel && twitchSettings.oauth;
}

async function storeSongRequest(id) {
  const currentMusic = JSON.parse(await settingGet('youtube_music') ?? '[]');
  if (!Array.isArray(currentMusic)) throw new Error('Die gespeicherte Musikliste ist ungültig.');
  const result = appendSongRequest(currentMusic, id);
  if (!result.added) return result;
  await settingSet('youtube_music', JSON.stringify(result.music));
  await settingSet('youtube_music_last_requested', id);
  io.emit('settings:public', { music: result.music, latestRequest: id });
  return result;
}

async function sayTwitch(channel, message) {
  try {
    await twitchClient?.say(channel, message);
  } catch (error) {
    console.error('Twitch chat reply failed:', error.message);
  }
}

async function postLobbyLink(reason = 'Spiele mit!') {
  if (!lobby.live || !twitchReady()) return;
  const now = Date.now();
  if (now - lastTwitchPostAt < 1_500) return;
  lastTwitchPostAt = now;
  const host = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
  const link = `${host.replace(/\/$/, '')}/?lobby=${lobby.id}`;
  try {
    await twitchClient.say(`#${twitchSettings.channel}`, `${reason} Jetzt in die Neon-Arena: ${link}`);
  } catch (error) {
    console.error('Twitch link post failed:', error.message);
  }
}

function emitState() {
  broadcastState();
}

function launchMatch() {
  if (!['lobby', 'roundOver'].includes(lobby.phase) || lobby.players.length < MAX_PLAYERS || !lobby.firstTo) return;
  lobby.phase = 'countdown';
  lobby.phaseEndsAt = Date.now() + 3_000;
  lobby.round += 1;
  lobby.game = lobby.gameQueue[(lobby.round - 1) % lobby.gameQueue.length];
  lobby.gameState = lobby.game.createState(lobby.round);
  inputState.clear();
  emitState();
}

async function finishRound(winnerIndex) {
  lobby.phase = 'roundOver';
  lobby.phaseEndsAt = Date.now() + 2_000;
  if (winnerIndex === 0 || winnerIndex === 1) {
    lobby.score[winnerIndex] += 1;
    const winner = lobby.players[winnerIndex];
    if (winner && !winner.isBot) {
      await client.execute({ sql: 'UPDATE players SET points = points + 1 WHERE id = ?', args: [winner.userId] });
      await client.execute({ sql: `
        INSERT INTO player_games(player_id, game_id, wins, points) VALUES(?, ?, 1, 1)
        ON CONFLICT(player_id, game_id) DO UPDATE SET wins = wins + 1, points = points + 1
      `, args: [winner.userId, lobby.game.id] });
      winner.stats.points += 1;
    }
  }
  emitState();

  if (lobby.score.some((score) => score >= lobby.firstTo)) {
    lobby.winner = lobby.players[lobby.score[0] > lobby.score[1] ? 0 : 1]?.name ?? 'Champion';
    await recordMatch(lobby.score[0] > lobby.score[1] ? 0 : 1);
    lobby.phase = 'victory';
    lobby.phaseEndsAt = Date.now() + 6_000;
    emitState();
  }
}

function closeMatchAndRotate() {
  const wasLive = lobby.live;
  const botQueued = lobby.botQueued;
  for (const player of lobby.players) {
    if (player.socketId) socketPlayers.delete(player.socketId);
  }
  lobby = makeLobby({ botQueued });
  lobby.live = wasLive;
  emitState();
  if (wasLive) void postLobbyLink('Neue Runde, neues Glück!');
}

function insertBot() {
  if (lobby.players.length >= MAX_PLAYERS || lobby.phase !== 'lobby') return false;
  lobby.players.push({
    socketId: null,
    name: 'NEON BOT',
    avatar: 'glitch',
    isBot: true,
    botLevel: 0.63
  });
  lobby.botQueued = false;
  emitState();
  return true;
}

function checkAdmin(socket, token) {
  return socket.connected && constantTimeAdminCheck(token);
}

async function updateMatchStats(player, elo, won) {
  await client.execute({
    sql: 'UPDATE players SET elo = ?, wins = wins + ?, losses = losses + ?, matches = matches + 1 WHERE id = ?',
    args: [elo, won ? 1 : 0, won ? 0 : 1, player.userId]
  });
  player.stats.elo = elo;
  player.stats.wins += won ? 1 : 0;
  player.stats.losses += won ? 0 : 1;
  player.stats.matches += 1;
}

async function recordMatch(winnerIndex) {
  if (lobby.matchRecorded) return;
  const winner = lobby.players[winnerIndex];
  if (!winner) return;
  const humans = lobby.players.filter((player) => !player.isBot);
  if (humans.length === 2) {
    const [left, right] = humans;
    const leftStats = left.stats;
    const rightStats = right.stats;
    const expectedLeft = 1 / (1 + 10 ** ((rightStats.elo - leftStats.elo) / 400));
    const leftWon = winner.userId === left.userId;
    const leftElo = Math.round(leftStats.elo + 32 * ((leftWon ? 1 : 0) - expectedLeft));
    const rightElo = Math.round(rightStats.elo + 32 * ((leftWon ? 0 : 1) - (1 - expectedLeft)));
    await updateMatchStats(left, leftElo, leftWon);
    await updateMatchStats(right, rightElo, !leftWon);
  } else {
    const player = humans[0];
    if (!player) return;
    const stats = player.stats;
    const playerWon = winner.userId === player.userId;
    const expected = 1 / (1 + 10 ** ((1_000 - stats.elo) / 400));
    const elo = Math.round(stats.elo + 32 * ((playerWon ? 1 : 0) - expected));
    await updateMatchStats(player, elo, playerWon);
  }
  lobby.matchRecorded = true;
}

io.on('connection', (socket) => {
  socket.emit('state', getPublicState());
  socket.on('state:request', () => socket.emit('state', getPublicState()));

  socket.on('join', async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (socketPlayers.has(socket.id)) return reply({ ok: false, error: 'Du bist bereits in der Lobby.' });
    if (lobby.phase !== 'lobby') return reply({ ok: false, error: 'Das Match läuft bereits. Die nächste Lobby öffnet gleich.' });
    if (lobby.players.length >= MAX_PLAYERS) return reply({ ok: false, error: 'Die Lobby ist voll.' });
    const name = cleanName(payload?.name);
    const avatar = avatars.includes(payload?.avatar) ? payload.avatar : 'comet';
    if (name.length < 2) return reply({ ok: false, error: 'Dein Name braucht mindestens 2 Zeichen.' });
    if (lobby.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
      return reply({ ok: false, error: 'Dieser Name ist bereits in der Lobby.' });
    }

    const nameKey = name.toLocaleLowerCase('de-DE');
    try {
      let account = typeof payload?.sessionToken === 'string'
        ? await profileBySession(sessionHash(payload.sessionToken))
        : null;
      let sessionToken = payload?.sessionToken;
      if (account) {
        const owner = await profileByName(nameKey);
        if (owner && owner.id !== account.id) return reply({ ok: false, error: 'Dieser Name gehört bereits einem anderen Profil.' });
        await profileUpdate(name, nameKey, avatar, account.id);
        account = { ...account, name, name_key: nameKey, avatar };
      } else {
        if (await profileByName(nameKey)) return reply({ ok: false, error: 'Name bereits vergeben. Nutze das gespeicherte Profil auf diesem Gerät.' });
        sessionToken = randomBytes(32).toString('base64url');
        const id = randomUUID();
        await profileCreate(id, sessionHash(sessionToken), name, nameKey, avatar);
        account = await profileStats(id);
      }
      if (!socket.connected) return;
      const player = { socketId: socket.id, userId: account.id, name, avatar, stats: account, isBot: false };
      lobby.players.push(player);
      socketPlayers.set(socket.id, player);
      inputState.set(socket.id, { x: 0.5, y: 0.5, primary: false, secondary: false, updatedAt: Date.now() });
      reply({ ok: true, playerIndex: lobby.players.length - 1, lobbyId: lobby.id, sessionToken });
      emitState();
      if (lobby.botQueued) insertBot();
    } catch (error) {
      console.error('Player profile could not be loaded or saved:', error.message);
      reply({ ok: false, error: 'Spielerprofil ist derzeit nicht verfügbar.' });
    }
  });

  socket.on('match:start', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const player = socketPlayers.get(socket.id);
    const firstTo = Number(payload?.firstTo);
    if (!player || lobby.phase !== 'lobby') return reply({ ok: false, error: 'Du bist nicht in einer startbereiten Lobby.' });
    if (lobby.players[0]?.socketId !== socket.id) return reply({ ok: false, error: 'Nur der Lobby-Ersteller kann das Duell starten.' });
    if (lobby.players.length !== MAX_PLAYERS) return reply({ ok: false, error: 'Warte auf einen zweiten Spieler oder starte ein Bot-Duell.' });
    if (!Number.isInteger(firstTo) || firstTo < 1 || firstTo > 20) return reply({ ok: false, error: 'Wähle ein Ziel zwischen 1 und 20 Punkten.' });
    lobby.firstTo = firstTo;
    reply({ ok: true });
    launchMatch();
  });

  socket.on('input', (payload) => {
    const player = socketPlayers.get(socket.id);
    if (!player || player.isBot || lobby.phase !== 'playing') return;
    const current = inputState.get(socket.id);
    if (!current) return;
    const x = Number(payload?.x);
    const y = Number(payload?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const primary = Boolean(payload?.primary);
    const secondary = Boolean(payload?.secondary);
    const now = Date.now();
    if (now - current.updatedAt < 24 && primary === current.primary && secondary === current.secondary) return;
    inputState.set(socket.id, {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
      primary,
      secondary,
      updatedAt: now
    });
  });

  socket.on('bot:request', (ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!lobby.players.some((player) => player.socketId === socket.id)) {
      return reply({ ok: false, error: 'Tritt zuerst der Lobby bei.' });
    }
    if (lobby.phase !== 'lobby' || lobby.players.length !== 1) {
      return reply({ ok: false, error: 'Der Bot kann nur in einer freien Lobby gestartet werden.' });
    }
    insertBot();
    reply({ ok: true });
  });

  socket.on('live:set', async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!checkAdmin(socket, payload?.token)) return reply({ ok: false, error: 'Admin-Token ungültig.' });
    lobby.live = Boolean(payload?.enabled);
    emitState();
    if (lobby.live) await postLobbyLink();
    reply({ ok: true, live: lobby.live });
  });

  socket.on('broadcast:start', async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!checkAdmin(socket, payload?.token)) return reply({ ok: false, error: 'Admin-Token ungültig.' });
    const inputFormat = payload?.format ?? 'webm';
    if (!['webm', 'mp4'].includes(inputFormat)) {
      return reply({ ok: false, error: 'Das Streamingformat dieses Browsers wird nicht unterstützt.' });
    }
    if (activeBroadcast || broadcastStartPending || streamSettingsUpdatePending) {
      return reply({ ok: false, error: 'Es läuft bereits eine Live-Übertragung oder Stream-Einstellungen werden geändert.' });
    }
    broadcastStartPending = true;
    try {
      const streamKey = await getTwitchStreamKey();
      if (!streamKey) return reply({ ok: false, error: 'Bitte hinterlege zuerst den Twitch-Stream-Key im Studio.' });
      if (!socket.connected) return;
      launchBroadcast(socket, streamKey, inputFormat, reply);
    } catch (error) {
      console.error('Twitch stream could not be started:', error.message);
      reply({ ok: false, error: 'Stream-Einstellungen konnten nicht sicher geladen werden.' });
    } finally {
      broadcastStartPending = false;
    }
  });

  socket.on('broadcast:chunk', (chunk, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const broadcast = activeBroadcast;
    if (!broadcast || broadcast.socket.id !== socket.id || broadcast.stopping) {
      return reply({ ok: false, error: 'Es ist keine aktive Live-Übertragung vorhanden.' });
    }
    let data;
    if (Buffer.isBuffer(chunk)) data = chunk;
    else if (chunk instanceof ArrayBuffer) data = Buffer.from(chunk);
    else if (ArrayBuffer.isView(chunk)) data = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    else return reply({ ok: false, error: 'Ungültiges Medienpaket.' });
    if (data.length === 0 || data.length > MAX_BROADCAST_CHUNK_BYTES) {
      return reply({ ok: false, error: 'Das Medienpaket überschreitet die erlaubte Größe.' });
    }
    try {
      broadcast.child.stdin.write(data, (error) => {
        if (error) {
          reply({ ok: false, error: 'Der Streaming-Encoder hat das Medienpaket abgelehnt.' });
          if (activeBroadcast === broadcast) stopBroadcast(broadcast);
          return;
        }
        resetBroadcastIdleTimeout(broadcast);
        reply({ ok: true });
      });
    } catch {
      reply({ ok: false, error: 'Der Streaming-Encoder ist nicht mehr verfügbar.' });
      stopBroadcast(broadcast);
    }
  });

  socket.on('broadcast:stop', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!checkAdmin(socket, payload?.token)) return reply({ ok: false, error: 'Admin-Token ungültig.' });
    if (!activeBroadcast) return reply({ ok: true, live: false });
    if (activeBroadcast.socket.id !== socket.id) {
      return reply({ ok: false, error: 'Nur die startende Studio-Verbindung kann den Stream beenden.' });
    }
    activeBroadcast.stopReply = reply;
    stopBroadcast(activeBroadcast);
  });

  socket.on('disconnect', () => {
    if (activeBroadcast?.socket.id === socket.id) stopBroadcast(activeBroadcast);
    const player = socketPlayers.get(socket.id);
    socketPlayers.delete(socket.id);
    inputState.delete(socket.id);
    if (!player) return;
    const index = lobby.players.findIndex((entry) => entry.socketId === socket.id);
    if (index >= 0) {
      lobby.players.splice(index, 1);
      if (lobby.phase !== 'lobby') {
        if (lobby.players.length === 1) {
          lobby.winner = lobby.players[0].name;
          lobby.score = [lobby.firstTo, 0];
          lobby.phase = 'victory';
          lobby.phaseEndsAt = Date.now() + 5_000;
          void recordMatch(0).catch((error) => console.error('Match statistics could not be saved:', error.message));
        } else if (lobby.players.length === 0) {
          closeMatchAndRotate();
          return;
        } else {
          lobby.phase = 'roundOver';
          lobby.phaseEndsAt = Date.now() + 1_500;
        }
      }
      emitState();
    }
  });
});

function botInput(player, state, time) {
  const input = lobby.game?.botInput?.(state, time);
  if (!input) return { x: 0.5, y: 0.5, primary: false, secondary: false };
  return {
    x: Number.isFinite(input.x) ? Math.max(0, Math.min(1, input.x)) : 0.5,
    y: Number.isFinite(input.y) ? Math.max(0, Math.min(1, input.y)) : 0.5,
    primary: Boolean(input.primary),
    secondary: Boolean(input.secondary)
  };
}

let tickRunning = false;
async function tick() {
  if (tickRunning) return;
  tickRunning = true;
  try {
    const now = Date.now();
    if (lobby.phase === 'countdown' && now >= lobby.phaseEndsAt) {
      lobby.phase = 'playing';
      lobby.phaseEndsAt = now + ROUND_LIMIT_MS;
      emitState();
    } else if (lobby.phase === 'playing') {
      const inputs = lobby.players.map((player) => {
        if (player.isBot) return botInput(player, lobby.gameState, now);
        const current = inputState.get(player.socketId);
        if (!current || now - current.updatedAt > 250) return { x: 0.5, y: 0.5, primary: false, secondary: false };
        return current;
      });
      lobby.gameState = lobby.game.step(lobby.gameState, inputs, TICK_MS / 1_000);
      if (lobby.gameState.progress.some((progress) => progress >= 100)) {
        await finishRound(lobby.gameState.progress[0] === lobby.gameState.progress[1] ? null : (lobby.gameState.progress[0] > lobby.gameState.progress[1] ? 0 : 1));
      } else if (now >= lobby.phaseEndsAt) {
        await finishRound(lobby.gameState.progress[0] === lobby.gameState.progress[1] ? null : (lobby.gameState.progress[0] > lobby.gameState.progress[1] ? 0 : 1));
      }
      if (now - lastBroadcastAt >= 100) {
        lastBroadcastAt = now;
        emitState();
      }
    } else if (lobby.phase === 'roundOver' && now >= lobby.phaseEndsAt) {
      launchMatch();
    } else if (lobby.phase === 'victory' && now >= lobby.phaseEndsAt) {
      closeMatchAndRotate();
    }
  } catch (error) {
    console.error('Game state could not be persisted:', error.message);
  } finally {
    tickRunning = false;
  }
}

async function startTwitch() {
  if (!twitchSettings.channel || !twitchSettings.oauth) {
    console.info('Twitch integration disabled: set TWITCH_CHANNEL and TWITCH_OAUTH.');
    return;
  }
  twitchClient = new tmi.Client({
    options: { skipUpdatingEmotesets: true },
    connection: { reconnect: true, secure: true },
    identity: { username: twitchSettings.channel, password: twitchSettings.oauth },
    channels: [twitchSettings.channel]
  });
  twitchClient.on('message', async (channel, tags, message, self) => {
    if (self) return;
    const request = parseSongRequest(message);
    if (request) {
      const username = tags?.username?.toLowerCase() ?? 'spieler';
      const now = Date.now();
      for (const [user, lastRequestAt] of songRequestCooldowns) {
        if (now - lastRequestAt >= 60_000) songRequestCooldowns.delete(user);
      }
      const lastRequestAt = songRequestCooldowns.get(username) ?? 0;
      if (now - lastRequestAt < 10_000) {
        await sayTwitch(channel, `@${username}, bitte warte kurz vor deiner nächsten Song-Anfrage.`);
        return;
      }
      songRequestCooldowns.set(username, now);
      if (!request.id) {
        await sayTwitch(channel, `@${username}, nutze !sr gefolgt von einem gültigen YouTube-Video-Link.`);
        return;
      }
      songRequestQueue = songRequestQueue.then(async () => {
        const result = await storeSongRequest(request.id);
        const messageText = result.added
          ? `🎵 @${username}, dein Song wurde zur Arena-Playlist hinzugefügt.`
          : `🎵 @${username}, dieser Song ist bereits in der Playlist.`;
        await sayTwitch(channel, messageText);
      }).catch(async (error) => {
        console.error('Twitch song request could not be saved:', error.message);
        await sayTwitch(channel, `@${username}, der Song-Request konnte gerade nicht gespeichert werden.`);
      });
      await songRequestQueue;
      return;
    }
    if (message.trim().toLowerCase() !== '!bot') return;
    lobby.botQueued = true;
    if (lobby.phase === 'lobby' && lobby.players.length === 1) insertBot();
    else {
      emitState();
      if (lobby.live && lobby.phase === 'lobby' && lobby.players.length === 0) {
        await postLobbyLink('🤖 Bot-Duell:');
      }
    }
  });
  twitchClient.on('connected', () => console.info(`Twitch bot connected to #${twitchSettings.channel}`));
  twitchClient.on('disconnected', (reason) => console.error('Twitch bot disconnected:', reason));
  try {
    await twitchClient.connect();
  } catch (error) {
    console.error('Twitch connection failed:', error.message);
    twitchClient = null;
  }
}

async function configureTwitch() {
  if (twitchClient) {
    const current = twitchClient;
    twitchClient = null;
    try {
      await current.disconnect();
    } catch (error) {
      console.error('Twitch disconnect failed:', error.message);
    }
  }
  await startTwitch();
}

httpServer.listen(PORT, () => {
  console.info(`Neon Arena listening on port ${PORT}`);
  timer = setInterval(() => void tick(), TICK_MS);
  void configureTwitch();
});

function shutdown() {
  clearInterval(timer);
  if (activeBroadcast) {
    stopBroadcast(activeBroadcast);
    activeBroadcast.child.kill('SIGTERM');
  }
  void twitchClient?.disconnect();
  httpServer.close(() => {
    void client.close().then(() => process.exit(0));
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

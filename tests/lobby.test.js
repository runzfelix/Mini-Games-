import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { io as connect } from 'socket.io-client';

async function freePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test('lobby advances between games and protects admin settings', { timeout: 35_000 }, async (t) => {
  const port = await freePort();
  const dataDir = mkdtempSync(path.join(tmpdir(), 'neon-arena-test-'));
  const fakeFfmpeg = path.join(dataDir, 'fake-ffmpeg');
  const ffmpegArgsFile = path.join(dataDir, 'ffmpeg-args.json');
  writeFileSync(fakeFfmpeg, '#!/bin/sh\nprintf "%s" "$5" > "$FFMPEG_ARGS_FILE"\ncat >/dev/null\n', { mode: 0o755 });
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), TURSO_DATABASE_URL: `file:${path.join(dataDir, 'arena.db')}`, TURSO_AUTH_TOKEN: '', ADMIN_TOKEN: 'integration-token', SETTINGS_ENCRYPTION_KEY: 'integration-key', TWITCH_CHANNEL: '', TWITCH_OAUTH: '', TWITCH_STREAM_KEY: '', FFMPEG_PATH: fakeFfmpeg, FFMPEG_ARGS_FILE: ffmpegArgsFile },
    stdio: 'ignore'
  });
  const sockets = [];
  t.after(async () => {
    sockets.forEach((socket) => socket.disconnect());
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await once(child, 'exit');
    }
    rmSync(dataDir, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`${base}/healthz`);
      ready = response.ok;
      if (ready) break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'server starts and reports healthy');
  const homepage = await fetch(base);
  assert.equal(homepage.status, 200);
  assert.match(await homepage.text(), /id="gameCanvas"/);
  const appScript = await fetch(`${base}/app.js`);
  assert.equal(appScript.status, 200);
  assert.equal(appScript.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(`${base}/styles.css`)).status, 200);
  const studio = await fetch(`${base}/studio.html`);
  assert.equal(studio.status, 200);
  assert.match(studio.headers.get('permissions-policy'), /microphone=\(self\), display-capture=\(self\)/);
  assert.match(await studio.text(), /id="programCanvas"/);
  assert.equal((await fetch(`${base}/studio.css`)).status, 200);
  assert.equal((await fetch(`${base}/studio.js`)).status, 200);
  const homepagePolicy = homepage.headers.get('permissions-policy');
  assert.match(homepagePolicy, /microphone=\(\)/);

  async function join(name, sessionToken, avatar = 'comet') {
    const socket = connect(base, { transports: ['websocket'] });
    sockets.push(socket);
    await once(socket, 'connect');
    return new Promise((resolve, reject) => {
      socket.emit('join', { name, avatar, sessionToken }, (result) => {
        if (!result?.ok) reject(new Error(result?.error));
        else resolve({ socket, result });
      });
    });
  }

  const firstAccount = await join('PilotOne');
  assert.ok(firstAccount.result.sessionToken);
  const firstDisconnected = once(firstAccount.socket, 'disconnect');
  firstAccount.socket.disconnect();
  await firstDisconnected;
  const first = await join('PilotOne', firstAccount.result.sessionToken);
  const second = await join('PilotTwo', undefined, 'phantom');
  assert.equal(first.result.playerIndex, 0);
  assert.equal(second.result.playerIndex, 1);
  const rejectedBroadcast = await new Promise((resolve) => {
    first.socket.emit('broadcast:start', { token: 'wrong-token' }, resolve);
  });
  assert.deepEqual(rejectedBroadcast, { ok: false, error: 'Admin-Token ungültig.' });
  const lobbyState = await new Promise((resolve) => {
    const handler = (state) => {
      if (state.phase !== 'lobby' || state.players.length !== 2) return;
      second.socket.off('state', handler);
      resolve(state);
    };
    second.socket.on('state', handler);
    second.socket.emit('state:request');
    setTimeout(() => resolve(null), 300);
  });
  assert.ok(lobbyState, 'two players remain queued until the host starts a match');
  assert.equal(lobbyState.players[1].avatar, 'phantom');
  const beforeStart = await fetch(`${base}/api/public-settings`).then((response) => response.json());
  assert.deepEqual(beforeStart.music, []);
  assert.equal(beforeStart.latestRequest, null);

  const countdownState = new Promise((resolve) => {
    const handler = (state) => {
      if (state.phase !== 'countdown') return;
      second.socket.off('state', handler);
      resolve(state);
    };
    second.socket.on('state', handler);
  });
  const started = await new Promise((resolve) => {
    first.socket.emit('match:start', { firstTo: 20 }, resolve);
  });
  assert.equal(started.ok, true);
  const countdown = await countdownState;
  assert.equal(countdown.firstTo, 20);
  assert.ok(Number.isInteger(countdown.game.number));
  assert.ok(countdown.game.number >= 1 && countdown.game.number <= 50);
  assert.match(countdown.game.accent, /^#[\da-f]{6}$/i);
  const nextRound = new Promise((resolve) => {
    const handler = (nextState) => {
      if (nextState.phase !== 'countdown' || nextState.round !== countdown.round + 1) return;
      second.socket.off('state', handler);
      resolve(nextState);
    };
    second.socket.on('state', handler);
  });

  const noToken = await fetch(`${base}/api/admin/settings`);
  assert.equal(noToken.status, 401);
  const authorized = await fetch(`${base}/api/admin/settings`, { headers: { 'X-Admin-Token': 'integration-token' } });
  assert.equal(authorized.status, 200);
  assert.equal((await fetch(`${base}/api/admin/stream-settings`)).status, 401);
  const streamSettings = await fetch(`${base}/api/admin/stream-settings`, { headers: { 'X-Admin-Token': 'integration-token' } });
  assert.equal(streamSettings.status, 200);
  assert.deepEqual(await streamSettings.json(), { streamKeyConfigured: false, live: false });
  const invalidStreamKey = await fetch(`${base}/api/admin/stream-settings`, {
    method: 'PUT',
    headers: { 'X-Admin-Token': 'integration-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ streamKey: 'not valid' })
  });
  assert.equal(invalidStreamKey.status, 400);
  const savedStreamKey = await fetch(`${base}/api/admin/stream-settings`, {
    method: 'PUT',
    headers: { 'X-Admin-Token': 'integration-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ streamKey: 'live_test_stream_key_123456' })
  });
  assert.equal(savedStreamKey.status, 200);
  assert.deepEqual(await savedStreamKey.json(), { ok: true, streamKeyConfigured: true });
  const configuredStream = await fetch(`${base}/api/admin/stream-settings`, { headers: { 'X-Admin-Token': 'integration-token' } });
  assert.deepEqual(await configuredStream.json(), { streamKeyConfigured: true, live: false });
  const broadcastStarted = await new Promise((resolve) => {
    first.socket.emit('broadcast:start', { token: 'integration-token', format: 'mp4' }, resolve);
  });
  assert.deepEqual(broadcastStarted, { ok: true });
  const unsupportedFormat = await new Promise((resolve) => {
    first.socket.emit('broadcast:start', { token: 'integration-token', format: 'avi' }, resolve);
  });
  assert.deepEqual(unsupportedFormat, { ok: false, error: 'Das Streamingformat dieses Browsers wird nicht unterstützt.' });
  const liveStreamSettings = await fetch(`${base}/api/admin/stream-settings`, { headers: { 'X-Admin-Token': 'integration-token' } });
  assert.deepEqual(await liveStreamSettings.json(), { streamKeyConfigured: true, live: true });
  const blockedStreamKeyChange = await fetch(`${base}/api/admin/stream-settings`, {
    method: 'PUT',
    headers: { 'X-Admin-Token': 'integration-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ streamKey: 'live_replacement_key_123456' })
  });
  assert.equal(blockedStreamKeyChange.status, 409);
  const broadcastChunk = await new Promise((resolve) => {
    first.socket.emit('broadcast:chunk', Buffer.from('test-webm-chunk'), resolve);
  });
  assert.deepEqual(broadcastChunk, { ok: true });
  assert.equal(readFileSync(ffmpegArgsFile, 'utf8'), 'mp4');
  const broadcastStopped = await new Promise((resolve) => {
    first.socket.emit('broadcast:stop', { token: 'integration-token' }, resolve);
  });
  assert.deepEqual(broadcastStopped, { ok: true, live: false });
  const stoppedStreamSettings = await fetch(`${base}/api/admin/stream-settings`, { headers: { 'X-Admin-Token': 'integration-token' } });
  assert.deepEqual(await stoppedStreamSettings.json(), { streamKeyConfigured: true, live: false });
  const legacyBroadcastStarted = await new Promise((resolve) => {
    first.socket.emit('broadcast:start', { token: 'integration-token' }, resolve);
  });
  assert.deepEqual(legacyBroadcastStarted, { ok: true });
  await new Promise((resolve) => {
    first.socket.emit('broadcast:chunk', Buffer.from('test-webm-chunk'), resolve);
  });
  assert.equal(readFileSync(ffmpegArgsFile, 'utf8'), 'webm');
  const legacyBroadcastStopped = await new Promise((resolve) => {
    first.socket.emit('broadcast:stop', { token: 'integration-token' }, resolve);
  });
  assert.deepEqual(legacyBroadcastStopped, { ok: true, live: false });
  const saved = await fetch(`${base}/api/admin/settings`, {
    method: 'PUT',
    headers: { 'X-Admin-Token': 'integration-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'neon_channel', music: [
      'https://youtu.be/AbCdEfGhI01',
      'https://www.youtube.com/playlist?list=PL1234567890abcdef'
    ] })
  });
  const savedSettings = await saved.json();
  assert.equal(saved.status, 200);
  assert.equal(savedSettings.channel, 'neon_channel');
  assert.equal(savedSettings.oauthConfigured, false);
  assert.equal(Object.hasOwn(savedSettings, 'oauth'), false);
  assert.deepEqual((await fetch(`${base}/api/public-settings`).then((response) => response.json())).music, [
    'AbCdEfGhI01',
    'playlist:PL1234567890abcdef'
  ]);
  const nextCountdown = await nextRound;
  assert.notEqual(nextCountdown.game.id, countdown.game.id);
});

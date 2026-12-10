import test from 'node:test';
import assert from 'node:assert/strict';
import { appendSongRequest, MAX_MUSIC_TRACKS, parseSongRequest } from '../public/song-requests.js';

test('parses valid Twitch song requests and ignores other messages', () => {
  const videoId = 'AbCdEfGhI01';
  assert.deepEqual(parseSongRequest(`!sr https://youtu.be/${videoId}`), { id: videoId });
  assert.deepEqual(parseSongRequest(`!SR https://youtube.com/watch?v=${videoId}`), { id: videoId });
  assert.deepEqual(parseSongRequest('!sr'), { id: null });
  assert.deepEqual(parseSongRequest('!sr https://example.com/song'), { id: null });
  assert.equal(parseSongRequest('hello'), null);
});

test('adds requests once and keeps the playlist within its limit', () => {
  const existing = Array.from({ length: MAX_MUSIC_TRACKS }, (_, index) => `track${index}`);
  assert.deepEqual(appendSongRequest(existing, 'track4'), { added: false, music: existing });
  const result = appendSongRequest(existing, 'new-track');
  assert.equal(result.added, true);
  assert.equal(result.music.length, MAX_MUSIC_TRACKS);
  assert.equal(result.music[0], 'track1');
  assert.equal(result.music.at(-1), 'new-track');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeMusicEmbedUrl, youtubeMusicItem, youtubePlaylistId, youtubeVideoId } from '../public/youtube.js';

test('accepts standard and alternate YouTube video URLs', () => {
  const videoId = 'AbCdEfGhI01';
  for (const url of [
    `https://youtu.be/${videoId}?si=share`,
    `https://www.youtube.com/watch?v=${videoId}&list=playlist`,
    `https://m.youtube.com/shorts/${videoId}`,
    `https://music.youtube.com/watch?v=${videoId}`,
    `https://youtube.com/embed/${videoId}`,
    `https://www.youtube.com/live/${videoId}`
  ]) {
    assert.equal(youtubeVideoId(url), videoId);
  }
});

test('rejects malformed or non-YouTube URLs', () => {
  assert.equal(youtubeVideoId('https://youtube.com.evil.example/watch?v=AbCdEfGhI01'), null);
  assert.equal(youtubeVideoId('javascript:https://youtu.be/AbCdEfGhI01'), null);
  assert.equal(youtubeVideoId('https://youtube.com/watch?v=bad-id'), null);
  assert.equal(youtubeVideoId('not a URL'), null);
});

test('accepts playlist URLs and preserves playlist items for looping embeds', () => {
  const playlistId = 'PL1234567890abcdef';
  for (const url of [
    `https://www.youtube.com/playlist?list=${playlistId}`,
    `https://www.youtube.com/watch?v=AbCdEfGhI01&list=${playlistId}`,
    `https://youtu.be/AbCdEfGhI01?list=${playlistId}`
  ]) {
    assert.equal(youtubePlaylistId(url), playlistId);
    assert.equal(youtubeMusicItem(url), `playlist:${playlistId}`);
  }
  const embed = new URL(youtubeMusicEmbedUrl(`playlist:${playlistId}`));
  assert.equal(embed.pathname, '/embed/videoseries');
  assert.equal(embed.searchParams.get('list'), playlistId);
  assert.equal(embed.searchParams.get('loop'), '1');
});

test('keeps the existing video rotation in single-video embeds', () => {
  const embed = new URL(youtubeMusicEmbedUrl('AbCdEfGhI01', ['AbCdEfGhI01', 'JkLmNoPqR23']));
  assert.equal(embed.searchParams.get('playlist'), 'AbCdEfGhI01,JkLmNoPqR23');
});

test('rejects invalid playlist URLs and embed items', () => {
  assert.equal(youtubePlaylistId('https://youtube.com.evil.example/playlist?list=PL1234567890'), null);
  assert.equal(youtubeMusicItem('https://youtube.com/playlist?list=short'), null);
  assert.equal(youtubeMusicEmbedUrl('playlist:bad'), null);
});

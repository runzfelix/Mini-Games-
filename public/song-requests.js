import { youtubeVideoId } from './youtube.js';

export const MAX_MUSIC_TRACKS = 30;

export function parseSongRequest(message) {
  const command = message.trim().match(/^!sr(?:\s+(\S+))?$/i);
  if (!command) return null;
  const id = youtubeVideoId(command[1] ?? '');
  return id ? { id } : { id: null };
}

export function appendSongRequest(music, id) {
  if (music.includes(id)) return { added: false, music };
  return {
    added: true,
    music: [...music, id].slice(-MAX_MUSIC_TRACKS)
  };
}

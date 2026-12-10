const videoIdPattern = /^[\w-]{11}$/;
const playlistIdPattern = /^[\w-]{10,128}$/;
const playlistPrefix = 'playlist:';
const youtubeHosts = new Set([
  'youtu.be',
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com'
]);

export function youtubeVideoId(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || !youtubeHosts.has(url.hostname)) return null;

    const segments = url.pathname.split('/').filter(Boolean);
    const id = url.hostname === 'youtu.be'
      ? segments[0]
      : url.searchParams.get('v') ?? (['shorts', 'embed', 'live', 'v'].includes(segments[0]) ? segments[1] : null);
    return videoIdPattern.test(id ?? '') ? id : null;
  } catch {
    return null;
  }
}

export function youtubePlaylistId(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || !youtubeHosts.has(url.hostname)) return null;
    const id = url.searchParams.get('list');
    return playlistIdPattern.test(id ?? '') ? id : null;
  } catch {
    return null;
  }
}

export function youtubeMusicItem(value) {
  const playlistId = youtubePlaylistId(value);
  if (playlistId) return `${playlistPrefix}${playlistId}`;
  return youtubeVideoId(value);
}

export function youtubeMusicEmbedUrl(item, rotation = []) {
  if (typeof item !== 'string') return null;
  let url;
  if (item.startsWith(playlistPrefix)) {
    const id = item.slice(playlistPrefix.length);
    if (!playlistIdPattern.test(id)) return null;
    url = new URL('https://www.youtube.com/embed/videoseries');
    url.searchParams.set('list', id);
  } else {
    if (!videoIdPattern.test(item)) return null;
    url = new URL(`https://www.youtube.com/embed/${item}`);
    const videoIds = rotation.filter((id) => videoIdPattern.test(id));
    if (!videoIds.includes(item)) videoIds.unshift(item);
    url.searchParams.set('playlist', videoIds.join(','));
  }
  url.searchParams.set('autoplay', '1');
  url.searchParams.set('playsinline', '1');
  url.searchParams.set('controls', '1');
  url.searchParams.set('loop', '1');
  url.searchParams.set('rel', '0');
  return url.toString();
}

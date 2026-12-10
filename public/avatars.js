export const avatars = [
  { id: 'comet', name: 'COMET', colors: ['#ffb45c', '#ff5c8a'], head: '<path d="M19 54 28 29l22-13 22 13 9 25-11 24H30z"/><path d="m62 18 21-12-8 22" fill="#fff0b0"/>' },
  { id: 'pixel', name: 'PIXEL', colors: ['#65f0d0', '#42a9ff'], head: '<path d="M26 22h48v8h8v40h-8v8H26v-8h-8V30h8z"/><path d="M32 40h12v12H32zm24 0h12v12H56z" fill="#10212a"/>' },
  { id: 'nova', name: 'NOVA', colors: ['#ffe47a', '#ff8bdf'], head: '<path d="m50 12 9 17 20 3-14 14 3 21-18-10-18 10 3-21-14-14 20-3z"/><circle cx="50" cy="52" r="20" fill="#17102a"/>' },
  { id: 'raven', name: 'RAVEN', colors: ['#bd9cff', '#687cff'], head: '<path d="M19 45 12 19l27 13 11-17 11 17 27-13-7 32-13 28H32z"/><path d="m32 47 16 6-16 7zm36 0-16 6 16 7z" fill="#111326"/>' },
  { id: 'echo', name: 'ECHO', colors: ['#69e7ff', '#bd8bff'], head: '<circle cx="50" cy="51" r="31"/><circle cx="17" cy="49" r="10"/><circle cx="83" cy="49" r="10"/><path d="M34 47h10m12 0h10" stroke="#111326" stroke-width="8" stroke-linecap="round"/>' },
  { id: 'glitch', name: 'GLITCH', colors: ['#ff70ce', '#7b6cff'], head: '<path d="M24 33 37 18h27l13 15v33L64 81H37L24 66z"/><path d="M29 43h19v10H29zm25 0h19v10H54z" fill="#111326"/><path d="m43 63 9-5 8 5-8 6z" fill="#fff"/>' },
  { id: 'viper', name: 'VIPER', colors: ['#a7f36a', '#30d8b5'], head: '<path d="M20 53q0-34 30-34t30 34q-3 27-30 29-27-2-30-29"/><path d="m28 46 17 5-17 5zm44 0-17 5 17 5z" fill="#10251e"/><path d="M44 69q6-7 12 0l-6 7z" fill="#ff527f"/>' },
  { id: 'orbit', name: 'ORBIT', colors: ['#7bd8ff', '#9c88ff'], head: '<ellipse cx="50" cy="51" rx="26" ry="31"/><ellipse cx="50" cy="51" rx="42" ry="13" fill="none" stroke="#fff" stroke-width="5" transform="rotate(-28 50 51)"/><circle cx="41" cy="48" r="4" fill="#111326"/><circle cx="59" cy="48" r="4" fill="#111326"/>' },
  { id: 'titan', name: 'TITAN', colors: ['#ff936b', '#ffcf58'], head: '<path d="m18 40 14-22 18 10 18-10 14 22-8 37H26z"/><path d="m31 46 13 5-13 5zm38 0-13 5 13 5z" fill="#351820"/><path d="M38 69h24l-12 9z" fill="#fff1d2"/>' },
  { id: 'phantom', name: 'PHANTOM', colors: ['#a8a4ff', '#5b72ff'], head: '<path d="M22 48q0-33 28-33t28 33v35L66 72 50 84 34 72 22 83z"/><path d="M31 45h14v8H31zm24 0h14v8H55z" fill="#101426"/><path d="M40 65h20" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' },
  { id: 'drift', name: 'DRIFT', colors: ['#ff6e9e', '#ffb56b'], head: '<path d="M17 53 29 30l21-13 21 13 12 23-11 23H28z"/><path d="M30 43h16v9H30zm24 0h16v9H54z" fill="#271528"/><path d="m21 31 16 6m42-6-16 6" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' },
  { id: 'cypher', name: 'CYPHER', colors: ['#59f2cc', '#58a7ff'], head: '<path d="M25 25h50v50H25z"/><path d="M35 42h12v8H35zm18 0h12v8H53zM39 61h22" fill="#10212a" stroke="#10212a" stroke-width="5" stroke-linecap="round"/><path d="M34 30h32" stroke="#fff" stroke-width="3" opacity=".8"/>' },
  { id: 'blaze', name: 'BLAZE', colors: ['#ffdb68', '#ff594f'], head: '<path d="M50 12q18 17 2 28 24-5 27 17 0 25-29 28-29-3-29-28 0-17 18-28-3 18 11 15 11-7 0-32"/><path d="M36 50h10m8 0h10" stroke="#401522" stroke-width="7" stroke-linecap="round"/><path d="M40 68q10-8 20 0" fill="none" stroke="#fff3b0" stroke-width="4"/>' },
  { id: 'wraith', name: 'WRAITH', colors: ['#9df4ff', '#6775ff'], head: '<path d="M19 48 31 19l19 11 19-11 12 29-8 34-12-10-11 10-11-10-12 10z"/><path d="m30 47 17 5-17 5zm40 0-17 5 17 5z" fill="#111326"/><circle cx="50" cy="67" r="4" fill="#fff"/>' },
  { id: 'prism', name: 'PRISM', colors: ['#ff8bdf', '#71e6ff'], head: '<path d="m50 12 31 18v34L50 82 19 64V30z"/><path d="m50 12 1 36 30-18M50 48l-31-18m31 18-1 34m1-34 31 16M50 48 19 64" fill="none" stroke="#fff" stroke-width="3" opacity=".78"/><circle cx="42" cy="45" r="3" fill="#111326"/><circle cx="58" cy="45" r="3" fill="#111326"/>' }
];

export function avatarImage(id) {
  const avatar = avatars.find((item) => item.id === id) ?? avatars[0];
  const [first, second] = avatar.colors;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${first}"/><stop offset="1" stop-color="${second}"/></linearGradient><radialGradient id="b"><stop stop-color="#202447"/><stop offset="1" stop-color="#090b18"/></radialGradient></defs><rect x="3" y="3" width="94" height="94" rx="28" fill="url(#b)"/><circle cx="50" cy="50" r="43" fill="none" stroke="url(#g)" stroke-width="2" opacity=".8"/><g fill="url(#g)" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-linejoin="round">${avatar.head}</g><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-opacity=".15"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

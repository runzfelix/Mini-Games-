export const clamp = (value, min, max) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : min;
};

function copy(value) {
  if (Array.isArray(value)) return value.map(copy);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]));
  }
  return value;
}

export function createBaseState(round, fields = {}) {
  return {
    elapsed: 0,
    progress: [0, 0],
    actors: [{ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }],
    targets: [{ x: 0.5, y: 0.35 }, { x: 0.5, y: 0.65 }],
    cooldown: [0, 0],
    lastPrimary: [false, false],
    lastSecondary: [false, false],
    pulse: 0,
    round,
    ...fields
  };
}

export function advance(state, inputs, dt, speed = 5) {
  const delta = clamp(dt, 0, 0.1);
  const next = copy(state);
  next.elapsed = (Number.isFinite(state.elapsed) ? state.elapsed : 0) + delta;
  next.progress = [...state.progress];
  next.actors = state.actors.map((actor) => ({ ...actor }));
  next.targets = state.targets.map((target) => ({ ...target }));
  next.cooldown = state.cooldown.map((value) => Math.max(0, value - delta));
  next.lastPrimary = [...state.lastPrimary];
  next.lastSecondary = [...state.lastSecondary];
  next.pulse = Math.max(0, (state.pulse || 0) - delta * 2);
  next.justPrimary = [];
  next.justSecondary = [];
  next.inputs = [];
  for (let i = 0; i < 2; i += 1) {
    const raw = inputs?.[i] ?? {};
    const input = {
      x: clamp(raw.x ?? 0.5, 0, 1),
      y: clamp(raw.y ?? 0.5, 0, 1),
      primary: Boolean(raw.primary),
      secondary: Boolean(raw.secondary)
    };
    const k = Math.min(1, delta * speed);
    next.actors[i].x = clamp(next.actors[i].x + (input.x - next.actors[i].x) * k, 0, 1);
    next.actors[i].y = clamp(next.actors[i].y + (input.y - next.actors[i].y) * k, 0, 1);
    next.justPrimary[i] = input.primary && !next.lastPrimary[i];
    next.justSecondary[i] = input.secondary && !next.lastSecondary[i];
    next.lastPrimary[i] = input.primary;
    next.lastSecondary[i] = input.secondary;
    next.inputs[i] = input;
  }
  return next;
}

export function addProgress(state, player, amount) {
  state.progress[player] = clamp(state.progress[player] + (Number.isFinite(amount) ? amount : 0), 0, 100);
}

export function act(state, player, cooldown = 0.25) {
  if (state.cooldown[player] > 0) return false;
  state.cooldown[player] = cooldown;
  state.pulse = 0.8;
  return true;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function reflect(value, min = 0.04, max = 0.96) {
  if (value < min) return min + (min - value);
  if (value > max) return max - (value - max);
  return value;
}

export function entity(x, y, kind = 'orb', size = 0.025, owner = -1) {
  return { x: clamp(x, 0, 1), y: clamp(y, 0, 1), kind, size, owner };
}

export function targetAt(player, elapsed, round, spread = 0.2) {
  return {
    x: clamp(0.25 + ((player * 0.37 + round * 0.173 + Math.floor(elapsed * 2) * 0.113) % 0.5), 0.05, 0.95),
    y: clamp(0.2 + ((player * 0.29 + round * 0.227 + Math.floor(elapsed * 1.4) * spread) % 0.6), 0.08, 0.92)
  };
}

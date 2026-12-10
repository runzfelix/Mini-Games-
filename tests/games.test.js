import test from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../public/games/registry.js';

test('registry exposes 50 independent game modules with state, rules, and tailored bots', () => {
  assert.equal(games.length, 50);
  assert.equal(new Set(games.map((game) => game.id)).size, 50);
  assert.equal(new Set(games.map((game) => game.name)).size, 50);
  assert.equal(new Set(games.map((game) => game.step)).size, 50);
  for (const game of games) {
    assert.equal(typeof game.step, 'function', `${game.id} has a game-specific simulation step`);
    assert.equal(typeof game.createState, 'function', `${game.id} creates state`);
    assert.equal(typeof game.botInput, 'function', `${game.id} provides a game-aware bot`);
    assert.ok(game.objective.length > 10, `${game.id} has an objective`);
    assert.ok(game.ai.accuracy > 0 && game.ai.accuracy < 1, `${game.id} has tuned AI metadata`);
    const bot = game.botInput(game.createState(3), 1200);
    assert.ok(Number.isFinite(bot.x) && bot.x >= 0 && bot.x <= 1, `${game.id} bot x is normalized`);
    assert.ok(Number.isFinite(bot.y) && bot.y >= 0 && bot.y <= 1, `${game.id} bot y is normalized`);
  }
});

test('all games keep progress bounded and simulation values finite under sustained input', () => {
  for (const game of games) {
    let state = game.createState(7);
    const snapshot = structuredClone(state);
    game.step(state, [
      { x: Number.NaN, y: Number.POSITIVE_INFINITY, primary: true },
      { x: -1, y: 2, secondary: true }
    ], Number.POSITIVE_INFINITY);
    assert.deepEqual(state, snapshot, `${game.id} does not mutate prior snapshots`);
    for (let frame = 0; frame < 300; frame += 1) {
      state = game.step(state, [
        { x: 0.46, y: 0.48, primary: frame % 2 === 0, secondary: frame % 7 === 0 },
        { x: 0.53, y: 0.51, primary: frame % 3 === 0, secondary: frame % 9 === 0 }
      ], 0.05);
    }
    assert.ok(state.progress.every((value) => Number.isFinite(value) && value >= 0 && value <= 100), `${game.id} progress is valid`);
    assert.ok(state.actors.every((actor) => Number.isFinite(actor.x) && Number.isFinite(actor.y)), `${game.id} actor positions are valid`);
    assert.ok(state.targets.every((target) => target.x >= 0 && target.x <= 1 && target.y >= 0 && target.y <= 1), `${game.id} targets are normalized`);
    assert.ok(Array.isArray(state.objects), `${game.id} exposes renderable game objects`);
    assert.ok(state.objects.every((object) =>
      Number.isFinite(object.x) && object.x >= 0 && object.x <= 1
      && Number.isFinite(object.y) && object.y >= 0 && object.y <= 1
      && Number.isFinite(object.size) && object.size > 0
    ), `${game.id} exposes finite, normalized render objects`);
  }
});

test('Neon Air Hockey scores a goal after puck physics crosses the goal line', () => {
  const game = games[0];
  const state = game.createState();
  state.puck = { x: 0.99, y: 0.5, vx: 0.4, vy: 0 };
  const next = game.step(state, [{}, {}], 0.05);
  assert.equal(next.progress[0], 15);
  assert.equal(next.puck.x, 0.5);
  assert.ok(next.objects.some((object) => object.kind === 'puck'));
});

test('Quick Draw rewards a shot only during the green signal window', () => {
  const game = games[4];
  const state = game.createState();
  state.elapsed = 1.15;
  const next = game.step(state, [{ primary: true }, {}], 0.05);
  assert.equal(next.progress[0], 18);
  assert.equal(next.drawn[0], true);
});

test('Memory Matrix only rewards recalling the hidden target', () => {
  const game = games[15];
  const state = game.createState();
  state.elapsed = 2;
  const remembered = game.step(state, [{ ...state.memory, primary: true }, {}], 0.05);
  const missed = game.step(state, [{ x: 0.98, y: 0.98, primary: true }, {}], 0.05);
  assert.equal(remembered.progress[0], 17);
  assert.equal(missed.progress[0], 0);
});

test('Connect 4 places legal alternating tokens and scores four in a row', () => {
  const game = games[35];
  let state = game.createState();
  const drop = (column, player) => game.step(state, [
    { x: (column + 0.5) / 7, primary: player === 0 },
    { x: (player === 1 ? 1.5 : 0.5) / 7, primary: player === 1 }
  ], 0.05);
  for (const player of [0, 1, 0, 1, 0, 1, 0]) state = drop(0, player);
  assert.equal(state.progress[0], 22);
  assert.equal(state.columns[0], 0);
});

test('Rock Paper Scissors resolves choices while preserving prior snapshots', () => {
  const game = games[37];
  const state = game.createState();
  const first = game.step(state, [{ x: 0.5, primary: true }, {}], 0.05);
  assert.deepEqual(state.choices, [-1, -1]);
  const resolved = game.step(first, [{}, { x: 0.1, primary: true }], 0.05);
  assert.equal(first.choices[0], 1);
  assert.deepEqual(resolved.choices, [-1, -1]);
  assert.equal(resolved.progress[0], 12);
});

test('Color Territory changes cell ownership only on a new capture', () => {
  const game = games[23];
  const state = game.createState();
  const first = game.step(state, [{ x: 0.25, y: 0.25, primary: true }, {}], 0.05);
  assert.equal(first.cells[0], 1);
  assert.equal(first.progress[0], 3);
  const repeated = game.step(first, [{ primary: false }, {}], 0.05);
  const capture = game.step(repeated, [{ x: 0.25, y: 0.25, primary: true }, {}], 0.05);
  assert.equal(capture.cells[0], 1);
  assert.equal(capture.progress[0], 3);
});

test('Boss Raid has stamina, guard, and shared boss health rules', () => {
  const game = games[49];
  const state = game.createState();
  const next = game.step(state, [
    { x: 0.5, y: 0.3, primary: true },
    { x: 0.7, y: 0.5, secondary: true }
  ], 0.05);
  assert.ok(next.boss.hp < 100);
  assert.ok(next.stamina[0] < 1);
  assert.ok(next.guard[1] > 0);
  assert.ok(next.progress[0] > 0);
});

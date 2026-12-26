import test from 'node:test';
import assert from 'node:assert/strict';
import { canWinGreedily, count, fuse, fusions, known, language, makeNight, say, settled, solve } from './logic.js';

// Replays a solution using only the rules a player has.
function replay({ lang, room, messages }, path) {
  let hand = [];
  messages.forEach((heard, i) => {
    const move = path[i];
    if (!hand.includes(heard)) hand.push(heard);
    if (move.type === 'drop') {
      assert(hand.includes(move.gone));
      hand = hand.filter((s) => s !== move.gone);
    } else if (move.type === 'fuse') {
      assert(hand.includes(move.a) && hand.includes(move.b) && fuse(lang, move.a, move.b).includes(move.into));
      hand = [...new Set([...hand.filter((s) => s !== move.a && s !== move.b), move.into])];
    }
    assert(hand.length <= room);
  });
  return hand;
}

// Checked without the solver: no set of untouched messages that fits in the keeper's hands is enough.
function keepingOnlyWorks({ lang, room, messages }, held = []) {
  if (held.length === room || !messages.length) return count(known(lang, held)) === 1;
  const [first, ...rest] = messages;
  return [[...held, first], held].some((h) => keepingOnlyWorks({ lang, room, messages: rest }, h));
}

test('masks mean what the sentences say', () => {
  const lang = language(5);
  const size = (kind) => lang.sentences.find((s) => s.kind === kind).size;
  assert.equal(lang.orders.length, 120);
  assert.equal(new Set(lang.orders.map(String)).size, 120);
  // Counted by hand: 5!/5, 5!-4!, 5!/2, 4!, 2*4!, 5!-48, 5!/6, 3!, 5!/3, 5!/3, 5!/3
  assert.deepEqual(
    ['at', 'notAt', 'before', 'justBefore', 'beside', 'apart', 'chain', 'row', 'between', 'beforeBoth', 'afterBoth'].map(size),
    [24, 96, 60, 24, 48, 72, 20, 6, 40, 40, 40],
  );
});

test('counting bits agrees with counting ones', () => {
  for (const { mask, size } of language(5).sentences) assert.equal(size, mask.toString(2).replaceAll('0', '').length);
  assert.equal(count(language(5).all), 120);
});

test('a fusion never says more than its two memories did', () => {
  for (const n of [4, 5]) {
    const lang = language(n);
    for (const a of lang.sentences) for (const b of lang.sentences) {
      if (a.id >= b.id || !(a.mask & b.mask)) continue;
      for (const s of fuse(lang, a, b)) assert.equal(a.mask & b.mask & ~s.mask, 0n);
    }
  }
});

// Four blocks, so test.sh can run them side by side.
for (const start of [1, 101, 201, 301]) {
  test(`nights ${start} to ${start + 99} are winnable, need two fusions, and beat the greedy strategy`, () => {
    for (let number = start; number < start + 100; number++) {
      const night = makeNight(number);
      const { lang, room, messages } = night;
      const path = solve(lang, room, messages);
      const hand = replay(night, path);
      assert.equal(known(lang, hand), known(lang, messages));
      assert(settled(lang, hand).every((p) => p !== null));
      assert(fusions(path) >= 2);
      assert(!keepingOnlyWorks(night));
      assert(!canWinGreedily(lang, room, messages));
    }
  });
}

test('the first night can be won, but not by only letting go', () => {
  const night = makeNight(0);
  assert.equal(fusions(solve(night.lang, night.room, night.messages)), 1);
  assert(!keepingOnlyWorks(night));
});

const NIGHT_ONE = [
  'Juniper and Thistle arrive back to back',
  'Thistle arrives before Marigold',
  'Juniper and Bramble arrive back to back',
  'Marigold is not fourth',
  'Marigold and Thistle do not arrive back to back',
  'Thistle arrives before Larkspur',
  'Juniper arrives before Thistle',
];

test('a night number always gives the same night', () => {
  const lines = (n) => makeNight(n).messages.map((m) => say(m, 5));
  assert.notDeepEqual(lines(1), lines(2));
  // Shared links depend on these. If this fails, old links now open different nights.
  assert.deepEqual(lines(1), NIGHT_ONE);
});

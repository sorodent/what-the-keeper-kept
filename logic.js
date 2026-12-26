// A sentence is { kind, args, mask }. Its mask has one bit per arrival order, set where the sentence is true.
// Everything the keeper can know is an intersection of masks.

const KINDS = {
  at: (at, [s, p]) => at[s] === p,
  notAt: (at, [s, p]) => at[s] !== p,
  before: (at, [a, b]) => at[a] < at[b],
  justBefore: (at, [a, b]) => at[a] + 1 === at[b],
  beside: (at, [a, b]) => Math.abs(at[a] - at[b]) === 1,
  apart: (at, [a, b]) => Math.abs(at[a] - at[b]) !== 1,
  chain: (at, [a, b, c]) => at[a] < at[b] && at[b] < at[c],
  row: (at, [a, b, c]) => at[a] + 1 === at[b] && at[b] + 1 === at[c],
  between: (at, [a, b, c]) => (at[a] < at[b] && at[b] < at[c]) || (at[c] < at[b] && at[b] < at[a]),
  beforeBoth: (at, [a, b, c]) => at[a] < at[b] && at[a] < at[c],
  afterBoth: (at, [a, b, c]) => at[a] > at[b] && at[a] > at[c],
};
const PLACED = ['at', 'notAt'];
const PAIRED = ['before', 'justBefore', 'beside', 'apart'];
const SYMMETRIC = { beside: [0, 1], apart: [0, 1], between: [0, 2], beforeBoth: [1, 2], afterBoth: [1, 2] };

function permutations(n) {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

export function count(mask) {
  let total = 0;
  for (; mask; mask >>= 32n) { // 32 bits at a time: this is the solver's hottest loop
    let x = Number(mask & 0xffffffffn);
    x -= (x >>> 1) & 0x55555555;
    x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
    total += Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
  }
  return total;
}

const languages = new Map();
export function language(n) {
  if (languages.has(n)) return languages.get(n);
  const orders = permutations(n); // orders[i][ship] = place
  const all = (1n << BigInt(orders.length)) - 1n;
  const ships = [...Array(n).keys()];
  const pairs = ships.flatMap((a) => ships.filter((b) => b !== a).map((b) => [a, b]));
  const triples = pairs.flatMap(([a, b]) => ships.filter((c) => c !== a && c !== b).map((c) => [a, b, c]));
  const places = ships.flatMap((s) => ships.map((p) => [s, p]));
  const seen = new Set();
  const sentences = [];
  for (const kind of Object.keys(KINDS)) {
    for (const args of PLACED.includes(kind) ? places : PAIRED.includes(kind) ? pairs : triples) {
      const swap = SYMMETRIC[kind];
      if (swap && args[swap[0]] > args[swap[1]]) continue;
      let mask = 0n;
      orders.forEach((at, i) => { if (KINDS[kind](at, args)) mask |= 1n << BigInt(i); });
      if (!mask || mask === all || seen.has(mask)) continue;
      seen.add(mask);
      sentences.push({ id: sentences.length, kind, args, mask, size: count(mask) });
    }
  }
  const lang = { n, orders, all, sentences, fusions: new Map() };
  languages.set(n, lang);
  return lang;
}

export const known = (lang, held) => held.reduce((m, s) => m & s.mask, lang.all);

// The strongest single sentences that follow from a and b together.
export function fuse(lang, a, b) {
  const key = a.id < b.id ? a.id * 1000 + b.id : b.id * 1000 + a.id;
  if (lang.fusions.has(key)) return lang.fusions.get(key);
  const both = a.mask & b.mask;
  let out;
  if (both === a.mask) out = [a];
  else if (both === b.mask) out = [b];
  else {
    const follows = lang.sentences.filter((s) => !(both & ~s.mask) && (a.mask & ~s.mask) && (b.mask & ~s.mask));
    out = follows.filter((s) => !follows.some((t) => t !== s && !(t.mask & ~s.mask)));
  }
  lang.fusions.set(key, out);
  return out;
}

export const SHIPS = ['Juniper', 'Marigold', 'Larkspur', 'Thistle', 'Bramble'];
const PLACES = ['first', 'second', 'third', 'fourth', 'fifth'];

// Words and ship numbers, so the page can draw a flag beside each name.
export function words({ kind, args: [a, b, c] }, n) {
  const place = b === n - 1 ? 'last' : PLACES[b];
  return {
    at: () => [a, ` arrives ${place}`],
    notAt: () => [a, ` is not ${place}`],
    before: () => [a, ' arrives before ', b],
    justBefore: () => [a, ' arrives right before ', b],
    beside: () => [a, ' and ', b, ' arrive back to back'],
    apart: () => [a, ' and ', b, ' do not arrive back to back'],
    chain: () => [a, ' arrives before ', b, ', and ', b, ' before ', c],
    row: () => [a, ', ', b, ', ', c, ' arrive in a row, in that order'],
    between: () => [b, ' arrives somewhere between ', a, ' and ', c],
    beforeBoth: () => [a, ' arrives before both ', b, ' and ', c],
    afterBoth: () => [a, ' arrives after both ', b, ' and ', c],
  }[kind]();
}
export const say = (sentence, n) => words(sentence, n).map((w) => (typeof w === 'number' ? SHIPS[w] : w)).join('');

// The place each ship must take if the held memories are true, or null while it is unsettled.
export function settled(lang, held) {
  const mask = known(lang, held);
  const possible = lang.orders.filter((_, i) => (mask >> BigInt(i)) & 1n);
  return possible[0].map((place, ship) => (possible.every((at) => at[ship] === place) ? place : null));
}

// Every way to get back down to a full hand: let one go, or fuse two.
function moves(lang, hand) {
  const out = hand.map((gone) => ({ type: 'drop', gone, hand: hand.filter((s) => s !== gone) }));
  hand.forEach((a, i) => hand.slice(i + 1).forEach((b) => {
    const rest = hand.filter((s) => s !== a && s !== b);
    for (const into of fuse(lang, a, b)) out.push({ type: 'fuse', a, b, into, hand: rest.includes(into) ? rest : [...rest, into] });
  }));
  return out;
}

const key = (hand) => hand.map((s) => s.id).sort((a, b) => a - b).join();

// Walks the night from every reachable hand at once, reaching each with as few fusions as possible.
// `choose` may narrow the moves tried from each hand. Returns the winning ends, simplest first.
function play(lang, room, messages, choose = (options) => options) {
  let states = [{ hand: [], fused: 0 }];
  for (const heard of messages) {
    const next = new Map();
    for (const from of states) {
      const hand = from.hand.includes(heard) ? from.hand : [...from.hand, heard];
      const options = hand.length <= room ? [{ type: 'keep', hand }] : choose(moves(lang, hand));
      for (const move of options) {
        const fused = from.fused + (move.type === 'fuse');
        const other = next.get(key(move.hand));
        if (!other || fused < other.fused) next.set(key(move.hand), { hand: move.hand, fused, move, from });
      }
    }
    states = [...next.values()];
  }
  return states.filter((s) => count(known(lang, s.hand)) === 1).sort((a, b) => a.fused - b.fused);
}

// One move per message that brings every ship home with the fewest fusions, or null if none exists.
export function solve(lang, room, messages) {
  let state = play(lang, room, messages)[0];
  if (!state) return null;
  const path = [];
  for (; state.from; state = state.from) path.unshift(state.move);
  return path;
}

export const fusions = (path) => path.filter((move) => move.type === 'fuse').length;

// Greedy always keeps whatever leaves the fewest orders possible. Every tie is followed.
export function canWinGreedily(lang, room, messages) {
  return play(lang, room, messages, (options) => {
    const left = options.map((m) => count(known(lang, m.hand)));
    const best = Math.min(...left);
    return options.filter((_, i) => left[i] === best);
  }).length > 0;
}

function randomFrom(seed) { // mulberry32: integer maths only, so it is the same everywhere
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HEARD = ['notAt', 'before', 'justBefore', 'beside', 'apart'];

export function firstNight() {
  const lang = language(4);
  const find = (kind, ...args) => lang.sentences.find((s) => s.kind === kind && s.args.join() === args.join());
  return { number: 0, lang, room: 2, messages: [find('before', 0, 1), find('notAt', 3, 0), find('before', 1, 2), find('justBefore', 2, 3)] };
}

export function makeNight(number) {
  if (number === 0) return firstNight();
  const lang = language(5);
  const room = 3;
  const random = randomFrom(Math.imul(number, 2654435761));
  const byKind = HEARD.map((kind) => lang.sentences.filter((s) => s.kind === kind));
  const pick = (list) => list[Math.floor(random() * list.length)];
  for (;;) {
    const truth = 1n << BigInt(Math.floor(random() * lang.orders.length));
    const messages = [];
    let heard = lang.all;
    // Each message is true and tells the player something the earlier ones did not.
    for (let tries = 0; messages.length < 7 && tries < 200; tries++) {
      const s = pick(pick(byKind));
      if (!(s.mask & truth) || !(heard & ~s.mask)) continue;
      messages.push(s);
      heard &= s.mask;
    }
    if (messages.length < 7 || count(heard) !== 1) continue;
    if (canWinGreedily(lang, room, messages)) continue; // cheaper than solving, so it goes first
    const path = solve(lang, room, messages);
    if (!path || fusions(path) < 2) continue;
    return { number, lang, room, messages };
  }
}

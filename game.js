import { SHIPS, count, fuse, known, makeNight, say, settled, solve, words } from './logic.js';

const $ = (id) => document.getElementById(id);
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];

// The real signal flags for J, M, L, T and B.
const FLAGS = [
  '<path fill="#1f5fae" d="M0 0h24v24H0z"/><path fill="#fff" d="M0 8h24v8H0z"/>',
  '<path fill="#1f5fae" d="M0 0h24v24H0z"/><path stroke="#fff" stroke-width="5" d="m0 0 24 24M24 0 0 24"/>',
  '<path fill="#111" d="M0 0h24v24H0z"/><path fill="#ffd23f" d="M0 0h12v12H0zM12 12h12v12H12z"/>',
  '<path fill="#fff" d="M0 0h24v24H0z"/><path fill="#d8392b" d="M0 0h8v24H0z"/><path fill="#1f5fae" d="M16 0h8v24h-8z"/>',
  '<path fill="#d8392b" d="M0 0h24l-8 12 8 12H0z"/>',
];
const flag = (ship) => `<svg class="flag" viewBox="0 0 24 24" aria-hidden="true">${FLAGS[ship]}</svg>`;

const today = () => {
  const now = new Date();
  return Math.max(1, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 25)) / 864e5));
};

const sea = Object.assign(new Audio(), { src: 'sea.mp3', loop: true, preload: 'none', volume: 0.6 });

let night, hand, heard, picked, lives, over, hint;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function sentence(s) {
  const node = el('span', { className: 'sentence' });
  node.innerHTML = words(s, night.lang.n) // only our own words and numbers, never input
    .map((w) => (typeof w === 'number' ? `<b>${flag(w)}${SHIPS[w]}</b>` : w)).join('');
  return node;
}

function open(number) {
  night = makeNight(number);
  lives = 0;
  const { n } = night.lang;
  $('ships').replaceChildren(...SHIPS.slice(0, n).map((_, i) => {
    const ship = el('div', { className: 'ship' });
    ship.innerHTML = `<svg viewBox="0 0 60 60"><path stroke="#e4ebe8" stroke-width="2.5" d="M20 6v40"/><svg x="21" y="7" width="26" height="26" viewBox="0 0 24 24">${FLAGS[i]}</svg><path fill="#e4ebe8" d="M4 42h52l-8 13H13z"/><path fill="#d8392b" d="m9.5 49 3.5 6h35l3.7-6z"/></svg>`;
    return ship;
  }));
  $('berths').replaceChildren(...ORDINALS.slice(0, n).map((o) => el('li', { textContent: o })));
  $('sea').style.setProperty('--n', n);
  $('night').textContent = number === 0 ? 'The first night' : number === today() ? `Tonight: night ${number}` : `Night ${number}`;
  history.replaceState(null, '', number === today() || number === 0 ? location.pathname : `?night=${number}`);
  live();
}

function live() {
  lives++;
  hand = [];
  heard = 0;
  picked = [];
  over = false;
  hint = false;
  listen();
}

function listen() {
  const message = night.messages[heard++];
  if (!hand.includes(message)) hand.push(message);
  picked = [];
  render();
  focusNext();
}

// The button that was just pressed is gone, so keep the keyboard somewhere useful.
function focusNext() {
  ($('actions').querySelector('button') ?? $('hand').querySelector('button')).focus({ preventScroll: true });
}

const full = () => hand.length > night.room;

function replace(gone, into) {
  hand = hand.filter((s) => !gone.includes(s));
  if (into && !hand.includes(into)) hand.push(into);
  picked = [];
  render();
  focusNext();
}

function dawn() {
  over = true;
  picked = [];
  if (night.number === 0 && settled(night.lang, hand).every((p) => p !== null)) store(true);
  render();
  focusNext();
  if (!sea.paused) horn();
}

// Two low notes from a foghorn: one long blast if every ship is home, two short if not.
function horn() {
  const audio = new AudioContext();
  const blasts = document.body.classList.contains('won') ? [[0, 3]] : [[0, 1.2], [1.8, 1.2]];
  for (const [at, length] of blasts) {
    for (const pitch of [98, 147]) {
      const note = new OscillatorNode(audio, { type: 'triangle', frequency: pitch });
      const gain = new GainNode(audio, { gain: 0 });
      gain.gain.setTargetAtTime(0.12, at, 0.15);
      gain.gain.setTargetAtTime(0, at + length, 0.25);
      note.connect(gain).connect(audio.destination);
      note.start(at);
      note.stop(at + length + 2);
    }
  }
  setTimeout(() => audio.close(), 6000);
}

function coach() {
  if (night.number !== 0 || lives > 1) return '';
  if (heard === 1) return 'Four ships arrive at dawn, one after another. Messages will tell the keeper about their order. ';
  if (heard === 2 && hand.length === 2) return 'The keeper has room for two memories, and now has two. ';
  const [first, , third] = night.messages;
  if (full() && hand.includes(first) && hand.includes(third)) return 'Too many. Two of these are about Marigold: pick both and see what they add up to. ';
  const spare = (s) => known(night.lang, hand.filter((other) => other !== s)) === known(night.lang, hand);
  if (full() && hand.some(spare)) return 'One of these no longer matters. Pick it and let it go. ';
  return '';
}

function status(places) {
  const { n } = night.lang;
  const home = places.filter((p) => p !== null).length;
  if (over) {
    if (home === n) return `Dawn. All ${n} ships came home.`;
    const lost = SHIPS.filter((_, i) => i < n && places[i] === null);
    return `Dawn. ${home === 0 ? 'No ships' : home === 1 ? 'One ship' : `${home} ships`} came home. ${new Intl.ListFormat('en').format(lost)} ${lost.length === 1 ? 'waits' : 'wait'} in the fog. You remember tonight. The keeper won't. Every night can be won.`;
  }
  const orders = count(known(night.lang, hand));
  const sure = orders === 1 ? 'The keeper knows the whole order.' : `The keeper can still imagine ${orders} different orders.`;
  if (coach()) return coach() + (full() ? '' : sure);
  return full() ? `The keeper has room for ${night.room}. Pick one memory to let go, or two to fuse.` : sure;
}

// With too many memories, only show a ship as placed if it stays placed whatever is let go.
// Once one memory is picked, show what letting go of that one would leave.
function placesNow() {
  const { lang } = night;
  if (!full()) return settled(lang, hand);
  const without = (s) => settled(lang, hand.filter((other) => other !== s));
  if (picked.length === 1) return without(picked[0]);
  const outcomes = hand.map(without);
  return outcomes[0].map((place, ship) => (outcomes.every((o) => o[ship] === place) ? place : null));
}

const leaves = (held) => {
  const orders = count(known(night.lang, held));
  return orders === 1 ? 'the keeper knows the whole order' : `leaves ${orders} orders`;
};

function render() {
  const { lang, room, messages } = night;
  const places = placesNow();
  const { n } = lang;

  [...$('ships').children].forEach((ship, i) => {
    const place = places[i];
    ship.classList.toggle('sure', place !== null);
    ship.style.setProperty('--at', place ?? 0);
    ship.style.setProperty('--i', i);
  });
  document.body.classList.toggle('over', over);
  document.body.classList.toggle('won', over && places.every((p) => p !== null));
  $('sea').style.setProperty('--fog', Math.log(count(known(lang, full() && picked.length === 1 ? hand.filter((s) => s !== picked[0]) : hand))) / Math.log(lang.orders.length));
  $('status').textContent = status(places);
  const placed = places.flatMap((place, i) => (place === null ? [] : `${SHIPS[i]} is ${ORDINALS[place]}.`));
  $('heard').textContent = [`Message ${heard}: ${say(messages[heard - 1], n)}.`, ...placed].join(' ');

  const cards = hand.map((s, i) => {
    const card = el('button', { className: 'card', type: 'button', disabled: over }, sentence(s));
    card.setAttribute('aria-pressed', picked.includes(s));
    if (i === room) card.classList.add('waiting');
    card.onclick = () => {
      picked = picked.includes(s) ? picked.filter((p) => p !== s) : [...picked, s].slice(-2);
      render();
      $('hand').children[i].focus({ preventScroll: true });
      $('choice').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    return card;
  });
  while (cards.length < room) cards.push(el('div', { className: 'card empty', textContent: 'room for a memory' }));
  $('hand').replaceChildren(...cards);

  $('choice').replaceChildren(...(over ? [] : choices()));
  $('actions').replaceChildren(...actions(places));
  $('log').replaceChildren(...log());
}

function choices() {
  if (picked.length === 1) {
    return [el('button', { type: 'button', onclick: () => replace(picked) }, 'Let it go', el('small', { textContent: leaves(hand.filter((s) => s !== picked[0])) }))];
  }
  if (picked.length < 2) return [];
  const [a, b] = picked;
  const both = a.mask & b.mask;
  const options = fuse(night.lang, a, b);
  if (!options.length) return [el('p', { textContent: "These don't add up to a single thought. Pick another pair, or let one go." })];
  return [
    el('p', { textContent: options.length > 1 ? 'Together they could become one of these:' : 'Together they become:' }),
    ...options.map((s) => {
      const note = s === a || s === b ? 'already says both' : s.mask === both ? 'loses nothing' : 'loses something';
      return el('button', { type: 'button', className: 'thought', onclick: () => replace([a, b], s) }, sentence(s), el('small', { textContent: `${note}, ${leaves([...hand.filter((h) => h !== a && h !== b), s])}` }));
    }),
  ];
}

function actions(places) {
  const button = (textContent, onclick, className = '') => el('button', { type: 'button', textContent, onclick, className });
  if (!over) {
    if (full()) return [];
    if (heard < night.messages.length) return [button(`Hear message ${heard + 1} of ${night.messages.length}`, listen, 'main')];
    return [button('Wait for dawn', dawn, 'main')];
  }
  const won = places.every((p) => p !== null);
  const out = [];
  if (!won) out.push(button('Live this night again', live, 'main'));
  if (!won && lives > 1 && !hint) out.push(button('Show me a way', () => { hint = true; render(); focusNext(); }));
  if (won && night.number !== 0) out.push(button('Copy result', (e) => copy(e.target), 'main'));
  if (night.number !== today()) out.push(button("Play tonight's", () => open(today()), won && night.number === 0 ? 'main' : ''));
  if (night.number !== 0) out.push(button('Another night', () => open(1000 + Math.floor(Math.random() * 9000))));
  return out;
}

// Whether the first night has been won. Without storage, every visit starts with the first night.
function store(done) {
  try {
    if (done) localStorage.setItem('keeper-learned', '1');
    return localStorage.getItem('keeper-learned') === '1';
  } catch {
    return false;
  }
}

async function copy(button) {
  const url = `${location.origin}${location.pathname}?night=${night.number}`;
  const text = `What the Keeper Kept, night ${night.number}: all ${night.lang.n} ships home ${lives === 1 ? 'on the first try' : `after ${lives} tries`}. ${url}`;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    const box = el('input', { value: text, readOnly: true, ariaLabel: 'Your result, ready to copy' });
    button.replaceWith(box);
    box.select();
  }
}

// What the player remembers: everything heard, and on later tries what is still to come.
function log() {
  const shown = lives > 1 ? night.messages : night.messages.slice(0, heard);
  const path = hint && solve(night.lang, night.room, night.messages);
  const n = night.lang.n;
  return [
    el('h2', { textContent: lives > 1 ? 'You remember this night' : 'What you remember' }),
    el('small', { textContent: 'The keeper still holds the bright ones.' }),
    el('ol', {}, ...shown.map((s, i) => {
      const item = el('li', { className: i >= heard ? 'ahead' : hand.includes(s) ? 'held' : '' }, sentence(s));
      const move = path && path[i];
      if (move) {
        item.append(el('small', {
          textContent: move.type === 'keep' ? 'Keep it.'
            : move.type === 'drop' ? `Then let go of: ${say(move.gone, n)}.`
            : `Then fuse: ${say(move.a, n)} + ${say(move.b, n)}. Keep: ${say(move.into, n)}.`,
        }));
      }
      return item;
    })),
  ];
}

$('sound').onclick = async () => {
  if (sea.paused) await sea.play().catch(() => {});
  else sea.pause();
  $('sound').setAttribute('aria-pressed', !sea.paused);
};

const asked = Number(new URLSearchParams(location.search).get('night'));
const linked = new URLSearchParams(location.search).has('night') && Number.isInteger(asked) && asked >= 0 && asked < 1e6;
const learned = store();
$('how').open = linked && asked > 0 && !learned;
open(linked ? asked : learned ? today() : 0);

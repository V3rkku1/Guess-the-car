import type { DataConnection, Peer } from 'peerjs';
import { PRODUCTS } from './data/prices';
import { ROUNDS, countUp, el, esc, head, parseGuess, priceSetup, revealHtml, scoreRound, type Player } from './price';
import { load, save } from './storage';
import { $, rnd, shuffle } from './util';

// Online lobbies over WebRTC with PeerJS's free public server; the host's browser runs the game and sends
// everyone the state. Skipped: own backend, accounts, reconnecting after a dropped connection.
// shortcut: public PeerJS server + its free TURN relay, fine for casual play; host our own if it gets unreliable.
type Phase = 'lobby' | 'ask' | 'reveal';
interface State { code: string; phase: Phase; round: number; product: [number, string, number?, string?] | null; players: Player[] }

const PREFIX = 'guess-the-car-price-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I mix-ups
let peer: Peer | null = null, me = '', shown = '';
// Host only.
let isHost = false, players: Player[] = [], items: typeof PRODUCTS = [], st: Omit<State, 'players'>;
const conns = new Map<string, DataConnection>();

export function leaveOnline() { peer?.destroy(); peer = null; conns.clear(); isHost = false; shown = ''; }
const fail = (msg: string) => { if (peer) priceSetup(msg); };
const joinUrl = (code: string) => `${location.origin}${location.pathname}?join=${code}`;

export function onlineSetup(error: string) {
  const code = new URLSearchParams(location.search).get('join') ?? '';
  $('online').innerHTML = `${error ? `<p class="perror">${esc(error)}</p>` : ''}
    <label class="hint">Your name <input class="pin" id="oname" maxlength="20" value="${esc(load('priceOnlineName', 'Player'))}"></label>
    <div class="row"><button class="big" id="ohost">Create lobby</button></div>
    <div class="row"><input class="pin pcodein" id="ocode" maxlength="5" placeholder="CODE" value="${esc(code)}" aria-label="Invite code" autocapitalize="characters"><button class="big${code ? '' : ' alt'}" id="ojoin">Join</button></div>`;
  const name = () => { const n = $<HTMLInputElement>('oname').value.trim().slice(0, 20) || 'Player'; save('priceOnlineName', n); return n; };
  $('ohost').onclick = () => { const n = name(); wait('Creating lobby…'); host(n); };
  $('ojoin').onclick = () => {
    const c = $<HTMLInputElement>('ocode').value.trim().toUpperCase();
    if (c.length !== 5) return $('ocode').focus();
    const n = name(); wait('Joining ' + c + '…'); join(c, n);
  };
  $('ocode').onkeydown = e => { if (e.key === 'Enter') $('ojoin').click(); };
}
const wait = (msg: string) => { el().innerHTML = `<p class="intro">${esc(msg)}</p>`; };
const loadPeer = async () => (await import('peerjs')).Peer;

async function host(name: string) {
  const P = await loadPeer();
  const code = Array.from({length: 5}, () => ALPHABET[rnd(ALPHABET.length)]).join('');
  peer = new P(PREFIX + code);
  peer.on('error', e => e.type === 'unavailable-id' ? (leaveOnline(), host(name)) : fail(`Connection problem (${e.type}).`));
  peer.on('open', () => {
    isHost = true; me = 'host';
    players = [{key: 'host', name, score: 0}];
    st = {code, phase: 'lobby', round: 0, product: null};
    sync();
  });
  peer.on('connection', c => {
    c.on('data', d => onMessage(c, d as Record<string, unknown>));
    c.on('close', () => { conns.delete(c.peer); players = players.filter(p => p.key !== c.peer); if (!allDone()) sync(); });
  });
}

// Messages from guests are untrusted: clamp names and numbers.
function onMessage(c: DataConnection, d: Record<string, unknown>) {
  if (d.t === 'join' && !conns.has(c.peer)) {
    if (players.length >= 8) { c.send({t: 'full'}); setTimeout(() => c.close(), 500); return; }
    conns.set(c.peer, c);
    players.push({key: c.peer, name: String(d.name ?? '').trim().slice(0, 20) || 'Player', score: 0});
    sync();
  } else if (d.t === 'guess') guess(c.peer, Number(d.v));
}

function guess(key: string, v: number) {
  const p = players.find(p => p.key === key);
  if (!p || st.phase !== 'ask' || p.done) return;
  p.guess = isFinite(v) && v >= 0 && v < 1e7 ? v : null; p.done = true;
  if (!allDone()) sync();
}
const allDone = () => { if (st.phase !== 'ask' || !players.every(p => p.done)) return false; reveal(); return true; };

function start() { items = shuffle(PRODUCTS).slice(0, ROUNDS); players.forEach(p => p.score = 0); st.round = 0; ask(); }
function ask() {
  const [id, name] = items[st.round];
  players.forEach(p => { p.guess = null; p.done = false; p.pts = 0; p.best = false; });
  Object.assign(st, {phase: 'ask', product: [id, name]}); sync();
}
function reveal() { st.phase = 'reveal'; st.product = items[st.round]; scoreRound(players, items[st.round][2]); sync(); }

function sync() {
  // Guesses stay secret until the reveal.
  const s: State = {...st, players: players.map(p => st.phase === 'ask' ? {key: p.key, name: p.name, score: p.score, done: p.done} : {...p})};
  for (const c of conns.values()) if (c.open) c.send({t: 'state', s});
  render(s);
}

async function join(code: string, name: string) {
  const P = await loadPeer();
  peer = new P();
  peer.on('error', e => fail(e.type === 'peer-unavailable' ? `No lobby with code ${code}.` : `Connection problem (${e.type}).`));
  peer.on('open', id => {
    me = id;
    const c = peer!.connect(PREFIX + code, {reliable: true});
    conns.set('host', c);
    c.on('open', () => c.send({t: 'join', name}));
    c.on('data', d => { const m = d as {t: string; s: State}; if (m.t === 'state') render(m.s); else if (m.t === 'full') fail('That lobby is full (8 players).'); });
    c.on('close', () => fail('The host closed the lobby.'));
  });
}
const send = (msg: object) => isHost ? guess('host', (msg as {v: number}).v) : conns.get('host')?.send(msg);

const playerList = (s: State) => `<ul class="pboard">${s.players.map(p => `<li><span>${esc(p.name)}${p.key === 'host' ? ' 👑' : ''}${p.key === me ? ' (you)' : ''}</span><b>${s.phase === 'ask' ? (p.done ? '✓' : '…') : ''}</b></li>`).join('')}</ul>`;

function render(s: State) {
  const mine = s.players.find(p => p.key === me);
  const key = `${s.phase}${s.round}${mine?.done}`;
  // Same screen: only refresh the player list so a half-typed guess survives.
  if (key === shown && $('oplayers')) { $('oplayers').innerHTML = s.phase === 'reveal' ? '' : playerList(s); return; }
  shown = key;
  const leave = `<button class="big alt" id="oleave">Leave</button>`;
  const hostBtn = (id: string, text: string) => isHost ? `<button class="big" id="${id}">${text}</button>` : '';
  const waiting = isHost ? '' : '<p class="hint">Waiting for the host…</p>';
  if (s.phase === 'lobby') {
    el().innerHTML = `<h2 class="q">Lobby</h2><p class="qlabel">Invite code</p><p class="pcode">${esc(s.code)}</p>
      <div class="row"><button class="big alt" id="ocopy">Copy invite link</button></div>
      <h3 class="group">Players (max 8)</h3><div id="oplayers">${playerList(s)}</div>${waiting}
      <div class="row">${hostBtn('ostart', 'Start game')}${leave}</div>`;
    $('ocopy').onclick = () => {
      const url = joinUrl(s.code), done = () => { $('ocopy').textContent = 'Link copied'; };
      if (navigator.share) navigator.share({text: 'Join my Guess the price game', url}).catch(() => {});
      else navigator.clipboard?.writeText(url).then(done, () => prompt('Copy this link', url));
    };
  } else if (s.phase === 'ask') {
    el().innerHTML = `${head(s.round + 1, s.round, s.product![0], s.product![1])}
      ${mine?.done ? '<p class="hint">Locked in. Waiting for the others…</p>' : `<form id="oform" class="row"><input class="pin" id="oguess" inputmode="decimal" autocomplete="off" placeholder="0,00 €" aria-label="Your guess in euros"><button class="big">Lock in</button></form>`}
      <div id="oplayers">${playerList(s)}</div><div class="row">${hostBtn('oreveal', 'Reveal now')}${leave}</div>`;
    const f = document.getElementById('oform');
    if (f) {
      $('oguess').focus();
      f.onsubmit = e => { e.preventDefault(); const v = parseGuess($<HTMLInputElement>('oguess').value); if (v !== null) send({t: 'guess', v}); };
    }
  } else {
    const [id, name, price] = s.product!;
    const last = s.round + 1 === ROUNDS;
    el().innerHTML = revealHtml(s.round + 1, id, name, Number(price), s.players) + `<div id="oplayers"></div>${waiting}
      <div class="row">${hostBtn('onext', last ? 'Play again' : 'Next product →')}${leave}</div>`;
    countUp(Number(price), last);
  }
  $('oleave').onclick = () => priceSetup();
  if (isHost) {
    document.getElementById('ostart')?.addEventListener('click', start);
    document.getElementById('oreveal')?.addEventListener('click', reveal);
    document.getElementById('onext')?.addEventListener('click', () => { if (st.round + 1 === ROUNDS) start(); else { st.round++; ask(); } });
  }
}

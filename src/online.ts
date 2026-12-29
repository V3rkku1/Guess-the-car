import type { DataConnection, Peer } from 'peerjs';
import { BUDGET, auctionHtml, board, countUp, partner, el, flag, head, image, loadProducts, parseGuess, pickProducts, priceCats, priceSetup, revealHtml, scoreRound, settleAuction, type Player, type Product } from './price';
import { arenaHtml, caseAt, dropPrice, iconUrl, lineup, loadCases, openCase, pickedHtml, preload, shopHtml, skinPairs, skins } from './cases';
import { photo } from './photos';
import { HEIGHTS } from './data/heights';
import { MODES, catsOf } from './data/modes';
import { drawQuestion, title, type Difficulty } from './questions';
import { PROMPTS, match } from './rare';
import { SFX } from './sound';
import { offersFor, settle, starter, upgradeAsk, upgradeReveal } from './upgrade';
import { load, save } from './storage';
import { diveAsk, diveMatch, diveReady, diveReveal, inFinnish, loadDive, nextDive, settleDive, type Dive } from './dive';
import { esc, eur, $, rnd, shuffle } from './util';

// Online lobbies over WebRTC with PeerJS's free public server; the host's browser runs the game and sends
// everyone the state. One engine for Guess the price, Higher or lower, the quizzes and Rare finds, and the CS2 case battle. Skipped: own backend, accounts,
// reconnecting after a dropped connection.
// shortcut: public PeerJS server + its free TURN relay, fine for casual play; host our own if it gets unreliable.
type Phase = 'lobby' | 'ask' | 'reveal';
type Kind = 'price' | 'hl' | 'height' | 'quiz' | 'rare' | 'case' | 'skins' | 'upgrade' | 'auction' | 'dive';
interface Quiz { q: string; opts: string[]; src?: string; a?: number; why?: string }
interface State { kind: Kind; cat: string; name: string; code: string; phase: Phase; round: number; rounds: number; timer: number; left: number | null;
  product: [number, string, number?, string?, string?] | null; quiz: Quiz | null; rare: {p: number; gem?: number} | null; pair: [number, string, number?][] | null; h: [number, number] | null; dive: Dive | null; picks: number[]; cases: number[]; crazy: boolean; teams: boolean; fast: boolean; bots: number; players: Player[] }

const PREFIX = 'guess-the-car-price-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I mix-ups
let peer: Peer | null = null, me = '', shown = '', seenPlayers = 0, last: State | null = null, myPick = -1, myWords: number[] = [], myPx = 100;
// Which setup screen we came from: Guess the price, or a quiz mode with its categories.
let kind: Kind = 'price', quizMode = 0;
// Host only.
let hPairs: [number, number][] = [], isHost = false, players: Player[] = [], items: Product[] = [], used = new Set<string>(), start0 = 0, answer = 0, why = '', loading = false; // answer = right option, or the gem in Rare finds
let st: Omit<State, 'players'>, tick: ReturnType<typeof setInterval> | undefined;
const conns = new Map<string, DataConnection>();

export function leaveOnline() { clearInterval(tick); peer?.destroy(); peer = null; conns.clear(); isHost = false; shown = ''; seenPlayers = 0; last = null; }
const fail = (msg: string) => { if (peer) kind === 'quiz' ? quizSetup(quizMode, msg) : kind === 'rare' ? rareSetup(msg) : kind === 'hl' ? hlSetup(msg) : kind === 'height' ? heightSetup(msg) : kind === 'case' ? caseSetup(msg) : kind in PARTY ? partySetup(kind as keyof typeof PARTY, msg) : priceSetup(msg); };
const joinUrl = (code: string) => `${location.origin}${location.pathname}?join=${code}&g=${kind === 'quiz' ? quizMode : kind}`;

export function quizSetup(mode: number, error = '') {
  leaveOnline();
  quizMode = mode;
  el().innerHTML = `<div class="phero"><div><h2 class="hello">${esc(MODES[mode][0])} online</h2>
    <p class="intro">Everyone gets the same questions on their own phone. A right answer scores 100 points and the fastest right answer 50 more.</p></div></div>
    <div class="pmode" id="online"></div>`;
  onlineSetup(error, 'quiz');
}

export async function hlSetup(error = '') {
  leaveOnline();
  el().innerHTML = '<p class="intro">Loading products…</p>';
  try { await loadProducts(); } catch { el().innerHTML = '<p class="perror">Could not load the products. Check your connection and try again.</p>'; return; }
  el().innerHTML = `<div class="phero"><div><h2 class="hello">Higher or lower</h2>
    <p class="intro">Two real products from Verkkokauppa.com with close prices. Pick the one that costs more. A right pick scores 100 points and the fastest right pick 50 more.</p></div></div>
    <div class="pmode" id="online"></div>`;
  onlineSetup(error, 'hl');
}

export function heightSetup(error = '') {
  leaveOnline();
  el().innerHTML = `<div class="phero"><div><h2 class="hello">Guess the height</h2>
    <p class="intro">Two things side by side: the left one shows its real height. Drag the right one to the size you think it is. Spot on scores 100 points and the closest player 50 more.</p></div></div>
    <div class="pmode" id="online"></div>`;
  onlineSetup(error, 'height');
}

export async function caseSetup(error = '') {
  leaveOnline();
  el().innerHTML = '<p class="intro">Loading cases…</p>';
  try { await loadCases(); } catch { el().innerHTML = '<p class="perror">Could not load the cases. Check your connection and try again.</p>'; return; }
  el().innerHTML = `<div class="phero"><div><h2 class="hello">CS2 case battle</h2>
    <p class="intro">Build a lineup from every CS2 weapon case. Everyone opens the same cases with the real drop odds and the most valuable haul wins. Play for yourself or in two teams, with bots if you like. Play money only: nothing to buy, nothing to win.</p></div></div>
    <div class="pmode" id="online"></div>`;
  onlineSetup(error, 'case');
}

export const PARTY = {
  skins: 'Two CS2 skins with close prices. Pick the one that costs more. A right pick scores 100 points and the fastest right pick 50 more.',
  upgrade: 'Everyone starts with the same €5 CS2 skin. Each round, risk it for a better one at fair odds or keep it. Lose and you are back to the starter. The most valuable skin at the end wins. Play money only.',
  auction: 'Everyone gets €5,000 for the whole game. Bid in secret on real products: the highest bid pays, and scores the real price minus the bid. Alone you bid against a bot.',
  dive: 'Saat kategorian ja yhden vastauksen. Tuttu vastaus jää pintaan, harvinainen vie sukellusveneesi pohjaan asti. Kaikki sukeltavat yhtä aikaa, ja syvimmälle päässyt voittaa.',
};
export async function partySetup(k: keyof typeof PARTY, error = '') {
  leaveOnline();
  $('sub').textContent = GAMES[k][0];
  el().innerHTML = '<p class="intro">Loading…</p>';
  try { await (k === 'auction' ? loadProducts() : k === 'dive' ? loadDive() : loadCases()); } catch { el().innerHTML = '<p class="perror">Could not load the game. Check your connection and try again.</p>'; return; }
  el().innerHTML = `<div class="phero"><div><h2 class="hello">${GAMES[k][0]}</h2><p class="intro">${PARTY[k]}</p></div></div><div class="pmode" id="online"></div>`;
  onlineSetup(error, k);
}

export function rareSetup(error = '') {
  leaveOnline();
  el().innerHTML = `<div class="phero"><div><h2 class="hello">Rare finds</h2>
    <p class="intro">Name as many answers as you can before the time runs out. Well-known answers score 10, rare ones 30, and one hidden gem per round 100. An answer nobody else found scores double.</p></div></div>
    <div class="pmode" id="online"></div>`;
  onlineSetup(error, 'rare');
}

export function onlineSetup(error: string, k: Kind = 'price') {
  kind = k;
  const code = new URLSearchParams(location.search).get('join') ?? '';
  $('online').innerHTML = `${error ? `<p class="perror">${esc(error)}</p>` : ''}
    <label class="hint" for="oname">Your name</label><input class="pin" id="oname" maxlength="20" value="${esc(load('priceOnlineName', ''))}" placeholder="Player" autocomplete="nickname">
    <div class="pjoin"><div><h3 class="group">New game</h3><p class="hint">Play alone or send the code to friends.</p>
      <button class="big" id="ohost">Create lobby</button></div>
    <div><h3 class="group">Have a code?</h3><p class="hint">Type the 5-letter code from the host.</p>
      <div class="row"><input class="pin pcodein" id="ocode" maxlength="5" placeholder="ABCDE" value="${esc(code)}" aria-label="Invite code" autocapitalize="characters"><button class="big${code ? '' : ' alt'}" id="ojoin">Join</button></div></div></div>`;
  const name = () => $<HTMLInputElement>('oname').value.trim().slice(0, 20) || (k === 'dive' ? 'Pelaaja' : 'Player');
  $('oname').oninput = () => save('priceOnlineName', $<HTMLInputElement>('oname').value.trim().slice(0, 20)); // remembered for next time
  $('ohost').onclick = () => { const n = name(); wait('Creating lobby…'); host(n); };
  $('ojoin').onclick = () => {
    const c = $<HTMLInputElement>('ocode').value.trim().toUpperCase();
    if (c.length !== 5) return $('ocode').focus();
    const n = name(); wait('Joining ' + c + '…'); join(c, n);
  };
  $('ocode').onkeydown = e => { if (e.key === 'Enter') $('ojoin').click(); };
  $('oname').onkeydown = e => { if (e.key === 'Enter') $(code ? 'ojoin' : 'ohost').click(); };
  if (code) $('oname').focus();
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
    st = {kind, code, phase: 'lobby', round: 0, left: null, product: null, quiz: null, rare: null, pair: null, h: null, dive: null, picks: [-1, -1, -1, -1, -1], cases: [], crazy: false, teams: false, fast: false, bots: 0, cat: '', name: '', rounds: 0, timer: 0};
    pickGame(kind === 'quiz' ? `${quizMode}:${catsOf(quizMode)[0]}` : kind);
    sync();
  });
  peer.on('connection', c => {
    c.on('data', d => onMessage(c.peer, d as Record<string, unknown>, c));
    c.on('close', () => { conns.delete(c.peer); players = players.filter(p => p.key !== c.peer); if (!allDone()) sync(); });
  });
}
// One lobby, any game: the host switches between them. Quiz games are "mode:category".
const GAMES = {price: ['Guess the price', 10, 0], hl: ['Higher or lower', 10, 0], height: ['Guess the height', 10, 0], rare: ['Rare finds', 5, 60], case: ['CS2 case battle', 5, 0],
  skins: ['Skin price duel', 10, 0], upgrade: ['Skin upgrader', 10, 0], auction: ['Auction', 10, 0], dive: ['Syväsukellus', 7, 25]} as const;
async function pickGame(v: string) {
  const [m, cat] = v.split(':');
  if (cat !== undefined && MODES[Number(m)] && catsOf(Number(m)).includes(cat)) {
    quizMode = Number(m);
    Object.assign(st, {kind: 'quiz', cat, name: `${MODES[quizMode][0]}: ${title(cat)}`, rounds: 15, timer: 0});
  } else if (v in GAMES) {
    const [name, rounds, timer] = GAMES[v as keyof typeof GAMES];
    Object.assign(st, {kind: v, cat: '', name, rounds, timer});
    if (v === 'price' || v === 'hl' || v === 'auction') await loadProducts().catch(() => {});
    if (v === 'dive') await loadDive().catch(() => {});
    if (v === 'case' || v === 'skins' || v === 'upgrade') await loadCases().catch(() => {});
  } else return;
  kind = st.kind;
  sync();
}

// Messages from guests are untrusted: clamp names and numbers.
function onMessage(key: string, d: Record<string, unknown>, c?: DataConnection) {
  const p = players.find(p => p.key === key);
  if (d.t === 'join' && c && !conns.has(key)) {
    if (players.length >= 8) { c.send({t: 'full'}); setTimeout(() => c.close(), 500); return; }
    conns.set(key, c);
    players.push({key, name: String(d.name ?? '').trim().slice(0, 20) || 'Player', score: 0, cash: BUDGET, skin: start0}); // joining mid-game starts from scratch
    return sync();
  }
  if (!p || st.phase !== 'ask') return;
  if (d.t === 'away' && !NO_FLAG.includes(st.kind) && !p.done && !p.left) { p.left = true; p.away = (p.away ?? 0) + 1; return sync(); }
  if (p.done) return;
  if (d.t === 'word' && st.rare) { // Rare finds: the host checks every answer itself
    const i = match(PROMPTS[st.rare.p], String(d.v).slice(0, 60));
    if (i >= 0 && !p.words!.includes(i)) { p.words!.push(i); sync(); }
    return;
  }
  if (st.kind === 'dive') { // one answer from the list locks the player in; the host checks it itself
    const i = d.t === 'word' && st.dive ? diveMatch(st.dive.p, String(d.v).slice(0, 60)) : -1;
    if (i >= 0) { p.pick = i; p.done = true; if (!allDone()) sync(); }
    return;
  }
  if (d.t !== 'guess' && d.t !== 'pick' && d.t !== 'done') return;
  const v = Number(d.v);
  p.at = performance.now();
  if (d.t === 'guess') p.guess = isFinite(v) && v >= 0 && v < 1e7 ? (st.kind === 'auction' ? Math.min(Math.round(v * 100) / 100, p.cash ?? 0) : v) : null;
  else if (d.t === 'pick') p.pick = Number.isInteger(v) && v >= 0 && v < 4 ? v : null;
  p.done = true;
  if (!allDone()) sync();
}
const NO_FLAG: Kind[] = ['case', 'upgrade']; // pure luck: nothing to look up
const dropBot = () => { players = players.filter(p => !p.key?.startsWith('bot')); }; // case battle and auction opponents
const allDone = () => { if (st.phase !== 'ask' || !players.every(p => p.done)) return false; reveal(); return true; };

function start() {
  dropBot();
  if (st.kind === 'case' || st.kind === 'auction') { // never alone, and even teams
    const want = players.length + st.bots, full = Math.min(8, Math.max(2, st.kind === 'case' && st.teams ? want + want % 2 : want));
    for (let n = 1; players.length < full; n++) players.push({key: 'bot' + n, name: 'Bot ' + n, score: 0});
    players.forEach((p, i) => { p.team = i % 2; });
  }
  if (st.kind === 'price') items = pickProducts(st.rounds, st.cat); else used = new Set();
  if (st.kind === 'hl') items = pickProducts(st.rounds, st.cat).flatMap(a => shuffle([a, partner(a, st.cat)])); // pairs close in price
  if (st.kind === 'skins') items = skinPairs(st.rounds);
  if (st.kind === 'auction') items = pickProducts(st.rounds, '', 100); // dear enough for the budget to matter
  if (st.kind === 'upgrade') start0 = starter();
  // Guess the height: a reference 0.2 to 3.2 times smaller, so the answer always fits the 10-380 px slider.
  if (st.kind === 'height') hPairs = shuffle(HEIGHTS.map((_, i) => i)).slice(0, st.rounds).map(o => {
    const refs = HEIGHTS.map((_, i) => i).filter(i => HEIGHTS[o][1] / HEIGHTS[i][1] > .2 && HEIGHTS[o][1] / HEIGHTS[i][1] < 3.2 && i !== o);
    return [refs[rnd(refs.length)], o];
  });
  if (st.kind === 'case') { st.cases = lineup(st.picks); st.rounds = st.cases.length; }
  players.forEach(p => { p.score = 0; p.away = 0; p.drop = null; p.drops = []; p.cash = p.skin = undefined; });
  st.round = 0; ask();
}
async function ask() {
  if (loading) return;
  loading = true;
  try {
    if (st.kind === 'quiz') {
      const d = (1 + Math.floor(st.round * 3 / st.rounds)) as Difficulty; // easy, medium, hard thirds
      const {q, src} = await drawQuestion(st.cat, d, used);
      const pic = src ?? (q.img ? await Promise.race([photo(q.img), new Promise<undefined>(r => setTimeout(r, 2500))]) : undefined);
      if (!isHost) return; // left while loading
      answer = q.opts.indexOf(q.a); why = q.why ?? '';
      st.quiz = {q: q.q, opts: q.opts, src: pic};
    } else if (st.kind === 'rare') {
      const free = PROMPTS.map((_, i) => i).filter(i => !used.has('r' + i)), i = free.length ? free[rnd(free.length)] : rnd(PROMPTS.length);
      used.add('r' + i);
      const rare = PROMPTS[i].answers.map((a, j) => a.rare ? j : -1).filter(j => j >= 0);
      answer = rare.length ? rare[rnd(rare.length)] : rnd(PROMPTS[i].answers.length);
      st.rare = {p: i};
    } else if (st.kind === 'dive') st.dive = nextDive(used);
    else if (st.kind === 'height') st.h = hPairs[st.round];
    else if (st.kind === 'hl' || st.kind === 'skins') {
      const [a, b] = items.slice(st.round * 2, st.round * 2 + 2);
      answer = a[2] >= b[2] ? 0 : 1;
      st.pair = [[a[0], a[1]], [b[0], b[1]]];
    } else if (st.kind === 'price' || st.kind === 'auction') st.product = [items[st.round][0], items[st.round][1]];
  } finally { loading = false; }
  players.forEach(p => { p.guess = p.pick = null; p.done = p.best = p.left = false; p.pts = 0; p.words = []; });
  if (st.kind === 'upgrade') players.forEach(p => { p.skin ??= start0; p.score = skins()[p.skin].price; p.offers = offersFor(p.skin); });
  if (st.kind === 'auction') players.forEach(p => {
    p.cash ??= BUDGET;
    if (p.key?.startsWith('bot')) Object.assign(p, {done: true, at: performance.now(), guess: Math.min(p.cash, Math.round(items[st.round][2] * (.4 + Math.random() * .65)))}); // a decent but unsure guess
  });
  if (st.kind === 'case') { // plays itself: a short countdown, then one case after another
    if (st.round) return reveal();
    st.phase = 'ask'; sync(); clearInterval(tick); tick = setTimeout(reveal, 3000);
    return;
  }
  Object.assign(st, {phase: 'ask', left: st.timer || null}); sync();
  clearInterval(tick);
  if (st.timer) tick = setInterval(() => { if (--st.left! <= 0) reveal(); else sync(); }, 1000);
}
function reveal() {
  clearInterval(tick); st.left = null; st.phase = 'reveal';
  if (st.kind === 'price') { st.product = items[st.round]; scoreRound(players, items[st.round][2]); return sync(); }
  if (st.kind === 'auction') { st.product = items[st.round]; settleAuction(players, items[st.round][2]); return sync(); }
  if (st.kind === 'upgrade') { players.forEach(p => settle(p, start0)); return sync(); }
  if (st.kind === 'dive') { settleDive(players, st.dive!); return sync(); }
  if (st.kind === 'height') { scoreRound(players, HEIGHTS[st.h![1]][1]); return sync(); }
  if (st.kind === 'case') {
    for (const p of players) { p.drop = openCase(st.cases[st.round]); (p.drops ??= []).push(p.drop); p.score = Math.round((p.score + dropPrice(p.drop)) * 100) / 100; }
    if (st.round + 1 < st.rounds) tick = setTimeout(() => { st.round++; ask(); }, st.fast ? 2800 : 5500);
    return sync();
  }
  if (st.kind === 'rare') {
    st.rare!.gem = answer;
    const ans = PROMPTS[st.rare!.p].answers, n = new Map<number, number>();
    players.forEach(p => p.words!.forEach(i => n.set(i, (n.get(i) ?? 0) + 1)));
    for (const p of players) {
      p.pts = p.words!.reduce((t, i) => t + ((ans[i].rare ? 30 : 10) + (i === answer ? 100 : 0)) * (players.length > 1 && n.get(i) === 1 ? 2 : 1), 0);
      p.score += p.pts;
    }
    const top = Math.max(...players.map(p => p.pts!));
    players.forEach(p => p.best = top > 0 && p.pts === top);
    return sync();
  }
  if (st.kind === 'hl' || st.kind === 'skins') st.pair = items.slice(st.round * 2, st.round * 2 + 2).map(p => [p[0], p[1], p[2]]);
  else Object.assign(st.quiz!, {a: answer, why});
  const right = players.filter(p => p.pick === answer), first = Math.min(...right.map(p => p.at!));
  for (const p of players) { p.best = p.pick === answer && p.at === first; p.pts = p.pick === answer ? 100 + (p.best ? 50 : 0) : 0; p.score += p.pts; }
  sync();
}

function sync() {
  // Guesses and picks stay secret until the reveal.
  const s: State = {...st, players: players.map(p => st.phase === 'ask' ? {key: p.key, name: p.name, score: p.score, done: p.done, left: p.left, away: p.away, count: p.words?.length, cash: p.cash, skin: p.skin, offers: p.offers} : (({at: _, ...rest}) => rest)(p))};
  for (const c of conns.values()) if (c.open) c.send({t: 'state', s});
  render(s);
}

async function join(code: string, name: string) {
  const P = await loadPeer();
  await Promise.all([loadProducts(), loadCases()]).catch(() => {}); // pictures for a lobby joined by code from another game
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
const send = (msg: Record<string, unknown>) => isHost ? onMessage('host', msg) : conns.get('host')?.send(msg);

// Cheater detector: switching tab or window before locking in is reported to everyone.
const away = () => { if (peer && last?.phase === 'ask' && !last.players.find(p => p.key === me)?.done) send({t: 'away'}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
addEventListener('blur', away);
// Keys 1-4 or A-D answer the quiz and Higher or lower.
document.addEventListener('keydown', e => {
  if (last?.phase !== 'ask' || !$('price').classList.contains('on') || (e.target as Element).matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), i = Math.max('1234'.indexOf(k), 'abcd'.indexOf(k));
  if (k.length === 1 && i >= 0) el().querySelectorAll<HTMLButtonElement>('.ans:not([disabled])')[i]?.click();
});

const playerList = (s: State) => `<ul class="pboard">${s.players.map(p => `<li><span>${esc(p.name)}${p.key === 'host' ? ' <small>host</small>' : ''}${p.key === me ? ' <small>you</small>' : ''}${flag(p, true)}${s.phase === 'ask' && s.kind === 'auction' ? ` <small>${eur(Number(p.cash))}</small>` : s.phase === 'ask' && s.kind === 'upgrade' ? ` <small>${eur(Number(p.score))}</small>` : ''}</span><b>${s.phase !== 'ask' ? '' : s.kind === 'rare' ? `${Number(p.count)} found${p.done ? ', done' : ''}` : p.done ? 'Locked in' : 'Thinking…'}</b></li>`).join('')}</ul>`;
const bar = (s: State) => `<span>Code <b>${esc(s.code)}</b></span><span>${s.players.length} playing</span>${s.left !== null ? `<span class="timer${Number(s.left) <= 5 ? ' low' : ''}">${Number(s.left)}</span>` : ''}`;
// Photos come from the host: only Wikipedia's, TVmaze's and Steam's own image hosts are shown.
const safeSrc = (u?: string) => u && /^https:\/\/((?:upload|thumb)\.wikimedia\.org|flagcdn\.com|cdn\.jsdelivr\.net\/npm\/simple-icons@[\d.]+|en\.wikipedia\.org|static\.tvmaze\.com|community\.steamstatic\.com)\//.test(u) ? u : '';

// Pick results for the quiz and Higher or lower: who picked what, then the scores.
const pickResults = (s: State, opts: string[], a: number) => `<ol class="presults">${[...s.players].sort((x, y) => (y.pts ?? 0) - (x.pts ?? 0)).map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}${flag(p, true)}</span>
  <span>${typeof p.pick === 'number' ? esc(opts[p.pick]) : '—'} <small>${p.pick === a ? (p.best ? 'fastest' : 'right') : typeof p.pick === 'number' ? 'wrong' : 'no answer'}</small></span><b>+${Number(p.pts)}</b></li>`).join('')}</ol>
  ${s.round + 1 === Number(s.rounds) ? `<h3 class="group">Final scores</h3>${board(s.players, true)}` : board(s.players)}`;

// Guess the height. The left thing is always PX tall, so its size never hints at the answer.
const PX = 100, MAX = 380;
const metres = (n: number) => `${n.toLocaleString('en', {maximumFractionDigits: n < 10 ? 2 : 0})} m`;
function heightHtml(s: State, mine?: Player) {
  const [ref, obj] = (s.h ?? []).map(i => HEIGHTS[Number(i)]), done = s.phase === 'reveal', of = Number(s.rounds);
  if (!ref || !obj) return '<p class="perror">This lobby runs a different version of the game. Reload the page.</p>';
  const truth = obj[1] / ref[1] * PX, px = done ? truth : myPx;
  const box = (t: typeof ref, h: number, id = '') => `<div class="hobj"${id} style="height:${h}px;font-size:${h * .85}px">${t[2]}</div>`;
  const line = (p: Player) => typeof p.guess === 'number' ? `<i class="hline${p.key === me ? ' me' : ''}" style="bottom:${Math.min(MAX + 20, p.guess / ref[1] * PX)}px"><span>${esc(p.name)}</span></i>` : '';
  const off = (g?: number | null) => typeof g !== 'number' ? 'no guess' : `${g > obj[1] ? '+' : '−'}${Math.round(Math.abs(g - obj[1]) / obj[1] * 100)}%`;
  return `<div class="prog"><i style="width:${(s.round + Number(done)) / of * 100}%"></i></div><p class="qlabel">Round ${s.round + 1} of ${of}</p>
    <h2 class="q">How tall is ${esc(obj[0])}?</h2>
    <div class="hstage" id="hstage"><div class="hcol">${box(ref, PX)}</div><div class="hcol">${done ? s.players.map(line).join('') : ''}${box(obj, px, ' id="hyou"')}</div></div>
    <div class="hcap"><p>${esc(ref[0])}<b>${metres(ref[1])}</b></p><p>${esc(obj[0])}<b id="hm">${done ? metres(obj[1]) : metres(px / PX * ref[1])}</b></p></div>
    ${done ? `<ol class="presults">${[...s.players].sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0)).map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}${flag(p, true)}</span><span>${typeof p.guess === 'number' ? metres(p.guess) : '—'} <small>${off(p.guess)}</small></span><b>+${Number(p.pts)}</b></li>`).join('')}</ol>
      ${s.round + 1 === of ? `<h3 class="group">Final scores</h3>${board(s.players, true)}` : board(s.players)}`
    : mine?.done ? '<p class="hint">Locked in. Waiting for the others…</p>'
    : `<form id="hform" class="row"><input type="range" id="hrange" min="10" max="${MAX}" value="${myPx}" aria-label="Height of ${esc(obj[0])}"><button class="big">Lock in</button></form><p class="hint">Drag the right one up or down, or use the slider.</p>`}`;
}
// Drag on the stage or move the slider.
function heightControls(s: State) {
  const ref = HEIGHTS[Number(s.h![0])], you = $('hyou'), range = $<HTMLInputElement>('hrange'), stage = $('hstage');
  const set = (px: number) => {
    myPx = Math.max(10, Math.min(MAX, Math.round(px)));
    range.value = String(myPx); you.style.height = myPx + 'px'; you.style.fontSize = myPx * .85 + 'px';
    $('hm').textContent = metres(myPx / PX * ref[1]);
  };
  const drag = (e: PointerEvent) => set(stage.getBoundingClientRect().bottom - e.clientY);
  range.oninput = () => set(Number(range.value));
  stage.onpointerdown = e => { stage.setPointerCapture(e.pointerId); drag(e); };
  stage.onpointermove = e => { if (stage.hasPointerCapture(e.pointerId)) drag(e); };
  $('hform').onsubmit = e => { e.preventDefault(); send({t: 'guess', v: myPx / PX * ref[1]}); };
}

function hlHtml(s: State, mine?: Player) {
  const pair = s.pair!, of = Number(s.rounds), done = s.phase === 'reveal', mp = done ? mine?.pick : myPick;
  const a = done ? (Number(pair[0][2]) >= Number(pair[1][2]) ? 0 : 1) : -1;
  const cls = (i: number) => done ? (i === a ? ' ok' : i === mp ? ' bad' : '') : i === mp ? ' sel' : '';
  const card = (i: number) => { const p = pair[i], skin = s.kind === 'skins' ? skins()[Number(p[0])] : undefined, src = s.kind === 'skins' ? skin && iconUrl(skin.icon, 360) : image(p[0]); return `<button class="ans hlcard${cls(i)}" data-i="${i}"${done || mine?.done ? ' disabled' : ''}>
    <span class="pimg">${src ? `<img src="${esc(src)}" alt="" onerror="this.remove()">` : ''}<span>No photo</span></span><span>${esc(p[1])}</span>${done ? `<strong class="hlprice">${eur(Number(p[2]))}</strong>` : ''}</button>`; };
  return `<div class="prog"><i style="width:${(s.round + Number(done)) / of * 100}%"></i></div><p class="qlabel">Pair ${s.round + 1} of ${of}</p>
    <h2 class="q">Which costs more?</h2><div class="hl">${card(0)}${card(1)}</div>${done ? pickResults(s, pair.map(p => p[1].split(',')[0]), a) : ''}`;
}

function quizHtml(s: State, mine?: Player) {
  const q = s.quiz!, of = Number(s.rounds), done = s.phase === 'reveal', a = Number(q.a), mp = done ? mine?.pick : myPick, src = safeSrc(q.src);
  const cls = (i: number) => done ? (i === a ? ' ok' : i === mp ? ' bad' : '') : i === mp ? ' sel' : '';
  return `<div class="prog"><i style="width:${(s.round + Number(done)) / of * 100}%"></i></div>
    ${src ? `<div class="photo"><img src="${esc(src)}" alt="" onerror="this.parentNode.remove()"></div>` : ''}
    <p class="qlabel">Question ${s.round + 1} of ${of}</p><h2 class="q">${esc(q.q)}</h2>
    <div class="answers">${q.opts.map((o, i) => `<button class="ans${cls(i)}" data-i="${i}"${done || mine?.done ? ' disabled' : ''}><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div>
    ${done && q.why ? `<p class="why">${esc(q.why)}</p>` : ''}${done ? pickResults(s, q.opts, a) : ''}`;
}

function rareHtml(s: State, mine?: Player) {
  const pr = PROMPTS[Number(s.rare!.p)], of = Number(s.rounds), done = s.phase === 'reveal';
  if (!pr) return '<p class="perror">This lobby runs a different version of the game. Reload the page.</p>';
  const chip = (i: number, cls = '') => `<span class="rchip${pr.answers[i].rare ? ' rare' : ''}${cls}">${esc(pr.answers[i].name)}</span>`;
  const head = `<div class="prog"><i style="width:${(s.round + Number(done)) / of * 100}%"></i></div><p class="qlabel">Round ${s.round + 1} of ${of}</p><h2 class="q">${esc(pr.text)}</h2>`;
  if (!done) return head + (mine?.done ? '<p class="hint">Done. Waiting for the others…</p>' : `<form id="rform" class="row"><input class="pin" id="rword" autocomplete="off" autocapitalize="words" placeholder="Type an answer" aria-label="Your answer"><button class="big">Add</button></form>`)
    + `<p class="hint" id="rmsg" aria-live="polite">${myWords.length ? '' : 'Rare answers are marked with a star.'}</p><div class="chips" id="rfound">${myWords.map(i => chip(i, ' got')).join('')}</div>`;
  const gem = Number(s.rare!.gem), by = (i: number) => s.players.filter(p => p.words?.includes(i));
  const order = pr.answers.map((_, i) => i).sort((a, b) => Number(b === gem) - Number(a === gem) || by(b).length - by(a).length);
  return head + `<ol class="presults">${[...s.players].sort((x, y) => (y.pts ?? 0) - (x.pts ?? 0)).map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}${flag(p, true)}</span>
      <span>${p.words?.length ?? 0} found${p.words?.includes(gem) ? ' <small>found the gem</small>' : ''}</span><b>+${Number(p.pts)}</b></li>`).join('')}</ol>
    <h3 class="group">All ${pr.answers.length} answers · the gem was ${esc(pr.answers[gem]?.name)}</h3>
    <div class="chips">${order.map(i => chip(i, (i === gem ? ' gem' : '') + (by(i).length ? ' got' : '') + (mine?.words?.includes(i) ? ' mine' : ''))).join('')}</div>
    ${s.round + 1 === of ? `<h3 class="group">Final scores</h3>${board(s.players, true)}` : board(s.players)}`;
}

inFinnish(() => (last?.kind ?? kind) === 'dive');
function render(s: State) {
  last = s;
  if (s.kind === 'dive' && !diveReady()) return void loadDive().then(() => { if (last === s) render(s); }, () => fail('Could not load the game. Check your connection and try again.'));
  const mine = s.players.find(p => p.key === me);
  if (s.phase === 'lobby' && s.players.length > seenPlayers && seenPlayers) SFX.life(); // someone joined
  seenPlayers = s.players.length;
  $('sub').textContent = s.name;
  const key = [s.phase, s.round, mine?.done, s.rounds, s.timer, s.kind, s.cat, s.crazy, s.teams, s.fast, s.bots, s.picks?.join()].join('|');
  // Same screen: only refresh the player list and top bar so a half-typed guess survives.
  if (key === shown && $('oplayers')) {
    $('oplayers').innerHTML = s.phase === 'reveal' ? '' : playerList(s);
    if (s.left !== null && s.left <= 5) SFX.tick();
    return void (document.getElementById('obar') && ($('obar').innerHTML = bar(s)));
  }
  if (s.phase === 'ask' && !shown.startsWith(`ask|${s.round}|`)) { myPick = -1; myWords = []; myPx = PX; } // a new question
  shown = key;
  const of = Number(s.rounds), price = s.kind === 'price', unit = {price: 'products', hl: 'pairs', height: 'rounds', quiz: 'questions', rare: 'rounds', case: 'cases', skins: 'pairs', upgrade: 'rounds', auction: 'products', dive: 'rounds'}[s.kind];
  const leave = `<button class="big alt" id="oleave">Leave</button>`;
  const hostBtn = (id: string, text: string) => isHost ? `<button class="big" id="${id}">${text}</button>` : '';
  const waiting = isHost ? '' : '<p class="hint">Waiting for the host…</p>';
  if (s.phase === 'lobby') {
    const pick = (id: string, label: string, opts: number[], cur: number, text: (n: number) => string) =>
      `<div class="opt"><span>${label}</span>${opts.map(n => `<button class="chip" data-${id}="${n}" aria-pressed="${n === cur}">${text(n)}</button>`).join('')}</div>`;
    const cur = s.kind === 'quiz' ? `${quizMode}:${s.cat}` : s.kind, opt = (v: string, t: string) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
    const rule = (label: string, key: 'crazy' | 'teams' | 'fast' | 'bots', names: string[]) => `<div class="opt"><span>${label}</span>${names.map((t, v) => `<button class="chip" data-rule="${key}" data-v="${v}" aria-pressed="${v === Number(s[key])}">${t}</button>`).join('')}</div>`;
    const battle = s.kind === 'case', cats = isHost ? `<div class="opt"><span>Game</span><select class="pin" id="ocat"><optgroup label="Party games">${Object.entries(GAMES).map(([k, [n]]) => opt(k, n)).join('')}</optgroup>
      ${MODES.map(([n], m) => `<optgroup label="${esc(n)}">${catsOf(m).map(c => opt(`${m}:${c}`, title(c))).join('')}</optgroup>`).join('')}</select></div>` : '';
    const pcats = price || s.kind === 'hl' ? `<div class="opt"><span>Category</span>${priceCats().map(c => `<button class="chip" data-pcat="${esc(c)}" aria-pressed="${c === s.cat}">${esc(c || 'All')}</button>`).join('')}</div>` : '';
    el().innerHTML = `<div class="olobby"><div class="ticket"><p class="qlabel">Invite code</p><p class="pcode">${esc(s.code)}</p>
      <button class="big alt" id="ocopy">Copy invite link</button></div>
      <div><h3 class="group">${esc(s.name)} · players, up to 8</h3><div id="oplayers">${playerList(s)}</div>
      ${battle ? (isHost ? cats + rule('Winner', 'crazy', ['Highest total', 'Lowest total (crazy)']) + rule('Sides', 'teams', ['Everyone for themselves', 'Two teams']) + rule('Speed', 'fast', ['Normal', 'Fast']) + rule('Bots', 'bots', ['0', '1', '2', '3']) : `<p class="hint">${s.crazy ? 'Crazy mode: the lowest total wins. ' : ''}${s.teams ? 'Two teams. ' : ''}${s.bots ? `${Number(s.bots)} bots. ` : ''}Waiting for the host to start…</p>`) + pickedHtml(s.picks, isHost)
        : isHost ? cats + pcats + pick('rounds', unit[0].toUpperCase() + unit.slice(1), price ? [5, 10, 20, 30, 50] : ['hl', 'height', 'skins', 'upgrade', 'auction'].includes(s.kind) ? [5, 10, 20] : s.kind === 'rare' ? [3, 5, 8, 10] : s.kind === 'dive' ? [5, 7, 10] : [10, 15, 20, 30], of, n => String(n))
        + pick('timer', 'Timer', s.kind === 'rare' ? [30, 60, 90] : s.kind === 'dive' ? [15, 25, 40] : [0, 15, 30, 60], Number(s.timer), n => n ? n + ' s' : 'Off') + (s.kind === 'auction' ? rule('Bots', 'bots', ['0', '1', '2', '3']) : '')
        : `<p class="hint">${of} ${unit}${s.timer ? `, ${Number(s.timer)} seconds each` : ''}. Waiting for the host to start…</p>`}
      ${NO_FLAG.includes(s.kind) ? '' : '<p class="hint">Switching to another tab or app during a question shows up as “left the page”.</p>'}
      <div class="row">${hostBtn('ostart', battle ? 'Start battle' : 'Start game')}${leave}</div></div></div>${battle && isHost ? shopHtml(s.picks.length >= 20) : ''}`;
    el().querySelectorAll<HTMLElement>('[data-add],[data-drop],[data-rule]').forEach(b => b.onclick = () => {
      const {add, drop, rule, v} = b.dataset;
      if (add) st.picks = [...st.picks, Number(add)];
      else if (drop) { if (st.picks.length > 1) st.picks = st.picks.filter((_, n) => n !== Number(drop)); }
      else if (rule === 'bots') st.bots = Number(v);
      else st[rule as 'crazy' | 'teams' | 'fast'] = v === '1';
      sync();
      const line = el().querySelector('.cline'); if (add && line) line.scrollLeft = line.scrollWidth;
    });
    el().querySelectorAll<HTMLElement>('[data-rounds],[data-timer]').forEach(b => b.onclick = () => {
      if (b.dataset.rounds) st.rounds = Number(b.dataset.rounds); else st.timer = Number(b.dataset.timer);
      sync();
    });
    el().querySelectorAll<HTMLElement>('[data-pcat]').forEach(b => b.onclick = () => {
      const cat = b.dataset.pcat!, name = GAMES[s.kind as 'price' | 'hl'][0];
      Object.assign(st, {cat, name: cat ? `${name}: ${cat}` : name}); sync();
    });
    const sel = document.getElementById('ocat') as HTMLSelectElement | null;
    if (sel) sel.onchange = () => pickGame(sel.value);
    $('ocopy').onclick = () => {
      const url = joinUrl(s.code), done = () => { $('ocopy').textContent = 'Link copied'; };
      if (navigator.share) navigator.share({text: `Join my ${s.name} game`, url}).catch(() => {});
      else navigator.clipboard?.writeText(url).then(done, () => prompt('Copy this link', url));
    };
  } else if (s.kind === 'case') {
    const spin = s.phase === 'reveal', end = spin && s.round + 1 === of, wait = isHost ? '' : '<p class="hint">Waiting for the host…</p>';
    el().style.setProperty('--spin', s.fast ? '1.5s' : '3.5s');
    preload(s.cases[spin ? s.round + 1 : s.round]);
    el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${caseAt(s.cases[s.round]) ? arenaHtml(s.cases, s.round, spin, s.players, s, me) : '<p class="perror">This lobby runs a different version of the game. Reload the page.</p>'}<div id="oplayers" hidden></div>
      <div${end ? ' class="clate"' : ''}>${end ? wait : ''}<div class="row">${end ? hostBtn('onext', 'Rematch') + (isHost ? '<button class="big alt" id="oback">Change cases or game</button>' : '') : ''}${leave}</div></div>`;
    el().querySelector('.cline .now')?.scrollIntoView({block: 'nearest', inline: 'center'});
    if (spin) setTimeout(() => { if (last?.phase === 'reveal' && last.round === s.round && last.code === s.code) end || s.players.some(p => p.key === me && caseAt(p.drop?.[0] ?? -1)?.[2][p.drop![1]]?.[2]! > 2) ? SFX.win() : SFX.sel(); }, s.fast ? 1600 : 3600); // when the reels stop
    else SFX.life();
  } else if (s.phase === 'ask') {
    const auction = s.kind === 'auction', body = price || auction ? head(s.round + 1, of, s.round, s.product![0], s.product![1],
      mine?.done ? '<p class="hint">Locked in. Waiting for the others…</p>' : `<form id="oform" class="row"><input class="pin" id="oguess" inputmode="decimal" autocomplete="off" placeholder="0,00 €" aria-label="${auction ? 'Your bid' : 'Your guess'} in euros"><button class="big">${auction ? 'Bid' : 'Lock in'}</button>${auction ? '<button type="button" class="big alt" id="opass">Pass</button>' : ''}</form>${auction ? `<p class="hint">You have ${eur(Number(mine?.cash))} left. The highest bid pays.</p>` : ''}`)
      : s.kind === 'rare' ? rareHtml(s, mine)
      : s.kind === 'dive' ? diveAsk(s.dive!, s.round + 1, of, s.players, me, myWords[0], mine?.done)
      : s.kind === 'upgrade' ? upgradeAsk(s.round + 1, of, mine, myPick)
      : s.kind === 'hl' || s.kind === 'skins' ? hlHtml(s, mine) + (mine?.done ? '<p class="hint">Locked in. Waiting for the others…</p>' : '')
      : s.kind === 'height' ? heightHtml(s, mine)
      : quizHtml(s, mine) + (mine?.done ? '<p class="hint">Locked in. Waiting for the others…</p>' : '');
    const doneBtn = s.kind === 'rare' && !mine?.done ? '<button class="big alt" id="rdone">I’m done</button>' : '';
    el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${body}<div id="oplayers">${playerList(s)}</div><div class="row">${doneBtn}${hostBtn('oreveal', 'Reveal now')}${leave}</div>`;
    if (s.kind === 'height' && !mine?.done) heightControls(s);
    const df = document.getElementById('dform');
    if (df) {
      const input = $<HTMLInputElement>('dword');
      input.focus({preventScroll: true});
      df.onsubmit = e => {
        e.preventDefault();
        const i = diveMatch(s.dive!.p, input.value);
        if (i >= 0) { myWords = [i]; SFX.sel(); send({t: 'word', v: input.value}); }
        else if (input.value.trim()) { $('dmsg').textContent = `“${input.value.trim()}” ei ole listalla. Kokeile toista.`; input.select(); }
      };
    }
    const rf = document.getElementById('rform');
    if (rf) {
      const pr = PROMPTS[Number(s.rare!.p)], input = $<HTMLInputElement>('rword');
      input.focus();
      rf.onsubmit = e => {
        e.preventDefault();
        const i = match(pr, input.value), say = (t: string) => { $('rmsg').textContent = t; };
        if (i < 0) say(input.value.trim() ? `“${input.value.trim()}” is not on the list.` : '');
        else if (myWords.includes(i)) say(`You already have ${pr.answers[i].name}.`);
        else {
          myWords.push(i); send({t: 'word', v: input.value}); SFX.sel();
          say(`${pr.answers[i].name}${pr.answers[i].rare ? ': rare, 30 points' : ''}`);
          $('rfound').insertAdjacentHTML('beforeend', `<span class="rchip got${pr.answers[i].rare ? ' rare' : ''}">${esc(pr.answers[i].name)}</span>`);
        }
        input.value = '';
      };
    }
    document.getElementById('rdone')?.addEventListener('click', () => send({t: 'done'}));
    const f = document.getElementById('oform');
    if (f) {
      $('oguess').focus();
      f.onsubmit = e => { e.preventDefault(); const v = parseGuess($<HTMLInputElement>('oguess').value); 
        const input = $<HTMLInputElement>('oguess'), poor = auction && v !== null && v > Number(mine?.cash);
        input.setCustomValidity(poor ? 'You do not have that much left.' : ''); input.oninput = () => input.setCustomValidity('');
        if (poor) input.reportValidity(); else if (v !== null) send({t: 'guess', v});
      };
      document.getElementById('opass')?.addEventListener('click', () => send({t: 'guess', v: 0}));
    }
    el().querySelectorAll<HTMLButtonElement>('.ans').forEach(b => b.onclick = () => { myPick = Number(b.dataset.i); SFX.sel(); send({t: 'pick', v: myPick}); });
  } else {
    const end = s.round + 1 === of;
    const next = hostBtn('onext', end ? 'Play again' : `Next ${unit.slice(0, -1)} →`) + (isHost ? '<button class="big alt" id="oback">Change game</button>' : '');
    if (price) {
      const [id, name, cost] = s.product!;
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>` + revealHtml(s.round + 1, of, id, name, Number(cost), s.players) + `<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      countUp(Number(cost), end);
    } else if (s.kind === 'auction') {
      const [id, name, cost] = s.product!;
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${auctionHtml(s.round + 1, of, id, name, s.players)}<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      countUp(Number(cost), end);
    } else if (s.kind === 'dive') {
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${diveReveal(s.dive!, s.round + 1, of, s.players, me)}<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      if (end) SFX.win(); else if (mine?.pts) SFX.ok(); else SFX.bad();
    } else if (s.kind === 'upgrade') {
      el().style.setProperty('--spin', '2.5s');
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${upgradeReveal(s.round + 1, of, s.players, me)}<div id="oplayers"></div><div class="clate">${waiting}<div class="row">${next}${leave}</div></div>`;
      if (typeof mine?.to === 'number') setTimeout(() => { if (last?.phase === 'reveal' && last.round === s.round && last.code === s.code) mine.skin === mine.to ? SFX.ok() : SFX.bad(); }, 2500); // when the marker stops
      if (end) SFX.win();
    } else if (s.kind === 'rare') {
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${rareHtml(s, mine)}<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      if (end) SFX.win(); else if (mine?.pts) SFX.ok(); else SFX.bad();
    } else if (s.kind === 'height') {
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${heightHtml(s, mine)}<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      if (end) SFX.win(); else if (mine?.best) SFX.ok(); else SFX.bad();
    } else if (s.kind === 'hl' || s.kind === 'skins') {
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${hlHtml(s, mine)}<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      if (end) SFX.win(); else if (mine?.pts) SFX.ok(); else SFX.bad();
    } else {
      el().innerHTML = `<p class="obar" id="obar">${bar(s)}</p>${quizHtml(s, mine)}<div id="oplayers"></div>${waiting}<div class="row">${next}${leave}</div>`;
      if (end) SFX.win(); else if (mine?.pick === s.quiz!.a) SFX.ok(); else SFX.bad();
    }
  }
  $('oleave').onclick = () => fail('');
  if (isHost) {
    document.getElementById('ostart')?.addEventListener('click', start);
    document.getElementById('oreveal')?.addEventListener('click', reveal);
    document.getElementById('oback')?.addEventListener('click', () => { if (loading) return; clearInterval(tick); dropBot(); st.phase = 'lobby'; st.left = null; sync(); }); // same players, pick another game
    document.getElementById('onext')?.addEventListener('click', () => { if (loading) return; if (st.round + 1 === st.rounds) start(); else { st.round++; ask(); } });
  }
}

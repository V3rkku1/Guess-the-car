import { leaveOnline, onlineSetup } from './online';
import { SFX } from './sound';
import { load, save } from './storage';
import { $, shuffle } from './util';

// Pass-and-play on one device, or online via online.ts. Prices and images come from `npm run prices`.
export const ROUNDS = 8;
export type Product = [id: number, name: string, price: number, image: string];
// About 1000 products, in their own file that loads the first time someone opens this game.
let PRODUCTS: Product[] = [];
const loadProducts = async () => { if (!PRODUCTS.length) PRODUCTS = (await import('./data/prices.json')).default as unknown as Product[]; };
// Each device remembers the products it has played and deals unseen ones first; once all are seen it starts over.
export function pickProducts(): Product[] {
  let seen = new Set(load<number[]>('priceSeen', []));
  let fresh = PRODUCTS.filter(p => !seen.has(p[0]));
  if (fresh.length < ROUNDS) { seen = new Set(); fresh = PRODUCTS; }
  const picked = shuffle(fresh).slice(0, ROUNDS);
  picked.forEach(p => seen.add(p[0]));
  save('priceSeen', [...seen]);
  return picked;
}
export const el = () => $('price');
export const eur = (n: number) => Number(n).toLocaleString('fi', {style: 'currency', currency: 'EUR'});
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Exact = 100, off by half the price or more = 0; the closest guess gets 50 more.
export const points = (guess: number, price: number) => Math.max(0, Math.round(100 - 200 * Math.abs(guess - price) / price));
console.assert(points(10, 10) === 100 && points(15, 10) === 0 && points(11, 10) === 80, 'price points');
export const parseGuess = (s: string) => { const n = parseFloat(s.replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? n : null; };

export interface Player { key?: string; name: string; score: number; guess?: number | null; pts?: number; best?: boolean; done?: boolean }
export function scoreRound(ps: Player[], price: number) {
  const dist = (p: Player) => typeof p.guess === 'number' ? Math.abs(p.guess - price) : Infinity;
  const best = Math.min(...ps.map(dist));
  for (const p of ps) {
    p.best = best < Infinity && dist(p) === best;
    p.pts = typeof p.guess === 'number' ? points(p.guess, price) + (p.best ? 50 : 0) : 0;
    p.score += p.pts;
  }
}

const MEDAL = ['🥇', '🥈', '🥉'];
export const board = (ps: Player[], final = false) => {
  const top = Math.max(1, ...ps.map(p => Number(p.score)));
  return `<ol class="pboard${final ? ' final' : ''}">${[...ps].sort((a, b) => b.score - a.score)
    .map((p, i) => `<li><span>${final ? MEDAL[i] ?? '' : ''} ${esc(p.name)}</span><b>${Number(p.score)}</b><i style="width:${p.score / top * 100}%"></i></li>`).join('')}</ol>`;
};
// Images come from our own product list by id, never from another player, and load from Verkkokauppa's CDN.
const image = (id: number) => PRODUCTS.find(p => p[0] === Number(id))?.[3];
export const head = (round: number, done: number, id: number, name: string, extra = '') => {
  const src = image(id);
  return `<div class="prog"><i style="width:${done / ROUNDS * 100}%"></i></div><div class="pprod">
    <div class="pimg">${src ? `<img src="${esc(src)}" alt="" onerror="this.remove()">` : ''}<span>🛍️</span></div>
    <div><p class="qlabel">Product ${round}/${ROUNDS}</p><h2 class="q pq">${esc(name)}</h2>${extra}</div></div>`;
};

export function revealHtml(round: number, id: number, name: string, price: number, ps: Player[]) {
  const last = round === ROUNDS;
  const off = (g?: number | null) => typeof g !== 'number' ? 'no guess' : g === price ? 'exact!' : `${g > price ? '+' : '−'}${Math.round(Math.abs(g - price) / price * 100)}%`;
  return `${head(round, round, id, name, `<p class="pprice" id="pprice">${eur(0)}</p>
    <p class="plink"><a href="https://www.verkkokauppa.com/fi/product/${Number(id)}" target="_blank" rel="noopener">See it on Verkkokauppa.com →</a></p>`)}
    <ol class="presults">${[...ps].sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0))
      .map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}</span><span>${typeof p.guess === 'number' ? eur(p.guess) : '—'} <small>${off(p.guess)}</small></span><b>+${Number(p.pts)}</b></li>`).join('')}</ol>
    ${last ? `<h3 class="group">🏆 Final scores</h3>${board(ps, true)}` : board(ps)}`;
}
// Count the price up from zero for a bit of drama.
export function countUp(price: number, last: boolean) {
  const t0 = performance.now(), out = $('pprice');
  const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); out.textContent = eur(price * k * (2 - k)); if (k < 1 && out.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (last) SFX.win(); else SFX.ok();
}

let names: string[] = load('priceNames', ['Player 1', 'Player 2']);
let ps: Player[] = [], items: Product[] = [], round = 0;

export async function priceSetup(error = '') {
  leaveOnline();
  el().innerHTML = '<p class="intro">Loading products…</p>';
  try { await loadProducts(); } catch { el().innerHTML = '<p class="perror">Could not load the products. Check your connection and try again.</p>'; return; }
  el().innerHTML = `<div class="phero"><span class="pemoji">🛒</span><div><h2 class="q">Guess the price</h2>
    <p class="intro">${ROUNDS} products from Verkkokauppa.com, with their real prices. Exact guess = 100 points, closest player gets +50.</p></div></div>
    <div class="pmodes"><div class="pmode"><h3 class="group">🌐 Play online</h3><div id="online"></div></div>
    <div class="pmode"><h3 class="group">📱 One device</h3><p class="hint">Type guesses in secret and pass the device on.</p>
    <div id="pnames">${names.map(n => `<input class="pin" value="${esc(n)}" maxlength="20" aria-label="Player name">`).join('')}</div>
    <div class="row"><button class="big alt" id="padd">+ Player</button><button class="big alt" id="pdel">− Player</button><button class="big" id="pgo">Start game</button></div></div></div>`;
  onlineSetup(error);
  const list = $('pnames');
  $('padd').onclick = () => { if (list.children.length < 8) list.insertAdjacentHTML('beforeend', `<input class="pin" value="Player ${list.children.length + 1}" maxlength="20" aria-label="Player name">`); };
  $('pdel').onclick = () => { if (list.children.length > 1) list.lastElementChild!.remove(); };
  $('pgo').onclick = () => {
    names = [...list.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
    if (!names.length) return;
    save('priceNames', names);
    ps = names.map(name => ({name, score: 0})); items = pickProducts(); round = 0;
    ask();
  };
}

function ask() {
  el().innerHTML = `${head(round + 1, round, items[round][0], items[round][1])}
    <form id="pform" class="pguesses">${ps.map((p, i) => `<label class="pcard"><span>${esc(p.name)}</span><input type="password" inputmode="decimal" autocomplete="off" name="g${i}" placeholder="0,00 €" aria-label="${esc(p.name)} guess in euros"></label>`).join('')}
    <div class="row"><button class="big">Reveal price</button></div></form>${board(ps)}`;
  const inputs = [...$('pform').querySelectorAll('input')];
  inputs[0].focus();
  // Enter hands over to the next player; only the last one reveals.
  inputs.forEach((inp, i) => inp.onkeydown = e => { if (e.key === 'Enter' && inputs[i + 1]) { e.preventDefault(); inputs[i + 1].focus(); } });
  inputs.forEach(inp => inp.oninput = () => inp.closest('.pcard')!.classList.toggle('done', !!inp.value));
  $('pform').onsubmit = e => {
    e.preventDefault();
    ps.forEach((p, i) => p.guess = parseGuess(inputs[i].value));
    const [id, name, price] = items[round++];
    scoreRound(ps, price);
    el().innerHTML = revealHtml(round, id, name, price, ps) + `<div class="row"><button class="big" id="pnext">${round === ROUNDS ? 'Play again' : 'Next product →'}</button></div>`;
    countUp(price, round === ROUNDS);
    $('pnext').focus();
    $('pnext').onclick = round === ROUNDS ? () => priceSetup() : ask;
  };
}

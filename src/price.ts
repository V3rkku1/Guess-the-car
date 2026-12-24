import type { Drop } from './cases';
import { leaveOnline, onlineSetup } from './online';
import { SFX } from './sound';
import { load, save } from './storage';
import { $, rnd, shuffle } from './util';

// Online only (see online.ts). Prices and images come from `npm run prices`.
export type Product = [id: number, name: string, price: number, image: string, cat: string];
// About 2000 products, in their own file that loads the first time someone opens this game.
let PRODUCTS: Product[] = [];
export const loadProducts = async () => { if (!PRODUCTS.length) PRODUCTS = (await import('./data/prices.json')).default as unknown as Product[]; };
// Categories come from the data itself; '' = all products.
export const priceCats = () => ['', ...new Set(PRODUCTS.map(p => p[4]))];
const inCat = (cat: string) => cat ? PRODUCTS.filter(p => p[4] === cat) : PRODUCTS;
// Each device remembers the products it has played and deals unseen ones first; once all in the category are seen it starts over.
export function pickProducts(n: number, cat: string, min = 0): Product[] {
  const pool = inCat(cat).filter(p => p[2] >= min), seen = new Set(load<number[]>('priceSeen', []));
  let fresh = pool.filter(p => !seen.has(p[0]));
  if (fresh.length < n) { pool.forEach(p => seen.delete(p[0])); fresh = pool; }
  // At most one per family ("Apple Watch", "Oura Ring") so one game is not ten colours of the same watch.
  const fam = (p: Product) => p[1].toLowerCase().split(/[\s,(]+/).slice(0, 2).join(' '), fams = new Set<string>();
  const picked = shuffle(fresh).filter(p => !fams.has(fam(p)) && fams.add(fam(p))).slice(0, n);
  if (picked.length < n) picked.push(...fresh.filter(p => !picked.includes(p)).slice(0, n - picked.length));
  picked.forEach(p => seen.add(p[0]));
  save('priceSeen', [...seen]);
  return picked;
}
// Higher or lower: a product 10 to 40% cheaper or dearer than a: close, but not a coin toss.
export function partner(a: Product, cat: string): Product {
  const pool = inCat(cat), near = pool.filter(p => { const r = Math.max(p[2], a[2]) / Math.min(p[2], a[2]); return r > 1.1 && r < 1.4; });
  return near[rnd(near.length)] ?? pool.find(p => p[2] !== a[2])!;
}
export const el = () => $('price');
export const eur = (n: number) => Number(n).toLocaleString('fi', {style: 'currency', currency: 'EUR'});
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Exact = 100, off by half the price or more = 0; the closest guess gets 50 more.
export const points = (guess: number, price: number) => Math.max(0, Math.round(100 - 200 * Math.abs(guess - price) / price));
console.assert(points(10, 10) === 100 && points(15, 10) === 0 && points(11, 10) === 80, 'price points');
export const parseGuess = (s: string) => { const n = parseFloat(s.replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? n : null; };

// left = switched tab or window during this question, away = how often this game (the cheater detector).
export interface Player { key?: string; name: string; score: number; guess?: number | null; pick?: number | null; at?: number; pts?: number; best?: boolean; done?: boolean; left?: boolean; away?: number; words?: number[]; count?: number; drop?: Drop | null; drops?: Drop[]; team?: number; cash?: number; skin?: number; offers?: number[]; from?: number; to?: number | null; roll?: number }
export const flag = (p: Player, round = false) => round ? (p.left ? ' <small class="cheat">left the page</small>' : '')
  : p.away ? ` <small class="cheat">left the page ${Number(p.away)}×</small>` : '';
export function scoreRound(ps: Player[], price: number) {
  const dist = (p: Player) => typeof p.guess === 'number' ? Math.abs(p.guess - price) : Infinity;
  const best = Math.min(...ps.map(dist));
  for (const p of ps) {
    p.best = best < Infinity && dist(p) === best;
    p.pts = typeof p.guess === 'number' ? points(p.guess, price) + (p.best ? 50 : 0) : 0;
    p.score += p.pts;
  }
}

export const board = (ps: Player[], final = false, show: (n: number) => string = String) => {
  const top = Math.max(1, ...ps.map(p => Number(p.score))), best = ps.filter(p => p.score === Math.max(...ps.map(p => p.score)));
  return (final && ps.length > 1 ? `<p class="winner">${best.length > 1 ? 'A tie between ' : 'Winner: '}${best.map(p => esc(p.name)).join(' and ')}</p>` : '') + `<ol class="pboard${final ? ' final' : ''}">${[...ps].sort((a, b) => b.score - a.score)
    .map(p => `<li><span>${esc(p.name)}${flag(p)}</span><b>${show(Number(p.score))}</b><i style="width:${Math.max(0, p.score / top * 100)}%"></i></li>`).join('')}</ol>`;
};
// Images come from our own product list by id, never from another player, and load from Verkkokauppa's CDN.
export const image = (id: number) => PRODUCTS.find(p => p[0] === Number(id))?.[3];
export const head = (round: number, of: number, done: number, id: number, name: string, extra = '') => {
  const src = image(id);
  return `<div class="prog"><i style="width:${done / of * 100}%"></i></div><div class="pprod">
    <div class="pimg">${src ? `<img src="${esc(src)}" alt="" onerror="this.remove()">` : ''}<span>No photo</span></div>
    <div><p class="qlabel">Product ${round} of ${of}</p><h2 class="q pq">${esc(name)}</h2>${extra}</div></div>`;
};

export function revealHtml(round: number, of: number, id: number, name: string, price: number, ps: Player[]) {
  const last = round === of;
  const off = (g?: number | null) => typeof g !== 'number' ? 'no guess' : g === price ? 'exact!' : `${g > price ? '+' : '−'}${Math.round(Math.abs(g - price) / price * 100)}%`;
  return `${head(round, of, round, id, name, `<p class="pprice" id="pprice">${eur(0)}</p>
    <p class="plink"><a href="https://www.verkkokauppa.com/fi/product/${Number(id)}" target="_blank" rel="noopener">See it on Verkkokauppa.com →</a></p>`)}
    <ol class="presults">${[...ps].sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0))
      .map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}${flag(p, true)}</span><span>${typeof p.guess === 'number' ? eur(p.guess) : '—'} <small>${off(p.guess)}</small></span><b>+${Number(p.pts)}</b></li>`).join('')}</ol>
    ${last ? `<h3 class="group">Final scores</h3>${board(ps, true)}` : board(ps)}`;
}
// Auction: sealed bids, the highest pays what it bid and scores the real price minus that; the earlier of two equal bids wins.
export const BUDGET = 5000;
export function settleAuction(ps: Player[], price: number) {
  const [top] = ps.filter(p => p.guess! > 0).sort((a, b) => b.guess! - a.guess! || a.at! - b.at!);
  if (!top) return;
  const cents = (n: number) => Math.round(n * 100) / 100;
  top.best = true; top.pts = cents(price - top.guess!); top.score = cents(top.score + top.pts); top.cash = cents(top.cash! - top.guess!);
}
const bids = [{guess: 80, at: 2}, {guess: 80, at: 1}, {guess: 0, at: 0}].map(b => ({name: '', score: 0, cash: BUDGET, ...b}) as Player);
settleAuction(bids, 60);
console.assert(bids[1].score === -20 && bids[1].cash === 4920 && !bids[0].best && bids[0].cash === BUDGET, 'auction');
const signed = (n: number) => (n > 0 ? '+' : '') + eur(n);
export function auctionHtml(round: number, of: number, id: number, name: string, ps: Player[]) {
  const top = ps.find(p => p.best);
  return `${head(round, of, round, id, name, `<p class="pprice" id="pprice">${eur(0)}</p><p class="hint">${top ? `${esc(top.name)} bought it for ${eur(top.guess!)}` : 'Nobody wanted it.'}</p>`)}
    <ol class="presults">${[...ps].sort((a, b) => Number(b.best ?? 0) - Number(a.best ?? 0) || (b.guess ?? 0) - (a.guess ?? 0)).map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}${flag(p, true)}</span>
      <span>${p.guess ? eur(p.guess) : 'Passed'} <small>${eur(Number(p.cash))} left</small></span><b>${p.best ? signed(Number(p.pts)) : ''}</b></li>`).join('')}</ol>
    <h3 class="group">${round === of ? 'Final profit' : 'Profit so far'}</h3>${board(ps, round === of, signed)}`;
}
// Count the price up from zero for a bit of drama.
export function countUp(price: number, last: boolean) {
  const t0 = performance.now(), out = $('pprice');
  const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); out.textContent = eur(price * k * (2 - k)); if (k < 1 && out.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (last) SFX.win(); else SFX.ok();
}

export async function priceSetup(error = '') {
  leaveOnline();
  el().innerHTML = '<p class="intro">Loading products…</p>';
  try { await loadProducts(); } catch { el().innerHTML = '<p class="perror">Could not load the products. Check your connection and try again.</p>'; return; }
  el().innerHTML = `<div class="phero"><div><h2 class="hello">Guess the price</h2>
    <p class="intro">Real products and prices from Verkkokauppa.com. Everyone guesses on their own phone. An exact guess scores 100 points and the closest player gets 50 more. The host picks a category in the lobby: video games, toys, phones and more.</p></div>
    <div class="ptag" aria-hidden="true">??,?? €</div></div>
    <div class="pmode" id="online"></div>`;
  onlineSetup(error);
}

import { PRODUCTS } from './data/prices';
import { SFX } from './sound';
import { load, save } from './storage';
import { $, shuffle } from './util';

// Pass-and-play multiplayer on one device. Prices come from `npm run prices`. Skipped: online play, product photos.
const ROUNDS = 8;
const el = () => $('price');
const eur = (n: number) => n.toLocaleString('fi', {style: 'currency', currency: 'EUR'});
// Exact = 100, off by half the price or more = 0; the closest guess gets 50 more.
export const points = (guess: number, price: number) => Math.max(0, Math.round(100 - 200 * Math.abs(guess - price) / price));
console.assert(points(10, 10) === 100 && points(15, 10) === 0 && points(11, 10) === 80, 'price points');

let names: string[] = load('priceNames', ['Player 1', 'Player 2']);
let score: number[] = [], items: typeof PRODUCTS = [], round = 0;
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const MEDAL = ['🥇', '🥈', '🥉'];
const board = (final = false) => {
  const top = Math.max(1, ...score);
  return `<ol class="pboard${final ? ' final' : ''}">${names.map((n, i) => [n, score[i]] as const).sort((a, b) => b[1] - a[1])
    .map(([n, s], i) => `<li><span>${final ? MEDAL[i] ?? '' : ''} ${esc(n)}</span><b>${s}</b><i style="width:${s / top * 100}%"></i></li>`).join('')}</ol>`;
};
const progress = (done: number) => `<div class="prog"><i style="width:${done / ROUNDS * 100}%"></i></div>`;

export function priceSetup() {
  el().innerHTML = `<div class="phero"><span class="pemoji">🛒</span><div><h2 class="q">Guess the price</h2>
    <p class="intro">${ROUNDS} products from Verkkokauppa.com, with their real prices. Type your guesses in secret and pass the device on. Exact guess = 100 points, closest player gets +50.</p></div></div>
    <h3 class="group">Players</h3><div id="pnames">${names.map(n => `<input class="pin" value="${esc(n)}" maxlength="20" aria-label="Player name">`).join('')}</div>
    <div class="row"><button class="big alt" id="padd">+ Player</button><button class="big alt" id="pdel">− Player</button><button class="big" id="pgo">Start game</button></div>`;
  const list = $('pnames');
  $('padd').onclick = () => { if (list.children.length < 8) list.insertAdjacentHTML('beforeend', `<input class="pin" value="Player ${list.children.length + 1}" maxlength="20" aria-label="Player name">`); };
  $('pdel').onclick = () => { if (list.children.length > 1) list.lastElementChild!.remove(); };
  $('pgo').onclick = () => {
    names = [...list.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
    if (!names.length) return;
    save('priceNames', names);
    score = names.map(() => 0); items = shuffle(PRODUCTS).slice(0, ROUNDS); round = 0;
    ask();
  };
}

function ask() {
  const [, name] = items[round];
  el().innerHTML = `${progress(round)}<p class="qlabel">Product ${round + 1}/${ROUNDS}</p><h2 class="q pq">${name}</h2>
    <form id="pform" class="pguesses">${names.map((n, i) => `<label class="pcard"><span>${esc(n)}</span><input type="password" inputmode="decimal" autocomplete="off" name="g${i}" placeholder="0,00 €" aria-label="${esc(n)} guess in euros"></label>`).join('')}
    <div class="row"><button class="big">Reveal price</button></div></form>${board()}`;
  const inputs = [...$('pform').querySelectorAll('input')];
  inputs[0].focus();
  // Enter hands over to the next player; only the last one reveals.
  inputs.forEach((inp, i) => inp.onkeydown = e => { if (e.key === 'Enter' && inputs[i + 1]) { e.preventDefault(); inputs[i + 1].focus(); } });
  inputs.forEach(inp => inp.oninput = () => inp.closest('.pcard')!.classList.toggle('done', !!inp.value));
  $('pform').onsubmit = e => {
    e.preventDefault();
    const f = new FormData($<HTMLFormElement>('pform'));
    reveal(names.map((_, i) => parseFloat(String(f.get('g' + i)).replace(',', '.').replace(/[^\d.]/g, ''))));
  };
}

function reveal(guesses: number[]) {
  const [id, name, price] = items[round];
  const pts = guesses.map(g => isNaN(g) ? 0 : points(g, price));
  const best = Math.min(...guesses.map(g => isNaN(g) ? Infinity : Math.abs(g - price)));
  guesses.forEach((g, i) => { if (Math.abs(g - price) === best) pts[i] += 50; });
  pts.forEach((p, i) => score[i] += p);
  const last = ++round === ROUNDS;
  const off = (g: number) => isNaN(g) ? 'no guess' : g === price ? 'exact!' : `${g > price ? '+' : '−'}${Math.round(Math.abs(g - price) / price * 100)}%`;
  el().innerHTML = `${progress(round)}<p class="qlabel">Product ${round}/${ROUNDS}</p><h2 class="q pq">${name}</h2>
    <p class="pprice" id="pprice">${eur(0)}</p>
    <p class="plink"><a href="https://www.verkkokauppa.com/fi/product/${id}" target="_blank" rel="noopener">See it on Verkkokauppa.com →</a></p>
    <ol class="presults">${names.map((n, i) => [n, guesses[i], pts[i]] as const).sort((a, b) => b[2] - a[2])
      .map(([n, g, p]) => `<li class="${p >= 50 && Math.abs(g - price) === best ? 'win' : ''}"><span>${esc(n)}</span><span>${isNaN(g) ? '—' : eur(g)} <small>${off(g)}</small></span><b>+${p}</b></li>`).join('')}</ol>
    ${last ? `<h3 class="group">🏆 Final scores</h3>${board(true)}` : board()}
    <div class="row"><button class="big" id="pnext">${last ? 'Play again' : 'Next product →'}</button></div>`;
  // Count the price up from zero for a bit of drama.
  const t0 = performance.now(), out = $('pprice');
  const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); out.textContent = eur(price * k * (2 - k)); if (k < 1 && out.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (last) SFX.win(); else SFX.ok();
  $('pnext').focus();
  $('pnext').onclick = last ? priceSetup : ask;
}

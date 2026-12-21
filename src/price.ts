import { PRODUCTS } from './data/prices';
import { load, save } from './storage';
import { $, shuffle } from './util';

// Pass-and-play multiplayer on one device. Skipped: online play, product photos.
const ROUNDS = 8;
const el = () => $('price');
const eur = (n: number) => n.toLocaleString('fi', {style: 'currency', currency: 'EUR'});
// Exact = 100, off by half the price or more = 0; the closest guess gets 50 more.
export const points = (guess: number, price: number) => Math.max(0, Math.round(100 - 200 * Math.abs(guess - price) / price));
console.assert(points(10, 10) === 100 && points(15, 10) === 0 && points(11, 10) === 80, 'price points');

let names: string[] = load('priceNames', ['Player 1', 'Player 2']);
let score: number[] = [], items: typeof PRODUCTS = [], round = 0;
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const board = () => names.map((n, i) => [n, score[i]] as const).sort((a, b) => b[1] - a[1])
  .map(([n, s]) => `<li><span>${esc(n)}</span><span>${s}</span></li>`).join('');

export function priceSetup() {
  el().innerHTML = `<p class="intro">Guess the price of Finnish products. The closer you are, the more points you get, and the closest player gets a 50 point bonus. ${ROUNDS} products. Type your guesses in secret and pass the device on.</p>
    <h3 class="group">Players</h3><div id="pnames">${names.map(n => `<input class="pin" value="${esc(n)}" maxlength="20">`).join('')}</div>
    <div class="row"><button class="big alt" id="padd">+ Player</button><button class="big" id="pgo">Start</button></div>`;
  $('padd').onclick = () => { if ($('pnames').children.length < 8) $('pnames').insertAdjacentHTML('beforeend', `<input class="pin" value="Player ${$('pnames').children.length + 1}" maxlength="20">`); };
  $('pgo').onclick = () => {
    names = [...$('pnames').querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
    if (!names.length) return;
    save('priceNames', names);
    score = names.map(() => 0); items = shuffle(PRODUCTS).slice(0, ROUNDS); round = 0;
    ask();
  };
}

function ask() {
  const [name] = items[round];
  el().innerHTML = `<p class="qlabel">Product ${round + 1}/${ROUNDS}</p><h2 class="q">${name}</h2>
    <form id="pform">${names.map((n, i) => `<label class="pin"><span>${esc(n)}</span><input type="password" inputmode="decimal" autocomplete="off" name="g${i}" placeholder="€" aria-label="${esc(n)} guess in euros"></label>`).join('')}
    <div class="row"><button class="big">Reveal price</button></div></form><ol class="pboard">${board()}</ol>`;
  $('pform').querySelector('input')!.focus();
  $('pform').onsubmit = e => {
    e.preventDefault();
    const f = new FormData($<HTMLFormElement>('pform'));
    reveal(names.map((_, i) => parseFloat(String(f.get('g' + i)).replace(',', '.').replace(/[^\d.]/g, ''))));
  };
}

function reveal(guesses: number[]) {
  const [name, price] = items[round];
  const pts = guesses.map(g => isNaN(g) ? 0 : points(g, price));
  const best = Math.min(...guesses.map(g => isNaN(g) ? Infinity : Math.abs(g - price)));
  guesses.forEach((g, i) => { if (Math.abs(g - price) === best) pts[i] += 50; });
  pts.forEach((p, i) => score[i] += p);
  const last = ++round === ROUNDS;
  el().innerHTML = `<p class="qlabel">Product ${round}/${ROUNDS}</p><h2 class="q">${name}</h2><p class="money">${eur(price)}</p>
    <ol class="pboard">${names.map((n, i) => [n, guesses[i], pts[i]] as const).sort((a, b) => b[2] - a[2])
      .map(([n, g, p]) => `<li><span>${esc(n)}: ${isNaN(g) ? '—' : eur(g)}</span><span>+${p}</span></li>`).join('')}</ol>
    ${last ? `<h3 class="group">Final scores</h3><ol class="pboard">${board()}</ol>` : ''}
    <div class="row"><button class="big" id="pnext">${last ? 'Play again' : 'Next product'}</button></div>`;
  $('pnext').focus();
  $('pnext').onclick = last ? priceSetup : ask;
}

import { esc, eur, type Player } from './price';
import { rnd } from './util';

// CS2 case battle: everyone opens the same cases, the highest total value wins. Play money only.
// Data from `npm run cases`; prices are EUR by wear, 0 = that wear does not exist.
type Item = [name: string, icon: string, rarity: number, prices: number[], stattrak: number[]];
type Case = [name: string, icon: string, items: Item[]];
export type Drop = [item: number, wear: number, stattrak: boolean];
let CASES: Case[] = [];
export const loadCases = async () => { if (!CASES.length) CASES = (await import('./data/cases.json')).default as unknown as Case[]; };
export const caseNames = () => CASES.map(c => c[0]);
export const caseAt = (i: number): Case | undefined => CASES[i];

const RARITY = [.7992, .1598, .032, .0064, .0026]; // Valve's published odds: blue, purple, pink, red, gold
const COLOR = ['#4b69ff', '#8847ff', '#d32ce6', '#eb4b4b', '#ffd700'];
const WEAR = ['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred'];
const WEAR_ODDS = [.07, .08, .23, .07, .55]; // share of the float range each wear covers
// Weighted random index; weight 0 is never picked.
function roll(weights: number[], r = Math.random()) {
  const ok = weights.map((_, i) => i).filter(i => weights[i] > 0);
  let left = r * weights.reduce((a, b) => a + b, 0);
  return ok.find(i => (left -= weights[i]) < 0) ?? ok.at(-1)!;
}
console.assert(roll([0, 1, 1], 0) === 1 && roll([1, 1, 0], .999) === 1 && roll(RARITY, .5) === 0 && roll(RARITY, .9999) === 4, 'case odds');

export function openCase(c: Case): Drop {
  const rarity = roll(RARITY), of = c[2].map((_, i) => i).filter(i => c[2][i][2] === rarity), item = of[rnd(of.length)];
  const [, , , normal, st] = c[2][item], stattrak = Math.random() < .1 && st.some(Boolean); // 1 in 10 is StatTrak
  return [item, roll((stattrak ? st : normal).map((p, w) => p && WEAR_ODDS[w])), stattrak];
}
export const dropPrice = (c: Case, [i, w, st]: Drop) => c[2][i][st ? 4 : 3][w];

const iconUrl = (id: string, w: number) => `https://community.steamstatic.com/economy/image/${id}/${w}x${w}f`;
const icon = (id: string, w = 256) => `<img src="${esc(iconUrl(id, w))}" alt="" onerror="this.remove()">`;
export const caseHtml = (c: Case) => {
  c[2].forEach(it => { new Image().src = iconUrl(it[1], 128); }); // ready before the reel spins
  return `<div class="ccase">${icon(c[1])}<p>${esc(c[0])}</p></div>`;
};
const STOP = 24; // the reel stops on this tile
// Drops come from the host: an unknown item or wear shows as no drop.
export function reelsHtml(c: Case, ps: Player[]) {
  const tile = (it: Item) => `<span style="--r:${COLOR[it[2]]}">${icon(it[1], 128)}</span>`;
  return `<div class="creels">${ps.map(p => {
    const it = c[2][Number(p.drop?.[0])], [, w, st] = p.drop ?? [0, 0, false], cost = it?.[st ? 4 : 3][w];
    if (!it || !cost) return `<div class="creel"><p class="cname">${esc(p.name)}</p><p class="hint">No drop</p></div>`;
    const strip = Array.from({length: STOP + 5}, (_, i) => tile(i === STOP ? it : c[2][openCase(c)[0]])).join('');
    return `<div class="creel"><p class="cname">${esc(p.name)}</p><div class="cwin"><div class="cstrip" style="--stop:${STOP}">${strip}</div></div>
      <p class="cdrop clate" style="--r:${COLOR[it[2]]}"><span>${st ? 'StatTrak™ ' : ''}${esc(it[0])}${it[0].includes('|') ? ` <small>${WEAR[w]}</small>` : ''}</span><b>${eur(cost)}</b></p></div>`;
  }).join('')}</div>`;
}

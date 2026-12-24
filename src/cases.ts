import { esc, eur, type Player } from './price';
import { rnd } from './util';

// CS2 case battle: everyone opens the same cases, the highest total value wins (crazy mode: the lowest). Play money only.
// Data from `npm run cases`; prices are EUR by wear, 0 = that wear does not exist.
type Item = [name: string, icon: string, rarity: number, prices: number[], stattrak: number[]];
type Case = [name: string, icon: string, items: Item[], price: number];
export type Drop = [c: number, item: number, wear: number, stattrak: boolean];
let CASES: Case[] = [];
export const loadCases = async () => { if (!CASES.length) CASES = (await import('./data/cases.json')).default as unknown as Case[]; };
export const caseAt = (i: number): Case | undefined => CASES[i];
// The host's picks, with every "random" (-1) turned into a real case.
export const lineup = (picks: number[]) => picks.map(i => i < 0 ? rnd(CASES.length) : i);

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

export function openCase(ci: number): Drop {
  const items = CASES[ci][2], rarity = roll(RARITY), of = items.map((_, i) => i).filter(i => items[i][2] === rarity), item = of[rnd(of.length)];
  const [, , , normal, st] = items[item], stattrak = Math.random() < .1 && st.some(Boolean); // 1 in 10 is StatTrak
  return [ci, item, roll((stattrak ? st : normal).map((p, w) => p && WEAR_ODDS[w])), stattrak];
}
export const dropPrice = ([c, i, w, st]: Drop) => CASES[c]?.[2][i]?.[st ? 4 : 3][w] ?? 0;
// Highest total wins, lowest in crazy mode; someone who joined halfway has too few drops to win.
export function winners(ps: Player[], cases: number, crazy: boolean) {
  const full = ps.filter(p => p.drops?.length === cases), best = (crazy ? Math.min : Math.max)(...full.map(p => p.score));
  return full.filter(p => p.score === best);
}
const P = (score: number, n: number) => ({name: '', score, drops: Array(n)} as Player);
console.assert(winners([P(5, 2), P(9, 2), P(1, 1)], 2, false)[0].score === 9 && winners([P(5, 2), P(9, 2), P(1, 1)], 2, true)[0].score === 5, 'case winners');

const iconUrl = (id: string, w: number) => `https://community.steamstatic.com/economy/image/${id}/${w}x${w}f`;
const icon = (id: string, w: number) => `<img src="${esc(iconUrl(id, w))}" alt="" onerror="this.remove()">`;
const short = (name: string) => name.replace(/^Operation | Weapon(?= Case)/g, '').replace(/ Case$/, '');
export const preload = (i?: number) => CASES[i ?? -1]?.[2].forEach(it => { new Image().src = iconUrl(it[1], 192); }); // ready before the reel spins

const caseIcon = (i: number) => CASES[i] ? icon(CASES[i][1], 128) : '<span class="cq">?</span>';
const cost = (list: number[]) => list.reduce((t, i) => t + (CASES[i]?.[3] ?? 0), 0);
export const lineupHtml = (list: number[], now = -1) => `<ol class="cline">${list.map((i, n) => `<li class="${n === now ? 'now' : n < now ? 'done' : ''}">${caseIcon(i)}</li>`).join('')}</ol>`;
// Lobby: tap a case to add it, tap it in the lineup to take it out.
export const pickedHtml = (picks: number[], isHost: boolean) => `<div class="arena cpicked"><p class="chead"><b>${picks.length} ${picks.length === 1 ? 'case' : 'cases'}</b><span>${eur(cost(picks))}${picks.some(i => i < 0) ? ' + random' : ''} each</span></p>
  ${isHost ? `<ol class="cline">${picks.map((i, n) => `<li><button data-drop="${n}" aria-label="Remove ${esc(CASES[i]?.[0] ?? 'random case')}">${caseIcon(i)}</button></li>`).join('')}</ol>` : lineupHtml(picks)}</div>`;
export const shopHtml = (full: boolean) => `<h3 class="group">Add cases</h3><div class="cshop">${[-1, ...CASES.keys()].map(i =>
  `<button data-add="${i}"${full ? ' disabled' : ''}>${caseIcon(i)}<b>${esc(CASES[i] ? short(CASES[i][0]) : 'Random')}</b><small>${CASES[i] ? eur(CASES[i][3]) : 'Any case'}</small></button>`).join('')}</div>`;

const STOP = 24; // the reel stops on this tile
const glow = (it: Item) => `style="--rare:${COLOR[it[2]]}"`;
// Drops come from the host: an unknown case, item or wear shows as no drop.
export function arenaHtml(list: number[], round: number, spin: boolean, ps: Player[], crazy: boolean, me: string) {
  const end = spin && round + 1 === list.length, won = end ? winners(ps, list.length, crazy) : [];
  const col = (p: Player) => {
    const d = spin ? p.drop : null, it = d && CASES[d[0]]?.[2][d[1]], price = d ? dropPrice(d) : 0, before = Number(p.score) - price;
    const tile = (x: Item) => `<span ${glow(x)}>${icon(x[1], 192)}</span>`;
    const reel = it && price ? `<div class="cwin"><div class="cstrip" style="--stop:${STOP}">${Array.from({length: STOP + 3}, (_, i) => tile(i === STOP ? it : CASES[d[0]][2][openCase(d[0])[1]])).join('')}</div>${it[2] > 2 ? `<i class="cflash" ${glow(it)}></i>` : ''}</div>
      <p class="cdrop clate" ${glow(it)}><span>${d[3] ? 'StatTrak™ ' : ''}${esc(it[0])}</span><small>${it[0].includes('|') ? WEAR[d[2]] : 'Vanilla'}</small><b>${eur(price)}</b></p>`
      : `<div class="cwin cidle">${spin ? '' : caseIcon(list[round])}</div><p class="cdrop"></p>`;
    const past = (p.drops ?? []).map((x, n, all) => { const y = CASES[x[0]]?.[2][x[1]]; return y ? `<li ${glow(y)} class="${spin && n === all.length - 1 ? 'clate' : ''}" title="${esc(y[0])}">${icon(y[1], 128)}<small>${eur(dropPrice(x))}</small></li>` : ''; }).reverse();
    return `<section class="ccol${won.includes(p) ? ' cwon' : end ? ' clost' : ''}"><header><span>${esc(p.name)}${p.key === me ? ' <small>you</small>' : ''}</span>
      <strong>${it ? `<i class="cold">${eur(Math.max(0, before))}</i><i class="clate">${eur(Number(p.score))}</i>` : eur(Number(p.score))}</strong></header>${reel}<ul class="cpast">${past.join('')}</ul></section>`;
  };
  return `<div class="arena"><p class="chead"><b>${crazy ? 'Crazy mode: lowest total wins' : 'Highest total wins'}</b><span>Case ${round + 1} of ${list.length} · ${esc(CASES[list[round]]?.[0])}</span></p>${lineupHtml(list, round)}
    ${end ? `<p class="cbanner clate">${won.length > 1 ? 'A tie between ' : ''}${won.map(p => esc(p.name)).join(' and ')}${won.length > 1 ? '' : ' wins the battle'} <small>${eur(ps.reduce((t, p) => t + Number(p.score), 0))} opened in total</small></p>` : ''}
    <div class="ccols">${ps.map(col).join('')}</div></div>`;
}

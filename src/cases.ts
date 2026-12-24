import type { Player, Product } from './price';
import { esc, eur, rnd, shuffle } from './util';

// CS2 case battle: everyone opens the same cases, the highest total value wins (crazy mode: the lowest). Play money only.
// Data from `npm run cases`; prices are EUR by wear, 0 = that wear does not exist.
type Item = [name: string, icon: string, rarity: number, prices: number[], stattrak: number[], range: number[]];
type Case = [name: string, icon: string, items: Item[], price: number];
export type Drop = [c: number, item: number, wear: number, stattrak: boolean, float: number];
let CASES: Case[] = [];
export const loadCases = async () => { if (!CASES.length) CASES = (await import('./data/cases.json')).default as unknown as Case[]; };
export const caseAt = (i: number): Case | undefined => CASES[i];
// The host's picks, with every "random" (-1) turned into a real case.
export const lineup = (picks: number[]) => picks.map(i => i < 0 ? rnd(CASES.length) : i);

const RARITY = [.7992, .1598, .032, .0064, .0026]; // Valve's published odds: blue, purple, pink, red, gold
const COLOR = ['#4b69ff', '#8847ff', '#d32ce6', '#eb4b4b', '#ffd700'];
const WEAR = ['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred'];
// A drop rolls a wear band at these odds, a float inside it, then squeezes that into the skin's own range. Measured on 50,000 skins:
// https://blog.csfloat.com/analysis-of-float-value-and-paint-seed-distribution-in-cs-go
const WEAR_ODDS = [.03, .24, .33, .24, .16], BANDS = [0, .07, .15, .38, .45, 1];
const wearOf = (f: number) => BANDS.slice(1, 5).filter(b => f >= b).length;
const squeeze = (f: number, [min, max]: number[]) => f * (max - min) + min;
// Weighted random index; weight 0 is never picked.
function roll(weights: number[], r = Math.random()) {
  const ok = weights.map((_, i) => i).filter(i => weights[i] > 0);
  let left = r * weights.reduce((a, b) => a + b, 0);
  return ok.find(i => (left -= weights[i]) < 0) ?? ok.at(-1)!;
}
console.assert(roll([0, 1, 1], 0) === 1 && roll([1, 1, 0], .999) === 1 && roll(RARITY, .5) === 0 && roll(RARITY, .9999) === 4, 'case odds');

console.assert(wearOf(0) === 0 && wearOf(.07) === 1 && wearOf(.4499) === 3 && wearOf(1) === 4 && Math.abs(squeeze(.5, [.06, .8]) - .43) < 1e-9, 'case wear');

export function openCase(ci: number): Drop {
  const items = CASES[ci][2], rarity = roll(RARITY), of = items.map((_, i) => i).filter(i => items[i][2] === rarity), item = of[rnd(of.length)];
  const [name, , , normal, st, range] = items[item], stattrak = Math.random() < .1 && st.some(Boolean), prices = stattrak ? st : normal; // 1 in 10 is StatTrak
  const band = roll(WEAR_ODDS), float = squeeze(BANDS[band] + Math.random() * (BANDS[band + 1] - BANDS[band]), range);
  if (!name.includes('|')) return [ci, item, 0, stattrak, float]; // vanilla knives have one price
  // A wear nobody sells has no price: use the nearest one that has.
  const wear = [0, 1, 2, 3, 4].filter(w => prices[w]).sort((a, b) => Math.abs(a - wearOf(float)) - Math.abs(b - wearOf(float)))[0];
  return [ci, item, wear, stattrak, float];
}
export const dropPrice = ([c, i, w, st]: Drop) => CASES[c]?.[2][i]?.[st ? 4 : 3][w] ?? 0;
export interface Rules { crazy: boolean; teams: boolean; fast: boolean }
const teamTotal = (ps: Player[], team?: number) => ps.filter(p => p.team === team).reduce((t, p) => t + Number(p.score), 0);
// Highest total wins, lowest in crazy mode, per team in a team battle; someone who joined halfway has too few drops to win.
export function winners(ps: Player[], cases: number, {crazy, teams}: Pick<Rules, 'crazy' | 'teams'>) {
  const full = ps.filter(p => p.drops?.length === cases), total = (p: Player) => Math.round((teams ? teamTotal(full, p.team) : p.score) * 100);
  const best = (crazy ? Math.min : Math.max)(...full.map(total));
  return full.filter(p => total(p) === best);
}
const P = (score: number, n: number, team?: number) => ({name: '', score, team, drops: Array(n)} as Player);
const won = (crazy: boolean, teams = false) => winners([P(5, 2, 0), P(9, 2, 1), P(6, 2, 0), P(1, 1, 1)], 2, {crazy, teams}).map(p => p.score).join();
console.assert(won(false) === '9' && won(true) === '5' && won(false, true) === '5,6' && won(true, true) === '9', 'case winners');

// Every skin and wear on sale once, for Skin price duel and the Upgrader. Same order for every player, so an index is enough to send.
export interface Skin { name: string; icon: string; price: number; color: string }
let SKINS: Skin[] = [];
export function skins() {
  if (!SKINS.length) SKINS = [...new Map(CASES.flatMap(c => c[2]).map(i => [i[0], i])).values()].flatMap(([name, icon, rarity, prices]) => prices.flatMap((price, w) =>
    price ? [{name: name.includes('|') ? `${name} (${WEAR[w]})` : name, icon, price, color: COLOR[rarity]}] : []));
  return SKINS;
}
// Every gun skin once with its picture, for the "Which skin is this?" quiz. No knives or gloves: their finishes look too alike.
export const gunSkins = () => [...new Map(CASES.flatMap(c => c[2]).filter(i => i[2] < 4).map(i => [i[0], i])).values()].map(([name, icon, rarity]) => {
  const [gun, skin] = name.split(' | ');
  return {gun, skin, rarity, pic: iconUrl(icon, 360)};
});
// Skin price duel: pairs of different skins 10 to 40% apart, no pennies.
export function skinPairs(n: number): Product[] {
  const all = skins().map((s, i): Product => [i, s.name, s.price, '', '']).filter(p => p[2] >= 1), base = (p: Product) => p[1].split(' (')[0];
  return shuffle(all).slice(0, n).flatMap(a => {
    const near = all.filter(p => { const r = Math.max(p[2], a[2]) / Math.min(p[2], a[2]); return r > 1.1 && r < 1.4 && base(p) !== base(a); });
    return shuffle([a, near[rnd(near.length)] ?? all.find(p => p[2] !== a[2])!]);
  });
}

const iconUrl = (id: string, w: number) => `https://community.steamstatic.com/economy/image/${id}/${w}x${w}f`;
const icon = (id: string, w: number) => `<img src="${esc(iconUrl(id, w))}" alt="" onerror="this.remove()">`;
export { icon as iconHtml, iconUrl };
const short = (name: string) => name.replace(/^Operation | Weapon(?= Case)/g, '').replace(/ Case$/, '');
export const preload = (i?: number) => CASES[i ?? -1]?.[2].forEach(it => { new Image().src = iconUrl(it[1], 192); }); // ready before the reel spins

const caseIcon = (i: number) => CASES[i] ? icon(CASES[i][1], 128) : '<span class="cq">?</span>';
const cost = (list: number[]) => list.reduce((t, i) => t + (CASES[i]?.[3] ?? 0), 0);
export const lineupHtml = (list: number[], now = -1) => `<ol class="cline">${list.map((i, n) => `<li class="${n === now ? 'now' : n < now ? 'done' : ''}">${caseIcon(i)}</li>`).join('')}</ol>`;
// Lobby: tap a case to add it, tap it in the lineup to take it out.
export const pickedHtml = (picks: number[], isHost: boolean) => `<div class="arena cpicked"><p class="chead"><b>${picks.length} ${picks.length === 1 ? 'case' : 'cases'}</b><span>${eur(cost(picks))}${picks.some(i => i < 0) ? ' + random' : ''} each, without keys</span></p>
  ${isHost ? `<ol class="cline">${picks.map((i, n) => `<li><button data-drop="${n}" aria-label="Remove ${esc(CASES[i]?.[0] ?? 'random case')}">${caseIcon(i)}</button></li>`).join('')}</ol>` : lineupHtml(picks)}</div>`;
export const shopHtml = (full: boolean) => `<h3 class="group">Add cases</h3><div class="cshop">${[-1, ...CASES.keys()].map(i =>
  `<button data-add="${i}"${full ? ' disabled' : ''}>${caseIcon(i)}<b>${esc(CASES[i] ? short(CASES[i][0]) : 'Random')}</b><small>${CASES[i] ? eur(CASES[i][3]) : 'Any case'}</small></button>`).join('')}</div>`;

const STOP = 24; // the reel stops on this tile
const glow = (it: Item) => `style="--rare:${COLOR[it[2]]}"`;
// Drops come from the host: an unknown case, item or wear shows as no drop.
export function arenaHtml(list: number[], round: number, spin: boolean, ps: Player[], rules: Rules, me: string) {
  const end = spin && round + 1 === list.length, won = end ? winners(ps, list.length, rules) : [];
  const best = end ? ps.flatMap(p => (p.drops ?? []).map(d => ({p, d}))).sort((a, b) => dropPrice(b.d) - dropPrice(a.d))[0] : undefined;
  const winner = rules.teams ? `Team ${'AB'[Number(won[0]?.team)]} wins the battle` : `${won.map(p => esc(p.name)).join(' and ')} ${won.length > 1 ? 'tie' : 'wins the battle'}`;
  const col = (p: Player) => {
    const d = spin ? p.drop : null, it = d && CASES[d[0]]?.[2][d[1]], price = d ? dropPrice(d) : 0, before = Number(p.score) - price;
    const tile = (x: Item) => `<span ${glow(x)}>${icon(x[1], 192)}</span>`;
    const reel = it && price ? `<div class="cwin"><div class="cstrip" style="--stop:${STOP}">${Array.from({length: STOP + 3}, (_, i) => tile(i === STOP ? it : CASES[d[0]][2][openCase(d[0])[1]])).join('')}</div>${it[2] > 2 ? `<i class="cflash" ${glow(it)}></i>` : ''}</div>
      <p class="cdrop clate" ${glow(it)}><span>${d[3] ? 'StatTrak™ ' : ''}${esc(it[0])}</span><small>${it[0].includes('|') ? `${WEAR[d[2]]} · ${Number(d[4]).toFixed(4)}` : 'Vanilla'}</small><b>${eur(price)}</b></p>`
      : `<div class="cwin cidle">${spin ? '' : caseIcon(list[round])}</div><p class="cdrop"></p>`;
    const past = (p.drops ?? []).map((x, n, all) => { const y = CASES[x[0]]?.[2][x[1]]; return y ? `<li ${glow(y)} class="${spin && n === all.length - 1 ? 'clate' : ''}" title="${esc(y[0])}">${icon(y[1], 128)}<small>${eur(dropPrice(x))}</small></li>` : ''; }).reverse();
    return `<section class="ccol${rules.teams ? ` cteam${Number(p.team)}` : ''}${won.includes(p) ? ' cwon' : end ? ' clost' : ''}"><header><span>${rules.teams ? `<small>${'AB'[Number(p.team)] ?? ''}</small> ` : ''}${esc(p.name)}${p.key === me ? ' <small>you</small>' : ''}</span>
      <strong>${it ? `<i class="cold">${eur(Math.max(0, before))}</i><i class="clate">${eur(Number(p.score))}</i>` : eur(Number(p.score))}</strong></header>${reel}<ul class="cpast">${past.join('')}</ul></section>`;
  };
  return `<div class="arena"><p class="chead"><b>${rules.crazy ? 'Crazy mode: lowest' : 'Highest'} ${rules.teams ? 'team ' : ''}total wins</b><span>Case ${round + 1} of ${list.length} · ${esc(CASES[list[round]]?.[0])}</span></p>${lineupHtml(list, round)}
    ${end ? `<p class="cbanner clate">${rules.teams && won.some(p => p.team !== won[0].team) ? 'The teams tie' : winner} <small>${rules.teams ? `Team A ${eur(teamTotal(ps, 0))} · Team B ${eur(teamTotal(ps, 1))}` : `${eur(ps.reduce((t, p) => t + Number(p.score), 0))} opened in total`}${best ? ` · best drop: ${esc(CASES[best.d[0]]?.[2][best.d[1]]?.[0])}, ${eur(dropPrice(best.d))} (${esc(best.p.name)})` : ''}</small></p>` : ''}
    <div class="ccols">${ps.map(col).join('')}</div></div>`;
}

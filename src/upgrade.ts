import { iconHtml, skins, type Skin } from './cases';
import { board, esc, eur, type Player } from './price';
import { rnd } from './util';

// Upgrader: everyone starts with the same cheap skin. Risk it for a dearer one at fair odds (its value / the target's value) or keep it;
// a lost upgrade puts you back on the starter. Skins are indexes into skins(). Play money only.
const near = (price: number, count = 8) => skins().map((s, i) => [Math.abs(s.price - price), i]).sort((a, b) => a[0] - b[0]).slice(0, count).map(x => x[1]);
export const starter = () => { const l = near(5); return l[rnd(l.length)]; };
const STEPS = [1.5, 3, 10];
// One target per step; none above the dearest skins.
export const offersFor = (skin: number) => STEPS.flatMap((step, i) => {
  const cost = skins()[skin].price, ok = near(cost * step).filter(j => skins()[j].price > cost * (i ? STEPS[i - 1] : 1.1) && skins()[j].price < cost * step * 1.5);
  return ok.length ? [ok[rnd(ok.length)]] : [];
});
export const chance = (from: Skin, to: Skin) => from.price / to.price;
// Settles one player's pick: no valid target = keep.
export function settle(p: Player, start: number, luck = Math.random()) {
  const list = skins(), to = p.offers?.[p.pick ?? -1];
  Object.assign(p, {from: p.skin, to: to ?? null, roll: luck});
  if (to !== undefined) p.skin = luck < chance(list[p.skin!], list[to]) ? to : start;
  p.score = list[p.skin!].price;
}

const card = (s: Skin, extra = '') => `<span class="uskin" style="--rare:${s.color}">${iconHtml(s.icon, 192)}<b>${esc(s.name)}</b>${extra}</span>`;
const pct = (x: number) => (x * 100).toFixed(x < .1 ? 1 : 0) + '%';
const frame = (round: number, of: number, body: string) => `<div class="arena"><p class="chead"><b>Most valuable skin wins</b><span>Round ${round} of ${of}</span></p>${body}</div>`;
export function upgradeAsk(round: number, of: number, me: Player | undefined, picked: number) {
  const list = skins(), mine = list[Number(me?.skin)];
  if (!mine) return '<p class="hint">You join in the next round.</p>';
  const button = (i: number, body: string) => `<button class="ans uoffer${picked === i ? ' sel' : ''}" data-i="${i}"${me!.done ? ' disabled' : ''}>${body}</button>`;
  return frame(round, of, `<div class="umine">${card(mine, `<em>Your skin · ${eur(mine.price)}</em>`)}</div>
    <div class="uoffers">${(me!.offers ?? []).map((j, i) => list[j] ? button(i, card(list[j], `<em>${eur(list[j].price)}</em><strong>${pct(chance(mine, list[j]))} chance</strong>`)) : '').join('')}${button(3, `<span class="uskin"><b>Keep it</b><em>No risk this round</em></span>`)}</div>
    <p class="hint">${me!.done ? 'Locked in. Waiting for the others…' : 'Lose an upgrade and you are back to the starter skin.'}</p>`);
}
export function upgradeReveal(round: number, of: number, ps: Player[], me: string) {
  const list = skins();
  return frame(round, of, `<div class="ccols">${ps.map(p => {
    const from = list[Number(p.from)], to = typeof p.to === 'number' ? list[p.to] : undefined, now = list[Number(p.skin)];
    if (!from || !now) return '';
    const odds = to ? chance(from, to) : 0, won = to && p.skin === p.to;
    return `<section class="ccol"><header><span>${esc(p.name)}${p.key === me ? ' <small>you</small>' : ''}</span><strong><i class="cold">${eur(from.price)}</i><i class="clate">${eur(now.price)}</i></strong></header>
      ${to ? `<p class="utry">${esc(from.name)} to <b>${esc(to.name)}</b> · ${pct(odds)}</p><div class="ubar"><i style="width:${odds * 100}%"></i><u style="left:${Math.min(1, Math.max(0, Number(p.roll))) * 100}%"></u></div>
        <p class="clate ures${won ? ' ok' : ''}">${won ? 'Upgraded!' : 'Lost. Back to the starter.'}</p>` : `<p class="utry">Kept ${esc(from.name)}</p>`}
      <div class="clate">${card(now)}</div></section>`;
  }).join('')}</div>`) + `<div class="clate">${round === of ? '<h3 class="group">Final values</h3>' : ''}${board(ps, round === of, eur)}</div>`;
}

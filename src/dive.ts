import { match, norm, type Prompt } from './rare';
import { board, type Player } from './price';
import { $, esc, rnd, shuffle } from './util';

// Syväsukellus: one answer per prompt, the rarer it is the deeper you dive. In Finnish. Lists from `npm run dive`.
// Skipped: a daily challenge and live judging of answers that are not on the list.
interface DivePrompt extends Prompt { depth: number[] }
export interface Dive { p: number; show?: number[] } // show = a few bottom answers for the reveal
let LIST: DivePrompt[] = [];
export async function loadDive() {
  if (LIST.length) return;
  const raw = (await import('./data/dive.json')).default as unknown as [string, [string, number, ...string[]][]][];
  LIST = raw.map(([text, answers]) => {
    const last = answers.map(a => /^Nimeä .*presidentti$/.test(text) ? norm(a[0].split(' ').at(-1)!) : ''); // a surname alone is enough when only one has it
    return {text, depth: answers.map(a => a[1]), answers: answers.map(([name, , ...alt], i) => ({name, rare: false,
      keys: [name, ...alt].map(norm).concat(last[i] && last.filter(l => l === last[i]).length === 1 ? last[i] : []).filter(Boolean)}))};
  });
}
export const diveReady = () => LIST.length > 0;
const METRES = [100, 250, 500, 750, 1000], ZONE = ['Pinta', 'Matalikko', 'Syvänne', 'Pimeä syvyys', 'Merenpohja'], FISH = ['🐟', '🐠', '🐙', '🦑', '🦐'];
export const diveMatch = (p: number, text: string) => LIST[p] ? match(LIST[p], text) : -1;
export const diveName = (p: number, i: number) => LIST[p]?.answers[i]?.name ?? '';
export function nextDive(used: Set<string>): Dive {
  let free = LIST.map((_, i) => i).filter(i => !used.has('d' + i));
  if (!free.length) { used.clear(); free = [...LIST.keys()]; }
  const p = free[rnd(free.length)];
  used.add('d' + p);
  return {p};
}
export function settleDive(ps: Player[], dive: Dive) {
  const {depth} = LIST[dive.p];
  for (const p of ps) { p.pts = METRES[depth[p.pick ?? -1]] ?? 0; p.score += p.pts; }
  const top = Math.max(...ps.map(p => p.pts!));
  ps.forEach(p => { p.best = top > 0 && p.pts === top; });
  dive.show = shuffle(depth.map((_, i) => i).filter(i => depth[i] === 4)).slice(0, 5);
}

const m = (n: number) => n.toLocaleString('fi') + ' m';
const SUB = (hue: number) => `<svg viewBox="0 0 64 44" aria-hidden="true"><path d="M30 14V5h9" fill="none" stroke="#dfe9f5" stroke-width="4"/><rect x="22" y="11" width="18" height="10" rx="4" fill="hsl(${hue} 75% 45%)"/><rect x="8" y="17" width="48" height="22" rx="11" fill="hsl(${hue} 80% 55%)"/><path d="M8 28 1 20v16z" fill="hsl(${hue} 75% 40%)"/><circle cx="43" cy="28" r="6" fill="#bfeaff" stroke="#fff" stroke-width="2"/><circle cx="26" cy="28" r="4" fill="#bfeaff" stroke="#fff" stroke-width="2"/></svg>`;
// The water shown reaches a little below the deepest player and gets darker the deeper that is.
function sea(ps: Player[], rounds: number, me: string) {
  const floor = Math.max(1500, Math.max(...ps.map(p => Number(p.score))) * 1.2), at = (n: number) => 6 + Math.max(0, n) / floor * 76, step = floor > 4000 ? 1000 : 500;
  return `<div class="sea" style="--deep:${Math.max(100, rounds * 1000 / floor * 100)}%">${Array.from({length: Math.floor(floor / step)}, (_, i) => `<span class="smark" style="top:${at((i + 1) * step)}%">${m((i + 1) * step)}</span>`).join('')}
    ${['🐟', '🐠', '🐡', '🐙', '🦑', '🦐'].map((f, i) => `<span class="sfish" aria-hidden="true" style="top:${14 + i * 14}%;animation-duration:${19 + i * 7}s;animation-delay:-${i * 9}s">${f}</span>`).join('')}
    ${ps.map((p, i) => `<div class="sub${p.key === me ? ' me' : ''}" style="left:${(i + .5) / ps.length * 100}%;top:${at(Number(p.score))}%;--from:${at(Number(p.score) - Number(p.pts ?? 0))}%">${SUB(i * 47 + 45)}<b>${esc(p.name)}</b><small>${m(Number(p.score))}</small></div>`).join('')}</div>`;
}
const top = (dive: Dive, round: number, of: number, done: number) => `<div class="prog"><i style="width:${done / of * 100}%"></i></div><p class="qlabel">Sukellus ${round}/${of}</p><h2 class="q">${esc(LIST[dive.p]?.text)}</h2>`;
export const diveAsk = (dive: Dive, round: number, of: number, ps: Player[], me: string, mine: number | undefined, done?: boolean) => top(dive, round, of, round - 1)
  + (done ? `<p class="dlocked">${esc(diveName(dive.p, mine ?? -1))}</p><p class="hint">Vastaus lukittu. Odotetaan muita…</p>`
    : '<form id="dform" class="row"><input class="pin" id="dword" autocomplete="off" placeholder="Kirjoita vastaus" aria-label="Vastaus"><button class="big">Sukella</button></form><p class="hint" id="dmsg" aria-live="polite">Vain yksi vastaus. Mitä harvinaisempi, sitä syvemmälle.</p>') + sea(ps, of, me);
export const diveReveal = (dive: Dive, round: number, of: number, ps: Player[], me: string) => {
  const d = LIST[dive.p]?.depth ?? [];
  return top(dive, round, of, round) + sea(ps, of, me) + `<ol class="presults">${[...ps].sort((a, b) => Number(b.pts) - Number(a.pts)).map(p => {
    const z = d[p.pick ?? -1];
    return `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}</span><span>${z === undefined ? 'Ei vastausta' : `${esc(diveName(dive.p, p.pick!))} <small>${FISH[z]} ${ZONE[z]}</small>`}</span><b>+${m(Number(p.pts))}</b></li>`;
  }).join('')}</ol><h3 class="group">Merenpohjalta olisi löytynyt</h3><div class="chips">${(dive.show ?? []).map(i => `<span class="rchip gem">${esc(diveName(dive.p, i))}</span>`).join('')}</div>
  ${round === of ? '<h3 class="group">Lopputulos</h3>' : ''}${board(ps, round === of, m)}`;
};

// The lobby is shared with the English games: while this one is on, its texts are swapped for Finnish ones.
const FI: Record<string, string> = {
  'Loading…': 'Ladataan…', 'Your name': 'Nimesi', 'New game': 'Uusi peli', 'Play alone or send the code to friends.': 'Pelaa yksin tai lähetä koodi kavereille.', 'Create lobby': 'Luo huone', 'Have a code?': 'Onko sinulla koodi?',
  'Type the 5-letter code from the host.': 'Kirjoita isännän viisimerkkinen koodi.', Join: 'Liity', 'Creating lobby…': 'Luodaan huonetta…', 'Invite code': 'Kutsukoodi', 'Copy invite link': 'Kopioi kutsulinkki', 'Link copied': 'Linkki kopioitu',
  Game: 'Peli', Rounds: 'Kierroksia', Timer: 'Aika', 'Start game': 'Aloita peli', Leave: 'Poistu', 'Reveal now': 'Näytä vastaukset', 'Next round →': 'Seuraava sukellus →', 'Play again': 'Pelaa uudelleen', 'Change game': 'Vaihda peliä',
  'Waiting for the host…': 'Odotetaan isäntää…', host: 'isäntä', you: 'sinä', 'Thinking…': 'Miettii…', 'Locked in': 'Lukittu', Code: 'Koodi', 'left the page': 'poistui sivulta', Player: 'Pelaaja',
  'Switching to another tab or app during a question shows up as “left the page”.': 'Jos vaihdat välilehteä tai sovellusta kesken kysymyksen, muut näkevät sen.',
  'The host closed the lobby.': 'Isäntä sulki huoneen.', 'That lobby is full (8 players).': 'Huone on täynnä (8 pelaajaa).', 'Could not load the game. Check your connection and try again.': 'Pelin lataus epäonnistui. Tarkista yhteys ja yritä uudelleen.',
};
const RULES: [RegExp, string][] = [[/^(\d+) playing$/, '$1 pelaajaa'], [/^Winner: /, 'Voittaja: '], [/^A tie between (.*) and /, 'Tasapeli: $1 ja '], [/ · players, up to 8$/, ' · enintään 8 pelaajaa'], [/^Joining (.*)$/, 'Liitytään: $1'],
  [/^(\d+) rounds, (\d+) seconds each\. Waiting for the host to start…$/, '$1 kierrosta, $2 sekuntia kukin. Odotetaan, että isäntä aloittaa…'], [/^No lobby with code (.*)\.$/, 'Huonetta $1 ei löydy.'], [/^Connection problem/, 'Yhteysongelma'], [/^left the page (\d+)×$/, 'poistui sivulta $1×']];
const translate = (t: string) => FI[t] ?? RULES.reduce((s, [a, b]) => s.replace(a, b), t);
console.assert(translate('3 playing') === '3 pelaajaa' && translate('Leave') === 'Poistu', 'dive texts');
export function inFinnish(on: () => boolean) {
  const root = $('price');
  new MutationObserver(() => {
    root.lang = on() ? 'fi' : '';
    if (!root.classList.contains('on')) return;
    $('mode').textContent = on() ? 'Koti' : 'Home';
    if (!on()) return;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode, t = n.nodeValue!.trim(); if (t && translate(t) !== t) n.nodeValue = n.nodeValue!.replace(t, () => translate(t)); }
    root.querySelectorAll<HTMLInputElement>('input[placeholder=Player]').forEach(i => { i.placeholder = 'Pelaaja'; });
  }).observe(root, {childList: true, subtree: true});
}

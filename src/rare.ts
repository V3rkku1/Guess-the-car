import { SERIES } from './data/series';
import { BRANDS, curatedBrands, curatedNames } from './questions';

// Rare finds: name as many answers to a prompt as you can; well-known answers score 10, rare ones 30.
// "Rare" = from the big imported car list rather than the hand-picked one, or a champion from before the modern era.
export interface Answer { name: string; rare: boolean; keys: string[] }
export interface Prompt { text: string; answers: Answer[] }

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

function make(text: string, all: {name: string; rare: boolean; extra?: string[]}[], words = false): Prompt {
  const list = all.filter((a, i) => all.findIndex(b => norm(b.name) === norm(a.name)) === i); // "Prius+" types the same as "Prius"
  // Brands and people: the last word alone counts when no other answer shares it ("Senna", "Benz").
  const last = (n: string) => words && /[\s-]/.test(n) ? norm(n.split(/[\s-]/).at(-1)!) : '';
  const lasts = list.map(a => last(a.name));
  return {text, answers: list.map((a, i) => ({name: a.name, rare: a.rare,
    keys: [norm(a.name), ...(a.extra ?? []).map(norm), ...(lasts[i] && lasts.filter(l => l === lasts[i]).length === 1 && !list.some(b => norm(b.name) === lasts[i]) ? [lasts[i]] : [])].filter(Boolean)}))};
}

const a = (w: string) => (/^[AEIOU]/.test(w) ? 'an ' : 'a ') + w, the = (c: string) => /^(USA|United)/.test(c) ? 'the ' + c : c;
export const PROMPTS: Prompt[] = [
  ...[...new Set(BRANDS.map(b => b.country))].map(c => BRANDS.filter(b => b.country === c)).filter(bs => bs.length >= 8)
    .map(bs => make(`Name a car brand from ${the(bs[0].country)}`, bs.map(b => ({name: b.brand, rare: !curatedBrands.has(b.brand)})), true)),
  ...BRANDS.filter(b => b.models.length >= 12).map(b => make(`Name ${a(b.brand)} model`,
    b.models.map(m => ({name: m, rare: !curatedNames.has(m.toLowerCase()), extra: [`${b.brand} ${m}`]})))),
  ...Object.entries(SERIES).map(([k, s]) => make(`Name ${a(k)} world champion`, [...new Set(s.list.map(c => c.name))]
    .map(name => ({name, rare: Math.max(...s.list.filter(c => c.name === name).map(c => c.y)) < s.era[0]})), true)),
];

const near = (a: string, b: string) => { // at most one typo (swap, extra, missing or wrong letter)
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const r = (x: string, y: string) => x.slice(i + 1) === y.slice(i + 1) || x.slice(i + 1) === y.slice(i) || x.slice(i) === y.slice(i + 1)
    || (x[i] === y[i + 1] && x[i + 1] === y[i] && x.slice(i + 2) === y.slice(i + 2));
  return i === a.length && i === b.length || r(a, b);
};
// Index of the answer a typed guess means, or -1. Typos are forgiven from 5 letters up.
export function match(p: Prompt, guess: string): number {
  const g = norm(guess);
  if (!g) return -1;
  const exact = p.answers.findIndex(a => a.keys.includes(g));
  return exact >= 0 || g.length < 5 ? exact : p.answers.findIndex(a => a.keys.some(k => k.length >= 5 && near(k, g)));
}
console.assert(near('hamilton', 'hamliton') && near('senna', 'sena') && !near('golf', 'polo') && norm('Räikkönen') === 'raikkonen', 'rare match');

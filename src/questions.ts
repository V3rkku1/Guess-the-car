import { CATS } from './data/cars';
import { gunSkins, loadCases } from './cases';
import { CAPITALS } from './data/capitals';
import { TWINS, regionsOf } from './data/flags';
import { CHARACTERS, VIDEO_GAMES } from './data/gaming';
import { IMPORTED } from './data/imported';
import { MILITARY } from './data/military';
import { PICTURES } from './data/pictures';
import { SERIES } from './data/series';
import { unpack } from './photoRules';
import { photo } from './photos';
import SHOWS from './data/shows.json';
import { rnd, shuffle } from './util';

export interface Question {
  q: string;
  a: string;
  opts: string[];
  pic?: string; // Wikipedia title whose photo IS the question
  img?: string; // Wikipedia title for an optional illustration
  why?: string; // shown after the answer (odd one out)
}
export interface Brand { brand: string; country: string; cat: string; models: string[] }
export type Difficulty = 1 | 2 | 3;

const CURATED: Brand[] = Object.entries(CATS).flatMap(([cat, c]) => (c.brands ?? []).map(s => {
  const i = s.indexOf(':'), [brand, country = c.country!] = s.slice(0, i).split('/');
  return {brand, country, cat, models: s.slice(i + 1).split(',')};
}));

// The imported list adds models to known brands and adds new brands. An imported name never knocks out a
// hand-picked one: it is skipped if any curated model has that name, or if it names another brand
// ("Maybach S-class" under Mercedes-Benz would make the brand question ambiguous).
export const curatedBrands = new Set(CURATED.map(b => b.brand)); // before the imported list adds brands below
export const curatedNames = new Set(CURATED.flatMap(b => b.models.map(m => m.toLowerCase())));
// One car, one name: "RS 6" and "RS6", "CRX" and "CR-X" are the same; the first spelling (hand-picked) stays.
const spelling = (m: string) => m.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\s-]/g, '');
const curatedSpellings = new Set([...curatedNames].map(spelling));
const allBrands = [...new Set([...CURATED.map(b => b.brand), ...Object.keys(IMPORTED)])];
const brandWords = new RegExp(`\\b(${allBrands.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');
const namesOtherBrand = (m: string, own: string) => [...m.matchAll(brandWords)].some(x => x[0].toLowerCase() !== own.toLowerCase());
const RAW_BRANDS = CURATED;
for (const [brand, x] of Object.entries(IMPORTED)) {
  const extra = x.models.split(',').filter(m => !curatedSpellings.has(spelling(m)) && !namesOtherBrand(m, brand));
  const known = RAW_BRANDS.find(b => b.brand === brand);
  if (known) known.models.push(...extra);
  else if (x.cat) RAW_BRANDS.push({brand, cat: x.cat, country: x.country ?? CATS[x.cat].country!, models: extra});
}
RAW_BRANDS.forEach(b => { b.models = b.models.filter((m, i, all) => all.findIndex(x => spelling(x) === spelling(m)) === i); });
// Drop model names used by 2+ brands so every question has exactly one right answer.
const seen = new Map<string, number>();
RAW_BRANDS.forEach(b => b.models.forEach(m => seen.set(m.toLowerCase(), (seen.get(m.toLowerCase()) ?? 0) + 1)));
export const BRANDS: Brand[] = RAW_BRANDS.map(b => ({...b, models: b.models.filter(m => seen.get(m.toLowerCase()) === 1)}))
  .filter(b => b.models.length);
const COUNTRIES = [...new Set(BRANDS.map(b => b.country))];

// "Brand" = all its models, "Brand:a,b" = only those, "Brand:-a,b" = all except those.
function pickBrand(p: string): Brand {
  const [name, list] = p.split(':'), b = BRANDS.find(x => x.brand === name);
  if (!b) throw new Error(`Unknown brand in pick: ${name}`);
  if (!list) return b;
  const except = list[0] === '-', ms = (except ? list.slice(1) : list).split(',');
  ms.forEach(m => { if (!b.models.includes(m)) throw new Error(`Unknown model in pick: ${name} ${m}`); });
  return {...b, models: b.models.filter(m => ms.includes(m) !== except)};
}
export const brandsOf = (cat: string): Brand[] =>
  cat === 'All' ? BRANDS : CATS[cat].pick ? CATS[cat].pick!.map(pickBrand) : BRANDS.filter(b => b.cat === cat);

const a = (brand: string) => (/^[AEIO]/.test(brand) ? 'an ' : 'a ') + brand;
const trivia = (s: string): Question => { const [q, ...opts] = s.split('|'); return {q, a: opts[0], opts}; };
const triviaOf = (cats: string[], d: Difficulty) => cats.flatMap(c => (CATS[c][`t${d}`] ?? []).map(trivia));
// Rank insignia pictures (M/05 chest patches, collar tabs) from Wikipedia; distractors from the same group.
const insigniaOf = (cat: string, d: Difficulty): Question[] => {
  const g = (CATS[cat].insignia?.[d - 1] ?? []).map(x => x.split('=')), ranks = [...new Set(g.map(([r]) => r))];
  return g.map(([r, file = `${r} M05.svg`]) => ({q: 'Mikä sotilasarvo tämä on?', a: r, opts: [r, ...shuffle(ranks.filter(x => x !== r)).slice(0, 3)],
    pic: `https://en.wikipedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=300`}));
};
const triviaOnly = (cat: string) => cat !== 'All' && !CATS[cat].brands && !CATS[cat].pick && !CATS[cat].series && CATS[cat].shows === undefined && CATS[cat].odd === undefined && !CATS[cat].gaming && CATS[cat].flags === undefined && CATS[cat].capitals === undefined && !CATS[cat].pics && !CATS[cat].make;

// TV shows, most popular first: [name, premiere year, "Genre/Genre", ...frame paths on TVmaze's image host].
type Show = [string, number, string, ...string[]];
const FRAME = 'https://static.tvmaze.com/uploads/images/original_untouched/';
const showsOf = (cat: string) => { const g = CATS[cat].shows!.split('|').filter(Boolean); return (SHOWS as Show[]).filter((s, i, all) => (!g.length || s[2].split('/').some(x => g.includes(x))) && all.findIndex(x => x[0] === s[0]) === i); };
// TVmaze's popularity order is rough, so: easy = the more popular half, medium = all, hard = the other half.
// Wrong options share a genre when they can.
function showPool(cat: string, d: Difficulty): Question[] {
  const list = showsOf(cat), half = Math.ceil(list.length / 2);
  return (d === 1 ? list.slice(0, half) : d === 3 ? list.slice(half) : list).map(s => {
    const others = list.filter(x => x[0] !== s[0]), same = others.filter(x => x[2].split('/')[0] === s[2].split('/')[0]);
    const wrong = [...new Set([...shuffle(same), ...shuffle(others)].map(x => x[0]))].slice(0, 3), frames = s.slice(3) as string[];
    return {q: 'Which TV show is this frame from?', a: s[0], opts: [s[0], ...wrong], pic: FRAME + frames[rnd(frames.length)]};
  });
}

export const title = (cat: string) => cat === 'All' ? 'All cars' : CATS[cat].title ?? cat + ' cars';
export const subtitle = (cat: string) => {
  if (CATS[cat]?.shows !== undefined) return `${showsOf(cat).length} shows`;
  if (CATS[cat]?.odd !== undefined) return 'Generated, never the same twice';
  if (CATS[cat]?.flags !== undefined) return `${regionsOf(CATS[cat].flags!).flat(2).length} flags`;
  if (CATS[cat]?.capitals !== undefined) return `${capitalRegions(cat).flat(2).length} capitals`;
  if (CATS[cat]?.pics) return `${picturesOf(cat).flat().length} ${cat in MILITARY ? 'kuvaa' : 'pictures'}`;
  if (CATS[cat]?.make) return `${makeOf(cat).flat().length} models and generations`;
  const gaming = CATS[cat]?.gaming;
  if (gaming) return {games: `${VIDEO_GAMES.flat().length} games`, characters: `${CHARACTERS.flat().length} characters`, skins: 'Name the skin from its picture'}[gaming] ?? 'Everything mixed';
  const key = CATS[cat]?.series;
  if (key) { const l = SERIES[key].list; return `${new Set(l.map(c => c.name)).size} world champions · ${l[0].y}–${l.at(-1)!.y}`; }
  if (triviaOnly(cat)) return `${([1, 2, 3] as const).reduce((n, d) => n + (CATS[cat][`t${d}`]?.length ?? 0) + (CATS[cat].insignia?.[d - 1]?.length ?? 0), 0)} questions`;
  const bs = brandsOf(cat), models = bs.reduce((n, b) => n + b.models.length, 0);
  return `${bs.length} brands · ${models} models${cat === 'All' ? ', mixed' : ''}`;
};

// Generated champion questions; recent seasons are easy, the oldest hard.
function champPool(cat: string, d: Difficulty): Question[] {
  const {list, nat, wiki = {}, era: [easy, mid], team, champ} = SERIES[CATS[cat].series!];
  const era = (y: number) => y >= easy ? 1 : y >= mid ? 2 : 3;
  const harder = (y: number) => Math.min(3, era(y) + 1);
  const names = [...new Set(list.map(c => c.name))], teams = [...new Set(list.map(c => c.team))], countries = [...new Set(Object.values(nat))];
  const near = (y: number, not: string) => { // distractors: champions from around the same era first
    const n = shuffle([...new Set(list.filter(c => Math.abs(c.y - y) <= 12).map(c => c.name))].filter(x => x !== not));
    return [...n, ...shuffle(names.filter(x => x !== not && !n.includes(x)))].slice(0, 3);
  };
  const qs: Question[] = [];
  for (const c of list) {
    if (era(c.y) === d) qs.push({q: `Who won the ${c.y} ${champ(c.y)}?`, a: c.name, opts: [c.name, ...near(c.y, c.name)]});
    if (harder(c.y) === d) qs.push({q: `With which ${team} did ${c.name} win the ${c.y} title?`, a: c.team, opts: [c.team, ...shuffle(teams.filter(t => t !== c.team)).slice(0, 3)]});
  }
  for (const name of names) {
    const years = list.filter(c => c.name === name).map(c => c.y), y = years[0], w = wiki[name] ?? name, n = years.length;
    if (era(y) === d) qs.push({q: 'Who is this?', a: name, opts: [name, ...near(y, name)], pic: w});
    if (harder(y) !== d) continue;
    const wrong = shuffle([...Array(17)].map((_, i) => y - 8 + i).filter(x => x >= list[0].y && x <= list.at(-1)!.y && !years.includes(x))).slice(0, 3);
    qs.push({q: n > 1 ? `In which year did ${name} win their first title?` : `In which year did ${name} become World Champion?`, a: String(y), opts: [y, ...wrong].map(String), img: w});
    if (n > 1) qs.push({q: `How many world titles did ${name} win?`, a: String(n), opts: [n, ...shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(x => x !== n)).slice(0, 3)].map(String), img: w});
    qs.push({q: `Which country is ${name} from?`, a: nat[name], opts: [nat[name], ...shuffle(countries.filter(x => x !== nat[name])).slice(0, 3)], img: w});
  }
  return d === 1 ? qs : [...qs, ...triviaOf([cat], d)];
}

export function questionPool(cat: string, d: Difficulty): Question[] {
  if (CATS[cat]?.shows !== undefined) return showPool(cat, d);
  if (CATS[cat]?.odd !== undefined) return oddPool(CATS[cat].odd!, d);
  if (CATS[cat]?.flags !== undefined) return flagPool(CATS[cat].flags!, d);
  if (CATS[cat]?.capitals !== undefined) return capitalPool(cat, d);
  if (CATS[cat]?.pics) return picturePool(cat, d);
  if (CATS[cat]?.make) return makePool(cat, d);
  if (CATS[cat]?.gaming) return gamingPool(CATS[cat].gaming!, d);
  if (CATS[cat]?.series) return champPool(cat, d);
  if (triviaOnly(cat)) return [...triviaOf([cat], d), ...insigniaOf(cat, d)];
  const cats = cat === 'All' ? Object.keys(CATS).filter(k => !CATS[k].series && !triviaOnly(k)) : [cat];
  const brands = brandsOf(cat);
  const others = (b: Brand): Brand[] => { // distractor brands: same pool first, padded from all brands
    if (brands.length < 4) {
      const same = shuffle(brands.filter(x => x.brand !== b.brand));
      return [...same, ...shuffle(BRANDS.filter(x => !same.includes(x) && x.brand !== b.brand))].slice(0, 3);
    }
    const out: Brand[] = []; // random picks, not a full shuffle: this runs once per question in a pool of thousands
    while (out.length < 3) { const x = brands[rnd(brands.length)]; if (x.brand !== b.brand && !out.includes(x)) out.push(x); }
    return out;
  };
  const anyModel = (b: Brand) => b.models[rnd(b.models.length)];
  if (d === 1) {
    const qs: Question[] = brands.flatMap(b => b.models.flatMap(m => [
      {q: `Which brand makes the ${m}?`, a: b.brand, opts: [b.brand, ...others(b).map(x => x.brand)], img: `${b.brand} ${m}`},
      {q: 'Which car is this?', a: `${b.brand} ${m}`, opts: [`${b.brand} ${m}`, ...others(b).map(x => `${x.brand} ${anyModel(x)}`)], pic: `${b.brand} ${m}`}]));
    if (['All', 'World', 'Sports'].includes(cat)) qs.push(...brands.map(b =>
      ({q: `Which country does ${b.brand} come from?`, a: b.country, opts: [b.country, ...shuffle(COUNTRIES.filter(c => c !== b.country)).slice(0, 3)]})));
    return qs;
  }
  const t = triviaOf(cats, d);
  if (d === 3) return t;
  return [...t, ...brands.flatMap(b => {
    const [m, ...rest] = shuffle(b.models);
    const qs: Question[] = [{q: `Which of these is ${a(b.brand)} model?`, a: m, opts: [m, ...others(b).map(anyModel)]}];
    // Harder picture round: tell apart models of the same brand.
    if (rest.length >= 3) qs.push({q: `Which ${b.brand} is this?`, a: m, opts: [m, ...rest.slice(0, 3)], pic: `${b.brand} ${m}`});
    // Odd one out: three real models and one from another brand.
    if (rest.length >= 3) { const odd = anyModel(others(b)[0]); qs.push({q: `Which of these is NOT ${a(b.brand)} model?`, a: odd, opts: [odd, m, ...rest.slice(0, 2)]}); }
    return qs;
  })];
}

// A random unused question, from easier pools if this one runs dry. Picture questions only come with a photo that loads.
export async function drawQuestion(cat: string, d: Difficulty, used: Set<string>): Promise<{q: Question; src?: string}> {
  if (['skins', 'mix'].includes(CATS[cat]?.gaming ?? '')) await loadCases().catch(() => {});
  const key = (x: Question) => x.q + '|' + x.a;
  let pool: Question[] = [];
  for (let k = d; k >= 1 && !pool.length; k--) pool = questionPool(cat, k as Difficulty).filter(x => !used.has(key(x)));
  if (!pool.length) { used.clear(); return drawQuestion(cat, d, used); } // a long online game used them all
  let q = pool[rnd(pool.length)], src: string | undefined;
  for (let tries = 0; tries < 4; tries++) {
    q = pool[rnd(pool.length)];
    if (!q.pic || (src = await photo(q.pic))) break;
  }
  if (q.pic && !src) q = pool.find(x => !x.pic) ?? q;
  used.add(key(q));
  q = {...q, opts: shuffle(q.opts)};
  console.assert(new Set(q.opts).size === 4 && q.opts.includes(q.a), 'bad question', q);
  return {q, src};
}

// Flags: easy = wrong options from anywhere in the category, then only from the same continent.
const countryName = new Intl.DisplayNames(['en'], {type: 'region'});
function flagPool(key: string, d: Difficulty): Question[] {
  const regions = regionsOf(key), all = regions.flat(2), name = (c: string) => countryName.of(c)!;
  return regions.flatMap(r => r[d - 1].map(c => ({q: 'Which country does this flag belong to?', a: name(c), pic: `https://flagcdn.com/w640/${c.toLowerCase()}.png`,
    opts: [c, ...pick((d === 1 ? all : r.flat()).filter(x => x !== c && !TWINS.some(t => t.includes(c) && t.includes(x))), 3)].map(name)})));
}

// Capitals: easy = wrong options from anywhere in the category, then only from the same continent.
const capitalRegions = (cat: string) => regionsOf(CATS[cat].capitals!).map(r => r.map(l => l.filter(c => CAPITALS.has(c))));
function capitalPool(cat: string, d: Difficulty): Question[] {
  const regions = capitalRegions(cat), all = regions.flat(2);
  return regions.flatMap(r => r[d - 1].map(c => ({q: `What is the capital of ${the(countryName.of(c)!)}?`, a: CAPITALS.get(c)!, img: `https://flagcdn.com/w640/${c.toLowerCase()}.png`,
    opts: [c, ...pick((d === 1 ? all : r.flat()).filter(x => x !== c), 3)].map(x => CAPITALS.get(x)!)})));
}

// Name the thing in the picture. Wrong options: same kind of vehicle or logo; landmarks of the same difficulty, or other countries.
const picturesOf = (cat: string) => [0, 1, 2].map(i => CATS[cat].pics!.flatMap(k => PICTURES[k][i].split('\n').map(l => l.split(/[|=]/))));
function picturePool(cat: string, d: Difficulty): Question[] {
  const tiers = picturesOf(cat), all = tiers.flat(), sights = cat.endsWith('Sights'), logos = cat.endsWith('Logos');
  const countries = [...new Set(all.map(x => x[1]).filter(Boolean))];
  return tiers[d - 1].flatMap(([name, group, file]) => {
    const near = shuffle(sights ? tiers[d - 1] : all.filter(x => x[1] === group)), wrong = [...near, ...shuffle(all)].map(x => x[0]).filter((x, i, l) => x !== name && l.indexOf(x) === i);
    const pic = logos ? `https://cdn.jsdelivr.net/npm/simple-icons@15.22.0/icons/${file}.svg` : unpack(file);
    const qs: Question[] = [{q: sights ? 'What is this landmark?' : logos ? 'Whose logo is this?' : 'Mikä tämä on?', a: name, opts: [name, ...wrong.slice(0, 3)], pic}];
    if (sights && group) qs.push({q: 'Which country is this landmark in?', a: group, opts: [group, ...pick(countries.filter(x => x !== group), 3)], pic, why: `${name}, ${group}.`});
    return qs;
  });
}

// One car maker: easy = famous models, medium = classics and rarities, hard = generations by chassis code.
const makeOf = (brand: string) => CATS[brand].make!.map(l => l.split('\n').map(x => x.split('=')));
function makePool(brand: string, d: Difficulty): Question[] {
  const lists = makeOf(brand), names = lists.flat().map(([m]) => m), list = lists[d - 1], model = (m: string) => m.split(' (')[0];
  const others = BRANDS.filter(b => b.brand !== brand).map(b => b.models.filter(m => !names.includes(m))).filter(ms => ms.length); // no Fiat 600 against a BMW 600
  return [
    ...list.map(([m, file]) => {
      const wrong = shuffle(list.map(([x]) => x).filter(x => x !== m));
      if (d === 3) wrong.sort((a, b) => +(model(b) === model(m)) - +(model(a) === model(m))); // other generations of this model first
      return {q: `Which ${brand} is this?`, a: m, opts: [m, ...wrong.slice(0, 3)], pic: unpack(file)};
    }),
    ...pick(lists.slice(0, Math.min(d, 2)).flat(), 8).map(([m]) => // no photo needed: also the fallback when Wikimedia is unreachable
      ({q: `Which of these is ${a(brand)} model?`, a: m, opts: [m, ...pick(others, 3).map(ms => ms[rnd(ms.length)])]})),
  ];
}

// Gaming: release years are a step harder than studios. Skins: easy = pink and red, medium = purple, hard = blue ones.
function gamingPool(kind: string, d: Difficulty): Question[] {
  if (kind === 'mix') return [...['games', 'characters', 'skins'].flatMap(k => shuffle(gamingPool(k, d)).slice(0, 15)), ...shuffle(triviaOf(['GameTrivia'], d)).slice(0, 12)];
  if (kind === 'characters') {
    const all = [...new Set(CHARACTERS.flat().map(c => c.split('|')[1]))];
    return CHARACTERS[d - 1].map(c => { const [name, from] = c.split('|'); return {q: `Which game or series is ${name} from?`, a: from, opts: [from, ...pick(all.filter(x => x !== from), 3)]}; });
  }
  if (kind === 'skins') {
    const all = gunSkins(), of = [[2, 3], [1], [0]][d - 1];
    return all.filter(s => of.includes(s.rarity)).flatMap(s => {
      const wrong = pick(all.filter(x => x.gun === s.gun && x.skin !== s.skin), 3).map(x => x.skin);
      return wrong.length === 3 ? [{q: `Which ${s.gun} skin is this?`, a: s.skin, opts: [s.skin, ...wrong], pic: s.pic}] : [];
    });
  }
  const games = VIDEO_GAMES.map(l => l.map(g => g.split('|'))), flat = games.flat(), studios = [...new Set(flat.map(g => g[2]))], first = (s: string) => s.split(' ')[0];
  const qs: Question[] = games[d - 1].map(([name, , by]) => ({q: `Which studio made ${name}?`, a: by, opts: [by, ...pick(studios.filter(x => first(x) !== first(by)), 3)]}));
  for (const [name, y] of games[Math.max(0, d - 2)]) if (d > 1)
    qs.push({q: `In which year did the full version of ${name} come out?`, a: y, opts: [y, ...pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map(n => +y + n).filter(n => n <= 2025), 3).map(String)]});
  for (let n = 0; n < 15; n++) {
    const four = shuffle(games.slice(0, d).flat()).filter((g, i, all) => all.findIndex(x => x[1] === g[1]) === i).slice(0, 4), old = four.reduce((a, b) => +b[1] < +a[1] ? b : a);
    qs.push({q: 'Which of these games came out first?', a: old[0], opts: [old[0], ...four.filter(g => g !== old).map(g => g[0])], why: `${old[0]} came out in ${old[1]}.`});
  }
  return qs;
}

// Odd one out: three share something, the fourth does not. Easy = well-known things, hard = obscure ones.
const pick = <T>(a: readonly T[], n: number) => shuffle(a).slice(0, n);
const decade = (y: number) => Math.floor(y / 10) * 10;
const the = (c: string) => /^(USA|United|Netherlands|Czech|Philippines|Maldives|Bahamas|Gambia|Comoros|Solomon|Marshall|Cook|Central|Dominican)/.test(c) ? 'the ' + c : c;
function oddPool(only: string, d: Difficulty): Question[] {
  const qs: Question[] = [], add = (three: string[], one: string | undefined, why: string) => {
    if (one && three.length === 3 && new Set([one, ...three]).size === 4) qs.push({q: 'Which is the odd one out?', a: one, opts: [one, ...three], why});
  };
  const known = BRANDS.filter(b => curatedBrands.has(b.brand));
  for (let n = 0; n < 30; n++) {
    if (!only || only === 'cars') {
      if (d === 1) { // three brands from one country
        const c = pick(COUNTRIES.filter(c => known.filter(b => b.country === c).length >= 3), 1)[0];
        add(pick(known.filter(b => b.country === c), 3).map(b => b.brand), pick(known.filter(b => b.country !== c), 1)[0]?.brand, `The others are from ${the(c)}.`);
      } else { // three models of one brand; hard = models from the big imported list
        const pool = (b: Brand) => b.models.filter(m => curatedNames.has(m.toLowerCase()) === (d === 2));
        const [b, o] = pick(BRANDS.filter(b => pool(b).length >= 3), 2);
        add(pick(pool(b), 3), pick(o.models, 1)[0], `The others are ${b.brand} models; it is made by ${o.brand}.`);
      }
    }
    if (!only || only === 'sport') {
      const f1 = SERIES['Formula 1'].list, names = [...new Set(f1.map(c => c.name))];
      if (d === 1) { // three F1 champions and a MotoGP or rally champion
        const [k] = pick(['MotoGP', 'Rally'], 1), other = [...new Set(SERIES[k].list.map(c => c.name))].filter(x => !names.includes(x));
        add(pick(names, 3), pick(other, 1)[0], `The others are Formula 1 world champions; it is a ${k} champion.`);
      } else if (d === 2) { // three F1 champions from one country
        const nat = SERIES['Formula 1'].nat, c = pick([...new Set(names.map(x => nat[x]))].filter(c => names.filter(x => nat[x] === c).length >= 3), 1)[0];
        add(pick(names.filter(x => nat[x] === c), 3), pick(names.filter(x => nat[x] !== c), 1)[0], `The others are from ${the(c)}.`);
      } else { // three F1 champions of one decade
        const dec = (x: string) => new Set(f1.filter(c => c.name === x).map(c => decade(c.y))), dd = pick([...new Set(f1.map(c => decade(c.y)))], 1)[0];
        add(pick(names.filter(x => dec(x).size === 1 && dec(x).has(dd)), 3), pick(names.filter(x => !dec(x).has(dd)), 1)[0], `The others won their titles in the ${dd}s.`);
      }
    }
    if (!only || only === 'tv') {
      const shows = (SHOWS as Show[]).slice(0, d === 3 ? undefined : 150), anim = (s: Show) => s[2].split('/').includes('Animation');
      if (d === 1) add(pick(shows.filter(anim), 3).map(s => s[0]), pick(shows.filter(s => !anim(s)), 1)[0]?.[0], 'The others are animated.');
      else { // three shows that started in the same decade
        const dd = pick([...new Set(shows.map(s => decade(s[1])))].filter(x => shows.filter(s => decade(s[1]) === x).length >= 3), 1)[0];
        add(pick(shows.filter(s => decade(s[1]) === dd), 3).map(s => s[0]), pick(shows.filter(s => decade(s[1]) !== dd), 1)[0]?.[0], `The others first aired in the ${dd}s.`);
      }
    }
  }
  return qs;
}

// Every Wikipedia title a question can ask a photo for (used to build public/photos.json).
export const photoTitles = () => [...new Set([
  ...BRANDS.flatMap(b => b.models.map(m => `${b.brand} ${m}`)),
  ...Object.values(SERIES).flatMap(s => s.list.map(c => s.wiki?.[c.name] ?? c.name)),
])];

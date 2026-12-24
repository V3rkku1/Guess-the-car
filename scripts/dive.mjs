// Builds src/data/dive.json for Syväsukellus: [prompt, [[answer, depth 0-4, ...other spellings]...]].
// Hand-written lists come from scripts/data/dive.txt; the rest are closed lists from Wikidata, where the fewer
// Wikipedia languages cover an answer, the deeper it is (municipalities: the fewer people). Run: npm run dive
import fs from 'node:fs';
const UA = {'user-agent': 'dive-lists/1.0'}, sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, init) => {
  for (let n = 0; n < 5; n++) { const r = await fetch(url, init); if (r.ok) return r.json(); if (r.status !== 429 && r.status < 500) throw new Error(r.status + ' ' + url); await sleep(4000 * (n + 1)); }
  throw new Error('gave up: ' + url);
};
const land = c => `?i wdt:P31 wd:Q3624078; wdt:P30 wd:${c}. FILTER NOT EXISTS {?i wdt:P576 ?e}`;
const capital = c => `?c wdt:P31 wd:Q3624078; wdt:P30 wd:${c}; wdt:P36 ?i. FILTER NOT EXISTS {?c wdt:P576 ?e}`;
const LISTS = {
  'Nimeä Suomen kunta': '?i wdt:P31 wd:Q856076; wdt:P17 wd:Q33. FILTER NOT EXISTS {?i wdt:P576 ?e}',
  'Nimeä Euroopan maa': land('Q46'), 'Nimeä Aasian maa': land('Q48'), 'Nimeä Afrikan maa': land('Q15'), 'Nimeä Pohjois- tai Väli-Amerikan maa': land('Q49'), 'Nimeä Etelä-Amerikan maa': land('Q18'),
  'Nimeä pääkaupunki Euroopassa': capital('Q46'), 'Nimeä pääkaupunki Aasiassa': capital('Q48'), 'Nimeä pääkaupunki Afrikassa': capital('Q15'),
  'Nimeä alkuaine': '?i wdt:P31 wd:Q11344; wdt:P1086 ?n. FILTER(?n > 0 && ?n < 119)',
  'Nimeä Yhdysvaltain presidentti': '?i wdt:P31 wd:Q5; wdt:P39 wd:Q11696.',
  'Nimeä Yhdysvaltain osavaltio': '?i wdt:P31 wd:Q35657.',
  'Nimeä koirarotu': '?i wdt:P31 wd:Q39367.',
  'Nimeä suomalainen yhtye': '?i wdt:P31/wdt:P279* wd:Q215380; wdt:P495 wd:Q33.',
  'Nimeä suomalainen elokuva': '?i wdt:P31 wd:Q11424; wdt:P495 wd:Q33.',
  'Nimeä suomalainen järvi': '?i wdt:P31 wd:Q23397; wdt:P17 wd:Q33.',
};
// Wikidata lists these two as kingdoms, which few articles cover: rank them like any well-known country.
const RENAME = {'Alankomaiden kuningaskunta': 'Alankomaat', 'Tanskan kuningaskunta': 'Tanska'}, EXTRA = {Labradorinnoutaja: ['Labradori'], Alankomaat: ['Hollanti'], Yhdysvallat: ['USA', 'Amerikka'], 'Yhdistynyt kuningaskunta': ['Iso-Britannia', 'Britannia', 'UK', 'Englanti']};
async function fromWikidata(where) {
  const q = `SELECT ?i ?t (SAMPLE(?l) AS ?label) (MAX(?r) AS ?rank) (GROUP_CONCAT(DISTINCT ?x;separator="|") AS ?alt) WHERE { ${where} ${where.includes('Q856076') ? '?i wdt:P1082 ?r.' : '?i wikibase:sitelinks ?w; wikibase:statements ?s. BIND(?w * 10000 + ?s AS ?r)'} ?t schema:about ?i; schema:isPartOf <https://fi.wikipedia.org/>. OPTIONAL {?i rdfs:label ?l FILTER(LANG(?l)="fi")} OPTIONAL {?i skos:altLabel ?x FILTER(LANG(?x)="fi")} } GROUP BY ?i ?t`;
  const rows = (await get('https://query.wikidata.org/sparql', {method: 'POST', headers: {...UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded'}, body: 'query=' + encodeURIComponent(q)})).results.bindings;
  return rows.map(r => { const title = decodeURIComponent(r.t.value.split('/wiki/')[1]).replace(/_/g, ' '); const n = title.replace(/ \(.*\)$/, '').replace('Kyproksen tasavalta', 'Kypros'), name = RENAME[n] ?? n; return {rank: RENAME[n] ? 3.6e6 : +r.rank.value, name, alt: [...(EXTRA[name] ?? []), r.label?.value, ...(r.alt?.value ?? '').split('|')].filter(Boolean)}; });
}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// One entry per spelling; an answer already on the list keeps its first (more common) place.
function clean(list) {
  const seen = new Set(), names = new Set(list.map(a => norm(a[0])));
  return list.flatMap(([name, depth, ...alt]) => {
    if (!norm(name) || seen.has(norm(name))) return [];
    seen.add(norm(name));
    return [[name, depth, ...alt.filter(x => norm(x).length > 2 && !names.has(norm(x)) && !seen.has(norm(x)) && seen.add(norm(x)))]];
  });
}
const out = fs.readFileSync(new URL('./data/dive.txt', import.meta.url), 'utf8').trim().split(/^# /m).filter(Boolean).map(b => {
  const [prompt, ...tiers] = b.trim().split('\n');
  if (tiers.length !== 5) throw new Error('needs five lines: ' + prompt);
  return [prompt, clean(tiers.flatMap((l, d) => l.split(',').map(x => { const [n, ...alt] = x.trim().split('/'); return [n, d, ...alt]; })))];
});
const SHARE = [.12, .35, .65, .88, 1]; // best known 12% are the surface, the least known 12% the bottom
const all = Object.entries(LISTS);
for (let n = 0; n < all.length; n += 3) out.push(...await Promise.all(all.slice(n, n + 3).map(async ([prompt, where]) => {
  const found = (await fromWikidata(where)).sort((a, b) => b.rank - a.rank);
  const l = clean(found.map((f, i) => [f.name, SHARE.findIndex(s => (i + .5) / found.length <= s), ...f.alt]));
  console.log(prompt, l.length, '|', l.slice(0, 6).map(a => a[0]).join(', '), '...', l.slice(-5).map(a => a[0]).join(', '));
  return [prompt, l];
})));
fs.writeFileSync(new URL('../src/data/dive.json', import.meta.url), '[\n' + out.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
console.log(out.length, 'prompts', out.reduce((n, p) => n + p[1].length, 0), 'answers');

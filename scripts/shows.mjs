// Builds src/data/shows.json for the TV show quiz: the most popular English-language series on TVmaze
// (free API, no key, data CC BY-SA) with a few episode stills each. Run: npm run shows (about 10 minutes).
// Row: [name, premiere year, genres, ...frame paths under https://static.tvmaze.com/uploads/images/original_untouched/].
import { writeFileSync } from 'node:fs';

const API = 'https://api.tvmaze.com', WANT = 300, FRAMES = 6;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(path) { // TVmaze allows 20 calls per 10 s
  for (let tries = 0; tries < 5; tries++) {
    await sleep(550);
    const r = await fetch(API + path);
    if (r.status === 404) return null;
    if (r.ok) return r.json();
    await sleep(5000);
  }
  throw new Error('failed: ' + path);
}

const all = [];
for (let page = 0; ; page++) {
  const shows = await get(`/shows?page=${page}`);
  if (!shows) break;
  all.push(...shows.filter(s => ['Scripted', 'Animation'].includes(s.type) && s.language === 'English' && s.premiered));
  process.stdout.write(`\rpage ${page}, ${all.length} shows`);
}
all.sort((a, b) => b.weight - a.weight || (b.rating.average ?? 0) - (a.rating.average ?? 0));

const rows = [];
for (const s of all) {
  if (rows.length >= WANT) break;
  const eps = (await get(`/shows/${s.id}/episodes`) ?? []).filter(e => e.image?.original);
  if (eps.length < 4) continue;
  const frames = [...Array(Math.min(FRAMES, eps.length))].map((_, i) => eps[Math.floor(i * eps.length / Math.min(FRAMES, eps.length))]);
  rows.push([s.name, Number(s.premiered.slice(0, 4)), [...s.genres, ...(s.type === 'Animation' ? ['Animation'] : [])].join('/'),
    ...frames.map(e => e.image.original.split('/original_untouched/')[1]).filter(Boolean)]);
  process.stdout.write(`\r${rows.length} shows: ${s.name}`.padEnd(70));
}
if (rows.length < 100) throw new Error(`only ${rows.length} shows, not writing`);
writeFileSync(new URL('../src/data/shows.json', import.meta.url), JSON.stringify(rows));
console.log(`\nwrote ${rows.length} shows`);

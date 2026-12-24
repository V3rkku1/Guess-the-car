// Rebuilds src/data/cases.json for the CS2 case battle: [case, icon, [[item, icon, rarity, prices by wear, StatTrak prices by wear], ...]].
// Contents, rarity colours and pictures come from each item's Steam Community Market page, prices (EUR) from Skinport's public price list.
// Run with `npm run cases` (about a minute, no key).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const ORIGINAL = ['', 'Blue Steel', 'Boreal Forest', 'Case Hardened', 'Crimson Web', 'Fade', 'Forest DDPAT', 'Night', 'Night Stripe', 'Safari Mesh', 'Scorched', 'Slaughter', 'Stained', 'Urban Masked'];
const CHROMA = ['Doppler', 'Marble Fade', 'Tiger Tooth', 'Damascus Steel', 'Rust Coat', 'Ultraviolet'];
const GAMMA = ['Gamma Doppler', 'Lore', 'Autotronic', 'Black Laminate', 'Freehand', 'Bright Water'];
const CLASSIC = ['Bayonet', 'Flip Knife', 'Gut Knife', 'Karambit', 'M9 Bayonet'];
// Steam does not list the gold items, so: case = knife types, finishes. A finish a knife does not have is skipped (no price).
const CASES = {
  'Kilowatt Case': [['Kukri Knife'], ORIGINAL], 'Fever Case': [['Nomad Knife', 'Skeleton Knife', 'Paracord Knife', 'Survival Knife'], CHROMA],
  'Dreams & Nightmares Case': [['Butterfly Knife', 'Bowie Knife', 'Falchion Knife', 'Huntsman Knife', 'Shadow Daggers'], GAMMA],
  'Prisma Case': [['Navaja Knife', 'Stiletto Knife', 'Talon Knife', 'Ursus Knife'], CHROMA], 'Gallery Case': [['Kukri Knife'], ORIGINAL],
  'Gamma Case': [CLASSIC, GAMMA], 'Chroma Case': [CLASSIC, CHROMA], 'Falchion Case': [['Falchion Knife'], ORIGINAL], 'Shadow Case': [['Shadow Daggers'], ORIGINAL],
  'Huntsman Weapon Case': [['Huntsman Knife'], ORIGINAL], 'Operation Breakout Weapon Case': [['Butterfly Knife'], ORIGINAL], 'Operation Wildfire Case': [['Bowie Knife'], ORIGINAL],
};
const WEARS = ['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred'];
const COLORS = ['4b69ff', '8847ff', 'd32ce6', 'eb4b4b']; // blue, purple, pink, red; gold = 4

const price = new Map();
// curl, because Skinport answers 406 to Node's fetch even with Accept-Encoding: br.
const skinport = execFileSync('curl', ['-sf', '--compressed', '-H', 'Accept-Encoding: br', 'https://api.skinport.com/v1/items?app_id=730&currency=EUR'], {maxBuffer: 1e8});
for (const x of JSON.parse(skinport))
  if (x.suggested_price) price.set(x.market_hash_name, Math.min(x.suggested_price, price.get(x.market_hash_name) ?? Infinity)); // Doppler phases share a name: the cheapest
const pricesOf = name => name.includes('|') ? WEARS.map(w => price.get(`${name} (${w})`) ?? 0) : [price.get(name) ?? 0, 0, 0, 0, 0];
const item = (name, icon, rarity) => [name, icon, rarity, pricesOf(name), pricesOf(name.startsWith('★') ? name.replace('★', '★ StatTrak™') : 'StatTrak™ ' + name)];

async function market(name) {
  for (let tries = 0; tries < 4; tries++) {
    const r = await fetch('https://steamcommunity.com/market/listings/730/' + encodeURIComponent(name), {headers: {'User-Agent': 'Mozilla/5.0 (case battle refresh)'}}).catch(() => null);
    const html = r?.ok ? await r.text() : '', icon = html.match(/og:image" content="[^"]*\/economy\/image\/([\w-]+)/)?.[1];
    if (icon) return {html: html.replaceAll('\\', ''), icon};
    await new Promise(r => setTimeout(r, 5000 * (tries + 1)));
  }
  throw new Error('no market page for ' + name);
}
async function each(items, fn) { // a few at a time
  const todo = [...items];
  await Promise.all(Array.from({length: 4}, async () => { for (let x; (x = todo.shift());) await fn(x); }));
}

const pages = new Map(), golds = new Map();
const goldNames = ([types, finishes]) => types.flatMap(t => finishes.map(f => `★ ${t}${f && ' | ' + f}`)).filter(n => pricesOf(n).some(Boolean));
await each(Object.keys(CASES), async c => pages.set(c, await market(c)));
// Steam finds a skin only with its wear in the name.
await each(new Set(Object.values(CASES).flatMap(goldNames)), async n => golds.set(n, (await market(n.includes('|') ? `${n} (${WEARS[pricesOf(n).findIndex(Boolean)]})` : n)).icon));

const rows = Object.entries(CASES).map(([name, gold]) => {
  const {html, icon} = pages.get(name);
  const icons = new Map([...html.matchAll(/"icon_url":"([\w-]+)"(?:(?!"icon_url":).)*?"market_bucket_group_name":"([^"]+)"/gs)].map(m => [m[2], m[1]]));
  const skins = new Map([...html.matchAll(/\[container_item index="\d+"\]([^[]+)\[\/container_item\]","color":"(\w+)"/g)].map(m => [m[1], COLORS.indexOf(m[2])]));
  const items = [...[...skins].map(([n, r]) => item(n, icons.get(n), r)), ...goldNames(gold).map(n => item(n, golds.get(n), 4))];
  const bad = items.find(i => !i[1] || i[2] < 0 || !i[3].some(Boolean));
  if (bad || [0, 1, 2, 3, 4].some(r => !items.some(i => i[2] === r))) throw new Error(`${name}: ${bad ? 'incomplete ' + bad[0] : 'a rarity is missing'}`);
  console.log(`${name}: ${skins.size} skins, ${items.length - skins.size} knives`);
  return [name, icon, items];
});
writeFileSync(new URL('../src/data/cases.json', import.meta.url), JSON.stringify(rows).replace(/\],\["/g, '],\n["'));
console.log(`wrote ${rows.length} cases`);

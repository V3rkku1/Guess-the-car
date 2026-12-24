// Rebuilds src/data/cases.json for the CS2 case battle: [case, icon, [[item, icon, rarity, prices by wear, StatTrak prices by wear, [min, max float]], ...], case price].
// Contents, rarity colours and pictures come from each item's Steam Community Market page, prices (EUR) from Skinport's
// public price list, float ranges from CSDB. The knife and glove table below was checked against csdb.gg/cases in December 2026.
// Run with `npm run cases` (a few minutes, no key).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = new URL('../src/data/cases.json', import.meta.url);
const ORIGINAL = ['', 'Blue Steel', 'Boreal Forest', 'Case Hardened', 'Crimson Web', 'Fade', 'Forest DDPAT', 'Night', 'Night Stripe', 'Safari Mesh', 'Scorched', 'Slaughter', 'Stained', 'Urban Masked'];
const CHROMA = ['Doppler', 'Marble Fade', 'Tiger Tooth', 'Damascus Steel', 'Rust Coat', 'Ultraviolet'];
const GAMMA = ['Gamma Doppler', 'Lore', 'Autotronic', 'Black Laminate', 'Freehand', 'Bright Water'];
const CLASSIC = ['Bayonet', 'Flip Knife', 'Gut Knife', 'Karambit', 'M9 Bayonet'];
const FOLDING = ['Butterfly Knife', 'Bowie Knife', 'Falchion Knife', 'Huntsman Knife', 'Shadow Daggers'];
const HORIZON = ['Navaja Knife', 'Stiletto Knife', 'Talon Knife', 'Ursus Knife'];
const OUTDOOR = ['Nomad Knife', 'Skeleton Knife', 'Paracord Knife', 'Survival Knife'];
// Each glove generation: type = finishes.
const GLOVES = [
  {'Bloodhound Gloves': ['Charred', 'Snakebite', 'Bronzed', 'Guerrilla'], 'Sport Gloves': ['Superconductor', "Pandora's Box", 'Hedge Maze', 'Arid'], 'Driver Gloves': ['Lunar Weave', 'Convoy', 'Crimson Weave', 'Diamondback'],
    'Hand Wraps': ['Leather', 'Spruce DDPAT', 'Slaughter', 'Badlands'], 'Moto Gloves': ['Eclipse', 'Spearmint', 'Boom!', 'Cool Mint'], 'Specialist Gloves': ['Forest DDPAT', 'Crimson Kimono', 'Emerald Web', 'Foundation']},
  {'Hydra Gloves': ['Emerald', 'Mangrove', 'Rattler', 'Case Hardened'], 'Sport Gloves': ['Vice', 'Omega', 'Bronze Morph', 'Amphibious'], 'Driver Gloves': ['King Snake', 'Imperial Plaid', 'Racing Green', 'Overtake'],
    'Hand Wraps': ['Cobalt Skulls', 'Overprint', 'Duct Tape', 'Arboreal'], 'Moto Gloves': ['POW!', 'Polygon', 'Transport', 'Turtle'], 'Specialist Gloves': ['Fade', 'Mogul', 'Crimson Web', 'Buckshot']},
  {'Broken Fang Gloves': ['Jade', 'Yellow-banded', 'Needle Point', 'Unhinged'], 'Sport Gloves': ['Nocts', 'Slingshot', 'Scarlet Shamagh', 'Big Game'], 'Driver Gloves': ['Rezan the Red', 'Snow Leopard', 'Queen Jaguar', 'Black Tie'],
    'Hand Wraps': ['Giraffe', 'CAUTION!', 'Constrictor', 'Desert Shamagh'], 'Moto Gloves': ['Finish Line', 'Smoke Out', 'Blood Pressure', '3rd Commando Company'], 'Specialist Gloves': ['Field Agent', 'Lt. Commander', 'Marble Fade', 'Tiger Strike']},
];
// Steam does not list the gold items, so: case = knife types, finishes; or a glove generation. A finish without a price is skipped.
const CASES = {
  'Fever Case': [OUTDOOR, CHROMA], 'Gallery Case': [['Kukri Knife'], ORIGINAL], 'Kilowatt Case': [['Kukri Knife'], ORIGINAL], 'Revolution Case': GLOVES[1], 'Recoil Case': GLOVES[2],
  'Dreams & Nightmares Case': [FOLDING, GAMMA], 'Operation Riptide Case': [FOLDING, GAMMA], 'Snakebite Case': GLOVES[2], 'Operation Broken Fang Case': GLOVES[2], 'Fracture Case': [OUTDOOR, ORIGINAL],
  'Prisma 2 Case': [HORIZON, CHROMA], 'Shattered Web Case': [OUTDOOR, ORIGINAL], 'CS20 Case': [['Classic Knife'], ORIGINAL], 'Prisma Case': [HORIZON, CHROMA], 'Danger Zone Case': [HORIZON, ORIGINAL],
  'Horizon Case': [HORIZON, ORIGINAL], 'Clutch Case': GLOVES[1], 'Spectrum 2 Case': [FOLDING, CHROMA], 'Operation Hydra Case': GLOVES[0], 'Spectrum Case': [FOLDING, CHROMA], 'Glove Case': GLOVES[0],
  'Gamma 2 Case': [CLASSIC, GAMMA], 'Gamma Case': [CLASSIC, GAMMA], 'Chroma 3 Case': [CLASSIC, CHROMA], 'Operation Wildfire Case': [['Bowie Knife'], ORIGINAL], 'Revolver Case': [CLASSIC, ORIGINAL],
  'Shadow Case': [['Shadow Daggers'], ORIGINAL], 'Falchion Case': [['Falchion Knife'], ORIGINAL], 'Chroma 2 Case': [CLASSIC, CHROMA], 'Chroma Case': [CLASSIC, CHROMA], 'Operation Vanguard Weapon Case': [CLASSIC, ORIGINAL],
  'Operation Breakout Weapon Case': [['Butterfly Knife'], ORIGINAL], 'Huntsman Weapon Case': [['Huntsman Knife'], ORIGINAL], 'Operation Phoenix Weapon Case': [CLASSIC, ORIGINAL], 'CS:GO Weapon Case 3': [CLASSIC, ORIGINAL],
  'eSports 2014 Summer Case': [CLASSIC, ORIGINAL], 'Winter Offensive Weapon Case': [CLASSIC, ORIGINAL], 'eSports 2013 Winter Case': [CLASSIC, ORIGINAL],
  'Operation Bravo Case': [CLASSIC, ORIGINAL], 'eSports 2013 Case': [CLASSIC, ORIGINAL], 'CS:GO Weapon Case 2': [CLASSIC, ORIGINAL], 'CS:GO Weapon Case': [CLASSIC, ORIGINAL],
};
const WEARS = ['Factory New', 'Minimal Wear', 'Field-Tested', 'Well-Worn', 'Battle-Scarred'];
const COLORS = ['4b69ff', '8847ff', 'd32ce6', 'eb4b4b']; // blue, purple, pink, red; gold = 4

const price = new Map(), phases = new Map();
// curl, because Skinport answers 406 to Node's fetch even with Accept-Encoding: br.
const skinport = execFileSync('curl', ['-sf', '--compressed', '-H', 'Accept-Encoding: br', 'https://api.skinport.com/v1/items?app_id=730&currency=EUR'], {maxBuffer: 1e8});
for (const x of JSON.parse(skinport))
  if (x.suggested_price && !x.version) price.set(x.market_hash_name, x.suggested_price);
  else if (x.suggested_price && x.version.startsWith('Phase')) phases.set(x.market_hash_name, [...phases.get(x.market_hash_name) ?? [], x.suggested_price]);
// Doppler phases share a name: their average. The rare gems (Ruby, Sapphire, Black Pearl, Emerald) are left out.
for (const [name, p] of phases) price.set(name, Math.round(p.reduce((a, b) => a + b) / p.length * 100) / 100);
const pricesOf = name => name.includes('|') ? WEARS.map(w => price.get(`${name} (${w})`) ?? 0) : [price.get(name) ?? 0, 0, 0, 0, 0];
const item = (name, icon, rarity) => [name, icon, rarity, pricesOf(name), pricesOf(name.startsWith('★') ? name.replace('★', '★ StatTrak™') : 'StatTrak™ ' + name), ranges.get(name) ?? [0, 1]];

async function floats(name) {
  const slug = name.replace('★ ', '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/doppler$/, 'doppler-phase-2');
  for (let tries = 0; tries < 3; tries++) {
    const r = await fetch(`https://csdb.gg/skin/${slug}/`).catch(() => null), m = r?.ok && (await r.text()).match(/float range ([\d.]+) to ([\d.]+\d)/);
    if (m) return [Number(m[1]), Number(m[2])];
    await new Promise(r => setTimeout(r, 2000));
  }
  console.warn('no float range for', name, slug);
}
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

const pages = new Map(), golds = new Map(), ranges = new Map();
const goldNames = gold => (Array.isArray(gold) ? gold[0].map(t => [t, gold[1]]) : Object.entries(gold))
  .flatMap(([t, finishes]) => finishes.map(f => `★ ${t}${f && ' | ' + f}`)).filter(n => pricesOf(n).some(Boolean));
// Pictures and float ranges do not change: those from the last run are not looked up again.
for (const [, , items] of existsSync(OUT) ? JSON.parse(readFileSync(OUT)) : []) for (const [n, icon, rarity, , , range] of items) {
  if (rarity === 4) golds.set(n, icon);
  if (range) ranges.set(n, range);
}
await each(Object.keys(CASES), async c => pages.set(c, await market(c)));
// Steam finds a skin only with its wear in the name.
await each(new Set(Object.values(CASES).flatMap(goldNames).filter(n => !golds.has(n))), async n => golds.set(n, (await market(n.includes('|') ? `${n} (${WEARS[pricesOf(n).findIndex(Boolean)]})` : n)).icon));

const skinsOf = html => new Map([...html.matchAll(/\[container_item index="\d+"\]([^[]+)\[\/container_item\]","color":"(\w+)"/g)].map(m => [m[1], COLORS.indexOf(m[2])]));
await each(new Set([...[...pages.values()].flatMap(p => [...skinsOf(p.html).keys()]), ...golds.keys()].filter(n => n.includes('|') && !ranges.has(n))), async n => ranges.set(n, await floats(n)));

const rows = Object.entries(CASES).map(([name, gold]) => {
  const {html, icon} = pages.get(name);
  const icons = new Map([...html.matchAll(/"icon_url":"([\w-]+)"(?:(?!"icon_url":).)*?"market_bucket_group_name":"([^"]+)"/gs)].map(m => [m[2], m[1]]));
  const skins = skinsOf(html);
  const items = [...[...skins].map(([n, r]) => item(n, icons.get(n), r)), ...goldNames(gold).map(n => item(n, golds.get(n), 4))];
  const bad = items.find(i => !i[1] || i[2] < 0 || !i[3].some(Boolean) || (i[0].includes('|') && !ranges.get(i[0])));
  if (bad || [0, 1, 2, 3, 4].some(r => !items.some(i => i[2] === r))) throw new Error(`${name}: ${bad ? 'incomplete ' + bad[0] : 'a rarity is missing'}`);
  console.log(`${name}: ${skins.size} skins, ${items.length - skins.size} knives or gloves`);
  return [name, icon, items, price.get(name) ?? 0];
});
writeFileSync(OUT, JSON.stringify(rows).replace(/\],\["/g, '],\n["'));
console.log(`wrote ${rows.length} cases`);

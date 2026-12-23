// Rebuilds src/data/prices.json: about 2000 bestsellers from Verkkokauppa.com as [id, name, price, image, category].
// A headless browser opens each subcategory sorted by bestsellers ("Myydyimmät") and reads the product list the page itself loads.
// Products are taken round-robin by bestseller rank, so every subcategory gets a share.
// Run with `npm run prices` (a few minutes). Needs Playwright with Chromium installed.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const PER_GROUP = 250, MIN_PRICE = 15, TABS = 3;
const SITE = 'https://www.verkkokauppa.com/fi/catalog/', IMAGES = 'https://static.verkcdn.com/';
// Game category = catalog pages whose subcategories fill it. The first group to claim a subcategory or product keeps it.
const GROUPS = {
  'Video games': ['games/konsolipelit'],
  'Toys & LEGO': ['childrens-toys/lelut', 'legos/lego'],
  'Gaming gear': ['gaming/pelaaminen'],
  'Phones & watches': ['phones-and-tablets/puhelimet-tabletit-ja-kellot'],
  'Computers': ['information-technology/tietotekniikka'],
  'TV & audio': ['audio-and-video/kuva-ja-aani'],
  'Appliances': ['domestic-appliances/kodinkoneet'],
  'Home & garden': ['home-and-garden/koti-ja-piha'],
  'Hobbies & sports': ['hobbies-and-leisure/harrastukset-ja-vapaa-aika'],
};
// Services, gift cards, used goods and small accessories make dull rounds.
const SKIP_CATEGORY = /cables|services|gift-?cards|software|-used|used-|chargers|screen-protectors|phone-cases/;
const SKIP_NAME = /lahjakortti|aktivointikortti|kaapeli|adapteri|suojakalvo|panssarilasi|suojakuori|suojakotelo|laturi|vaihtopää|vaihtoharja|varaosa|asennus|palvelu|takuu/i;
// The shop lists some hardware among the games.
const HARDWARE = /ohjain|controller|kahva|lisämuisti|laukku|konsoli|telakka|polkimet|käsijarru/i;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
// Run fn over all items in a few tabs, results in order.
async function inTabs(items, fn) {
  const out = [], todo = [...items.entries()];
  await Promise.all(Array.from({length: TABS}, async () => {
    const page = await browser.newPage({locale: 'fi-FI'});
    for (let next; (next = todo.shift());) out[next[0]] = await fn(page, next[1]);
  }));
  return out;
}
const open = (page, path) => page.goto(SITE + path, {waitUntil: 'domcontentloaded', timeout: 60000});

const tops = Object.entries(GROUPS).flatMap(([group, paths]) => paths.map(path => ({group, path})));
const links = await inTabs(tops, async (page, {path}) => {
  await open(page, path);
  await page.waitForTimeout(3000);
  return page.$$eval('a[href*="/fi/catalog/"]', as => as.map(a => a.pathname.replace('/fi/catalog/', '').replace(/\/products$/, '')));
});
// A link found on every top page is site navigation, not a subcategory.
const claimed = new Set(tops.map(t => t.path)), subs = [];
tops.forEach((t, i) => {
  subs.push(t);
  for (const path of links[i]) if (!claimed.has(path) && !SKIP_CATEGORY.test(path) && !links.every(l => l.includes(path))) { claimed.add(path); subs.push({group: t.group, path}); }
});
const lists = await inTabs(subs, async (page, {group, path}) => {
  try {
    const list = page.waitForResponse(r => r.url().includes('/product-search?') && r.request().method() === 'GET' && r.ok(), {timeout: 30000});
    list.catch(() => {}); // reported below when awaited
    await open(page, `${path}/products?sort=popularity:desc`);
    const {data} = await (await list).json();
    console.log(`${group}, ${path}: ${data.length}`);
    return data;
  } catch (e) { console.warn(`skipped ${path}: ${e.message.split('\n')[0]}`); return []; }
});
await browser.close();

const rows = [], seen = new Set();
for (const group of Object.keys(GROUPS)) {
  const queues = lists.filter((_, i) => subs[i].group === group);
  let n = 0;
  for (let rank = 0; n < PER_GROUP && queues.some(q => q.length > rank); rank++) for (const q of queues) {
    const {id, attributes: a} = q[rank] ?? {}, price = a?.price?.current, image = a?.images?.[0]?.orig;
    if (n >= PER_GROUP || !id || seen.has(id) || !(price >= MIN_PRICE) || !image?.startsWith(IMAGES) || SKIP_NAME.test(a.name)) continue;
    seen.add(id); n++;
    rows.push([Number(id), a.name, price, image.replace(IMAGES, IMAGES + 'kuvastin/w:576/h:576/rt:fit/q:80/sh:0.5/t:1/plain/'),
      group === 'Video games' && HARDWARE.test(a.name) ? 'Gaming gear' : group]);
  }
  console.log(`${group}: ${n} products`);
  if (n < 60) throw new Error(`only ${n} products in ${group}, not overwriting`); // a game can ask for 50
}
writeFileSync('src/data/prices.json', JSON.stringify(rows).replace(/\],\[/g, '],\n['));
console.log(`wrote ${rows.length} products`);

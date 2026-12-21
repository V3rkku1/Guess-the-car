// Rebuilds src/data/prices.json: about 1000 bestsellers from Verkkokauppa.com with price, name and image.
// 1. A headless browser opens each subcategory sorted by bestsellers ("Myydyimmät"); those lists are rendered in the browser.
// 2. Each product page's `product:price:amount` meta tag and JSON-LD image give the price and picture.
// Products are taken round-robin by bestseller rank, so every category gets a share. One product page a second keeps it polite.
// Run with `npm run prices` (about 45 minutes). Needs Playwright with Chromium installed.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const WANT = 1000, MIN_PRICE = 15;
const SITE = 'https://www.verkkokauppa.com';
const TOPS = ['audio-and-video/kuva-ja-aani', 'domestic-appliances/kodinkoneet', 'gaming/pelaaminen', 'hobbies-and-leisure/harrastukset-ja-vapaa-aika',
  'home-and-garden/koti-ja-piha', 'information-technology/tietotekniikka', 'phones-and-tablets/puhelimet-tabletit-ja-kellot'];
// Services, gift cards, used goods and small accessories make dull rounds.
const SKIP_CATEGORY = /cables|services|gift-cards|software|-used|used-|chargers|screen-protectors|phone-cases/;
const SKIP_NAME = /lahjakortti|kaapeli|adapteri|suojakalvo|panssarilasi|suojakuori|suojakotelo|laturi|vaihtopää|vaihtoharja|varaosa|asennus|palvelu|takuu/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({locale: 'fi-FI'});
const open = async (url, sel) => {
  await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 60000});
  await page.waitForSelector(sel, {timeout: 30000}).catch(() => {});
  await sleep(2500);
};
const subs = new Set();
for (const top of TOPS) {
  await open(`${SITE}/fi/catalog/${top}`, 'a[href*="/fi/catalog/"]');
  for (const path of await page.$$eval('a[href*="/fi/catalog/"]', as => as.map(a => a.pathname.replace(/\/products$/, ''))))
    if (!TOPS.some(t => path === `/fi/catalog/${t}`) && !SKIP_CATEGORY.test(path)) subs.add(path);
}
const queues = [];
for (const sub of subs) {
  await open(`${SITE}${sub}/products?sort=popularity:desc`, 'a[href*="/fi/product/"]');
  const ids = await page.$$eval('a[href*="/fi/product/"]', as => as.map(a => Number(a.pathname.split('/')[3])));
  queues.push([...new Set(ids)].filter(Boolean));
  console.log(`${sub}: ${queues.at(-1).length} bestsellers`);
}
await browser.close();

const meta = (html, prop) => html.match(new RegExp(`<meta property="${prop}" content="([^"]*)"`))?.[1];
const unescape = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
const rows = [], tried = new Set();
for (let rank = 0; rows.length < WANT && queues.some(q => q.length > rank); rank++) {
  for (const q of queues) {
    const id = q[rank];
    if (!id || tried.has(id) || rows.length >= WANT) continue;
    tried.add(id);
    try {
      const r = await fetch(`${SITE}/fi/product/${id}`, {headers: {'User-Agent': 'Mozilla/5.0 (GuessTheCar price refresh)'}});
      const html = await r.text();
      const price = Number(meta(html, 'product:price:amount'));
      const name = unescape(meta(html, 'og:title') ?? '').replace(/\s+[\d\s]+,\d\d$/, '');
      const image = html.match(/"image":\["(https:\/\/static\.verkcdn\.com\/[^"]+)"/)?.[1];
      if (r.ok && price >= MIN_PRICE && name && image && !SKIP_NAME.test(name)) rows.push([id, name, price, image]);
    } catch (e) { console.warn(`skipped ${id}: ${e.message}`); }
    if (tried.size % 50 === 0) console.log(`checked ${tried.size}, kept ${rows.length}`);
    await sleep(1000);
  }
}
if (rows.length < 100) throw new Error(`only ${rows.length} products found, not overwriting`);
writeFileSync('src/data/prices.json', JSON.stringify(rows).replace(/\],\[/g, '],\n['));
console.log(`wrote ${rows.length} products`);

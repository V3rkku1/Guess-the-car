# Guess-the-car

"Who Wants to Be a Millionaire?"-style quiz about cars, Formula 1, rally and MotoGP.
Built with TypeScript and Vite. Car and driver photos load live from Wikipedia.

## Run

```sh
npm install
npm run dev      # dev server with hot reload at http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the built dist/ locally
```

`dist/` is a static site: upload it to any static host (GitHub Pages, Netlify, ...).

## Code

| File | What |
|---|---|
| `src/data/cars.ts` | Categories: brands and models, trivia |
| `src/data/series.ts` | F1 / WRC / MotoGP champions by year |
| `src/data/makes.ts` | All BMW and Mercedes-Benz models and generations |
| `src/data/flags.ts` | Guess the country: flags by continent and difficulty |
| `src/data/quizzes.ts` | Guess the logo, capital and landmark: categories |
| `src/data/pictures.ts` | Logos, landmarks and military vehicles with their pictures |
| `src/data/capitals.ts` | Capital cities by country code |
| `src/questions.ts` | Builds the question pools |
| `src/main.ts` | Game screen, lifelines, timer, keyboard |
| `src/photos.ts` | Wikipedia photo lookup |
| `src/storage.ts` | Saved settings and stats |
| `src/sound.ts` | Sound effects |
| `src/style.css` | Styles |

Add a new season: one `year|name|team` line in `src/data/series.ts`.

### Imported car list

`scripts/data/cars.txt` (one "Brand Model (variant)" per line) is converted into `src/data/imported.ts` with
`node scripts/import-cars.mjs`. Generations and body styles collapse into one model, concepts are dropped, and new
brands get their home country from the table at the top of the script. Imported names never replace the hand-picked
ones in `src/data/cars.ts`.

Car photos: `npm run photos` writes `public/photos.json` (the deploy does this automatically).

### Guess the price products

`npm run prices` (a few minutes, needs Playwright with Chromium) takes the bestsellers of every Verkkokauppa.com
subcategory and writes about 2000 products with price, name, image URL and category to `src/data/prices.json`. The
categories players can pick are the `GROUPS` table in `scripts/prices.mjs`. Prices are a
snapshot from the day it ran; re-run and redeploy to refresh them. Each device remembers the products it has played
and deals unseen ones first.

### TV shows

`npm run shows` (about 10 minutes, no key) takes the 300 most popular English-language series on [TVmaze](https://www.tvmaze.com)
(data CC BY-SA) with six episode stills each and writes `src/data/shows.json`. The frames are loaded from TVmaze's image host.

### CS2 case battle

`npm run cases` (a few minutes, no key, needs `curl`) writes `src/data/cases.json`: all 42 weapon cases with their skins and pictures
from the Steam Community Market and EUR prices from [Skinport](https://skinport.com). Steam does not list which knives or gloves a case
can drop, so those are the `CASES` table in `scripts/cases.mjs`, checked against csdb.gg, which also gives each skin's float range.
Rarity odds in `src/cases.ts` are Valve's published ones; wear follows CSFloat's measurement of 50,000 skins.
Skinport allows only a few requests per five minutes.

Skin price duel and the Skin upgrader use the same file; Auction uses the Verkkokauppa.com products from €100 up.

The Gaming quiz lives in `src/data/gaming.ts` (release years and studios checked against Wikidata); its CS2 skin pictures come from the case data.

Syväsukellus (Finnish) reads `src/data/dive.json`, built with `npm run dive`: everyday categories are written by hand in `scripts/data/dive.txt`, the rest are complete lists from Wikidata.

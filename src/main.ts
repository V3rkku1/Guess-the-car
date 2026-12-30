import './style.css';
import { CATS } from './data/cars';
import { MODES, carKeys } from './data/modes';
import { drawQuestion, questionPool, subtitle, title, type Difficulty, type Question } from './questions';
import { photo, wikiUrl } from './photos';
import { PARTY, caseSetup, heightSetup, hlSetup, leaveOnline, partySetup, quizSetup, rareSetup } from './online';
import { priceSetup } from './price';
import { match, norm } from './rare';
import { SFX } from './sound';
import { OPT, STATS, load, save, type Options } from './storage';
import { $, PRIZES, SAFE, euro, rnd, shuffle } from './util';

type Lifeline = 'l50' | 'laud' | 'lphone';
interface Game {
  cat: string;
  level: number;
  used: Set<string>;
  life: Record<Lifeline, boolean>;
  cur: Question | null;
  sel: HTMLButtonElement | null;
  busy: boolean;
  ahead?: ReturnType<typeof drawQuestion>; // the next question, its photo loading while this one is played
  time: number;
}

let S: Game;
let tick: number | undefined;
let visit = 0; // bumped on every screen change, so a pending reveal or photo never acts on a game the player left
const later = (fn: () => void, ms: number) => { const v = visit; setTimeout(() => { if (v === visit) fn(); }, ms); };
const dlg = $<HTMLDialogElement>('dlg');
const cur = () => S.cur!;
const typed = () => !!CATS[S.cat]?.typed; // the answer buttons stay in the page, hidden, so the lifelines work the same

for (const k of ['sound', 'confirm', 'fast', 'timer'] as (keyof Options)[]) {
  const el = $<HTMLInputElement>('opt' + k[0].toUpperCase() + k.slice(1));
  el.checked = OPT[k];
  el.onchange = () => { OPT[k] = el.checked; save('carOpts', OPT); };
}

let mode = Number(load('carMode', 0)) % MODES.length; // older saves hold a boolean: true = football
// Military mode is in Finnish: L(english, finnish) picks the UI text. Skipped: an i18n library, tooltips.
const L = (en: string, fi: string) => mode === 2 ? fi : en;
$('mode').onclick = () => {
  if (!$('play').classList.contains('on')) return show('home');
  dialog(L('Leave the game?', 'Poistutaanko pelistä?'), `<p>${L('This game ends without a result.', 'Peli päättyy ilman tulosta.')}</p>`, [['no', L('Keep playing', 'Jatka peliä')], ['yes', L('Go home', 'Koti')]]);
  dlg.onclose = () => { if (dlg.returnValue === 'yes') show('home'); };
};
const themeLabel = () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('theme').textContent = dark ? 'Light' : 'Dark';
  $('theme').title = dark ? 'Switch to light theme' : 'Switch to dark theme';
};
$('theme').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; save('theme', t); themeLabel(); };
themeLabel();
// Every game has its own colour (--c on its home card); the open game takes it over.
const paint = (m = '0') => document.documentElement.style.setProperty('--c', document.querySelector<HTMLElement>(`.game-card[data-mode="${CSS.escape(m)}"]`)?.style.getPropertyValue('--c') ?? '');
$('games').onclick = e => {
  const m = (e.target as Element).closest<HTMLElement>('[data-mode]')?.dataset.mode;
  if (m) paint(m);
  if (m === 'price') { show('price'); priceSetup(); }
  else if (m === 'rare') openRare();
  else if (m === 'hl') openHl();
  else if (m === 'height') { show('price'); heightSetup(); $('sub').textContent = 'Guess the height'; }
  else if (m === 'case') openCase();
  else if (m && m in PARTY) openParty(m);
  else if (m) { mode = Number(m); save('carMode', mode); show('menu'); }
};

const openOnline = (m: number) => {
  show('price');
  quizSetup(m);
  $('sub').textContent = MODES[m][0] + ' online';
};
const openHl = () => { show('price'); hlSetup(); $('sub').textContent = 'Higher or lower'; };
const openCase = () => { show('price'); caseSetup(); $('sub').textContent = 'CS2 case battle'; };
const openParty = (m: string) => { show('price'); partySetup(m as keyof typeof PARTY); };
const openRare = () => { show('price'); rareSetup(); $('sub').textContent = 'Rare finds'; };
$('qonline').onclick = () => openOnline(mode);

const safeAmount = () => { const i = [...SAFE].reverse().find(i => i < S.level); return i === undefined ? 0 : PRIZES[i]; };

function start(cat: string) {
  S = {cat, level: 0, used: new Set(), life: {l50: true, laud: true, lphone: true}, cur: null, sel: null, busy: false, time: 0};
  (['l50', 'laud', 'lphone'] as const).forEach(id => $(id).classList.remove('used'));
  $('sub').textContent = `${L(MODES[mode][0], 'Armeija')}: ${title(cat)}`;
  $('answers').hidden = typed(); $('typed').hidden = !typed();
  show('play');
  lock(true);
  next();
}

// true = shimmer placeholder, string = show photo, falsy = hide.
function setPhoto(src: string | boolean | undefined) {
  $('photo').hidden = !src;
  $('photo').classList.toggle('loading', !!src);
  if (typeof src === 'string') $<HTMLImageElement>('pic').src = src;
}
$('pic').onload = () => $('photo').classList.remove('loading');
$('pic').onerror = () => setPhoto(false);

const draw = (level: number) => drawQuestion(S.cat, (level < 5 ? 1 : level < 10 ? 2 : 3) as Difficulty, S.used);
async function next() {
  $('q').textContent = L('Loading…', 'Ladataan…'); $('answers').innerHTML = ''; setPhoto(true);
  const v = visit, {q, src} = await (S.ahead ?? draw(S.level));
  if (v !== visit) return;
  S.cur = q; S.busy = false; S.sel = null;
  if (src) setPhoto(src);
  else if (q.img) photo(q.img).then(s => { if (S.cur === q) setPhoto(s); });
  else setPhoto(false);
  $('q').textContent = q.q;
  q.opts.forEach((o, i) => {
    const b = document.createElement('button');
    b.className = 'ans';
    b.innerHTML = `<b>${'ABCD'[i]}</b>`;
    b.append(Object.assign(document.createElement('span'), {textContent: o}));
    b.onclick = () => pick(b);
    $('answers').append(b);
  });
  $('qlabel').innerHTML = `${L('Question', 'Kysymys')} ${S.level + 1}/15 &nbsp;·&nbsp; <b>${euro(PRIZES[S.level])}</b>`;
  $('status').textContent = '';
  $('prog').style.width = S.level / 15 * 100 + '%';
  renderLadder();
  startTimer();
  lock(false);
  if (typed()) { word.value = ''; word.classList.remove('sel', 'ok', 'bad'); word.focus({preventScroll: true}); }
  S.ahead = S.level < 14 ? draw(S.level + 1) : undefined;
  S.ahead?.then(n => { if (n.q.img) photo(n.q.img); });
}

function renderLadder() {
  $('ladder').innerHTML = PRIZES.map((p, i) =>
    `<li class="${SAFE.includes(i) ? 'safe' : ''} ${i === S.level ? 'cur' : ''} ${i < S.level ? 'done' : ''}"><span>${i + 1}</span><span>${euro(p)}</span></li>`).join('');
}

function startTimer() {
  clearInterval(tick);
  $('timer').hidden = !OPT.timer;
  if (!OPT.timer) return;
  S.time = 30;
  const draw = () => { $('timer').textContent = String(S.time); $('timer').classList.toggle('low', S.time <= 5); };
  draw();
  tick = setInterval(() => {
    if (S.busy || dlg.open) return; // paused during reveals and lifeline dialogs
    S.time--; draw();
    if (S.time > 0) { if (S.time <= 5) SFX.tick(); return; }
    clearInterval(tick);
    S.busy = true; lock(true); reveal(); SFX.bad();
    later(() => end(false, safeAmount(), `${L("Time's up. The answer was", 'Aika loppui. Oikea vastaus oli')} <b>${cur().a}</b>.` + learn()), 1500);
  }, 1000);
}

const buttons = () => [...$('answers').children] as HTMLButtonElement[];
const text = (b: HTMLElement) => b.lastChild!.textContent!;
const lock = (on: boolean) => {
  buttons().forEach(b => b.disabled = on);
  $('typed').inert = on;
  (['l50', 'laud', 'lphone', 'walk'] as const).forEach(id => ($(id) as HTMLButtonElement).disabled = on || (id !== 'walk' && !S.life[id]));
};
const reveal = () => buttons().forEach(b => { if (text(b) === cur().a) b.classList.add('ok'); });
const learn = () => {
  if (cur().why) return `<p>${cur().why}</p>`;
  const t = cur().pic ?? cur().img;
  return t && !t.startsWith('https://') ? `<p><a href="${wikiUrl(t)}" target="_blank" rel="noopener">Read about the ${t} on Wikipedia →</a></p>` : '';
};

function pick(btn: HTMLButtonElement) {
  if (S.busy || btn.disabled) return;
  if (OPT.confirm && !OPT.fast && S.sel !== btn) {
    buttons().forEach(b => b.classList.remove('sel'));
    btn.classList.add('sel'); S.sel = btn; SFX.sel();
    $('status').textContent = L('Final answer? Click it again or press Enter to lock it in.', 'Lopullinen vastaus? Klikkaa uudelleen tai lukitse Enterillä.');
    return;
  }
  answer(btn);
}

// Typed ranks: case, dots and one typo are forgiven, but another real rank is never a typo (alikersantti, ylikersantti).
const word = $<HTMLInputElement>('word');
$('typed').onsubmit = e => {
  e.preventDefault();
  if (!norm(word.value)) return;
  const ranks = [...new Set(CATS[S.cat].insignia!.flat().map(r => r.split('=')[0])), 'Aliluutnantti']; // navy rank, one letter from yliluutnantti
  answer(word, ranks[match({text: '', answers: ranks.map(name => ({name, rare: false, keys: [norm(name)]}))}, word.value)] ?? '');
};

function answer(btn: HTMLElement, said = text(btn)) {
  if (S.busy) return;
  S.busy = true; S.sel = null;
  clearInterval(tick);
  lock(true);
  btn.classList.add('sel'); SFX.sel();
  $('status').textContent = L('Locked in…', 'Lukittu…');
  later(() => {
    const right = said === cur().a;
    reveal();
    if (right) btn.classList.add('ok');
    $('status').textContent = cur().why ?? '';
    if (!right) btn.classList.add('bad');
    if (right) SFX.ok(); else SFX.bad();
    later(() => {
      if (!right) return end(false, safeAmount(), `${L('The correct answer was', 'Oikea vastaus oli')} <b>${cur().a}</b>.` + learn());
      if (S.level === 14) return end(true, PRIZES[14], L('You answered all 15 questions!', 'Vastasit kaikkiin 15 kysymykseen oikein!'));
      S.level++;
      next();
    }, OPT.fast ? 700 : 1800);
  }, OPT.fast ? 0 : 1500);
}

// buttons: [returnValue, text]; first is the primary action.
function dialog(heading: string, html: string, btns: [string, string][] = [['ok', 'OK']], extra = '') {
  dlg.onclose = null; dlg.returnValue = '';
  $('dt').textContent = heading; $('db').innerHTML = html;
  $('dbtns').innerHTML = btns.map(([v, t], i) => `<button class="big${i ? ' alt' : ''}" value="${v}">${t}</button>`).join('') + extra;
  dlg.showModal();
}

function end(won: boolean, amount: number, msg: string) {
  clearInterval(tick);
  const s = STATS[S.cat] ??= {best: 0, played: 0, wins: 0};
  s.played++; s.best = Math.max(s.best, amount); if (won) s.wins++;
  save('carStats', STATS);
  if (won) { SFX.win(); $('prog').style.width = '100%'; }
  dialog(won ? L('Millionaire!', 'Miljonääri!') : L('Game over', 'Peli päättyi'),
    `<p>${msg}</p><p>${L('You leave with', 'Voittosi:')} <span class="money">${euro(amount)}</span></p>`,
    [['again', L('Play again', 'Pelaa uudelleen')], ['menu', L('Categories', 'Kategoriat')]], `<button type="button" class="big alt" id="share">${L('Share', 'Jaa')}</button>`);
  $('share').onclick = () => {
    const msg = L(`I won ${euro(amount)} on Guess the Car (${title(S.cat)}). Can you beat it?`, `Voitin ${euro(amount)} Guess the Car -visassa (${title(S.cat)}). Pystytkö parempaan?`);
    if (navigator.share) navigator.share({text: msg, url: location.href}).catch(() => {});
    else navigator.clipboard?.writeText(`${msg} ${location.href}`).then(() => { $('share').textContent = L('Link copied', 'Linkki kopioitu'); }, () => {});
  };
  dlg.onclose = () => dlg.returnValue === 'again' ? start(S.cat) : show('menu');
}

const hidden = () => buttons().filter(b => b.classList.contains('hide')).map(text);
const useLife = (id: Lifeline) => { S.life[id] = false; ($(id) as HTMLButtonElement).disabled = true; $(id).classList.add('used'); SFX.life(); };

$('l50').onclick = () => {
  useLife('l50');
  shuffle(buttons().filter(b => text(b) !== cur().a)).slice(0, 2).forEach(b => {
    b.classList.add('hide'); b.disabled = true;
    if (S.sel === b) { b.classList.remove('sel'); S.sel = null; }
  });
  if (typed()) $('status').textContent = cur().opts.filter(o => !hidden().includes(o)).join(' vai ') + '?';
};

$('laud').onclick = () => {
  useLife('laud');
  const gone = hidden();
  const accuracy = 0.95 - S.level * 0.04; // audience gets less sure as questions get harder
  const w = cur().opts.map(o => gone.includes(o) ? 0 : (o === cur().a && Math.random() < accuracy ? 40 + rnd(40) : 5 + rnd(30)));
  const sum = w.reduce((a, b) => a + b, 0);
  const pct = w.map(x => Math.round(x / sum * 100));
  dialog(L('Ask the audience', 'Kysy yleisöltä'), `<div class="bars">${pct.map((p, i) => `<div class="bar"><span>${p}%</span><i style="height:${p}%"></i><b>${typed() ? cur().opts[i] : 'ABCD'[i]}</b></div>`).join('')}</div>`);
};

$('lphone').onclick = () => {
  useLife('lphone');
  const left = cur().opts.filter(o => !hidden().includes(o));
  const knows = Math.random() < 0.95 - S.level * 0.045;
  const guess = knows ? cur().a : left[rnd(left.length)];
  const letter = 'ABCD'[cur().opts.indexOf(guess)];
  const g = `<b>${typed() ? '' : letter + ', '}${guess}</b>`;
  const line = knows && S.level < 10 ? L(`Oh, I know this one. It's ${g}. Definitely.`, `Tämän minä tiedän. Se on ${g}. Ehdottomasti.`)
    : knows ? L(`I think it's ${g}. Pretty sure, but don't quote me.`, `Luulen, että se on ${g}. Melko varma, mutta älä lainaa minua.`)
    : L(`Honestly, no idea. If I had to guess, ${g}? Sorry.`, `Ei aavistustakaan. Jos pitäisi arvata, ${g}? Sori.`);
  dialog(L('Phone a friend', 'Soita kaverille'), `<p>“${line}”</p>`);
};

$('walk').onclick = () => {
  const amount = S.level ? PRIZES[S.level - 1] : 0;
  dialog(L('Walk away?', 'Luovutatko?'), `<p>${L('Stop here and keep', 'Lopetatko tähän ja pidät')} <span class="money">${euro(amount)}</span>?</p>`, [['no', L('Keep playing', 'Jatka peliä')], ['yes', L('Take the money', 'Ota rahat')]]);
  dlg.onclose = () => { if (dlg.returnValue === 'yes') end(false, amount, `${L('You walked away. The answer was', 'Luovutit. Oikea vastaus oli')} <b>${cur().a}</b>.` + learn()); };
};

document.onkeydown = e => {
  if (dlg.open || typed() || !$('play').classList.contains('on') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const i = k.length === 1 ? Math.max('abcd'.indexOf(k), '1234'.indexOf(k)) : -1;
  const life = ({f: 'l50', h: 'laud', p: 'lphone', w: 'walk'} as Record<string, string>)[k];
  if (i >= 0 && buttons()[i]) pick(buttons()[i]);
  else if (k === 'enter' && S.sel) answer(S.sel);
  else if (life && !($(life) as HTMLButtonElement).disabled) $(life).click();
  else return;
  e.preventDefault();
};

function show(id: 'home' | 'menu' | 'play' | 'price') {
  clearInterval(tick); visit++;
  if (id !== 'price') leaveOnline();
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  scrollTo(0, 0);
  $('mode').hidden = id === 'home';
  $('mode').textContent = id === 'menu' || id === 'play' ? L('Home', 'Koti') : 'Home';
  document.documentElement.lang = id === 'menu' ? L('en', 'fi') : 'en';
  if (id === 'home' || id === 'price') $('sub').textContent = id === 'price' ? 'Guess the price' : 'Quiz and party games';
  if (id !== 'menu') return;
  const [name, extra] = MODES[mode];
  document.querySelectorAll<HTMLElement>('[data-fi]').forEach(e => { e.dataset.en ??= e.innerHTML; e.innerHTML = L(e.dataset.en, e.dataset.fi!); });
  $('sub').textContent = L(name, 'Armeija');
  const all = Object.values(STATS);
  const best = Math.max(load('carBest', 0), ...all.map(s => s.best));
  const played = all.reduce((n, s) => n + s.played, 0);
  $('best').textContent = played ? L(`Best win ${euro(best)} · ${played} games played`, `Paras voitto ${euro(best)} · ${played} peliä pelattu`) : '';
  const keys = carKeys();
  const groups: [string, string[]][] = extra ? [[L(name, 'Armeija'), Object.keys(extra)]] : [
    ['Mixed', ['All', ...keys.filter(k => CATS[k].pick)]],
    ['Trivia', keys.filter(k => !CATS[k].brands && !CATS[k].pick && !CATS[k].series && !CATS[k].make)],
    ['By brand', keys.filter(k => CATS[k].make)],
    ['By country', keys.filter(k => CATS[k].brands)],
    ['Motorsport', keys.filter(k => CATS[k].series)],
  ];
  const tile = (k: string) => {
    const s = STATS[k];
    return `<button class="cat${CATS[k]?.series ? ' series' : ''}" data-cat="${k}"><span class="code">${k === 'All' ? 'ALL' : CATS[k].code}</span>`
      + `<span class="name">${title(k)}</span><span class="meta">${L(subtitle(k), subtitle(k).replace('questions', 'kysymystä'))}</span>`
      + (s ? `<span class="score">${L('Best', 'Paras')} ${euro(s.best)} · ${s.played} ${L('played', 'pelattu')}${s.wins ? ` · ${L('won', 'voitettu')} ${s.wins}×` : ''}</span>` : '') + '</button>';
  };
  $('cats').innerHTML = groups.map(([name, ks]) => `<h3 class="group">${name}</h3><div class="tiles">${ks.map(tile).join('')}</div>`).join('');
}
$('cats').onclick = e => { const b = (e.target as Element).closest<HTMLElement>('.cat'); if (b) start(b.dataset.cat!); };
show('home');
const invite = new URLSearchParams(location.search), g = invite.get('g'); // invite link: ?join=CODE&g=price, hl, rare, height, case, skins, upgrade, auction or a quiz mode number
if (invite.has('join')) { paint(g ?? 'price'); if (g === 'rare') openRare(); else if (g === 'hl') openHl(); else if (g === 'case') openCase(); else if (g && g in PARTY) openParty(g); else if (g === 'height') { show('price'); heightSetup(); } else if (g !== null && g !== 'price' && MODES[Number(g)]) openOnline(Number(g)); else { show('price'); priceSetup(); } }

// Test hook for the Playwright smoke tests (dev server only).
if (import.meta.env.DEV) Object.assign(window, {game: {start, questionPool, get S() { return S; }}});
// The browser tab follows the top bar, whoever writes it.
const tabTitle = () => { document.title = $('home').classList.contains('on') ? 'Guess the Car' : $('sub').textContent!; };
new MutationObserver(tabTitle).observe($('sub'), {childList: true});
tabTitle();

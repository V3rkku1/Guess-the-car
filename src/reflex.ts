import { board, type Player } from './price';
import { esc } from './util';
import { SFX } from './sound';

// Reaction duel and Aim duel: every player's own browser measures the time, so lag does not matter.
// shortcut: the times are trusted, fine among friends; check them on a server if strangers ever compete.
export const TARGETS = 15;
// Same delay and target spots (percent of the field) for everyone. The first target starts the clock.
export const reflexRound = () => ({delay: 1500 + Math.random() * 3500, spots: Array.from({length: TARGETS + 1}, () => [Math.random() * 100, Math.random() * 100])});
export type Reflex = ReturnType<typeof reflexRound>;
// Up to 100 points relative to the fastest time, which gets 50 more. No time (false start) = 0.
export function scoreTimes(ps: Player[]) {
  const top = Math.min(...ps.filter(p => p.guess).map(p => p.guess!));
  for (const p of ps) { p.best = !!p.guess && p.guess === top; p.pts = p.guess ? Math.round(100 * top / p.guess) + (p.best ? 50 : 0) : 0; p.score += p.pts; }
}
const three = [200, 400, null].map(guess => ({name: '', score: 0, guess}) as Player);
scoreTimes(three);
console.assert(three.map(p => p.score).join() === '150,50,0', 'reflex points');

const ms = (aim: boolean, t: number) => aim ? (t / 1000).toFixed(2) + ' s' : Math.round(t) + ' ms';
const top = (round: number, of: number, done: number, text: string) => `<div class="prog"><i style="width:${done / of * 100}%"></i></div><p class="qlabel">Round ${round} of ${of}</p><h2 class="q">${text}</h2>`;
export const reflexAsk = (aim: boolean, round: number, of: number, done?: boolean) => top(round, of, round - 1, aim ? `Hit ${TARGETS} targets` : 'Wait for green')
  + (done ? '<p class="hint">Done. Waiting for the others…</p>' : aim ? '<div class="field" id="field"></div><p class="hint">The first target starts the clock.</p>'
    : '<button class="react" id="react">Wait…</button><p class="hint">Press as soon as it turns green. Too early scores nothing.</p>');
export const reflexReveal = (aim: boolean, round: number, of: number, ps: Player[]) => top(round, of, round, aim ? 'Fastest hands' : 'Fastest reaction')
  + `<ol class="presults">${[...ps].sort((a, b) => (a.guess || Infinity) - (b.guess || Infinity)).map(p => `<li class="${p.best ? 'win' : ''}"><span>${esc(p.name)}</span>
    <span>${p.guess ? ms(aim, Number(p.guess)) : aim ? 'Not finished' : 'Too early'}</span><b>+${Number(p.pts)}</b></li>`).join('')}</ol>${round === of ? '<h3 class="group">Final scores</h3>' : ''}${board(ps, round === of)}`;

// Wires up the round on screen; send gets the time in ms, or null for a false start.
export function playReflex(aim: boolean, {delay, spots}: Reflex, send: (time: number | null) => void) {
  let start = 0;
  if (!aim) {
    const b = document.getElementById('react')!;
    const timer = setTimeout(() => { b.classList.add('go'); b.textContent = 'Now!'; requestAnimationFrame(t => { start = t; }); }, delay);
    const hit = () => { clearTimeout(timer); send(start ? performance.now() - start : null); };
    b.onpointerdown = hit;
    b.onkeydown = e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) hit(); };
    b.focus();
    return;
  }
  const field = document.getElementById('field')!;
  const show = (i: number) => {
    field.innerHTML = `<button aria-label="Target ${i} of ${TARGETS}" style="left:calc((100% - 52px) * ${Number(spots[i][0]) / 100});top:calc((100% - 52px) * ${Number(spots[i][1]) / 100})">${i || ''}</button>`;
    const b = field.firstElementChild as HTMLButtonElement;
    const hit = () => {
      if (!i) start = performance.now(); else SFX.tick();
      if (i === spots.length - 1) send(performance.now() - start); else show(i + 1);
    };
    b.onpointerdown = hit;
    b.onkeydown = e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) hit(); };
    if (document.activeElement === document.body) b.focus({preventScroll: true});
  };
  show(0);
}

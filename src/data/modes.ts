import { CATS } from './cars';
import { FOOTBALL } from './football';
import { MILITARY } from './military';
import { ODD } from './odd';
import { TV } from './tv';

// Quiz modes: [name, subtitle, categories]; Cars (null) gets every category no other mode claims.
export const MODES = [['Cars', 'A millionaire-style quiz for car people', null], ['Football', 'A millionaire-style quiz for football fans', FOOTBALL],
  ['Military', 'Miljonäärivisa tuleville varusmiehille', MILITARY], ['TV shows', 'Guess the TV show from one frame', TV],
  ['Odd one out', 'Three belong together. Spot the one that does not.', ODD]] as const;
export const carKeys = () => Object.keys(CATS).filter(k => !MODES.some(m => m[2] && k in m[2]));
export const catsOf = (m: number) => MODES[m][2] ? Object.keys(MODES[m][2]!) : ['All', ...carKeys()];

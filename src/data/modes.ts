import { CATS } from './cars';
import { FLAGS } from './flags';
import { FOOTBALL } from './football';
import { GAMING } from './gaming';
import { MILITARY } from './military';
import { ODD } from './odd';
import { CAPITAL_CITIES, LANDMARKS, LOGOS } from './quizzes';
import { TV } from './tv';

// Quiz modes: [name, categories]; Cars (null) gets every category no other mode claims.
export const MODES = [['Cars', null], ['Football', FOOTBALL],
  ['Military', MILITARY], ['TV shows', TV],
  ['Odd one out', ODD], ['Gaming', GAMING], ['Guess the country', FLAGS],
  ['Guess the logo', LOGOS], ['Guess the capital', CAPITAL_CITIES], ['Guess the landmark', LANDMARKS]] as const;
export const carKeys = () => Object.keys(CATS).filter(k => !MODES.some(m => m[1] && k in m[1]));
// For online games, which only have answer buttons: no typed categories.
export const catsOf = (m: number) => MODES[m][1] ? Object.keys(MODES[m][1]!).filter(k => !CATS[k].typed) : ['All', ...carKeys()];

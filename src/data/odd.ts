import type { Category } from './cars';

// Odd one out: three things share something, one does not. odd = which generators ('' = all of them).
export const ODD: Record<string, Category> = {
  OddMixed: {code: 'MIX', title: 'Everything mixed', odd: '', t2: [], t3: []},
  OddCars: {code: 'CAR', title: 'Car brands & models', odd: 'cars', t2: [], t3: []},
  OddSport: {code: 'F1', title: 'Motorsport champions', odd: 'sport', t2: [], t3: []},
  OddTV: {code: 'TV', title: 'TV shows', odd: 'tv', t2: [], t3: []},
};

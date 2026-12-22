import type { Category } from './cars';

// TV shows mode: "Which TV show is this frame from?" built from shows.json (npm run shows). shows = genre, '' = all.
export const TV: Record<string, Category> = {
  Shows: {code: 'TV', title: 'All TV shows', shows: '', t2: [], t3: []},
  Comedy: {code: 'LOL', title: 'Comedy', shows: 'Comedy', t2: [], t3: []},
  Drama: {code: 'DRAMA', title: 'Drama', shows: 'Drama', t2: [], t3: []},
  Crime: {code: 'CRIME', title: 'Crime', shows: 'Crime', t2: [], t3: []},
  SciFi: {code: 'SCIFI', title: 'Sci-fi & fantasy', shows: 'Science-Fiction|Fantasy|Supernatural', t2: [], t3: []},
  Animated: {code: 'TOON', title: 'Animated', shows: 'Animation', t2: [], t3: []},
};

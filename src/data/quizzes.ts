import type { Category } from './cars';
import { FLAGS } from './flags';

// Guess the logo, capital and landmark. The pictures are in pictures.ts, the capitals in capitals.ts.
export const LOGOS: Record<string, Category> = {
  AllLogos: {code: 'ALL', title: 'All logos', pics: ['CarLogos', 'TechLogos', 'GameLogos', 'BrandLogos'], t2: [], t3: []},
  CarLogos: {code: 'CAR', title: 'Car brands', pics: ['CarLogos'], t2: [], t3: []},
  TechLogos: {code: 'APP', title: 'Apps & tech', pics: ['TechLogos'], t2: [], t3: []},
  GameLogos: {code: 'GAME', title: 'Gaming', pics: ['GameLogos'], t2: [], t3: []},
  BrandLogos: {code: 'SHOP', title: 'Sport, food & airlines', pics: ['BrandLogos'], t2: [], t3: []},
};
export const CAPITAL_CITIES: Record<string, Category> = Object.fromEntries(Object.entries(FLAGS).map(([k, c]) =>
  [k.replace('Flags', 'Capitals'), {code: c.code, title: c.title, capitals: c.flags, t2: [], t3: []}]));
export const LANDMARKS: Record<string, Category> = {
  WorldSights: {code: 'ALL', title: 'The whole world', pics: ['EuropeSights', 'AsiaSights', 'AmericasSights', 'AfricaOceaniaSights'], t2: [], t3: []},
  EuropeSights: {code: 'EU', title: 'Europe', pics: ['EuropeSights'], t2: [], t3: []},
  AsiaSights: {code: 'AS', title: 'Asia', pics: ['AsiaSights'], t2: [], t3: []},
  AmericasSights: {code: 'AM', title: 'North & South America', pics: ['AmericasSights'], t2: [], t3: []},
  AfricaOceaniaSights: {code: 'AF', title: 'Africa & Oceania', pics: ['AfricaOceaniaSights'], t2: [], t3: []},
};
export const QUIZZES = {...LOGOS, ...CAPITAL_CITIES, ...LANDMARKS};

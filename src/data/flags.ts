import type { Category } from './cars';

// Guess the country: ISO codes per continent, [easy, medium, hard]. Names come from the browser (Intl.DisplayNames).
// Skipped: a country-name table and bundled flag files.
const REGIONS: Record<string, string[]> = {
  Europe: ['GB FR DE IT ES SE FI NO DK CH GR PT NL BE IE PL', 'UA RU AT CZ HU IS HR RO BG RS EE LT LV SK CY', 'LU MT SI BA AL MK ME MD BY XK LI MC SM AD VA'],
  Asia: ['JP CN KR IN TR IL SA TH VN ID PK IR KP PH SG AE', 'IQ QA MY LB SY AF KZ MN NP BD LK GE AM AZ KW PS TW', 'JO MM KH LA UZ BH OM YE MV BT KG TJ TM BN TL'],
  Africa: ['ZA EG NG KE MA DZ ET GH CM SN TN SO UG TZ CI LY ZW MG', 'RW SD CD AO ZM NA BW ML MZ MU SC SS LR NE GA CG TG BI', 'BJ BF CF TD KM CV DJ GQ ER GM GN GW LS MW MR ST SL SZ'],
  Americas: ['US CA MX BR AR CL CO CU JM PE UY VE', 'EC PY BO PA CR HT DO GT HN NI SV BS TT BB', 'BZ GY SR GD LC VC DM AG KN'],
  Oceania: ['AU NZ FJ PG WS TO', 'SB VU KI NR TV', 'PW MH FM CK NU'],
};
export const regionsOf = (key: string) => (key ? [REGIONS[key]] : Object.values(REGIONS)).map(r => r.map(l => l.split(' ')));
// Flags too alike to be told apart: never in the same question.
export const TWINS = ['ID MC', 'RO TD'];

export const FLAGS: Record<string, Category> = {
  WorldFlags: {code: 'ALL', title: 'All countries', flags: '', t2: [], t3: []},
  EuropeFlags: {code: 'EU', title: 'Europe', flags: 'Europe', t2: [], t3: []},
  AsiaFlags: {code: 'AS', title: 'Asia', flags: 'Asia', t2: [], t3: []},
  AfricaFlags: {code: 'AF', title: 'Africa', flags: 'Africa', t2: [], t3: []},
  AmericasFlags: {code: 'AM', title: 'North & South America', flags: 'Americas', t2: [], t3: []},
  OceaniaFlags: {code: 'OC', title: 'Oceania', flags: 'Oceania', t2: [], t3: []},
};

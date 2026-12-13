import type { Rng } from '../rng';

export const FIRST_NAMES = [
  'Aiko', 'Amara', 'Andrei', 'Ana', 'Bea', 'Bilal', 'Camille', 'Chidi', 'Dara', 'Dmitri', 'Elena', 'Emeka', 'Farah', 'Felix',
  'Gwen', 'Hana', 'Hugo', 'Ines', 'Ivan', 'Jae', 'Jonah', 'Kalani', 'Kofi', 'Lena', 'Leo', 'Luca', 'Maya', 'Mateo', 'Mira',
  'Nadia', 'Nico', 'Noor', 'Olu', 'Oskar', 'Priya', 'Quinn', 'Rafael', 'Rhea', 'Rosa', 'Sami', 'Sanne', 'Selin', 'Tariq',
  'Tess', 'Theo', 'Uma', 'Vera', 'Wes', 'Xiu', 'Yara', 'Yusuf', 'Zane', 'Zofia', 'Arjun', 'Bram', 'Cleo', 'Dev', 'Esme',
  'Femi', 'Greta', 'Hector', 'Isla', 'Joon', 'Kira', 'Lars', 'Marisol', 'Nell', 'Omar', 'Pia', 'Ravi', 'Sol', 'Tomas',
];

export const LAST_NAMES = [
  'Abernathy', 'Achebe', 'Albescu', 'Brennan', 'Castellano', 'Chen', 'Dalgaard', 'Delacroix', 'Eriksen', 'Fairweather',
  'Ferreira', 'Galloway', 'Haddad', 'Holm', 'Ishikawa', 'Jovanovic', 'Kaplan', 'Kowalski', 'Lindqvist', 'Mbeki', 'Moreau',
  'Nakamura', 'Novak', 'Okafor', 'Oyelaran', 'Petrov', 'Quintero', 'Rahman', 'Rossi', 'Sato', 'Sorensen', 'Thorne',
  'Uddin', 'Valdez', 'Vance', 'Whitlock', 'Yilmaz', 'Zielinski', 'Ashworth', 'Bellamy', 'Caruso', 'Draper', 'Everly',
  'Fontaine', 'Greaves', 'Hartley', 'Iwu', 'Jensen', 'Kerr', 'Lowell', 'Marlow', 'Nwosu', 'Orsini', 'Pemberton', 'Reyes',
];

export const DISTRICTS = ['Eastgate', 'Millbrook', 'Riverside', 'Old Harbour', 'Crown Quarter', 'Linden Park', 'Cliffside', 'Northfield', 'Docklands', 'Ashby Hill'];
export const CITY = 'Port Halden';

export const personName = (r: Rng) => `${r.pick(FIRST_NAMES)} ${r.pick(LAST_NAMES)}`;
export const firstName = (full: string) => full.split(' ')[0];

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 22);
}

export function username(r: Rng, name: string): string {
  const [f, l = 'x'] = name.toLowerCase().split(' ');
  const style = r.int(0, 3);
  if (style === 0) return `${f}.${l}`;
  if (style === 1) return `${f}${r.int(10, 99)}`;
  if (style === 2) return `${f[0]}${l}`;
  return `${f}_${l.slice(0, 3)}${r.int(1, 9)}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

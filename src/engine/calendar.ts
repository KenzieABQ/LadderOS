import { MONTHS, SEASONS, TIME, WEEKDAYS } from '../config/economy';

// Day 1 is Monday 1 March, Year 1 (fictional 360-day calendar: 12 months × 30 days).
const START_OFFSET = 60; // day-of-year offset so day 1 = 1 Mar

export function dateOf(day: number) {
  const d = day - 1 + START_OFFSET;
  const year = 1 + Math.floor(d / TIME.year);
  const doy = d % TIME.year;
  const month = Math.floor(doy / 30);
  const dom = (doy % 30) + 1;
  const weekday = (day - 1) % 7;
  const season = Math.floor((day - 1) / TIME.season) % 4;
  return { year, month, dom, weekday, season, monthName: MONTHS[month], weekdayName: WEEKDAYS[weekday], seasonName: SEASONS[season] };
}

export function fmtDate(day: number, withYear = false): string {
  const d = dateOf(day);
  return `${d.weekdayName} ${d.dom} ${d.monthName}${withYear ? `, Year ${d.year}` : ''}`;
}

export function fmtTime(minute: number, h24 = true): string {
  // the game day runs past midnight (until 02:00), so wrap rather than clamp
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  if (h24) return `${String(h).padStart(2, '0')}:${mm}`;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

export const weekOf = (day: number) => Math.floor((day - 1) / 7) + 1;
export const seasonIndex = (day: number) => Math.floor((day - 1) / TIME.season);
export const yearOf = (day: number) => dateOf(day).year;
export const isWeekend = (day: number) => dateOf(day).weekday >= 5;
/** Days until the next weekly settlement (payday/rent happens when day % 7 === 0 is completed). */
export const daysToWeekEnd = (day: number) => 7 - ((day - 1) % 7);
export const daysToSeasonEnd = (day: number) => TIME.season - ((day - 1) % TIME.season);

export function money(n: number, cents = false): string {
  const neg = n < 0;
  const v = Math.abs(n);
  const s = v.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  return `${neg ? '−' : ''}$${s}`;
}

export function shortMoney(n: number): string {
  const neg = n < 0;
  const v = Math.abs(n);
  let s: string;
  if (v >= 1e9) s = (v / 1e9).toFixed(2) + 'B';
  else if (v >= 1e6) s = (v / 1e6).toFixed(2) + 'M';
  else if (v >= 1e4) s = (v / 1e3).toFixed(1) + 'k';
  else s = Math.round(v).toLocaleString('en-US');
  return `${neg ? '−' : ''}$${s}`;
}

/** Convert game days to play hours using the 8-minute day. */
export const daysToHours = (days: number) => (days * TIME.realMinutesPerDay) / 60;

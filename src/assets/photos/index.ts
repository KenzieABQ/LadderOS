import credits from './credits.json';

/** Real photos used by the in-game websites. All are CC BY 2.0 from the Open Images dataset; see PHOTO_CREDITS. */
const files = import.meta.glob('./*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const PHOTOS: Record<string, string> = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.slice(2, -5), v]));
export const photo = (key: string): string | undefined => PHOTOS[key];

export interface PhotoCredit { author: string; title: string; source: string; license: string }
export const PHOTO_CREDITS = credits as Record<string, PhotoCredit>;

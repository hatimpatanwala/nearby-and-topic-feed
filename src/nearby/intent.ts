import { CATEGORIES, type Category } from './categories';

export interface Intent {
  /** What to look for: a known category, or free text matched against place names. */
  target: { kind: 'category'; category: Category } | { kind: 'name'; text: string } | { kind: 'empty' };
  /** "pharmacies in Kothrud" -> "Kothrud". */
  place?: string;
  /** "within 2 km" -> 2000. */
  radiusM?: number;
  openNow: boolean;
}

const NOT_A_PLACE = /^(me|here|by|my (area|location|place|home|house|office)|this area|the area|a hurry|an hour|an emergency|town)$/;

const FILLER = new Set(
  ('a an and any around at best can close closest find for get good have help i im in is it looking me my near nearby nearest ' +
    'need of on open please places place shop shops show some somewhere store stores that the there to want where which with now ' +
    'buy today tonight right us we someone something').split(' '),
);

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every phrase with its category, longest first, so "dry cleaning" is tried before shorter overlaps. */
const PHRASES = CATEGORIES.flatMap((category) => category.phrases.map((phrase) => ({ phrase, category })))
  .sort((a, b) => b.phrase.length - a.phrase.length)
  .map(({ phrase, category }) => ({ category, pattern: new RegExp(`\\b${escapeRegExp(phrase)}s?\\b`) }));

/**
 * Turns a plain-language request into a structured search.
 * It is a rule-based parser on purpose: instant, free, testable, and it needs no API key in the browser.
 */
export function parseIntent(query: string): Intent {
  let text = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}.,&\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let radiusM: number | undefined;
  text = text.replace(/\b(?:within|under|less than|in)?\s*(\d+(?:\.\d+)?)\s*(km|kms|kilomet(?:er|re)s?|m|met(?:er|re)s?)\b/, (_all, amount, unit) => {
    const metres = Number(amount) * (String(unit).startsWith('k') ? 1000 : 1);
    radiusM = Math.min(Math.max(metres, 200), 20_000);
    return ' ';
  });

  let openNow = false;
  text = text.replace(/\b(?:open (?:right )?now|open late|open today|still open|24x7|24 hours?)\b/, () => {
    openNow = true;
    return ' ';
  });

  let place: string | undefined;
  text = text.replace(/\s+/g, ' ').trim();
  text = text.replace(/\b(?:in|near|around|at|close to|next to)\s+([^,]+(?:,.*)?)$/, (all, candidate: string) => {
    const name = candidate.trim();
    if (NOT_A_PLACE.test(name)) return ' ';
    // "near a good dentist": the words after "near" are the need, not a location.
    if (PHRASES.some(({ pattern }) => pattern.test(name)) && !PHRASES.some(({ pattern }) => pattern.test(text.replace(all, ' ')))) {
      return all;
    }
    place = name;
    return ' ';
  });

  const match = PHRASES.find(({ pattern }) => pattern.test(text));
  if (match) return { target: { kind: 'category', category: match.category }, place, radiusM, openNow };

  const name = text
    .split(/[\s,]+/)
    .filter((word) => word && !FILLER.has(word))
    .join(' ');
  return { target: name.length > 1 ? { kind: 'name', text: name } : { kind: 'empty' }, place, radiusM, openNow };
}

import type { FeedItem, SourceId } from './types';

export type Order = 'mixed' | 'newest';

const MAX_PER_CREATOR = 2;
const MAX_AGE_DAYS = 60;
/** Video first in each round: it gives the feed its shape. */
const MIX_ORDER: readonly SourceId[] = ['dailymotion', 'mastodon', 'peertube', 'devto'];
/** Public feeds are unmoderated. This only hides the obvious cases; real moderation is a next step. */
const STRONG_LANGUAGE = /\b(?:fuck\w*|shit\w*|cunts?|retard\w*|nigg\w*|fagg?ots?|porn\w*|nsfw|xxx)\b/i;

const titleKey = (item: FeedItem): string =>
  (item.title ?? item.text ?? '').toLowerCase().replace(/https?:\S+/g, '').replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 80);

const newestFirst = (a: FeedItem, b: FeedItem): number => b.publishedAt.getTime() - a.publishedAt.getTime();

/** Removes repeats, stops one busy account from filling the feed, and drops old or wrongly dated items. */
export function clean(items: FeedItem[], now = Date.now()): FeedItem[] {
  const ids = new Set<string>();
  const titles = new Set<string>();
  const perCreator = new Map<string, number>();
  return [...items].sort(newestFirst).filter((item) => {
    const age = now - item.publishedAt.getTime();
    if (!(age > -3_600_000 && age < MAX_AGE_DAYS * 86_400_000)) return false;
    if (STRONG_LANGUAGE.test(`${item.title ?? ''} ${item.text ?? ''}`)) return false;
    const key = titleKey(item);
    const creator = `${item.source}:${item.creator.url ?? item.creator.name}`;
    const count = perCreator.get(creator) ?? 0;
    if (ids.has(item.id) || (key && titles.has(key)) || count >= MAX_PER_CREATOR) return false;
    ids.add(item.id);
    if (key) titles.add(key);
    perCreator.set(creator, count + 1);
    return true;
  });
}

/**
 * "newest" is strictly by time. "mixed" takes the newest item from each platform in turn, because Mastodon gets
 * posts every minute and would otherwise push a video from this morning far down the page.
 */
export function arrange(items: FeedItem[], order: Order): FeedItem[] {
  const sorted = [...items].sort(newestFirst);
  if (order === 'newest') return sorted;
  const queues = MIX_ORDER.map((source) => sorted.filter((item) => item.source === source));
  const mixed: FeedItem[] = [];
  for (let round = 0; mixed.length < sorted.length; round++) {
    for (const queue of queues) {
      const item = queue[round];
      if (item) mixed.push(item);
    }
  }
  return mixed;
}

/** Items with no stated language are kept unless their text is clearly in another script. */
export function looksEnglish(item: FeedItem): boolean {
  if (item.language) return item.language.startsWith('en');
  const letters = (item.title ?? item.text ?? '').match(/\p{L}/gu) ?? [];
  return letters.length === 0 || letters.filter((letter) => /[a-z]/i.test(letter)).length / letters.length > 0.85;
}

export function timeAgo(date: Date, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - date.getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  const days = Math.round(minutes / 1440);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

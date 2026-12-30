import { describe, expect, it } from 'vitest';
import { arrange, clean, formatDuration, looksEnglish, timeAgo } from '../src/feed/merge';
import { type MastodonStatus, toItem } from '../src/feed/sources/mastodon';
import { mentions, parseTopics } from '../src/feed/topic';
import type { FeedItem, SourceId } from '../src/feed/types';

const now = Date.parse('2026-12-30T12:00:00Z');
const item = (id: string, source: SourceId, hoursAgo: number, extra: Partial<FeedItem> = {}): FeedItem => ({
  id, source, kind: 'post', title: `Title ${id}`, creator: { name: `Creator ${id}` }, url: `https://example.com/${id}`, publishedAt: new Date(now - hoursAgo * 3_600_000), ...extra,
});

describe('parseTopics', () => {
  it('drops filler words and adds the long form of short words', () => {
    expect(parseTopics('latest AI updates')).toEqual([{ label: 'ai', phrases: ['ai', 'artificial intelligence'], tags: ['ai', 'artificialintelligence'] }]);
  });
  it('splits on commas and hashtags, removes repeats and allows three topics', () => {
    expect(parseTopics('#solar power, cricket, Cricket, chess, golf').map(({ label }) => label)).toEqual(['solar power', 'cricket', 'chess']);
    expect(parseTopics('latest news')).toEqual([]);
  });
});

describe('mentions', () => {
  const [ai] = parseTopics('ai');
  it('matches whole words only', () => {
    expect(mentions('New AI tools', ai!)).toBe(true);
    expect(mentions('Artificial intelligence explained', ai!)).toBe(true);
    expect(mentions('He said it was raining', ai!)).toBe(false);
  });
});

describe('clean and arrange', () => {
  it('removes repeats, old items, and more than two items per creator', () => {
    const same = { creator: { name: 'Busy' } };
    const result = clean(
      [item('a', 'mastodon', 1), item('a', 'mastodon', 1), item('b', 'devto', 2, { title: 'TITLE a!' }), item('old', 'peertube', 24 * 90), item('1', 'devto', 3, same), item('2', 'devto', 4, same), item('3', 'devto', 5, same)],
      now,
    );
    expect(result.map(({ id }) => id)).toEqual(['a', '1', '2']);
  });
  it('hides strong language without tripping on ordinary words', () => {
    const items = [item('a', 'devto', 1, { title: 'What the FUCK' }), item('b', 'devto', 1, { title: 'Mushitake recipes from Scunthorpe' })];
    expect(clean(items, now).map(({ id }) => id)).toEqual(['b']);
  });
  it('mixes platforms, or sorts strictly by time', () => {
    const items = [item('m1', 'mastodon', 1), item('m2', 'mastodon', 2), item('m3', 'mastodon', 3), item('d1', 'dailymotion', 9)];
    expect(arrange(items, 'mixed').map(({ id }) => id)).toEqual(['d1', 'm1', 'm2', 'm3']);
    expect(arrange(items, 'newest').map(({ id }) => id)).toEqual(['m1', 'm2', 'm3', 'd1']);
  });
});

describe('mastodon mapping', () => {
  const status: MastodonStatus = {
    id: '1', uri: 'https://x.social/1', url: 'https://x.social/@a/1', created_at: '2026-12-30T10:00:00Z', content: '<p>Hi<br>there <a href="#">link</a><img src=x onerror=alert(1)></p>', sensitive: false, spoiler_text: '', language: 'en',
    account: { display_name: '', acct: 'a@x.social', url: 'https://x.social/@a', avatar_static: 'https://x.social/a.png' }, media_attachments: [],
  };
  it('turns HTML into plain text and keeps creator, link and time', () => {
    expect(toItem(status)).toMatchObject({ text: 'Hi\nthere link', creator: { name: 'a@x.social' }, url: 'https://x.social/@a/1', kind: 'post' });
  });
  it('leaves out content warnings and accounts that opted out of indexing', () => {
    expect(toItem({ ...status, sensitive: true })).toBeUndefined();
    expect(toItem({ ...status, account: { ...status.account, noindex: true } })).toBeUndefined();
  });
});

describe('labels', () => {
  it('formats time, duration and language', () => {
    expect(timeAgo(new Date(now - 5 * 60_000), now)).toBe('5 min ago');
    expect(timeAgo(new Date(now - 26 * 3_600_000), now)).toBe('yesterday');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(looksEnglish(item('x', 'dailymotion', 1, { title: 'الذكاء الاصطناعي' }))).toBe(false);
    expect(looksEnglish(item('x', 'mastodon', 1, { language: 'de' }))).toBe(false);
  });
});

import { fetchJson } from '../../shared/http';
import type { FeedItem, Source } from '../types';

export interface DevArticle {
  id: number;
  title: string;
  description: string;
  published_at: string;
  url: string;
  cover_image: string | null;
  social_image: string | null;
  user: { name: string; username: string; profile_image_90: string };
}

export const toItem = (article: DevArticle): FeedItem => ({
  id: `devto:${article.id}`,
  source: 'devto',
  kind: 'article',
  title: article.title,
  text: article.description,
  creator: { name: article.user.name, url: `https://dev.to/${article.user.username}`, avatar: article.user.profile_image_90 },
  url: article.url,
  thumbnail: article.cover_image ?? undefined,
  publishedAt: new Date(article.published_at),
});

export const devto: Source = {
  id: 'devto',
  name: 'DEV',
  colour: '#111111',
  async fetch(topic, signal) {
    // One request per topic: DEV limits bursts, and its "fresh" mode ignores the tag, so neither is used.
    const params = new URLSearchParams({ tag: topic.tags[0]!, per_page: '20' });
    const articles = await fetchJson<DevArticle[]>(`https://dev.to/api/articles?${params}`, { signal });
    return articles.map(toItem);
  },
};

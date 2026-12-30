import { fetchJson } from '../../shared/http';
import { mentions } from '../topic';
import type { FeedItem, Source } from '../types';
import { clip, daysAgo } from './text';

export interface PeerTubeVideo {
  uuid: string;
  name: string;
  truncatedDescription: string | null;
  tags?: string[];
  publishedAt: string;
  duration: number;
  url: string;
  embedUrl: string;
  thumbnailUrl: string;
  language: { id: string | null } | null;
  account: { displayName: string; name: string; url: string };
}

export const toItem = (video: PeerTubeVideo): FeedItem => ({
  id: `peertube:${video.uuid}`,
  source: 'peertube',
  kind: 'video',
  title: video.name,
  text: video.truncatedDescription ? clip(video.truncatedDescription, 180) : undefined,
  creator: { name: video.account.displayName || video.account.name, url: video.account.url },
  url: video.url,
  thumbnail: video.thumbnailUrl,
  player: { type: 'embed', url: video.embedUrl },
  durationSec: video.duration,
  publishedAt: new Date(video.publishedAt),
  language: video.language?.id ?? undefined,
});

/** Sepia Search is the PeerTube project's own public index of videos across independent servers. */
export const peertube: Source = {
  id: 'peertube',
  name: 'PeerTube',
  colour: '#f1680d',
  async fetch(topic, signal) {
    const params = new URLSearchParams({
      search: topic.phrases.at(-1)!,
      sort: '-match',
      startDate: daysAgo(60).toISOString(),
      nsfw: 'false',
      count: '30',
    });
    const { data } = await fetchJson<{ data: PeerTubeVideo[] }>(`https://sepiasearch.org/api/v1/search/videos?${params}`, { signal });
    return data.filter((video) => mentions(`${video.name} ${video.tags?.join(' ') ?? ''}`, topic)).map(toItem);
  },
};

import { fetchJson } from '../../shared/http';
import { mentions } from '../topic';
import type { FeedItem, Source } from '../types';
import { clip, daysAgo, htmlToText } from './text';

export interface DailymotionVideo {
  id: string;
  title: string;
  description: string;
  tags: string[];
  created_time: number;
  url: string;
  thumbnail_480_url: string;
  duration: number;
  'owner.screenname': string;
  'owner.url': string;
}

const FIELDS = 'id,title,description,tags,created_time,url,thumbnail_480_url,duration,owner.screenname,owner.url';

export const toItem = (video: DailymotionVideo): FeedItem => ({
  id: `dailymotion:${video.id}`,
  source: 'dailymotion',
  kind: 'video',
  title: video.title,
  text: clip(htmlToText(video.description ?? ''), 180) || undefined,
  creator: { name: video['owner.screenname'], url: video['owner.url'] },
  url: video.url,
  thumbnail: video.thumbnail_480_url,
  player: { type: 'embed', url: `https://geo.dailymotion.com/player.html?video=${encodeURIComponent(video.id)}` },
  durationSec: video.duration,
  publishedAt: new Date(video.created_time * 1000),
});

export const dailymotion: Source = {
  id: 'dailymotion',
  name: 'Dailymotion',
  colour: '#0a5cff',
  async fetch(topic, signal) {
    const params = new URLSearchParams({
      search: topic.phrases.at(-1)!, // The long form: a search for just "ai" returns almost anything.
      sort: 'relevance',
      created_after: String(Math.floor(daysAgo(30).getTime() / 1000)),
      limit: '30',
      fields: FIELDS,
    });
    const { list } = await fetchJson<{ list: DailymotionVideo[] }>(`https://api.dailymotion.com/videos?${params}`, { signal });
    return list.filter((video) => mentions(`${video.title} ${video.tags?.join(' ') ?? ''}`, topic)).map(toItem);
  },
};

import { fetchJson } from '../../shared/http';
import type { FeedItem, Source, Topic } from '../types';
import { clip, htmlToText } from './text';

export interface MastodonStatus {
  id: string;
  created_at: string;
  url: string | null;
  uri: string;
  content: string;
  sensitive: boolean;
  spoiler_text: string;
  language: string | null;
  account: { display_name: string; acct: string; url: string; avatar_static: string; noindex?: boolean | null };
  media_attachments: { type: string; url: string | null; preview_url: string | null; description: string | null; meta?: { original?: { duration?: number } } | null }[];
}

const INSTANCE = 'https://mastodon.social';

export function toItem(status: MastodonStatus): FeedItem | undefined {
  // Leave out content warnings, and people who asked not to be indexed.
  if (status.sensitive || status.spoiler_text || status.account.noindex) return undefined;
  const media = status.media_attachments[0];
  const isVideo = media?.type === 'video' || media?.type === 'gifv';
  const text = htmlToText(status.content);
  if (!text && !media) return undefined;
  return {
    id: `mastodon:${status.uri}`,
    source: 'mastodon',
    kind: isVideo ? 'video' : media?.type === 'image' ? 'image' : 'post',
    text: clip(text, 420),
    creator: { name: status.account.display_name || status.account.acct, url: status.account.url, avatar: status.account.avatar_static },
    url: status.url ?? status.uri,
    thumbnail: media?.preview_url ?? undefined,
    thumbnailAlt: media?.description ?? undefined,
    player: isVideo && media?.url ? { type: 'file', url: media.url } : undefined,
    durationSec: isVideo ? media?.meta?.original?.duration : undefined,
    publishedAt: new Date(status.created_at),
    language: status.language ?? undefined,
  };
}

async function fetchTag(tag: string, extra: Record<string, string>, signal: AbortSignal): Promise<MastodonStatus[]> {
  const params = new URLSearchParams({ limit: '30', ...extra });
  return fetchJson<MastodonStatus[]>(`${INSTANCE}/api/v1/timelines/tag/${encodeURIComponent(tag)}?${params}`, { signal });
}

export const mastodon: Source = {
  id: 'mastodon',
  name: 'Mastodon',
  colour: '#6364ff',
  async fetch(topic: Topic, signal) {
    const [first, ...others] = topic.tags;
    if (!first) return [];
    // One request for posts with pictures or video, one for everything, so a busy tag still shows some media.
    const any = Object.fromEntries(others.map((tag) => ['any[]', tag]));
    const [media, all] = await Promise.all([fetchTag(first, { ...any, only_media: 'true' }, signal), fetchTag(first, any, signal)]);
    return [...media, ...all].map(toItem).filter((item) => item !== undefined);
  },
};

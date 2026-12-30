export type SourceId = 'mastodon' | 'dailymotion' | 'peertube' | 'devto';
export type Kind = 'video' | 'image' | 'post' | 'article';

export interface FeedItem {
  id: string;
  source: SourceId;
  kind: Kind;
  title?: string;
  text?: string;
  creator: { name: string; url?: string; avatar?: string };
  /** Link to the original on its own platform. */
  url: string;
  thumbnail?: string;
  thumbnailAlt?: string;
  /** Plays inside the feed, and is only loaded after a click. */
  player?: { type: 'embed' | 'file'; url: string };
  durationSec?: number;
  publishedAt: Date;
  /** Two-letter code when the platform states one we can trust. */
  language?: string;
}

/** One keyword or tag, in the shapes the different platforms expect. */
export interface Topic {
  /** As typed, without filler words: "electric cars". */
  label: string;
  /** Phrases that count as a match: ["ai", "artificial intelligence"]. */
  phrases: string[];
  /** Hashtag forms: ["ai", "artificialintelligence"]. */
  tags: string[];
}

export interface Source {
  id: SourceId;
  name: string;
  colour: string;
  /** Recent items for one topic. Rejects on failure; the feed carries on with the other sources. */
  fetch: (topic: Topic, signal: AbortSignal) => Promise<FeedItem[]>;
}

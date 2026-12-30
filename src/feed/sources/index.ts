import type { Source } from '../types';
import { dailymotion } from './dailymotion';
import { devto } from './devto';
import { mastodon } from './mastodon';
import { peertube } from './peertube';

/** Adding a platform means writing one file that maps its answer to FeedItem, then listing it here. */
export const SOURCES: readonly Source[] = [dailymotion, mastodon, peertube, devto];

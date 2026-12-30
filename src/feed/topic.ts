import type { Topic } from './types';

/** Words people type that describe the request, not the topic: "latest AI updates" is about "AI". */
const FILLER = new Set('a about an and at content for from in latest me my new news of on or posts recent show some the to today trending update updates videos what whats with'.split(' '));

/** Short forms that are too vague for a plain text search on their own. */
const LONG_FORM: Record<string, string> = {
  ai: 'artificial intelligence',
  ml: 'machine learning',
  ev: 'electric vehicle',
  evs: 'electric vehicle',
  ux: 'user experience',
};

export const MAX_TOPICS = 3;

/** "latest AI updates, #solar power" -> two topics. Commas and # separate topics; spaces keep words together. */
export function parseTopics(input: string): Topic[] {
  const topics: Topic[] = [];
  for (const part of input.toLowerCase().split(/[,#\n]+/)) {
    const words = part.replace(/[^\p{L}\p{N}\s.+-]/gu, ' ').split(/\s+/).filter(Boolean);
    const useful = words.filter((word) => !FILLER.has(word));
    if (!useful.length) continue;
    const label = useful.join(' ');
    if (topics.some((topic) => topic.label === label)) continue;
    const longForm = useful.map((word) => LONG_FORM[word] ?? word).join(' ');
    const phrases = [...new Set([label, longForm])];
    topics.push({ label, phrases, tags: phrases.map((phrase) => phrase.replace(/[^\p{L}\p{N}]/gu, '')) });
  }
  return topics.slice(0, MAX_TOPICS);
}

/** True when the text really mentions the topic: every word of one phrase appears as a whole word (plurals count). */
export function mentions(text: string, topic: Topic): boolean {
  const words = new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  const has = (word: string) => words.has(word) || words.has(`${word}s`) || (word.endsWith('s') && words.has(word.slice(0, -1)));
  return topic.phrases.some((phrase) => phrase.split(/[^\p{L}\p{N}]+/u).filter(Boolean).every(has)) || topic.tags.some((tag) => words.has(tag));
}

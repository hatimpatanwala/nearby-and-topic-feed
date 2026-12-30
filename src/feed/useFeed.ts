import { useCallback, useEffect, useMemo, useState } from 'react';
import { TtlCache } from '../shared/cache';
import { errorMessage } from '../shared/http';
import { clean } from './merge';
import { SOURCES } from './sources';
import { parseTopics } from './topic';
import type { FeedItem, Source, SourceId, Topic } from './types';

export type SourceState = { status: 'loading' } | { status: 'ready'; count: number } | { status: 'failed'; message: string };

const cache = new TtlCache<FeedItem[]>(3 * 60_000);
const cacheKey = (source: Source, topic: Topic) => `${source.id}|${topic.label}`;

async function load(source: Source, topics: Topic[], signal: AbortSignal): Promise<FeedItem[]> {
  const lists = await Promise.all(
    topics.map(async (topic) => {
      const key = cacheKey(source, topic);
      const hit = cache.get(key);
      if (hit) return hit;
      const items = await source.fetch(topic, signal);
      cache.set(key, items);
      return items;
    }),
  );
  return lists.flat();
}

/** Loads every source at the same time and shows each one as soon as it answers. One failing source never blocks the rest. */
export function useFeed(input: string) {
  const topicKey = parseTopics(input).map((topic) => topic.label).join(',');
  const topics = useMemo(() => parseTopics(topicKey), [topicKey]);
  const [bySource, setBySource] = useState<Partial<Record<SourceId, FeedItem[]>>>({});
  const [states, setStates] = useState<Partial<Record<SourceId, SourceState>>>({});
  const [updatedAt, setUpdatedAt] = useState<Date>();
  const [round, setRound] = useState(0);

  useEffect(() => {
    setBySource({});
    setUpdatedAt(undefined);
    if (!topics.length) {
      setStates({});
      return;
    }
    const controller = new AbortController();
    setStates(Object.fromEntries(SOURCES.map((source) => [source.id, { status: 'loading' }])));
    for (const source of SOURCES) {
      load(source, topics, controller.signal)
        .then((items) => {
          if (controller.signal.aborted) return;
          setBySource((current) => ({ ...current, [source.id]: items }));
          setStates((current) => ({ ...current, [source.id]: { status: 'ready', count: items.length } }));
          setUpdatedAt(new Date());
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setStates((current) => ({ ...current, [source.id]: { status: 'failed', message: errorMessage(error) } }));
        });
    }
    return () => controller.abort();
  }, [topics, round]);

  const refresh = useCallback(() => {
    for (const source of SOURCES) for (const topic of topics) cache.delete(cacheKey(source, topic));
    setRound((n) => n + 1);
  }, [topics]);

  const items = useMemo(() => clean(Object.values(bySource).flat()), [bySource]);
  return { topics, items, states, updatedAt, refresh };
}

import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useDebounced } from '../shared/useDebounced';
import { Card } from './Card';
import { type Order, arrange, looksEnglish } from './merge';
import { SOURCES } from './sources';
import { MAX_TOPICS } from './topic';
import type { SourceId } from './types';
import { useFeed } from './useFeed';

const IDEAS = ['climate change', 'cricket', 'photography', 'startups', 'web development', 'solar power'];
const PAGE = 12;

export function App() {
  const [input, setInput] = useState(() => new URLSearchParams(location.search).get('q') ?? 'climate change');
  const [only, setOnly] = useState<SourceId>();
  const [videosOnly, setVideosOnly] = useState(false);
  const [englishOnly, setEnglishOnly] = useState(true);
  const [order, setOrder] = useState<Order>('mixed');
  const [visible, setVisible] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);

  const settled = useDebounced(input, 700);
  const { topics, items, states, updatedAt, refresh } = useFeed(settled);

  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set('q', settled);
    history.replaceState(null, '', url);
  }, [settled]);

  const shown = useMemo(
    () => arrange(items.filter((item) => (!only || item.source === only) && (!videosOnly || item.kind === 'video') && (!englishOnly || looksEnglish(item))), order),
    [items, only, videosOnly, englishOnly, order],
  );

  useEffect(() => setVisible(PAGE), [topics, only, videosOnly, englishOnly, order]);

  const more = visible < shown.length;
  useEffect(() => {
    if (!more || !end.current) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setVisible((n) => n + PAGE), { rootMargin: '600px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [more, visible]);

  const loading = Object.values(states).some((state) => state.status === 'loading');
  const failed = SOURCES.filter(({ id }) => states[id]?.status === 'failed');

  return (
    <div className="feed-page">
      <header>
        <h1>Topic feed</h1>
        <p>One topic, recent content from several platforms.</p>
      </header>

      <form className="search" onSubmit={(event: FormEvent) => event.preventDefault()}>
        <label htmlFor="topic">Keywords or tags (up to {MAX_TOPICS}, separated by commas)</label>
        <input id="topic" type="search" value={input} onChange={(event) => setInput(event.target.value)} placeholder="e.g. climate change, #solar" />
        <div className="chips" aria-label="Example topics">
          {IDEAS.map((idea) => (
            <button key={idea} type="button" aria-pressed={input === idea} onClick={() => setInput(idea)}>
              {idea}
            </button>
          ))}
        </div>
      </form>

      <div className="filters">
        <div className="chips" aria-label="Filter by platform">
          <button type="button" aria-pressed={!only} onClick={() => setOnly(undefined)}>
            All
          </button>
          {SOURCES.map(({ id, name }) => {
            const state = states[id];
            return (
              <button key={id} type="button" aria-pressed={only === id} onClick={() => setOnly(only === id ? undefined : id)}>
                {name}
                {state?.status === 'loading' && ' …'}
                {state?.status === 'failed' && ' (unavailable)'}
              </button>
            );
          })}
        </div>
        <div className="options">
          <label>
            <input type="checkbox" checked={videosOnly} onChange={(event) => setVideosOnly(event.target.checked)} /> Videos only
          </label>
          <label>
            <input type="checkbox" checked={englishOnly} onChange={(event) => setEnglishOnly(event.target.checked)} /> English only
          </label>
          <select aria-label="Order" value={order} onChange={(event) => setOrder(event.target.value as Order)}>
            <option value="mixed">Mix platforms</option>
            <option value="newest">Newest first</option>
          </select>
        </div>
      </div>

      <div className="status" role="status">
        <span>
          {!topics.length
            ? 'Type a topic to start.'
            : loading
              ? `Collecting posts about ${topics.map((topic) => topic.label).join(', ')}…`
              : `${shown.length} items about ${topics.map((topic) => topic.label).join(', ')}${updatedAt ? `, updated ${updatedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}`}
        </span>
        {topics.length > 0 && (
          <button type="button" className="secondary" onClick={refresh} disabled={loading}>
            Refresh
          </button>
        )}
      </div>
      {failed.map(({ id, name }) => {
        const state = states[id];
        return (
          <p key={id} className="hint error" role="alert">
            {name} is not answering right now. {state?.status === 'failed' && state.message} The other platforms are shown below.
          </p>
        );
      })}

      <main>
        {shown.slice(0, visible).map((item) => (
          <Card key={item.id} item={item} />
        ))}
        {topics.length > 0 && !loading && shown.length === 0 && (
          <p className="empty">Nothing recent matched. Try a broader word, turn off a filter, or pick one of the examples.</p>
        )}
        {more && <div ref={end} className="empty">Loading more…</div>}
      </main>

      <footer>
        Content belongs to its creators and is shown through each platform’s public API: Dailymotion, Mastodon (mastodon.social), PeerTube (Sepia Search)
        and DEV. Players load only when you press play.
      </footer>
    </div>
  );
}

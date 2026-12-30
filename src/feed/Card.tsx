import { useState } from 'react';
import { formatDuration, timeAgo } from './merge';
import { SOURCES } from './sources';
import type { FeedItem } from './types';

const ACTION = { video: 'Watch on', image: 'View on', post: 'View on', article: 'Read on' } as const;

export function Card({ item }: { item: FeedItem }) {
  const [playing, setPlaying] = useState(false);
  const [brokenImage, setBrokenImage] = useState(false);
  const source = SOURCES.find(({ id }) => id === item.source)!;
  const label = item.title ?? item.text ?? 'Post';

  return (
    <article className="item">
      {playing && item.player ? (
        item.player.type === 'embed' ? (
          <iframe className="media" src={item.player.url} title={label} allow="autoplay; fullscreen; picture-in-picture" />
        ) : (
          <video className="media" src={item.player.url} controls autoPlay playsInline />
        )
      ) : (
        item.thumbnail &&
        !brokenImage && (
          <div className="media">
            <img src={item.thumbnail} alt={item.thumbnailAlt ?? ''} loading="lazy" onError={() => setBrokenImage(true)} />
            {item.player && (
              <button type="button" className="play" onClick={() => setPlaying(true)} aria-label={`Play: ${label.slice(0, 80)}`}>
                <span aria-hidden="true">▶</span>
              </button>
            )}
            {item.durationSec ? <span className="duration">{formatDuration(item.durationSec)}</span> : null}
          </div>
        )
      )}
      <div className="body">
        <div className="byline">
          {item.creator.avatar && <img src={item.creator.avatar} alt="" loading="lazy" />}
          <div>
            {item.creator.url ? (
              <a className="creator" href={item.creator.url} target="_blank" rel="noreferrer">
                {item.creator.name}
              </a>
            ) : (
              <span className="creator">{item.creator.name}</span>
            )}
            <div className="when">
              <span className="dot" style={{ background: source.colour }} />
              {source.name} · <time dateTime={item.publishedAt.toISOString()} title={item.publishedAt.toLocaleString()}>{timeAgo(item.publishedAt)}</time>
            </div>
          </div>
        </div>
        {item.title && <h2>{item.title}</h2>}
        {item.text && <p className="text">{item.text}</p>}
        <a className="original" href={item.url} target="_blank" rel="noreferrer">
          {ACTION[item.kind]} {source.name}
        </a>
      </div>
    </article>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '../shared/http';
import { useDebounced } from '../shared/useDebounced';
import { CATEGORIES } from './categories';
import { formatDistance } from './geo';
import { parseIntent } from './intent';
import { type Place, searchPlaces } from './location';
import { LocationPicker } from './LocationPicker';
import { MapView } from './MapView';
import { openState } from './openingHours';
import { type Business, type SearchResult, searchNearby } from './overpass';

type View =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'done'; result: SearchResult; centre: Place };

const EMPTY: Business[] = [];

export function App() {
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') ?? 'pharmacies near me');
  const [place, setPlace] = useState<Place>();
  const [openOnly, setOpenOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [view, setView] = useState<View>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const settledQuery = useDebounced(query, 600);
  const intent = useMemo(() => parseIntent(settledQuery), [settledQuery]);

  useEffect(() => setOpenOnly(intent.openNow), [intent]);

  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set('q', settledQuery);
    history.replaceState(null, '', url); // Only the words are shareable. The location never goes into the URL.
  }, [settledQuery]);

  // One effect drives everything: any change to the request or the location cancels the old search and starts a new one.
  useEffect(() => {
    const { target } = intent;
    if (target.kind === 'empty' || (!place && !intent.place)) {
      setView({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    setView({ status: 'loading' });
    setSelectedId(undefined);

    (async () => {
      let centre = place;
      if (intent.place) {
        const [found] = await searchPlaces(intent.place, place, controller.signal);
        if (!found) throw new Error(`No place called "${intent.place}" was found. Try a nearby area or city.`);
        centre = found;
      }
      const result = await searchNearby(target, centre!, intent.radiusM, controller.signal);
      if (!controller.signal.aborted) setView({ status: 'done', result, centre: centre! });
    })().catch((error: unknown) => {
      if (!controller.signal.aborted) setView({ status: 'error', message: errorMessage(error) });
    });
    return () => controller.abort();
  }, [intent, place, attempt]);

  const withState = useMemo(
    () => (view.status === 'done' ? view.result.businesses.map((business) => ({ business, open: openState(business.openingHours) })) : []),
    [view],
  );
  const shown = useMemo(() => (openOnly ? withState.filter(({ open }) => open.state === 'open') : withState), [withState, openOnly]);
  const onMap = useMemo(() => (shown.length ? shown.map(({ business }) => business) : EMPTY), [shown]);
  const unknownHours = withState.filter(({ open }) => open.state === 'unknown').length;

  const selectFromMap = useCallback((id: string) => {
    setSelectedId(id);
    list.current?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  const what = intent.target.kind === 'category' ? intent.target.category.label : intent.target.kind === 'name' ? `“${intent.target.text}”` : '';
  const centre = view.status === 'done' ? view.centre : place;

  return (
    <div className="nearby">
      <header>
        <h1>Nearby</h1>
        <p>Say what you need and see real places around you.</p>
      </header>

      <section className="controls">
        <div>
          <label htmlFor="query">What do you need?</label>
          <input
            id="query"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. somewhere to fix my phone, coffee within 1 km"
          />
        </div>
        <LocationPicker place={place} onChange={setPlace} />
        <div className="chips" aria-label="Quick searches">
          {CATEGORIES.filter((category) => category.quick).map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={intent.target.kind === 'category' && intent.target.category.id === category.id}
              onClick={() => setQuery(`${category.label.toLowerCase()} near me`)}
            >
              {category.label}
            </button>
          ))}
        </div>
      </section>

      <main className="results">
        <section className="panel" aria-live="polite" aria-busy={view.status === 'loading'}>
          {view.status === 'idle' && (
            <p className="empty">
              {intent.target.kind === 'empty' ? 'Type what you need to start.' : 'Share your location or type an area to see places near it.'}
            </p>
          )}
          {view.status === 'loading' && <p className="empty">Looking for {what} on the live map…</p>}
          {view.status === 'error' && (
            <div className="empty" role="alert">
              <p>{view.message}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </div>
          )}
          {view.status === 'done' && (
            <>
              <div className="summary">
                <p>
                  <strong>
                    {shown.length} {shown.length === 1 ? 'result' : 'results'}: {what}
                  </strong>
                  <br />
                  within {formatDistance(view.result.radiusM)} of {view.centre.label}
                  {view.result.widened && '. Few were closer, so the search was widened.'}
                </p>
                <label className="toggle">
                  <input type="checkbox" checked={openOnly} onChange={(event) => setOpenOnly(event.target.checked)} />
                  Open now
                </label>
              </div>
              {view.result.basic && (
                <p className="hint">
                  The main map service is busy, so this list comes from a backup with the same places but no opening hours or phone numbers.
                </p>
              )}
              {openOnly && unknownHours > 0 && (
                <p className="hint">
                  {unknownHours} more {unknownHours === 1 ? 'place has' : 'places have'} no opening hours on the map, so they are hidden here.
                </p>
              )}
              {shown.length === 0 && (
                <p className="empty">Nothing matched in this area. Try other words, a wider distance such as “within 10 km”, or another place.</p>
              )}
              <ul className="cards" ref={list}>
                {shown.map(({ business, open }) => (
                  <li key={business.id} data-id={business.id} className={business.id === selectedId ? 'card selected' : 'card'}>
                    <button type="button" className="card-main" onClick={() => setSelectedId(business.id)}>
                      <span className="name">{business.name}</span>
                      <span className="distance">{formatDistance(business.distance)}</span>
                      <span className="meta">
                        {business.kind}
                        {open.state !== 'unknown' && (
                          <span className={`badge ${open.state}`}>
                            {open.state === 'open' ? 'Open' : 'Closed'}
                            {open.detail && `, ${open.detail}`}
                          </span>
                        )}
                      </span>
                      {business.address && <span className="meta">{business.address}</span>}
                    </button>
                    <div className="links">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${business.lat},${business.lon}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Directions
                      </a>
                      {business.phone && <a href={`tel:${business.phone.replace(/[^\d+]/g, '')}`}>Call</a>}
                      {business.website && (
                        <a href={business.website} target="_blank" rel="noreferrer">
                          Website
                        </a>
                      )}
                      <a href={business.osmUrl} target="_blank" rel="noreferrer">
                        Map entry
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        {centre ? (
          <MapView
            centre={centre}
            radiusM={view.status === 'done' ? view.result.radiusM : undefined}
            businesses={onMap}
            selectedId={selectedId}
            onSelect={selectFromMap}
          />
        ) : (
          <div className="map placeholder">The map appears once a location is set.</div>
        )}
      </main>

      <footer>
        Live data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL). Place search by{' '}
        <a href="https://photon.komoot.io">Photon</a>. Your location is only sent to these map services.
      </footer>
    </div>
  );
}

import { TtlCache } from '../shared/cache';
import { fetchJson } from '../shared/http';
import type { LatLon } from './geo';

export interface Place extends LatLon {
  label: string;
}

interface PhotonResponse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: Partial<Record<'osm_key' | 'name' | 'street' | 'district' | 'city' | 'county' | 'state' | 'country', string>>;
  }[];
}

/** Photon (komoot) allows search-as-you-type; OpenStreetMap's own Nominatim forbids it, which is why it isn't used here. */
const PHOTON = 'https://photon.komoot.io';
const cache = new TtlCache<Place[]>(30 * 60_000);

/** Areas and cities come before bus stops and shops that carry the same name. Repeated labels are dropped. */
export function toPlaces({ features }: PhotonResponse): Place[] {
  const isArea = ({ properties }: PhotonResponse['features'][number]) => properties.osm_key === 'place' || properties.osm_key === 'boundary';
  const places = [...features.filter(isArea), ...features.filter((feature) => !isArea(feature))].map(({ geometry, properties: p }) => ({
    lat: geometry.coordinates[1],
    lon: geometry.coordinates[0],
    label: [...new Set([p.name ?? p.street, p.district, p.city ?? p.county, p.state, p.country].filter(Boolean))].join(', '),
  }));
  return places.filter((place, index) => places.findIndex(({ label }) => label === place.label) === index);
}

export async function searchPlaces(text: string, near?: LatLon, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: text, limit: '8', lang: 'en' });
  if (near) {
    // Bias towards the current area, so "Kothrud" means the nearby one. Rounded: a rough area is enough for this.
    params.set('lat', near.lat.toFixed(1));
    params.set('lon', near.lon.toFixed(1));
  }
  const key = params.toString();
  const hit = cache.get(key);
  if (hit) return hit;
  const places = toPlaces(await fetchJson<PhotonResponse>(`${PHOTON}/api/?${key}`, { signal, timeoutMs: 8000 })).slice(0, 5);
  cache.set(key, places);
  return places;
}

/** A readable name for a GPS position. Never blocks a search: on failure the caller keeps a generic label. */
export async function describePosition({ lat, lon }: LatLon): Promise<string | undefined> {
  const data = await fetchJson<PhotonResponse>(`${PHOTON}/reverse?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&lang=en`, { timeoutMs: 8000 });
  const p = data.features[0]?.properties;
  if (!p) return undefined;
  return [...new Set([p.district ?? p.street ?? p.name, p.city ?? p.county].filter(Boolean))].join(', ') || undefined;
}

export function detectPosition(): Promise<LatLon> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser cannot share a location. Please type one instead.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }),
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? 'Location access is blocked. Type an area or city instead.'
              : 'Your location could not be found. Type an area or city instead.',
          ),
        ),
      { timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  });
}

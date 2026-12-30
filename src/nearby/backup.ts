import { fetchJson } from '../shared/http';
import { distanceM, type LatLon } from './geo';
import type { Intent } from './intent';
import type { OverpassElement } from './overpass';

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: { osm_type: 'N' | 'W' | 'R'; osm_id: number; osm_key: string; osm_value: string } & Partial<Record<'name' | 'housenumber' | 'street' | 'district' | 'city', string>>;
}

const TYPES = { N: 'node', W: 'way', R: 'relation' } as const;
const PLACE_KEYS = new Set(['amenity', 'shop', 'craft', 'leisure', 'tourism', 'office', 'healthcare']);

/**
 * Used when every Overpass server is busy. Photon runs on separate servers with the same OpenStreetMap data,
 * so results stay real. It has no opening hours, phone numbers or websites.
 */
export async function searchBackup(target: Exclude<Intent['target'], { kind: 'empty' }>, centre: LatLon, radiusM: number, signal?: AbortSignal): Promise<OverpassElement[]> {
  const params = new URLSearchParams({ lat: centre.lat.toFixed(5), lon: centre.lon.toFixed(5), limit: '50', lang: 'en' });
  let path = 'reverse';
  if (target.kind === 'category') {
    params.set('radius', String(Math.max(1, Math.ceil(radiusM / 1000))));
    for (const [key, value] of target.category.tags) params.append('osm_tag', `${key}:${value}`);
  } else {
    path = 'api/';
    params.set('q', target.text);
  }
  const { features } = await fetchJson<{ features: PhotonFeature[] }>(`https://photon.komoot.io/${path}?${params}`, { signal });
  return features
    .filter(({ properties }) => PLACE_KEYS.has(properties.osm_key))
    .map(({ geometry: { coordinates }, properties: p }) => ({
      type: TYPES[p.osm_type],
      id: p.osm_id,
      lat: coordinates[1],
      lon: coordinates[0],
      tags: Object.fromEntries(
        Object.entries({ [p.osm_key]: p.osm_value, name: p.name, 'addr:housenumber': p.housenumber, 'addr:street': p.street, 'addr:suburb': p.district, 'addr:city': p.city })
          .filter((entry): entry is [string, string] => Boolean(entry[1])),
      ),
    }))
    .filter((element) => distanceM(centre, element) <= radiusM);
}

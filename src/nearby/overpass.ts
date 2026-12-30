import { TtlCache } from '../shared/cache';
import { HttpError, fetchJson } from '../shared/http';
import { searchBackup } from './backup';
import type { Category, OsmTag } from './categories';
import { type LatLon, distanceM } from './geo';
import type { Intent } from './intent';

export interface Business extends LatLon {
  id: string;
  name: string;
  /** False when the map knows the place but not its name. */
  named: boolean;
  kind: string;
  distance: number;
  address?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  osmUrl: string;
}

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: LatLon;
  tags?: Record<string, string>;
}

export interface SearchResult {
  businesses: Business[];
  radiusM: number;
  /** True when nothing suitable was found closer and the search widened by itself. */
  widened: boolean;
  /** True when the main servers were busy and the backup answered, without hours or phone numbers. */
  basic?: boolean;
}

type Target = Exclude<Intent['target'], { kind: 'empty' }>;

/** Independent public servers with the same data. If one is busy the next is tried. */
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const MAX_ELEMENTS = 400;
const RADII = [1500, 5000, 15_000];
const ENOUGH = 5;
const SHOWN = 60;

const cache = new TtlCache<SearchResult>(10 * 60_000);

const NAME_KEYS = ['amenity', 'shop', 'craft', 'leisure', 'tourism', 'office', 'healthcare'];

const round = (n: number): string => n.toFixed(5);

/** User text goes inside a quoted regular expression, so both levels are escaped. */
export const escapeForOverpass = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\/g, '\\\\').replace(/"/g, '\\"');

export function buildQuery(target: Target, centre: LatLon, radiusM: number): string {
  const around = `(around:${Math.round(radiusM)},${round(centre.lat)},${round(centre.lon)})`;
  const filters =
    target.kind === 'category'
      ? target.category.tags.map(([key, value]: OsmTag) => `nwr["${key}"="${value}"]${around};`)
      : NAME_KEYS.map((key) => `nwr["${key}"]["name"~"${escapeForOverpass(target.text)}",i]${around};`);
  return `[out:json][timeout:15];(${filters.join('')});out center tags ${MAX_ELEMENTS};`;
}

const humanise = (value: string): string => {
  const text = value.split(';')[0]!.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const safeWebsite = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
};

export function toBusinesses(elements: OverpassElement[], centre: LatLon, category?: Category): Business[] {
  const seen = new Set<string>();
  const businesses: Business[] = [];

  for (const element of elements) {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    if (lat === undefined || lon === undefined) continue;
    if (tags['disused'] === 'yes' || tags['abandoned'] === 'yes' || tags['shop'] === 'vacant') continue;

    const name = tags['name:en'] ?? tags['name'] ?? tags['brand'] ?? tags['operator'];
    if (!name && category && !category.allowUnnamed) continue;

    const kindKey = NAME_KEYS.find((key) => tags[key] && tags[key] !== 'yes');
    const kind = kindKey ? humanise(tags[kindKey]!) : (category?.label ?? 'Place');

    // The same shop is sometimes mapped twice: once as a point and once as a building.
    const key = `${(name ?? kind).toLowerCase()}|${lat.toFixed(3)}|${lon.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
    businesses.push({
      id: `${element.type}/${element.id}`,
      name: name ?? `${kind} (name not on the map)`,
      named: Boolean(name),
      kind,
      lat,
      lon,
      distance: distanceM(centre, { lat, lon }),
      address: tags['addr:full'] ?? ([street, tags['addr:suburb'], tags['addr:city']].filter(Boolean).join(', ') || undefined),
      phone: (tags['phone'] ?? tags['contact:phone'] ?? tags['contact:mobile'])?.split(';')[0]?.trim(),
      website: safeWebsite(tags['website'] ?? tags['contact:website']),
      openingHours: tags['opening_hours'],
      osmUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    });
  }
  return businesses.sort((a, b) => a.distance - b.distance);
}

async function runQuery(query: string, signal?: AbortSignal): Promise<OverpassElement[]> {
  let lastError: unknown;
  for (const endpoint of ENDPOINTS) {
    try {
      const data = await fetchJson<{ elements: OverpassElement[]; remark?: string }>(endpoint, {
        signal,
        timeoutMs: 18_000,
        init: { method: 'POST', body: new URLSearchParams({ data: query }) },
      });
      // Overpass reports its own timeouts as HTTP 200 plus a remark, with partial data.
      if (data.remark?.includes('error')) throw new HttpError('unavailable', 'The map service ran out of time on this search.');
      return data.elements;
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

/**
 * Searches around a point. Without an explicit radius it starts close and widens until it has a few results,
 * so the same request works in a dense city and in a small town.
 */
export async function searchNearby(target: Target, centre: LatLon, radiusM?: number, signal?: AbortSignal): Promise<SearchResult> {
  const what = target.kind === 'category' ? target.category.id : `name:${target.text}`;
  const key = `${what}|${centre.lat.toFixed(4)}|${centre.lon.toFixed(4)}|${radiusM ?? 'auto'}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const category = target.kind === 'category' ? target.category : undefined;
  try {
    const result = await searchOverpass(target, centre, category, radiusM, signal);
    cache.set(key, result);
    return result;
  } catch (error) {
    if (signal?.aborted) throw error;
    const radius = radiusM ?? RADII[1]!;
    const elements = await searchBackup(target, centre, radius, signal).catch(() => {
      if (signal?.aborted) throw error;
      throw new HttpError('unavailable', 'The free map services are busy right now. Please wait a few seconds and try again.');
    });
    // Not cached, so the next search tries for full details again.
    return { businesses: toBusinesses(elements, centre, category).slice(0, SHOWN), radiusM: radius, widened: false, basic: true };
  }
}

async function searchOverpass(target: Target, centre: LatLon, category: Category | undefined, radiusM?: number, signal?: AbortSignal): Promise<SearchResult> {
  const steps = radiusM ? [radiusM] : RADII;
  let result: SearchResult = { businesses: [], radiusM: steps[0]!, widened: false };

  for (const [index, step] of steps.entries()) {
    let radius = step;
    let elements = await runQuery(buildQuery(target, centre, radius), signal);
    // A full page is cut off in no particular order, so the nearest places could be missing. Look closer instead.
    while (elements.length >= MAX_ELEMENTS && radius > 300) {
      radius /= 2;
      elements = await runQuery(buildQuery(target, centre, radius), signal);
    }
    result = { businesses: toBusinesses(elements, centre, category).slice(0, SHOWN), radiusM: radius, widened: index > 0 };
    if (result.businesses.length >= ENOUGH) break;
  }

  return result;
}

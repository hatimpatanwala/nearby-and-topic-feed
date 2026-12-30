import { afterEach, describe, expect, it, vi } from 'vitest';
import { categoryById } from '../src/nearby/categories';
import { toPlaces } from '../src/nearby/location';
import { openState } from '../src/nearby/openingHours';
import { type OverpassElement, buildQuery, searchNearby, toBusinesses } from '../src/nearby/overpass';

const pharmacy = categoryById('pharmacy')!;
const target = { kind: 'category', category: pharmacy } as const;
const node = (id: number, lat: number, tags: Record<string, string> = {}): OverpassElement => ({ type: 'node', id, lat, lon: 73.85, tags: { amenity: 'pharmacy', name: `Shop ${id}`, ...tags } });
const reply = (elements: OverpassElement[], extra = {}) => new Response(JSON.stringify({ elements, ...extra }));

afterEach(() => vi.unstubAllGlobals());

describe('buildQuery', () => {
  it('escapes user text so it cannot break out of the query', () => {
    const query = buildQuery({ kind: 'name', text: 'a"];out;(.*' }, { lat: 18.5, lon: 73.8 }, 1000);
    expect(query).toContain('"name"~"a\\"\\\\];out;\\\\(\\\\.\\\\*",i');
  });
});

describe('toBusinesses', () => {
  it('sorts by distance, drops duplicates, unnamed shops and unsafe links', () => {
    const centre = { lat: 18.5, lon: 73.85 };
    const result = toBusinesses(
      [node(1, 18.51), node(2, 18.501, { website: 'javascript:alert(1)' }), node(3, 18.5101, { name: 'Shop 1' }), { type: 'node', id: 4, lat: 18.5, lon: 73.85, tags: { amenity: 'pharmacy' } }],
      centre,
      pharmacy,
    );
    expect(result.map(({ id }) => id)).toEqual(['node/2', 'node/1']);
    expect(result[0]!.website).toBeUndefined();
    expect(result[0]!.distance).toBeGreaterThan(100);
    expect(result[0]!.distance).toBeLessThan(120);
  });
});

describe('searchNearby', () => {
  it('widens the search when little is close by', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(reply([node(1, 10.001)])).mockResolvedValueOnce(reply([1, 2, 3, 4, 5].map((n) => node(n, 10 + n / 100))));
    vi.stubGlobal('fetch', fetch);
    const result = await searchNearby(target, { lat: 10, lon: 73.85 });
    expect(result).toMatchObject({ radiusM: 5000, widened: true });
    expect(result.businesses).toHaveLength(5);
  });

  it('switches to the second server when the first is rate limited or reports a runtime error', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 })).mockResolvedValueOnce(reply([node(1, 11.001)]));
    vi.stubGlobal('fetch', fetch);
    expect((await searchNearby(target, { lat: 11, lon: 73.85 }, 1000)).businesses).toHaveLength(1);

    fetch.mockReset().mockResolvedValueOnce(reply([], { remark: 'runtime error: timed out' })).mockResolvedValueOnce(reply([node(2, 12.001)]));
    expect((await searchNearby(target, { lat: 12, lon: 73.85 }, 1000)).businesses).toHaveLength(1);
  });

  it('uses the backup when both servers fail, and explains itself when that fails too', async () => {
    const down = () => new Response('', { status: 504 });
    const photon = { features: [{ geometry: { coordinates: [73.85, 14.001] }, properties: { osm_type: 'N', osm_id: 9, osm_key: 'amenity', osm_value: 'pharmacy', name: 'Backup Chemist', city: 'Pune' } }] };
    const fetch = vi.fn().mockResolvedValueOnce(down()).mockResolvedValueOnce(down()).mockResolvedValueOnce(new Response(JSON.stringify(photon)));
    vi.stubGlobal('fetch', fetch);
    const result = await searchNearby(target, { lat: 14, lon: 73.85 });
    expect(result).toMatchObject({ basic: true, businesses: [{ id: 'node/9', name: 'Backup Chemist', address: 'Pune' }] });

    fetch.mockReset().mockImplementation(async () => down());
    await expect(searchNearby(target, { lat: 15, lon: 73.85 })).rejects.toThrow('busy right now');
  });

  it('answers a repeated search from the cache', async () => {
    const fetch = vi.fn().mockResolvedValue(reply([node(1, 13.001)]));
    vi.stubGlobal('fetch', fetch);
    await searchNearby(target, { lat: 13, lon: 73.85 }, 1000);
    await searchNearby(target, { lat: 13, lon: 73.85 }, 1000);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('openState', () => {
  const wednesdayNoon = new Date(2026, 11, 30, 12, 0);
  it('reads opening hours, and says unknown when it cannot', () => {
    expect(openState('Mo-Sa 09:00-21:00', wednesdayNoon).state).toBe('open');
    expect(openState('Mo-Sa 18:00-21:00', wednesdayNoon).state).toBe('closed');
    expect(openState('24/7', wednesdayNoon).state).toBe('open');
    expect(openState('ask the owner!!', wednesdayNoon).state).toBe('unknown');
    expect(openState(undefined).state).toBe('unknown');
  });
});

describe('toPlaces', () => {
  it('puts areas before stops and shops, and drops repeats', () => {
    const feature = (name: string, osm_key: string) => ({ geometry: { coordinates: [73.8, 18.5] as [number, number] }, properties: { name, osm_key, city: 'Pune' } });
    const places = toPlaces({ features: [feature('Kothrud Depot', 'highway'), feature('Kothrud', 'place'), feature('Kothrud', 'place')] });
    expect(places.map(({ label }) => label)).toEqual(['Kothrud, Pune', 'Kothrud Depot, Pune']);
  });
});

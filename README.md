# Nearby and Topic feed

Two small prototypes that run entirely on live public data. No API keys, no backend, no sample content.

- **Nearby** (`/nearby/`): say what you need ("somewhere to fix my phone", "coffee open now within 2 km in Koregaon Park") and see real businesses around you, on a list and a map.
- **Topic feed** (`/feed/`): type one to three keywords or tags and get one scrollable feed of recent videos, images, posts and articles from Dailymotion, Mastodon, PeerTube and DEV.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev      # then open the printed address
npm test         # unit tests
npm run build    # type-check and production build in dist/
```

"Use my location" needs `localhost` or HTTPS, as browsers require. Typing an area works everywhere.

## How it fits together

```
src/shared/            fetch with timeouts and typed errors, expiring cache, debounce
src/nearby/intent.ts   plain language -> category, place, distance, "open now"
src/nearby/overpass.ts search, server failover, automatic widening
src/nearby/backup.ts   second data service, used when the main one is busy
src/nearby/location.ts place search and device location
src/feed/topic.ts      keywords -> phrases and hashtags, relevance check
src/feed/sources/      one small file per platform, all returning the same FeedItem
src/feed/merge.ts      repeats, limits per creator, ordering
src/feed/useFeed.ts    loads all sources in parallel; one failure never blocks the rest
```

## Data sources

| Used for | Service | Terms |
|---|---|---|
| Businesses | OpenStreetMap through Overpass, with Photon as backup | ODbL, credit shown in the app |
| Place names | Photon by komoot | Fair use, search-as-you-type allowed |
| Map | OpenStreetMap tiles | Light use, credit shown in the app |
| Feed | Dailymotion, Mastodon (mastodon.social), Sepia Search (PeerTube), DEV | Public read endpoints, original creator and link always shown |

The device location is sent only to the map services, and is never stored or put in the URL. Mastodon accounts that opted out of indexing are left out of the feed.

## Known limits

- OpenStreetMap coverage varies by area. Many places have no opening hours or phone number.
- The free servers are shared and sometimes busy. The apps retry elsewhere and say so, but this is not a production setup.
- Requests are understood through a fixed vocabulary of 24 categories. Anything else becomes a search by name.
- Content filtering is a short word list, not real moderation.

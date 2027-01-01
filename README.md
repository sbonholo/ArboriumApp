# Arborium

Capture real trees, become their steward, and gather Leaves as they pull carbon from the air.

Photograph any tree. Arborium locks its position, checks that it is not in your grove already, estimates how much CO₂ it captures, and mints a unique Tree Card with its own token ID. Whoever holds the card gathers the tree's **Leaves**: play credits, 1 Leaf per kilogram of CO₂ the tree is estimated to have captured.

> Leaves are play credits based on estimates. They are not certified carbon credits, cannot be used to claim an offset, and have no money value.

## Run it

```bash
npm run serve
```

Then open http://localhost:8777. Camera and location need `localhost` or HTTPS.

`www/` is the whole app: plain HTML, CSS and JavaScript modules, no build step. `npm install && npm run vendor` refreshes the map library and fonts in `www/vendor` and `www/fonts`.

## What is in the MVP

| Area | How it works |
|---|---|
| World map | MapLibre globe with OpenFreeMap vector tiles (OpenStreetMap data). No API key, no per-load cost. |
| Wild trees | Trees already mapped in OpenStreetMap appear as faint dots when zoomed in. Capturing one snaps to its mapped position and pre-fills species, trunk and height when the record has them. |
| Capture | Live camera, position lock with accuracy shown, registry check, field notes (species, trunk by "hug test", height), then a mint ceremony. |
| No duplicates | A second tree cannot be registered within 4 m of an existing one. Within 14 m the steward must confirm it is a different tree. |
| Tree Card | Token ID (`ARB-XXXX-XXXX`), photo fingerprint (SHA-256), rarity, a growth-ring sigil and a generated "spirit tree", both unique to the token. |
| Leaves | Grow on each tree every second in proportion to its yearly capture. Gather them into the wallet. Discovery bonus by rarity. |
| Progress | XP, eight steward ranks, species count, history ledger. |
| Storage | On the device (IndexedDB). `www/js/store.js` is the single seam for a shared cloud registry. |

Not yet in: the shared world registry, trading between stewards (the Exchange screen explains it), and AI identification (the hook is ready, see below).

## Carbon estimate

`www/js/carbon.js`, with species data in `www/js/species.js` (89 species and groups).

1. Above-ground dry biomass: `0.0673 × (ρ · D² · H)^0.976` (Chave et al. 2014), from wood density ρ, trunk diameter D (cm) and height H (m).
2. × 0.8 for open-grown street and garden trees, × 1.26 for roots.
3. 47% of dry biomass is carbon; × 44/12 gives CO₂.
4. Yearly capture = CO₂ held after one more year of typical growth for the species − CO₂ held today.
5. Daily and monthly figures are the yearly figure spread evenly.

Sanity check: an oak 30 cm across and 12 m tall holds about 610 kg of CO₂ and captures about 28 kg a year.

## AI identification (optional)

Set `identifyUrl` in `www/js/config.js` to an HTTPS endpoint. If the person agreed, the app sends each photo and nothing else:

```json
{ "image": "data:image/jpeg;base64,…" }
```

and reads back any of:

```json
{ "isTree": true, "common": "London plane", "scientific": "Platanus × acerifolia",
  "type": "broadleaf", "confidence": 0.87, "dbhCm": 60, "heightM": 21, "health": "good" }
```

The steward can always correct the result. Without an endpoint, stewards record species and size themselves. Keep the model API key on the server, never in `www/`.

## Layout

```
www/index.html        shell
www/css/app.css       styles
www/js/app.js         navigation, grove, exchange, wallet, profile
www/js/icons.js       the line-icon set and the Leaf meter
www/js/silhouette.js  drawn stand-ins for trees without a photo
tools/store-shots.cjs store screenshots (App Store and Google Play sizes)
www/js/share.js       share sheet and the shareable card picture (share-kit.js opens the sheet)
www/js/capture.js     camera → scan → field notes → mint
www/js/map.js         globe, tree layers, OpenStreetMap lookups
www/js/game.js        rules: minting, Leaves, ranks, duplicate distances
www/js/carbon.js      carbon model, rarity
www/js/species.js     species table and name matching
www/js/card.js        Tree Card
www/js/fx.js          generated trees, sigils, particles, sounds
www/js/store.js       device storage
```

## Outside services the app calls

- `tiles.openfreemap.org`: map tiles and fonts.
- `overpass-api.de` (fallback `overpass.private.coffee`): trees mapped in OpenStreetMap near the view.
- `nominatim.openstreetmap.org`: street name for a newly registered tree (one request per tree).

Map data © OpenStreetMap contributors.

## Shared world registry

Arborium runs on the device by default and switches to the shared registry when `registry: true` is set in `www/js/config.js` (the URL and publishable key are already there). It ships off: turn it on only after the privacy policy covers it.

- Hosted in the shared Supabase project, in its own `arborium` schema (`supabase/migrations/`).
- Clients never touch the tables. All access goes through `public.arb_*` SECURITY DEFINER functions: join, me, mint, gather, release, world, tree, check_spot, stats, ledger, market, list, unlist, buy.
- Each device creates a random steward key. The server stores only its SHA-256 hash. The key is in the Export file; keep it private.
- The server is the authority. It recomputes carbon from its own species table, so a tampered client can't inflate trees. It enforces the 4 m / 14 m duplicate rules worldwide under a neighbourhood lock, refuses reused photos (SHA-256) and fixes worse than ±100 m, caps finds at 100 trees a day, and accrues Leaves on its own clock.
- Trades are atomic. The buyer pays and the card moves in one transaction. Leaves grown before the sale go to the seller.
- If the device is offline, the tree is saved locally and pushed on the next sync. If someone else registered that spot first, the tree is marked "Not registered" and earns nothing.

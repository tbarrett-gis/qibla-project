# Which Way Is Mecca?

A 5-minute, map-driven presentation for Islamic Humanities. It's a static site with no build step:
MapLibre GL (vendored in `vendor/`) draws the map, and the words come from `slides.md`.

**Live:** https://tbarrett-gis.github.io/qibla-project/ (jump to a slide with `#5`)

## Presenting
1. Open the live link in a fresh tab and press **Cmd+Shift+R**.
2. Stay on the title slide until it says **Ready · Build NNNN** (it preloads every close-up behind the cover).
   The build number is the time of the last push (e.g. 2354 = 23:54); if it's older, you have a stale copy.
3. Click **Begin**. → / clicker to advance, **N** for speaker notes.

## Edit the words
Open **`slides.md`**, change the text, save and reload. The comment at the top explains the format
(headers, quotes, `::: stats` blocks, `Notes:` lines, `layout: wide|split`). Then deploy (below).

## Deploy
```
sh scripts/stamp.sh          # new ?v= on every script/style link, so browsers can't keep old copies
git add -A && git commit -m "..." && git push
```
GitHub Pages updates in about a minute.

## Keys
| Key | Action |
|---|---|
| → / Space / Enter / PageDown | next (clickers work) |
| ← / PageUp / Backspace | back |
| Home / End | first / last |
| N | speaker notes |
| H | hide the text (full map) |
| F | fullscreen |

## Files
| Path | What |
|---|---|
| `slides.md` | **all slide text** and speaker notes (15 slides) |
| `src/app.js` | engine: map, camera flights, labels, the flat-to-globe wrap, the sky dome, the on-globe math, and each slide's `scene` |
| `src/style.css` | the look |
| `data/buildings.js` | 3D OSM buildings around each featured site (generated, see below) |
| `data/cities.js` | Natural Earth cities for the finale |
| `data/credits.js` | credits for full-card photos (`image:` header); empty right now |
| `img/` | scholar tiles: two Soviet stamps, an astrolabe, al-Khalili's table |
| `scripts/serve.mjs` | local server: `npm run dev` (port 8642, or `PORT=...`) |
| `scripts/stamp.sh` | cache-busting version stamp before each push |
| `scripts/shoot.mjs` | headless screenshots of slides for checking changes |
| `scripts/fetch_osm.py`, `build_buildings.py`, `axis.py` | rebuild the 3D buildings and measure building axes |
| `_temp/` | git-ignored scratch: raw OSM downloads, screenshots |

## Run locally
`npm run dev` (or any static server). Opening `index.html` as a file won't work.

## Rebuild the 3D buildings
```
python3 scripts/fetch_osm.py _temp/osm           # raw Overpass JSON per site (already in _temp/osm)
python3 scripts/build_buildings.py _temp/osm     # writes data/buildings.js
```

## Data
- Building axes: OpenStreetMap footprints (minimum-area rectangle, ±3°)
- Bearings: computed live (great circle and rhumb line on a sphere)
- Imagery: Esri World Imagery; buildings © OpenStreetMap contributors (ODbL)

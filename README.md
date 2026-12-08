# Which Way Is Mecca?

A 5-minute, map-driven presentation for Islamic Humanities. It's a static site with no build step:
MapLibre GL (vendored in `vendor/`) draws the map, and the words come from `slides.md`.

**Live:** https://tbarrett-gis.github.io/qibla-project/ (jump to a slide with `#5`)

## Edit the words
Open **`slides.md`**, change the text, save and reload. The comment at the top explains the format
(headers, quotes, `::: stats` blocks, `Sources:` and `Notes:` lines). Push to GitHub and the live site
updates in a minute or two.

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
| `slides.md` | **all slide text** and speaker notes |
| `src/app.js` | engine: map, camera flights, arrows, labels, the flat-to-globe wrap, and each slide's scene |
| `src/style.css` | the look |
| `config.js` | Cesium ion token for Google satellite imagery (falls back to Esri) |
| `data/` | Natural Earth cities (finale), image credits |
| `img/` | Wikimedia Commons images (credits in `img/credits.json`) |
| `scripts/serve.mjs` | local server with the terminal boot sequence: `npm run dev` |

## Run locally
`npm run dev` (or any static server). Opening `index.html` as a file won't work.

## Data
- Building axes: OpenStreetMap footprints (minimum bounding rectangle, ±3°)
- Bearings: computed live (great circle and rhumb line, WGS84 sphere)
- Imagery: Google Maps 2D Satellite via Cesium ion, or Esri World Imagery

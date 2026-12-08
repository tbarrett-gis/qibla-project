# Qibla Project: "Which Way Is Mecca?"

An interactive 3D flyover presentation (CesiumJS) for an Islamic Humanities final: how the direction
of prayer shaped Islamic law, architecture and mathematics. It's a static site with no build step;
Cesium is vendored in `vendor/cesium`.

See `SESSION_LOG.md` for the build history and the open to-do list.

## Run it
- **Terminal (the show-off way):** `npm run dev` plays the boot sequence, serves the site at
  http://localhost:8642 (or the next free port) and opens the browser. `npm run dev:fast` skips the animation.
- **Mac, no terminal:** double-click `start.command`. It falls back to Python if Node isn't installed.
- It must be served over http, because opening `index.html` as a file won't load Cesium's workers.
- **It needs internet** for the satellite and 3D tiles.
- Jump to any slide with the URL hash, e.g. `http://localhost:8642/#7`.

## Presenting
| Key | Action |
|---|---|
| → / Space / PageDown / Enter | next (clickers work) |
| ← / PageUp / Backspace | back |
| Home / End | first / last slide |
| 1–5 | jump to section |
| N | speaker notes |
| H | hide the card (full map) |
| F | fullscreen |
| R | replay the current slide's animation |
| W | warm-up tour: flies every slide once to fill the 3D tile cache (run right before presenting, same tab, no reload; W again cancels) |

## Project layout
| Path | What |
|---|---|
| `index.html` | page shell, script order |
| `js/config.js` | Cesium ion token / Google Maps key (optional) |
| `js/slides.js` | **all content**: sites, quips, the 12 slides (text, notes, camera moves) |
| `js/app.js` | engine: viewer, camera flights, tags/quips, arrows, fireworks, card, keys |
| `js/geo.js` | bearings, distances, rhumb lines |
| `css/style.css` | placard card, nav, tags, quips |
| `data/` | Natural Earth cities, image credits |
| `img/` | card images (Wikimedia Commons) + `credits.json` |
| `scripts/serve.mjs` | zero-dependency dev server + boot animation (`PACE` sets speed) |

## Editing
- **Words, notes, camera moves:** `js/slides.js` (each slide is one object with an `enter(ctx)` script)
- **Quips:** the `QUIPS` list at the top of `js/slides.js`. They only show while the camera is flying.
- **Look:** `css/style.css`
- **3D (optional):** paste a free Cesium ion token into `js/config.js`. Every 3D view then uses Google
  Photorealistic 3D Tiles (one consistent basemap); Esri imagery is only used on the flat opening map.
  The token only needs asset 2275207 (Google Photorealistic 3D Tiles). Don't request Cesium World Terrain.

## Camera grammar
Each slide's `ctx.travel()` is one continuous flight (a van Wijk & Nuij zoom-and-pan): level to
north-up, rise, glide, descend, then tilt and either `orbit: true` (full circle) or
`sway: { at, amp }` (swing around a heading that keeps the arrows side-on).

## Hosting (for a school computer)
It's a static folder, so GitHub Pages or Netlify Drop works as-is (skip `node_modules/`). This makes
it public, and the ion token in `config.js` becomes visible, so restrict the token's allowed URLs in
ion first. The school computer then only needs Chrome and the URL.

## Data
- Building orientations: OpenStreetMap footprints (minimum bounding rectangle, ±3°)
- Finale cities: Natural Earth 1:50m populated places (public domain)
- Images: Wikimedia Commons (credits on each card and in `img/credits.json`)
- Imagery: Esri World Imagery (flat map), Google Photorealistic 3D Tiles via Cesium ion (3D)

# Session Log

## 2026-11-30 → 2026-12-01: Build Session 1

**Assignment:** 5-minute TED-style final for Islamic Humanities (presenting Dec 1–9). Graded on a
cohesive argument, fluent delivery, direct evidence from class materials, and engaging visuals and performance.

**Topic / thesis direction:** "Which Way Is Mecca?" The qibla as the thread connecting Islamic law, architecture
and mathematics: a civilization bent its law, buildings and science toward one point.

### Structure (5 sections, 12 slides, in `js/slides.js`)
1. **Hook**: Mercator map, Provo → Mecca "straight" arrow (98°, ESE) → map wraps into a globe → true
   qibla is 29° (NNE). Only Provo, Mecca and the arrow on screen.
2. **Law as Worship**: Qur'an 2:144 + salat 5×/day (4:103); the Kaaba; Medina's 624 CE change
   from Jerusalem (333°) to Mecca (176°).
3. **Architecture as Worship**: Hagia Sophia (axis 124° vs 152°, 28° off), Süleymaniye (14° off),
   Córdoba (~50° off, the "wrong way" mosque). White arrow = building axis, gold = Mecca.
4. **Mathematics as Worship**: Kaaba aligned to Canopus and the solstices (folk astronomy) → Baghdad,
   House of Wisdom, the spherical triangle (you, Mecca, Pole) → Ulugh Beg's observatory, Samarkand.
5. **Conclusion**: 1,251 city arcs streak into Mecca like fireworks as the globe spins, plus 3 principles.

### What was built
- Static CesiumJS 1.148 site (vendored, no build step) with a custom slide engine, camera choreography,
  HTML tags, flyover quips (from the old `QUIPS.md`, now merged into `QUIPS` in `js/slides.js`)
  and a comet-shader fireworks finale.
- Data: OSM footprints → building orientation via min-area rectangle; Wikimedia Commons images with
  credits; Natural Earth cities.
- "Placard" card design: square corners, neatline, corner ticks, fixed size, no scrolling,
  image credit under the image, auto-shrinking text.
- `npm run dev` boot sequence: docker-style terminal (QIBLA banner, 18 steps, progress bars,
  real tile-server and ion token probes), ready in about 5 s.
- Google Photorealistic 3D Tiles via a Cesium ion token (`js/config.js`). The token only grants asset
  2275207, so **no Cesium World Terrain** (requesting it blanked the globe).

### Last round of fixes (untested visually)
- One basemap: Esri only on the flat Mercator slides; Google 3D tiles for every 3D view.
- Camera: a single continuous van Wijk & Nuij zoom-and-pan flight (level → rise → glide → descend
  north-up → tilt → circle/sway), replacing the stop-start three-step tween.
- Tile streaming: hand-fed Cesium's flight-destination preload, 2 GB cache, non-blocking tileset
  load, and a **W** warm-up tour that flies every slide once.
- Arrows sit on the measured roofline (`ctx.surface` samples tile heights during the fly-in).
- Labels: arrow-tip labels fan outward (`away:`), slide labels nudge apart on collision, quips
  hold ≥ 2.8 s (no flicker), and building, stars and Samarkand slides sway ±30° instead of a full 360°.

### Open issues / to-do next session
- [ ] **Visually verify the last round:** flight smoothness, tile load speed, arrow placement,
      label fan-out, quip visibility. The user reported "still a lot to fix".
- [ ] Title slide: kicker truncates ("Final P…") next to the coordinate readout, and there's empty space on the card.
- [ ] Medina / Baghdad / finale arrows are at ellipsoid height 0, under the 3D terrain (they show via
      depth-fail). They may need lift or sampled heights.
- [ ] Decide full orbit vs sway on building slides.
- [ ] Verify citations: does the Voll reading cover the qibla change? Does the Baburnama excerpt (year 912)
      mention Ulugh Beg's observatory?
- [ ] Rehearse timing (5 min). Speaker notes are under **N**.
- [ ] Hosting for the school computer (GitHub Pages or Netlify; this makes it public, so decide first).
      The ion token would then need its allowed URLs set. Consider recording a backup video.
- [ ] Ion token in `js/config.js` expires around 2026-12-30 (JWT `exp`). Fine for the presentation window.

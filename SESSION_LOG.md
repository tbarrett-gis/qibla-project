# Session Log

## 2026-11-30 → 12-01: Session 1
Built a CesiumJS version (Google photoreal 3D tiles, a custom camera and a fireworks finale).

## 2026-12-07: Session 2 (presenting 2026-12-08 morning)
**Platform:** moved to GitHub Pages (public repo `tbarrett-gis/qibla-project`) and dropped Cesium for MapLibre.
The Cesium ion token was dropped; imagery is Esri only. Slide words live in `slides.md`, with style B
(documentary: text bottom-left over the map). The flat-to-globe wrap animates one global-state value inside a
projection set once.

**Content (approved, chronological, 15 slides):** cover → Qur'an 2:144 hook → flat map 98° → globe 29° →
first two centuries (early-mosque beams) → the Kaaba and the sky (dome: Canopus 149° on the long axis,
midsummer sunrise 65° on the short axis) → Face Your Wall (sacred-geography sectors) → Damascus 715 CE (175°
vs 165°) → Córdoba 785 CE (150° vs 100°, 50° off) → four scholars (al-Khwarizmi, Habash, al-Biruni,
al-Khalili) → the triangle (on-globe math tour) → Hagia Sophia 1453 CE (repurposed, 28° off) → Sheikh Zayed
2007 CE (257° vs 260°; replaced the Blue Mosque/Süleymaniye, which measure 14–18° off) → conclusion (the thesis
appears only here) → sources.

**Visuals built tonight:**
- 3D OSM buildings with roof shapes and courtyards; a spotlight on the featured mosque.
- Sky slide: the camera arrives with the city visible, then the other buildings fade and night falls. The star
  dome is drawn on an overlay canvas using the app's own camera math (`fx.p3`). The old borrowed GL matrix
  made it egg-shaped on retina and late to appear.
- Early-mosque beams with leader-line labels; Mecca drawn as a black square with a gold band.
- Wall sectors run through the Kaaba's measured corners (7°, 105°, 187°, 286°). The Kaaba is not square to
  north: its corners point within about 7° of N/E/S/W.
- Math drawn on the real globe (pole-you-Mecca triangle, Δλ and qibla angle marks, city tour, draggable dot);
  the formula panel sits bottom right.
- Scholars: the card is held until the globe settles; one flight that drifts left from 80% of the way.
- Robustness: a version stamp on every asset (`scripts/stamp.sh`); a title-screen preload with
  "Ready · Build NNNN"; a low-res imagery backdrop (`sat-low`) under the main imagery so late tiles never show
  as black holes; line sources with `tolerance: 0`, which fixed the dashed line snapping during the wrap.

**Cleanup:** removed the 11 unused photos and `img/credits.json`; `data/credits.js` is now empty. To restore one:
`git checkout acd5be7 -- img/hagia_mihrab.jpg` (and re-add its credit). Saved the test/build tools into
`scripts/` (`shoot.mjs`, `fetch_osm.py`); the raw OSM downloads are in `_temp/osm` (git-ignored).

### Open: pick up here
- [ ] **Check the "still seeing the same bugs" report.** In headless Chrome (live site, 1288×710 at 2×, cold
  cache) there were no missing globe chunks and no ghost scholars card. Ask the user whether the title screen
  shows the latest build (the stamp in index.html, e.g. 0001 = 00:01 on 12-08). If it does and the bugs remain, it's GPU-specific: get the slide, whether it's
  static or only in motion, and whether it fills in. Possible lead: MapLibre's globe tile coverage with
  camera padding (both bugs were on padded views).
- [ ] The user is rewriting slide text in `slides.md` (keep Title Case headings and "CE" on dates; stamp +
  push after).
- [ ] Rehearse once on the presenting laptop and wifi: about 20 s per slide. The sky (about 12 s) and the
  math tour (about 30 s) are the long animations.
- [ ] Optional nits: the Canopus label slightly crowds the dome's "S" letter; the Blue Mosque is still in
  `buildings.js` (unused, about 0.7 MB raw); the user hasn't objected to the Sheikh Zayed swap.

# Session Log

## 2026-11-30 → 12-01: Session 1
Built a CesiumJS version (Google photoreal 3D tiles, a custom camera and a fireworks finale).

## 2026-12-07: Session 2 (presenting 2026-12-08)
- Moved to GitHub Pages (public repo `tbarrett-gis/qibla-project`), because the laptop can't be plugged in.
- **Dropped Cesium for MapLibre:** lighter, crisp arrows, labels that stay attached. Google has no 3D
  tiles for Istanbul or Córdoba anyway.
- Words moved to `slides.md` (Markdown with per-slide frontmatter).
- Style B (documentary): no card, text bottom-left on the map.
- Flat map in a fixed frame mask (the map never resizes). The flat-to-globe wrap animates one global-state
  value inside a projection set once (`setProjection` reloads every tile, which caused the flicker).
- Removed the flyover quips, the section nav, and the Kaaba and Medina slides.

### Open
- [ ] Content and thesis for the 5 minutes (in discussion)
- [ ] Ion token returns 401 since 2026-12-07 evening, so the map shows Esri until it's fixed
- [ ] 3D mosque models on the ground (OSM extrusions or glTF)
- [ ] Rehearse timing

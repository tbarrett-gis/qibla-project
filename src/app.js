// ============================================================================
//  Presentation engine (MapLibre). Words live in /slides.md; camera moves + drawings in SCENES below.
//  Keys: → / Space / Enter = next · ← = back · N notes · H hide text · F fullscreen
// ============================================================================
import * as ml from '../vendor/maplibre/maplibre-gl.mjs';
import { marked } from '../vendor/marked/marked.esm.js';

const KAABA = [39.82618, 21.42252];
const SITES = {
  provo: [-111.6585, 40.2338],
  baghdad: [44.3661, 33.3152],
  // Featured mosques. `axis` = the building's facing, measured from its OSM footprint (scripts/axis.py).
  damascus: { key: 'damascus', ll: [36.306667, 33.511667], axis: 175 },
  cordoba: { key: 'cordoba', ll: [-4.77957, 37.878638], axis: 150 },
  hagia: { key: 'hagia', ll: [28.979836, 41.008599], axis: 124 },
  zayed: { key: 'zayed', ll: [54.47497, 24.412833], axis: 257 },
};
// Early mosques (7th-9th c.) and the way their buildings face today, from OSM footprints.
const EARLY = [
  ['Medina', 39.6111, 24.4672, 180], ['Quba', 39.6173, 24.4393, 184], ['Jerusalem', 35.2358, 31.7761, 170],
  ['Fustat', 31.2333, 30.0101, 130], ['Damascus', 36.3066, 33.5116, 175], ['Aleppo', 37.1567, 36.199, 179],
  ["Sana'a", 44.214, 15.354, 334], ['Kairouan', 10.1036, 35.6811, 149], ['Tunis', 10.1712, 36.7976, 145],
  ['Córdoba', -4.7796, 37.8786, 150],
];
const COLOR = { mecca: '#e0a93b', wrong: '#e2674c', axis: '#ffffff', lapis: '#7fb0ff' };

// ---------------------------------------------------------------- geometry
const R = 6371008.8, rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const Geo = {
  bearing([l1, p1], [l2, p2]) {
    const y = Math.sin(rad(l2 - l1)) * Math.cos(rad(p2));
    const x = Math.cos(rad(p1)) * Math.sin(rad(p2)) - Math.sin(rad(p1)) * Math.cos(rad(p2)) * Math.cos(rad(l2 - l1));
    return (deg(Math.atan2(y, x)) + 360) % 360;
  },
  distance([l1, p1], [l2, p2]) {
    const a = Math.sin(rad(p2 - p1) / 2) ** 2 + Math.cos(rad(p1)) * Math.cos(rad(p2)) * Math.sin(rad(l2 - l1) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  },
  destination([lon, lat], brg, dist) {
    const d = dist / R, b = rad(brg), p1 = rad(lat), l1 = rad(lon);
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return [((deg(l2) + 540) % 360) - 180, deg(p2)];
  },
  diff: (a, b) => ((b - a + 540) % 360) - 180,
  // Points along the great circle (true shortest path).
  greatCircle(a, b, n = 128) {
    const [l1, p1, l2, p2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
    const d = Geo.distance(a, b) / R, out = [];
    if (d < 1e-9) return [a, b];
    for (let k = 0; k <= n; k++) {
      const f = k / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
      const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
      const z = A * Math.sin(p1) + B * Math.sin(p2);
      out.push([deg(Math.atan2(y, x)), deg(Math.atan2(z, Math.hypot(x, y)))]);
    }
    return unwrap(out);
  },
  // Points along the rhumb line (a straight line on a Mercator map).
  rhumb(a, b, n = 128) {
    const my = (lat) => Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2));
    const iy = (y) => deg(2 * Math.atan(Math.exp(y)) - Math.PI / 2);
    let dl = b[0] - a[0]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    const y0 = my(a[1]), y1 = my(b[1]), out = [];
    for (let k = 0; k <= n; k++) out.push([a[0] + dl * (k / n), iy(y0 + (y1 - y0) * (k / n))]);
    return out;
  },
};
// Keep longitudes continuous so lines never jump across the antimeridian.
function unwrap(pts) {
  for (let k = 1; k < pts.length; k++) {
    while (pts[k][0] - pts[k - 1][0] > 180) pts[k][0] -= 360;
    while (pts[k][0] - pts[k - 1][0] < -180) pts[k][0] += 360;
  }
  return pts;
}
const fmt = (b) => `${Math.round(b)}°`;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const easeIO = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const wrap180 = (a) => ((a + 540) % 360) - 180;

// ---------------------------------------------------------------- slides.md
function parseSlides(src) {
  src = src.replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const re = /^---\n((?:[a-z_]+:.*\n)+)---\n/gm, heads = [];
  let m;
  while ((m = re.exec(src))) heads.push({ start: m.index, end: re.lastIndex, fm: m[1] });
  return heads.map((h, i) => {
    const meta = {};
    h.fm.trim().split('\n').forEach((l) => { const k = l.indexOf(':'); meta[l.slice(0, k).trim()] = l.slice(k + 1).trim(); });
    let body = src.slice(h.end, i + 1 < heads.length ? heads[i + 1].start : src.length);
    let notes = '', sources = '';
    body = body.replace(/^Notes:\s*([\s\S]*)$/m, (_, t) => { notes = marked.parseInline(t.trim()); return ''; });
    body = body.replace(/^Sources:\s*(.*)$/m, (_, t) => { sources = marked.parseInline(t.trim()); return ''; });
    body = body.replace(/^::: *stats\n([\s\S]*?)\n:::/gm, (_, rows) => '<div class="stats">' + rows.trim().split('\n').map((r) => {
      const [v, l, c = 'plain'] = r.split('|').map((s) => s.trim());
      return `<div class="stat ${c}"><div class="v">${v}</div><div class="l">${l || ''}</div></div>`;
    }).join('') + '</div>\n');
    const tmp = document.createElement('div'); tmp.innerHTML = marked.parse(body.trim());
    return { ...meta, html: tmp.innerHTML, notes, sources, dom: tmp };
  });
}

// ---------------------------------------------------------------- map
const map = new ml.Map({
  container: 'map',
  style: {
    version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0c0e11' } }],
    // Set once and never replaced: changing the projection object reloads every tile (that was the flicker).
    // The wrap just moves the "globe" state from 0 (Mercator) to 1 (sphere); MapLibre re-evaluates it each frame.
    state: { globe: { default: 0 } },
    transition: { duration: 0, delay: 0 },   // we animate the wrap ourselves, frame by frame
    projection: { type: ['interpolate', ['linear'], ['global-state', 'globe'], 0, 'mercator', 1, 'vertical-perspective'] },
  },
  center: [0, 15], zoom: 1.4, attributionControl: false,
  interactive: true, keyboard: false, doubleClickZoom: false, boxZoom: false,   // drag / scroll / right-drag to tilt
  renderWorldCopies: false, maxPitch: 75, canvasContextAttributes: { antialias: true },
  // We drive the camera ourselves; MapLibre's default clamp would stop the flat world zooming out inside its frame.
  transformConstrain: (center, zoom) => ({ center, zoom }),
});

// Basemap: Esri World Imagery (no key needed).
const SAT = { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics · Buildings © OpenStreetMap' };

const draw = { feats: [] };   // everything the current slide has drawn: functions returning GeoJSON features
function redraw() {
  const src = map.getSource('draw');
  if (src) src.setData({ type: 'FeatureCollection', features: draw.feats.flatMap((f) => f()) });
}
// The head shape from v1: long, slim and sharply pointed, apex at the top center. Drawn once, tinted per arrow.
function arrowheadImage() {
  const W = 40, H = 52, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.beginPath(); g.moveTo(W / 2, 1); g.lineTo(W - 1, H - 1); g.lineTo(W / 2, H - 12); g.lineTo(1, H - 1); g.closePath();
  g.fillStyle = '#fff'; g.fill();
  return g.getImageData(0, 0, W, H);
}
// A "which way am I facing" beam, like the blue cone on a phone map: dot at the center, cone pointing up.
function beamImage() {
  const S = 160, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), cx = S / 2, cy = S / 2, half = rad(24);
  const gr = g.createRadialGradient(cx, cy, 6, cx, cy, S / 2);
  gr.addColorStop(0, 'rgba(120,170,255,.85)'); gr.addColorStop(1, 'rgba(120,170,255,0)');
  g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, S / 2, -Math.PI / 2 - half, -Math.PI / 2 + half); g.closePath(); g.fillStyle = gr; g.fill();
  g.beginPath(); g.arc(cx, cy, 11, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill();
  g.beginPath(); g.arc(cx, cy, 8, 0, 2 * Math.PI); g.fillStyle = '#4a86f0'; g.fill();
  return g.getImageData(0, 0, S, S);
}
function kaabaImage() {
  const S = 36, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#e0a93b'; g.fillRect(4, 4, S - 8, S - 8); g.fillStyle = '#0b0b0b'; g.fillRect(8, 8, S - 16, S - 16);
  g.fillStyle = '#e0a93b'; g.fillRect(8, 13, S - 16, 3);   // the gold band of the kiswa
  return g.getImageData(0, 0, S, S);
}
const BLDG_OPACITY = ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.6, 1];
const HEAD_PX = 26;   // head length on screen (CSS px) at size 1
const metersPerPx = (lat) => (40075016.7 * Math.cos(rad(lat))) / (512 * 2 ** map.getZoom());

function graticule() {
  const f = [];
  for (let lon = -180; lon <= 180; lon += 30) f.push(Array.from({ length: 33 }, (_, k) => [lon, -80 + k * 5]));
  for (let lat = -60; lat <= 80; lat += 30) f.push(Array.from({ length: 73 }, (_, k) => [-180 + k * 5, lat]));
  return { type: 'FeatureCollection', features: f.map((c) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c } })) };
}

const ready = new Promise((res) => map.on('load', res)).then(async () => {
  spot.mount();
  const sat = SAT;
  document.getElementById('attrib').textContent = sat.attribution;
  map.addSource('sat', { type: 'raster', tiles: sat.tiles, tileSize: sat.tileSize, maxzoom: sat.maxzoom });
  // Backdrop: the same imagery capped at zoom 3 (85 small tiles for the whole world). It sits under the real layer,
  // so a tile that is still loading shows a blurry version instead of a black hole in the globe.
  map.addSource('sat-low', { type: 'raster', tiles: sat.tiles, tileSize: sat.tileSize, maxzoom: 3 });
  map.addLayer({ id: 'sat-low', type: 'raster', source: 'sat-low', paint: { 'raster-fade-duration': 0 } });
  map.addLayer({ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 200 } });
  map.addSource('grat', { type: 'geojson', data: graticule() });
  map.addLayer({ id: 'grat', type: 'line', source: 'grat', paint: { 'line-color': '#fff', 'line-opacity': 0.18, 'line-width': 0.7 } });
  // OSM buildings (data/buildings.js) in their own colors. Only up close.
  map.setLight({ anchor: 'viewport', position: [1.4, 210, 40], intensity: 0.42, color: '#ffffff' });
  map.addSource('bldg', { type: 'geojson', data: window.BUILDINGS || { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'bldg', type: 'fill-extrusion', source: 'bldg', minzoom: 13.5,
    paint: { 'fill-extrusion-color': ['to-color', ['get', 'c'], '#ece7de'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'mh'],
      'fill-extrusion-opacity': BLDG_OPACITY, 'fill-extrusion-vertical-gradient': true }, filter: ['==', ['get', 'f'], ''] });
  map.addLayer({ id: 'bldg-f', type: 'fill-extrusion', source: 'bldg', minzoom: 13.5, filter: ['!=', ['get', 'f'], ''],
    paint: { 'fill-extrusion-color': ['to-color', ['get', 'c'], '#ece7de'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'mh'],
      'fill-extrusion-opacity': BLDG_OPACITY, 'fill-extrusion-vertical-gradient': true } });
  // tolerance 0: a straight flat-map line must keep its vertices, or on the globe it is drawn as a great circle
  map.addSource('draw', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, tolerance: 0 });
  map.addSource('finale', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, tolerance: 0 });
  map.addLayer({ id: 'finale', type: 'line', source: 'finale', layout: { 'line-cap': 'round' },
    paint: { 'line-width': ['get', 'w'], 'line-opacity': 0, 'line-color': '#e0a93b' } });
  const isK = (k) => ['==', ['get', 'kind'], k];
  map.addLayer({ id: 'wedge', type: 'fill', source: 'draw', filter: isK('wedge'), paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['coalesce', ['get', 'alpha'], 0.35] } });
  map.addLayer({ id: 'wedge-edge', type: 'line', source: 'draw', filter: ['all', isK('wedge'), ['has', 'edge']], paint: { 'line-color': ['get', 'color'], 'line-opacity': 0.8, 'line-width': 1.2 } });
  map.addImage('beam', beamImage(), { pixelRatio: 1 });
  map.addLayer({ id: 'beams', type: 'symbol', source: 'draw', filter: isK('beam'),
    layout: { 'icon-image': 'beam', 'icon-rotate': ['get', 'brg'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
      'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.75, 4, 1.25] },
    paint: { 'icon-opacity': ['get', 'alpha'] } });
  map.addLayer({ id: 'halo', type: 'line', source: 'draw', filter: ['all', isK('line'), ['!', ['get', 'dash']]], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#000', 'line-opacity': ['*', 0.28, ['get', 'alpha']], 'line-width': ['+', ['get', 'width'], 4], 'line-blur': 2 } });
  map.addLayer({ id: 'lines', type: 'line', source: 'draw', filter: ['all', isK('line'), ['!', ['get', 'dash']]], layout: { 'line-cap': 'butt', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-opacity': ['get', 'alpha'], 'line-width': ['get', 'width'] } });
  map.addLayer({ id: 'dashes', type: 'line', source: 'draw', filter: ['all', isK('line'), ['get', 'dash']],
    paint: { 'line-color': ['get', 'color'], 'line-opacity': ['get', 'alpha'], 'line-width': ['get', 'width'], 'line-dasharray': [3, 2.5] } });
  map.addImage('arrowhead', arrowheadImage(), { sdf: true, pixelRatio: 2 });
  map.addLayer({ id: 'heads', type: 'symbol', source: 'draw', filter: isK('head'),
    layout: { 'icon-image': 'arrowhead', 'icon-rotate': ['get', 'brg'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
      'icon-anchor': 'top', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': ['get', 'size'] },
    paint: { 'icon-color': ['get', 'color'], 'icon-opacity': ['get', 'alpha'] } });
  map.addImage('kaaba', kaabaImage(), { pixelRatio: 2 });
  map.addLayer({ id: 'kaaba', type: 'symbol', source: 'draw', filter: isK('kaaba'),
    layout: { 'icon-image': 'kaaba', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-pitch-alignment': 'viewport' } });
  map.addLayer({ id: 'pins', type: 'circle', source: 'draw', filter: isK('pin'),
    paint: { 'circle-radius': 6.5, 'circle-color': ['get', 'color'], 'circle-stroke-color': 'rgba(0,0,0,.55)', 'circle-stroke-width': 2, 'circle-pitch-alignment': 'map' } });
});

// ---------------------------------------------------------------- projection (flat ⇄ globe) and the frame
const view = { proj: 0 };   // 0 = Mercator, 1 = globe
function setProj(t) {
  view.proj = t;
  applyGlobe();
}
// What's drawn = the slide's globe amount × a zoom fade. Up close the sphere hands over to flat Mercator
// (invisible at that scale); on a sphere at street zoom the tiles break up and lines sink into the ground.
function applyGlobe() {
  const g = view.proj * (1 - smooth01((map.getZoom() - 5.5) / 2.5));
  if (Math.abs(g - (map.getGlobalState().globe ?? -1)) > 1e-4) { map.setGlobalStateProperty('globe', g); map.triggerRepaint(); }
}
map.on('move', () => { if (map.style && map.style._loaded) applyGlobe(); });
const cardPad = () => ({ top: 0, right: 0, left: 0, bottom: innerHeight * 0.28 });
// The frame (#mat) rectangle, as map padding: the flat map is fitted inside it, the map never resizes.
function framePad() {
  const r = document.getElementById('mat').getBoundingClientRect();
  return { top: r.top, left: r.left, right: innerWidth - r.right, bottom: innerHeight - r.bottom };
}
// The whole flat world (78° N to 58° S) inside the frame, with a margin all round.
// The flat world from 80° N to 60° S. The frame is sized to exactly that shape, centered above the text,
// so the whole map shows with a margin of page around it.
const FLAT_N = 80, FLAT_S = -60;
function layoutFrame() {
  const y = (lat) => ml.MercatorCoordinate.fromLngLat([0, lat]).y, aspect = 1 / (y(FLAT_S) - y(FLAT_N));
  const top = innerHeight * 0.06, availW = innerWidth * 0.88, availH = innerHeight * 0.62;
  const w = Math.min(availW, availH * aspect), h = w / aspect;
  Object.assign(document.getElementById('mat').style, { top: `${top}px`, left: `${(innerWidth - w) / 2}px`, width: `${w}px`, height: `${h}px` });
}
function flatView() {
  layoutFrame();
  const p = framePad(), w = innerWidth - p.left - p.right;
  const y = (lat) => ml.MercatorCoordinate.fromLngLat([0, lat]).y;
  return { center: [0, new ml.MercatorCoordinate(0.5, (y(FLAT_N) + y(FLAT_S)) / 2).toLngLat().lat], zoom: Math.log2(w / 512), padding: p };
}
addEventListener('resize', () => { if (document.body.classList.contains('framed')) map.jumpTo(flatView()); else layoutFrame(); });
// Zoom at which the globe fills ~84% of the free height (MapLibre sizes the globe by the center latitude).
const globeZoom = (lat) => {
  const p = cardPad(), h = innerHeight - p.bottom, w = innerWidth - p.right;
  return Math.log2((0.48 * Math.min(h, w) * 2 * Math.PI * Math.cos(rad(lat))) / 512);
};
const MATH_ZOOM = 0.3;   // the triangle slide sits a little closer: fills the gap above the text, pole still in view
function framed(on) {
  document.body.classList.toggle('framed', on);
  if (map.getLayer('grat')) map.setPaintProperty('grat', 'line-opacity', on ? 0.18 : 0, { validate: false });
}

// ---------------------------------------------------------------- camera
// One flight per slide, every channel blended: it levels out and lifts off together, glides while it
// climbs, and starts turning/tilting into the final view while it is still descending.
// The zoom-and-pan is van Wijk & Nuij's "optimal" curve, the same one MapLibre's flyTo uses.
const cam = { anim: 0, idle: null };
function zoomPath(d, w0, w1, rho = 1.42) {
  const r2 = rho * rho, r4 = r2 * r2;
  if (d < 1e-12) { const S = Math.log(w1 / w0) / rho; return { S: Math.abs(S), at: (s) => ({ u: 0, w: w0 * Math.exp(rho * s * S) }) }; }
  const b0 = (w1 * w1 - w0 * w0 + r4 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r4 * d * d) / (2 * w1 * r2 * d);
  const q0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), q1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const S = (q1 - q0) / rho, ch = Math.cosh(q0), sh = Math.sinh(q0);
  return { S, at: (s) => { const x = rho * s * S + q0; return { u: (w0 / (r2 * d)) * (ch * Math.tanh(x) - sh), w: (w0 * ch) / Math.cosh(x) }; } };
}
function stopCamera() { cam.anim++; cam.idle = null; cam.user = false; }
// Grabbing the map pauses the slow sway/spin so the drag isn't fought; the next slide resumes it.
['mousedown', 'touchstart', 'wheel'].forEach((ev) => map.on(ev, () => { cam.user = true; }));

function travel({ center, zoom, pitch = 0, bearing = 0, sway = null, spin = 0, speed = 1, padding = cardPad(), padFrom = 0 }, alive) {
  stopCamera();
  const id = cam.anim;
  const c0 = map.getCenter(), z0 = map.getZoom(), p0 = map.getPitch(), b0 = map.getBearing(), pad0 = map.getPadding();
  const m0 = ml.MercatorCoordinate.fromLngLat(c0), m1 = ml.MercatorCoordinate.fromLngLat(center);
  let dx = m1.x - m0.x; if (dx > 0.5) dx -= 1; if (dx < -0.5) dx += 1;
  const dy = m1.y - m0.y, d = Math.hypot(dx, dy);
  const W = Math.max(map.getContainer().clientWidth, map.getContainer().clientHeight) / 512;
  const w0 = W / 2 ** z0, w1 = W / 2 ** zoom;
  const path = zoomPath(d, w0, w1);
  const S = Math.abs(path.S);
  const dur = clamp(1800 + S * 950, 2400, 9500) / speed;
  const level = smooth01((S - 0.8) / 1.6);           // long flights level out to north-up; short hops just turn
  const zMin = view.proj >= 1 ? globeZoom(c0.lat) - 0.4 : -1;
  return new Promise((res) => {
    const t0 = performance.now();
    const step = () => {
      if (id !== cam.anim || !alive()) return;
      const lin = Math.min(1, (performance.now() - t0) / dur), s = easeIO(lin);
      const { u, w } = path.at(s);
      const f = d < 1e-12 ? 0 : clamp(u, 0, 1);
      let x = m0.x + dx * f; x -= Math.floor(x);
      const c = new ml.MercatorCoordinate(x, m0.y + dy * f).toLngLat();
      const z = Math.max(Math.log2(W / w), Math.min(zMin, z0, zoom));
      const lv = smooth01(s / 0.38), tl = smooth01((s - 0.55) / 0.45);
      const pitchDirect = p0 + (pitch - p0) * s, pitchLevel = p0 * (1 - lv) + pitch * tl;
      const bearDirect = b0 + wrap180(bearing - b0) * s, bearLevel = b0 + wrap180(-b0) * lv + wrap180(bearing) * tl;
      const sp = padFrom ? smooth01((s - padFrom) / (1 - padFrom)) : s;   // padding can wait, then catch up
      const pd = (k) => pad0[k] + (padding[k] - pad0[k]) * sp;
      map.jumpTo({
        center: c, zoom: z,
        pitch: pitchDirect + (pitchLevel - pitchDirect) * level,
        bearing: bearDirect + (bearLevel - bearDirect) * level,
        padding: { top: pd('top'), bottom: pd('bottom'), left: pd('left'), right: pd('right') },
      });
      if (lin < 1) requestAnimationFrame(step);
      else { idleMotion({ center, bearing, sway, spin }, id); res(); }
    };
    requestAnimationFrame(step);
  });
}
// After landing: a slow sway around the final bearing, or a slow spin of the globe. Eased in, never a jolt.
function idleMotion({ center, bearing, sway, spin }, id) {
  if (!sway && !spin) return;
  const t0 = performance.now();
  let last = t0, lon = center[0];
  const step = () => {
    if (id !== cam.anim || cam.user) return;
    const now = performance.now(), el = (now - t0) / 1000, ramp = smooth01(el / 6), dt = (now - last) / 1000; last = now;
    if (sway) map.jumpTo({ bearing: bearing + sway * ramp * Math.sin((2 * Math.PI * el) / 34) });
    if (spin) { lon += spin * ramp * dt; map.jumpTo({ center: [lon, center[1]] }); }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function tween(ms, fn, alive) {
  return new Promise((res) => {
    const t0 = performance.now();
    const step = () => {
      if (!alive()) return;
      const t = Math.min(1, (performance.now() - t0) / ms);
      fn(easeIO(t), t);
      if (t < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}

// ---------------------------------------------------------------- labels (HTML, pinned to the map)
const labels = [];
function label(ll, html, color = '#fff', { away = null, anchor = 'right', gap = 12, delay = 0, bare = false } = {}) {
  const el = document.createElement('div'); el.className = 'lbl' + (bare ? ' bare' : '');
  const inner = document.createElement('div'); inner.className = 'lbl-in'; inner.innerHTML = html; inner.style.setProperty('--c', color);
  el.appendChild(inner);
  const mk = new ml.Marker({ element: el, anchor: 'center', opacityWhenCovered: '0' }).setLngLat(ll).addTo(map);
  const L = { mk, el, inner, ll, away, anchor, gap, dir: null };
  labels.push(L); placeLabel(L);
  setTimeout(() => el.classList.add('show'), 30 + delay);
  return L;
}
const ANCH = { right: [1, 0], left: [-1, 0], top: [0, -1], bottom: [0, 1], 'bottom-right': [1, 0.9] };
// Label sits beside its point: on the far side from `away` (so arrow-tip labels fan out), else by anchor.
function placeLabel(L) {
  let [vx, vy] = ANCH[L.anchor] || ANCH.right;
  if (L.away) {
    const p = map.project(L.ll), q = map.project(L.away);
    const n = Math.hypot(p.x - q.x, p.y - q.y);
    if (n > 2) { vx = (p.x - q.x) / n; vy = (p.y - q.y) / n; }
  }
  L.dir = L.dir ? [L.dir[0] + (vx - L.dir[0]) * 0.2, L.dir[1] + (vy - L.dir[1]) * 0.2] : [vx, vy];
  const [dx, dy] = L.dir;
  L.inner.style.transform = `translate(calc(${-50 + 50 * dx}% + ${dx * L.gap}px), calc(${-50 + 50 * dy}% + ${dy * L.gap}px))`;
}
map.on('render', () => labels.forEach((L) => L.away && placeLabel(L)));
function clearLabels() { labels.splice(0).forEach((L) => L.mk.remove()); }

// ---------------------------------------------------------------- drawing
function arrowFeatures(pts, frac, o) {
  const n = pts.length - 1, idx = frac * n, i = Math.floor(idx), t = idx - i;
  const line = pts.slice(0, i + 1);
  if (i < n) line.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
  if (line.length < 2) return [];
  const out = [];
  if (o.head && frac > 0.02) {
    const tip = line[line.length - 1], prev = line[Math.max(0, line.length - 3)];
    const brg = o.rhumb ? o.rhumbBearing : Geo.bearing(prev, tip);
    out.push({ type: 'Feature', properties: { kind: 'head', color: o.color, alpha: o.alpha, brg, size: o.headSize }, geometry: { type: 'Point', coordinates: tip } });
    // stop the shaft inside the head so its square end never pokes past the point
    line[line.length - 1] = Geo.destination(tip, brg + 180, o.trim);
  }
  out.push({ type: 'Feature', properties: { kind: 'line', color: o.color, width: o.width, alpha: o.alpha, dash: !!o.dash }, geometry: { type: 'LineString', coordinates: line } });
  return out;
}

// ---------------------------------------------------------------- overlay canvas (comets, sky dome)
// One full-screen 2D canvas over the map. Scenes add draw functions; it runs only while it has some.
const fx = (() => {
  const cv = document.createElement('canvas'); cv.id = 'fx'; document.body.appendChild(cv);
  const g = cv.getContext('2d');
  const draws = new Set();
  let W = 0, H = 0, running = false;
  function frame() {
    if (!draws.size) { running = false; g.clearRect(0, 0, cv.width, cv.height); return; }
    const dpr = devicePixelRatio || 1; W = innerWidth; H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (const d of draws) { g.save(); try { d(g, W, H); } catch (e) { console.error(e); draws.delete(d); } g.restore(); }
    requestAnimationFrame(frame);
  }
  return {
    add(fn) { draws.add(fn); cv.classList.add('on'); if (!running) { running = true; requestAnimationFrame(frame); } return fn; },
    clear() { draws.clear(); cv.classList.remove('on'); },
    // Screen position of a point `alt` metres above the ground (flat map only, i.e. up close).
    // Ground position comes from map.project (exact); the lift is the camera's own perspective, computed here
    // from pitch, bearing, zoom and field of view, so it is right at any pixel ratio and needs no map redraw.
    p3(ll, alt = 0) {
      const tr = map.transform, Hc = map.getCanvas().clientHeight;
      const fov = rad(tr?.fov ?? 36.87), D = (0.5 / Math.tan(fov / 2)) * Hc;
      const pitch = rad(map.getPitch()), b = rad(map.getBearing()), c = map.getCenter();
      const ppm = (512 * 2 ** map.getZoom()) / (40075016.686 * Math.cos(rad(c.lat)));
      const mc = ml.MercatorCoordinate.fromLngLat(ll), m0 = ml.MercatorCoordinate.fromLngLat(c), ws = 512 * 2 ** map.getZoom();
      const dx = (mc.x - m0.x) * ws, dy = (mc.y - m0.y) * ws;
      const f = dx * Math.sin(b) - dy * Math.cos(b), r = dx * Math.cos(b) + dy * Math.sin(b);   // ahead / right of centre, px
      const at = (z) => { const depth = f * Math.sin(pitch) - z * Math.cos(pitch) + D; return depth > 1 ? { x: (r * D) / depth, y: -((f * Math.cos(pitch) + z * Math.sin(pitch)) * D) / depth } : null; };
      const g0 = at(0), g1 = at(alt * ppm), p = map.project(ll);
      if (!g0 || !g1) return null;
      return { x: p.x + (g1.x - g0.x), y: p.y + (g1.y - g0.y) };
    },
  };
})();

// Finale comets: each city's great circle to Mecca carries a short bright tail, drawn on the overlay.
function comets(lines) {
  lines = lines.map((L, i) => ({ ...L, speed: 0.22 + ((i * 7919) % 100) / 100 * 0.14, delay: ((i * 104729) % 1000) / 1000 * 1.6 }));
  const t0 = performance.now(), TAIL = 0.16, STEPS = 6;
  const at = (L, f) => { const x = f * (L.pts.length - 1), i = Math.min(L.pts.length - 2, Math.floor(x)), t = x - i;
    const a = L.pts[i], b = L.pts[i + 1], p = L.xyz[i], q = L.xyz[i + 1];
    return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]]; };
  return (g) => {
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    const c = map.getCenter(), cx = Math.cos(rad(c.lat)) * Math.cos(rad(c.lng)), cy = Math.cos(rad(c.lat)) * Math.sin(rad(c.lng)), cz = Math.sin(rad(c.lat));
    const t = (performance.now() - t0) / 1000, fade = smooth01(t / 1.5);
    for (const L of lines) {
      const phase = t * L.speed - L.delay;
      if (phase < 0) continue;
      const head = phase % 1.25;
      if (head > 1 + TAIL) continue;
      let prev = null;
      for (let s = 0; s <= STEPS; s++) {
        const f = head - TAIL + (TAIL * s) / STEPS;
        if (f < 0 || f > 1) { prev = null; continue; }
        const [ll, v] = at(L, f);
        if (v[0] * cx + v[1] * cy + v[2] * cz < 0.12) { prev = null; continue; }   // behind the globe
        const p = map.project(ll);
        if (prev) {
          const a = s / STEPS;
          g.strokeStyle = `rgba(255,${200 + 40 * a | 0},${120 + 90 * a | 0},${(0.85 * a * a * fade).toFixed(3)})`;
          g.lineWidth = (L.big ? 2.4 : 1.5) * (0.4 + 0.6 * a);
          g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(p.x, p.y); g.stroke();
        }
        prev = p;
      }
    }
  };
}

// The sky over the Kaaba: a see-through dome of stars, Canopus rising at 149°, the midsummer sun at 65°.
const KAABA_LAT = KAABA[1];
function skyPath(dec) {   // [az, alt] along a star's daily path, horizon to horizon
  const f = rad(KAABA_LAT), d = rad(dec), H0 = Math.acos(clamp(-Math.tan(f) * Math.tan(d), -1, 1)), out = [];
  for (let k = 0; k <= 80; k++) {
    const H = -H0 + (2 * H0 * k) / 80;
    const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H));
    const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.cos(H) * Math.sin(f));
    out.push([(deg(az) + 360) % 360, Math.max(0, deg(alt))]);
  }
  return out;
}
function skyDome(R = 150) {
  const t0 = performance.now();
  const P = (az, alt) => fx.p3(Geo.destination(KAABA, az, R * Math.cos(rad(alt))), R * Math.sin(rad(alt)));
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 170 }, () => [rnd() * 360, deg(Math.asin(0.08 + rnd() * 0.92)), 0.5 + rnd() * 1.3, rnd() * 6.28]);
  const canopus = skyPath(-52.7), sun = skyPath(23.44);
  const poly = (pts, close) => { g0.beginPath(); let on = false; for (const p of pts) { if (!p) { on = false; continue; } on ? g0.lineTo(p.x, p.y) : g0.moveTo(p.x, p.y); on = true; } if (close) g0.closePath(); };
  let g0;
  const body = (g, path, k, color, glow, size) => {
    const n = Math.max(1, Math.floor(k * (path.length - 1)));
    g.strokeStyle = color; g.globalAlpha = 0.55; g.lineWidth = 1.6; g.setLineDash([]);
    poly(path.slice(0, n + 1).map(([a, h]) => P(a, h))); g.stroke();
    const [a, h] = path[n], p = P(a, h); if (!p) return;
    g.globalAlpha = 1; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, glow);
    gr.addColorStop(0, color); gr.addColorStop(0.25, color.replace('1)', '.45)')); gr.addColorStop(1, color.replace('1)', '0)'));
    g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, glow, 0, 6.29); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, size, 0, 6.29); g.fill();
  };
  const beam = (g, az, k, color) => {   // the Kaaba's axis lighting up toward the rising point
    const a = P(az + 180, 0), b = P(az, 0), o = P(0, 90) && fx.p3(KAABA, 0); if (!a || !b || !o) return;
    g.globalAlpha = 0.35 * k; g.strokeStyle = color; g.lineWidth = 1.2; g.setLineDash([5, 6]);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
    const e = { x: o.x + (b.x - o.x) * k, y: o.y + (b.y - o.y) * k };
    g.globalAlpha = 1; g.lineCap = 'round';
    for (const [w, al] of [[14, 0.12], [7, 0.25], [3, 1]]) { g.globalAlpha = al; g.lineWidth = w; g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(e.x, e.y); g.stroke(); }
  };
  return (g) => {
    g0 = g;
    const t = (performance.now() - t0) / 1000, show = smooth01(t / 1.6);
    // dome grid
    g.lineWidth = 1; g.strokeStyle = '#cfe0ff';
    for (const alt of [0, 30, 60]) { g.globalAlpha = (alt ? 0.3 : 0.6) * show; poly(Array.from({ length: 73 }, (_, k) => P(k * 5, alt))); g.stroke(); }
    g.globalAlpha = 0.22 * show;
    for (let az = 0; az < 360; az += 30) { poly(Array.from({ length: 19 }, (_, k) => P(az, k * 5))); g.stroke(); }
    // compass letters on the horizon
    g.globalAlpha = 0.8 * show; g.fillStyle = '#e8eefc'; g.font = '600 13px "Public Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [az, L] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) { const p = P(az, 0); if (p) g.fillText(L, p.x, p.y); }
    // stars
    g.fillStyle = '#fff';
    for (const [az, alt, sz, ph] of stars) {
      const p = P(az, alt); if (!p) continue;
      g.globalAlpha = show * (0.45 + 0.4 * Math.sin(t * 1.7 + ph)); g.beginPath(); g.arc(p.x, p.y, sz, 0, 6.29); g.fill();
    }
    g.globalAlpha = 1;
    // Canopus (from 1.5 s), then the sun (from 7 s); each rises, and the matching wall lights up
    const kc = smooth01((t - 1.5) / 3.5), ks = smooth01((t - 7) / 3.5);
    if (kc > 0) { beam(g, 149, kc, 'rgba(127,176,255,1)'); body(g, canopus, 0.03 + 0.25 * kc, 'rgba(160,200,255,1)', 26, 3.2); }
    if (ks > 0) { beam(g, 65, ks, 'rgba(240,184,72,1)'); body(g, sun, 0.02 + 0.12 * ks, 'rgba(255,205,110,1)', 46, 7); }
  };
}

// ---------------------------------------------------------------- spotlight
// Up close, everything but a pool of light around the featured mosque darkens. `night` darkens it all.
const spot = (() => {
  const el = document.createElement('div'); el.id = 'spot';
  let ll = null, r = 190, dark = 0.74;
  function update() {
    if (!ll) return;
    const p = map.project(ll), q = map.project(Geo.destination(ll, map.getBearing() + 90, r));
    const a = Math.hypot(q.x - p.x, q.y - p.y), b = a * 2.6;
    el.style.background = `radial-gradient(circle ${b}px at ${p.x}px ${p.y}px, rgba(255,238,205,.04) 0, rgba(4,6,12,0) ${a}px, rgba(4,6,12,${dark}) ${b}px)`;
  }
  map.on('render', update);
  return {
    mount() { map.getCanvasContainer().insertBefore(el, map.getCanvas().nextSibling); },
    on(site, radius = 190, darkness = 0.74) { ll = site; r = radius; dark = darkness; el.className = ''; update(); requestAnimationFrame(() => el.classList.add('on')); },
    off() { el.classList.remove('on'); },
  };
})();

// ---------------------------------------------------------------- the math, drawn on the real globe
// You, Mecca and the North Pole make a triangle. Two sides come from the latitudes, the angle at the pole from
// the longitude difference; spherical trigonometry gives the angle at you: the qibla. Drag the white dot.
const v3 = (lon, lat) => [Math.cos(rad(lat)) * Math.cos(rad(lon)), Math.cos(rad(lat)) * Math.sin(rad(lon)), Math.sin(rad(lat))];
const ll3 = (v) => [deg(Math.atan2(v[1], v[0])), deg(Math.asin(clamp(v[2], -1, 1)))];
const vnorm = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const slerp = (a, b, f) => {
  const d = Math.acos(clamp(vdot(a, b), -1, 1));
  if (d < 1e-6) return a.slice();
  const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
  return [A * a[0] + B * b[0], A * a[1] + B * b[1], A * a[2] + B * b[2]];
};
const mathPanel = (() => {
  const el = document.createElement('div'); el.id = 'mathpanel'; document.body.appendChild(el);
  el.innerHTML = `<div class="mp-k">Three Numbers In</div>
    <div class="mp-row"><span class="w">your latitude</span><span class="w">Mecca's latitude</span><span class="l">the longitude difference</span></div>
    <div class="mp-f">tan&thinsp;<i>q</i> = sin&thinsp;Δλ ⁄ (cos&thinsp;φ · tan&thinsp;φ<sub>M</sub> − sin&thinsp;φ · cos&thinsp;Δλ)</div>
    <div class="mp-k">One Direction Out, for Any City on Earth</div>`;
  return el;
})();
const mathState = { on: false };
map.on('mousedown', (e) => {
  const S = mathState; if (!S.on) return;
  const p = map.project(ll3(S.P));
  if (Math.hypot(e.point.x - p.x, e.point.y - p.y) < 26) { e.preventDefault(); S.dragging = true; S.user = true; }
  else S.follow = false;   // the presenter is panning the globe: stop steering it
});
map.on('mousemove', (e) => { const S = mathState; if (S.on && S.dragging) { S.P = v3(e.lngLat.lng, e.lngLat.lat); S.name = 'You'; } });
map.on('mouseup', () => { mathState.dragging = false; });

function mathOnGlobe() {
  const TOUR = [['Baghdad', 44.37, 33.31], ['Córdoba', -4.78, 37.88], ['Cairo', 31.24, 30.04], ['Samarkand', 67.0, 39.65],
    ['Delhi', 77.21, 28.61], ['Jakarta', 106.85, -6.2], ['Provo', -111.66, 40.23], ['Baghdad', 44.37, 33.31]];
  const S = Object.assign(mathState, { on: true, P: v3(44.37, 33.31), name: 'Baghdad', user: false, dragging: false, follow: true });
  const M = v3(...KAABA), NP = [0, 0, 1], t0 = performance.now();
  let g, C;
  const pr = (v) => { const p = map.project(ll3(v)); return { x: p.x, y: p.y, z: vdot(v, C) }; };
  const FRONT = 0.12;
  const arc = (a, b, f = 1, n = 64) => Array.from({ length: Math.max(2, Math.round(n * f) + 1) }, (_, k) => slerp(a, b, k / n));
  function path(pts, color, width, alpha = 1) {
    let prev = null;
    g.lineCap = 'round';
    for (const v of pts) {
      const p = pr(v);
      if (prev && p.z > FRONT && prev.z > FRONT) {
        for (const [w, al] of [[width + 4, 0.35], [width, 1]]) {
          g.globalAlpha = alpha * al; g.strokeStyle = al < 1 ? 'rgba(0,0,0,1)' : color; g.lineWidth = w;
          g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(p.x, p.y); g.stroke();
        }
      }
      prev = p;
    }
    g.globalAlpha = 1;
  }
  function txt(s, x, y, color, alpha = 1, align = 'left', font = '600 15px "Public Sans", sans-serif') {
    g.globalAlpha = alpha; g.font = font; g.textAlign = align; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeStyle = 'rgba(5,7,12,.9)'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); g.globalAlpha = 1;
  }
  function angleMark(V, A, B, color, r, alpha, text) {
    const p = pr(V); if (p.z < FRONT) return;
    const pa = pr(slerp(V, A, 0.03)), pb = pr(slerp(V, B, 0.03));
    const a1 = Math.atan2(pa.y - p.y, pa.x - p.x), a2 = Math.atan2(pb.y - p.y, pb.x - p.x);
    let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    g.globalAlpha = alpha * 0.3; g.fillStyle = color; g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, r, a1, a1 + d, d < 0); g.closePath(); g.fill();
    g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, r, a1, a1 + d, d < 0); g.stroke();
    if (text) { const m = a1 + d / 2; txt(text, p.x + Math.cos(m) * (r + 18), p.y + Math.sin(m) * (r + 18), color, alpha, 'center', '700 16px "Public Sans", sans-serif'); }
    g.globalAlpha = 1;
  }
  function dot(v, fill, alpha, square = false) {
    const p = pr(v); if (p.z < FRONT) return;
    g.globalAlpha = alpha; g.fillStyle = fill; g.strokeStyle = square ? COLOR.mecca : 'rgba(0,0,0,.7)'; g.lineWidth = 2;
    g.beginPath(); square ? g.rect(p.x - 6, p.y - 6, 12, 12) : g.arc(p.x, p.y, 7, 0, 6.29); g.fill(); g.stroke(); g.globalAlpha = 1;
  }
  return (ctx2d) => {
    g = ctx2d;
    const t = (performance.now() - t0) / 1000;
    const c = map.getCenter(); C = v3(c.lng, c.lat);
    // the tour: after the explanation, "you" travels from city to city and the answer updates live
    const T0 = 19, SEG = 3.6;
    if (!S.user && t > T0) {
      const k = Math.floor((t - T0) / SEG) % (TOUR.length - 1), f = smooth01(((t - T0) % SEG) / 1.8);
      S.P = slerp(v3(TOUR[k][1], TOUR[k][2]), v3(TOUR[k + 1][1], TOUR[k + 1][2]), f);
      S.name = f > 0.5 ? TOUR[k + 1][0] : TOUR[k][0];
    }
    // steer the globe so you, Mecca and the pole stay in view
    if (S.follow && !S.dragging && t > T0) {
      const [tl, tf] = ll3(vnorm([S.P[0] + M[0], S.P[1] + M[1], S.P[2] + M[2] + 0.5]));
      const lat = c.lat + (clamp(tf, 22, 50) - c.lat) * 0.04, lon = c.lng + wrap180(tl - c.lng) * 0.04;
      map.jumpTo({ center: [lon, lat], zoom: globeZoom(lat) + MATH_ZOOM });
    }
    const s1 = smooth01((t - 1.5) / 2.5), s2 = smooth01((t - 4) / 2.5), s3 = smooth01((t - 7) / 1.5), s4 = smooth01((t - 9) / 2.5), s5 = smooth01((t - 12) / 1.5);
    if (s1 > 0) path(arc(NP, S.P, s1), '#ffffff', 2.5);
    if (s2 > 0) path(arc(NP, M, s2), '#ffffff', 2.5);
    if (s4 > 0) path(arc(S.P, M, s4), COLOR.mecca, 4.5);
    const q = Geo.bearing(ll3(S.P), KAABA);
    if (s3 > 0) angleMark(NP, S.P, M, COLOR.lapis, 30, s3, 'Δλ');
    if (s5 > 0) angleMark(S.P, NP, M, COLOR.mecca, 42, s5, `${Math.round(q)}°`);
    const mid = (a, b) => pr(vnorm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]));
    const fadeOut = smooth01((T0 - t) / 1.2);
    if (s1 > 0.9 && fadeOut > 0) { const m = mid(NP, S.P); if (m.z > FRONT) txt('90° − Your Latitude', m.x - 12, m.y, '#fff', fadeOut, 'right'); }
    if (s2 > 0.9 && fadeOut > 0) { const m = mid(NP, M); if (m.z > FRONT) txt("90° − Mecca's Latitude", m.x + 12, m.y, '#fff', fadeOut); }
    const a0 = smooth01((t - 0.5) / 1);
    dot(NP, '#ffffff', a0); dot(M, '#111', a0, true); dot(S.P, '#ffffff', a0);
    const pn = pr(NP); if (pn.z > FRONT) txt('North Pole', pn.x + 12, pn.y - 12, '#fff', a0);
    const pm = pr(M); if (pm.z > FRONT) txt('Mecca', pm.x + 12, pm.y + 14, COLOR.mecca, a0);
    // name label on the far side of "you" from Mecca, so it never sits on the angle mark
    const pp = pr(S.P);
    if (pp.z > FRONT) {
      const dx = pp.x - pm.x, dy = pp.y - pm.y, dl = Math.hypot(dx, dy) || 1, ox = (dx / dl) * 30, oy = (dy / dl) * 30;
      txt(t > 12.5 ? `${S.name} · Qibla ${Math.round(q)}°` : S.name, pp.x + ox, pp.y + oy, '#fff', a0, ox >= 0 ? 'left' : 'right', '700 16px "Public Sans", sans-serif');
    }
    mathPanel.classList.toggle('on', t > 13.5);
  };
}

function makeCtx(token) {
  const alive = () => token === state.token;
  const never = new Promise(() => {});
  const ctx = {
    alive,
    wait: (ms) => (alive() ? new Promise((r) => setTimeout(() => alive() && r(), ms)) : never),
    travel: (o) => (alive() ? travel(o, alive) : never),
    pin(ll, color = COLOR.mecca) { const kind = ll === KAABA ? 'kaaba' : 'pin'; draw.feats.push(() => [{ type: 'Feature', properties: { kind, color }, geometry: { type: 'Point', coordinates: ll } }]); redraw(); },
    label: (ll, html, color, o) => alive() && label(ll, html, color, o),
    arrow({ from, to, bearing, length, rhumb = false, color = COLOR.mecca, width = 5, alpha = 1, head = true, dash = false, grow = 0 }) {
      if (!alive()) return never;
      to = to || Geo.destination(from, bearing, length);
      const len = Geo.distance(from, to);
      const pts = rhumb ? Geo.rhumb(from, to) : Geo.greatCircle(from, to, len > 2e5 ? 128 : 16);
      const headSize = clamp(width / 3.3, 1.1, 1.8);
      const o = { color, width, alpha, head, dash, rhumb, rhumbBearing: 0, headSize, trim: HEAD_PX * headSize * 0.55 * metersPerPx(to[1]) };
      if (rhumb) { // constant heading: the bearing of the straight Mercator line
        const my = (lat) => Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2));
        let dl = to[0] - from[0]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
        o.rhumbBearing = (deg(Math.atan2(rad(dl), my(to[1]) - my(from[1]))) + 360) % 360;
      }
      let frac = grow > 0 ? 0 : 1;
      draw.feats.push(() => arrowFeatures(pts, frac, o));
      redraw();
      if (grow <= 0) return Promise.resolve();
      return tween(grow, (e) => { frac = e; redraw(); }, alive);
    },
    line: (o) => ctx.arrow({ head: false, ...o }),
    wedge(ll, b1, b2, r, color, { alpha = 0.35, edge = false, grow = 0 } = {}) {
      const span = Geo.diff(b1, b2);
      let k = grow > 0 ? 0 : 1;
      draw.feats.push(() => {
        const ring = [ll];
        for (let i = 0; i <= 32; i++) ring.push(Geo.destination(ll, b1 + (span * i) / 32, Math.max(1, r * k)));
        ring.push(ll);
        return [{ type: 'Feature', properties: { kind: 'wedge', color, alpha, ...(edge ? { edge: 1 } : {}) }, geometry: { type: 'Polygon', coordinates: [ring] } }];
      });
      redraw();
      return grow > 0 ? tween(grow, (e) => { k = e; redraw(); }, alive) : Promise.resolve();
    },
    beam(ll, brg, alpha = 1) { draw.feats.push(() => [{ type: 'Feature', properties: { kind: 'beam', brg, alpha }, geometry: { type: 'Point', coordinates: ll } }]); redraw(); },
    fx: (fn) => alive() && fx.add(fn),
    // A pool of light on one mosque; the rest of the city darkens around it.
    spotlight(ll, r, dark) { if (alive()) spot.on(ll, r, dark); },
    // show only one site's featured building (the sky slide keeps just the Kaaba)
    // fade every building but the featured ones (the sky slide keeps just the Kaaba)
    fadeOthers(ms = 1400) {
      if (!alive()) return Promise.resolve();
      const t0 = performance.now();
      return new Promise((res) => { const step = () => {
        if (!alive()) return res();
        const k = Math.min(1, (performance.now() - t0) / ms);
        map.setPaintProperty('bldg', 'fill-extrusion-opacity', 1 - smooth01(k));
        k < 1 ? requestAnimationFrame(step) : res();
      }; step(); });
    },
    // Flat map inside its frame, no motion.
    flatMap() {
      stopCamera();
      framed(true); setProj(0);
      map.jumpTo({ ...flatView(), pitch: 0, bearing: 0 });
    },
    // The flat map wraps into the globe, in place: frame dissolves, sphere bends, camera eases over the Atlantic.
    async wrapToGlobe(center = [-42, 50], ms = 4200) {
      if (view.proj >= 1) return ctx.travel({ center, zoom: globeZoom(center[1]) });
      stopCamera();
      framed(false);
      const c0 = map.getCenter(), z0 = map.getZoom(), p0 = map.getPadding(), p1 = cardPad(), z1 = globeZoom(center[1]);
      const lerp = (a, b, e) => a + (b - a) * e;
      await tween(ms, (e) => {
        setProj(e);
        map.jumpTo({
          center: [lerp(c0.lng, center[0], e), lerp(c0.lat, center[1], e)],
          zoom: lerp(z0, z1, e),
          padding: { top: lerp(p0.top, p1.top, e), bottom: lerp(p0.bottom, p1.bottom, e), left: lerp(p0.left, p1.left, e), right: lerp(p0.right, p1.right, e) },
        });
      }, alive);
      setProj(1);
    },
    // Anywhere else: make sure we're on the globe (quickly, if we jumped here out of order).
    async globe() {
      if (view.proj < 1) await ctx.wrapToGlobe(map.getCenter().toArray(), 1200);
      framed(false);
    },
    // Finale: 1,250 great circles converge on Mecca. The lines themselves are static (cheap); the
    // "shooting" comets run on a 2D canvas over the map, so nothing in MapLibre changes per frame.
    finale(on) {
      const src = map.getSource('finale');
      if (!on) { src.setData({ type: 'FeatureCollection', features: [] }); return; }
      const feats = [], lines = [];
      for (const [lon, lat, , pop] of window.CITIES || []) {
        const d = Geo.distance([lon, lat], KAABA);
        if (d < 350e3 || d > 19e6) continue;
        const pts = Geo.greatCircle([lon, lat], KAABA, 48);
        feats.push({ type: 'Feature', properties: { w: pop > 5e6 ? 1.4 : 0.8 }, geometry: { type: 'LineString', coordinates: pts } });
        lines.push({ pts, big: pop > 2e6, xyz: pts.map(([x, y]) => [Math.cos(rad(y)) * Math.cos(rad(x)), Math.cos(rad(y)) * Math.sin(rad(x)), Math.sin(rad(y))]) });
      }
      map.setPaintProperty('finale', 'line-opacity', 0);
      src.setData({ type: 'FeatureCollection', features: feats });
      ctx.fx(comets(lines));
      return tween(5000, (e) => map.setPaintProperty('finale', 'line-opacity', 0.26 * e), alive);
    },
  };
  return ctx;
}

// ---------------------------------------------------------------- scenes: camera + drawings per slide
async function building(ctx, site, name, { zoom = 17.2, L = 160, light = 120 } = {}) {
  await ctx.globe();
  const q = Geo.bearing(site.ll, KAABA), off = Math.abs(Geo.diff(site.axis, q));
  const mid = site.axis + Geo.diff(site.axis, q) / 2;
  const tipB = Geo.destination(site.ll, site.axis, L), tipQ = Geo.destination(site.ll, q, L);
  await ctx.travel({ center: site.ll, zoom, pitch: 55, bearing: mid - 90, sway: 10 });
  ctx.spotlight(site.ll, light);
  ctx.label(site.ll, `<b>${name}</b>`, '#fff', { away: Geo.destination(site.ll, mid, L), gap: 16 });
  ctx.line({ from: Geo.destination(site.ll, site.axis + 180, L * 0.9), to: Geo.destination(site.ll, site.axis, L * 1.5), color: '#fff', alpha: 0.6, width: 1.5, dash: true });
  await ctx.arrow({ from: site.ll, bearing: site.axis, length: L, color: COLOR.axis, width: 5, grow: 900 });
  // when the two arrows nearly agree, push the labels apart
  const sep = off < 12 ? Math.sign(Geo.diff(q, site.axis)) * 1 : 0;
  ctx.label(tipB, `Building Faces <small>${fmt(site.axis)}</small>`, '#fff', sep ? { anchor: sep > 0 ? 'bottom' : 'top', gap: 14 } : { away: site.ll });
  await ctx.wait(250);
  await ctx.arrow({ from: site.ll, bearing: q, length: L, color: COLOR.mecca, width: 5, grow: 900 });
  ctx.label(tipQ, `Mecca <small>${fmt(q)}</small>`, COLOR.mecca, sep ? { anchor: sep > 0 ? 'top' : 'bottom', gap: 14 } : { away: site.ll });
  const tone = off > 20 ? COLOR.wrong : COLOR.lapis;
  ctx.wedge(site.ll, site.axis, q, L * 0.6, tone);
  ctx.label(Geo.destination(site.ll, mid, L * 0.6), `<span class="big">${Math.round(off)}°</span>`, tone, { away: site.ll, gap: 8, bare: true, delay: 300 });
}

// The world split around the Kaaba: each wall faces a region (its corners point roughly N, E, S, W).
const WALLS = [
  // edges run through the Kaaba's corners, measured from its OSM footprint: 7°, 105°, 187°, 286°
  { from: 286, to: 7, color: '#6fa8dc', name: 'Syria · Egypt · North Africa', at: [327, 1900e3] },
  { from: 7, to: 105, color: '#e0a93b', name: 'Iraq · Persia · India', at: [56, 2100e3] },
  { from: 105, to: 187, color: '#5fbfa6', name: 'Yemen', at: [146, 1250e3] },
  { from: 187, to: 286, color: '#d8cdb5', name: 'Abyssinia · Sudan', at: [236, 1700e3] },
];

const SCENES = {
  cover: async (ctx) => { ctx.flatMap(); },
  question: async (ctx) => {
    ctx.flatMap();
    ctx.pin(SITES.provo, '#ffffff'); ctx.pin(KAABA, COLOR.mecca);
    ctx.label(SITES.provo, '<b>Provo</b>', '#fff', { anchor: 'left' });
    ctx.label(KAABA, '<b>Mecca</b>', COLOR.mecca, { anchor: 'right' });
  },
  flat: async (ctx) => {
    await SCENES.question(ctx);
    await ctx.wait(400);
    await ctx.arrow({ from: SITES.provo, to: KAABA, rhumb: true, color: COLOR.wrong, width: 4, grow: 1800 });
  },
  globe: async (ctx) => {
    if (view.proj < 1) ctx.flatMap();
    ctx.pin(SITES.provo, '#ffffff'); ctx.pin(KAABA, COLOR.mecca);
    ctx.line({ from: SITES.provo, to: KAABA, rhumb: true, color: COLOR.wrong, alpha: 0.7, width: 2, dash: true });
    ctx.label(SITES.provo, '<b>Provo</b>', '#fff', { anchor: 'left' });
    ctx.label(KAABA, '<b>Mecca</b>', COLOR.mecca, { anchor: 'right' });
    await ctx.wrapToGlobe([-36, 52]);
    await ctx.arrow({ from: SITES.provo, to: KAABA, color: COLOR.mecca, width: 5, grow: 2400 });
    const gc = Geo.greatCircle(SITES.provo, KAABA, 100);
    ctx.label(gc[30], `<span class="big">29°</span><small>True qibla · NNE</small>`, COLOR.mecca, { anchor: 'top', gap: 16 });
  },
  // The first two centuries: each early mosque is a "which way it faces" beam; the gold line runs to Mecca.
  early: async (ctx) => {
    await ctx.globe();
    await ctx.travel({ center: [20, 31], zoom: globeZoom(31) + 1.25 });
    ctx.pin(KAABA);
    ctx.label(KAABA, '<b>Mecca</b>', COLOR.mecca, { anchor: 'right', gap: 14 });
    const LEAD = { 'Córdoba': [300, 520e3], Kairouan: [345, 520e3], Damascus: [40, 520e3], Medina: [262, 620e3], "Sana'a": [110, 520e3] };
    for (const [name, lon, lat, axis] of EARLY) {
      if (!ctx.alive()) return;
      const ll = [lon, lat], q = Geo.bearing(ll, KAABA);   // q: the true qibla, for the 'off by' label
      ctx.beam(ll, axis);
      const lead = LEAD[name];
      if (lead) {
        const end = Geo.destination(ll, lead[0], lead[1]), b = lead[0];
        ctx.line({ from: ll, to: end, color: '#ffffff', width: 1, alpha: 0.8 });
        const anchor = b > 45 && b < 135 ? 'right' : b > 225 && b < 315 ? 'left' : b >= 135 && b <= 225 ? 'bottom' : 'top';
        ctx.label(end, `${name} <small>${Math.round(Math.abs(Geo.diff(axis, q)))}° Off</small>`, '#fff', { anchor, gap: 4 });
      }
      await ctx.wait(200);
    }
  },
  // Night over Mecca: everything but the Kaaba goes, and a dome of stars rises over it.
  sky: async (ctx) => {
    await ctx.globe();
    await ctx.travel({ center: Geo.destination(KAABA, 105, 25), zoom: 17.55, pitch: 60, bearing: 105, sway: 6 });
    ctx.label(KAABA, '<b>Kaaba</b>', '#fff', { anchor: 'bottom', gap: 18 });
    await ctx.wait(500);
    ctx.spotlight(KAABA, 24, 0.8);
    await ctx.fadeOthers(1600);
    ctx.fx(skyDome(100));
    await ctx.wait(2600);
    ctx.label(Geo.destination(KAABA, 149, 100), 'Canopus Rises <small>149° · Along the Long Axis</small>', COLOR.lapis, { anchor: 'bottom-right', gap: 16 });   // below the star's rising path
    await ctx.wait(5600);
    ctx.label(Geo.destination(KAABA, 65, 100), 'Midsummer Sunrise <small>65° · Along the Short Axis</small>', COLOR.mecca, { away: KAABA, gap: 18 });
  },
  walls: async (ctx) => {
    await ctx.globe();
    await ctx.travel({ center: [36, 23], zoom: globeZoom(23) + 1.15 });
    ctx.pin(KAABA);
    for (const w of WALLS) {
      if (!ctx.alive()) return;
      ctx.wedge(KAABA, w.from, w.to, 3600e3, w.color, { alpha: 0.26, edge: true, grow: 700 });
      ctx.label(Geo.destination(KAABA, w.at[0], w.at[1]), `<b>${w.name}</b>`, w.color, { anchor: 'top', gap: 0, delay: 200 });
      await ctx.wait(450);
    }
  },
  damascus: (ctx) => building(ctx, SITES.damascus, 'Umayyad Mosque, Damascus', { zoom: 17.25, L: 190, light: 150 }),
  cordoba: (ctx) => building(ctx, SITES.cordoba, 'Great Mosque of Córdoba', { light: 150 }),
  scholars: async (ctx) => {
    await ctx.globe();
    // one flight: the globe drifts left the whole way to make room for the card (a short hop from the walls slide)
    const none = { top: 0, left: 0, bottom: 0, right: 0 };
    await ctx.travel({ center: [50, 36], zoom: globeZoom(36) + 0.55, padding: { ...none, right: innerWidth * 0.46 }, speed: 0.7 });
    if (!ctx.alive()) return;
    card.classList.remove('hold'); card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    const pts = [
      [[44.3661, 33.3152], '<b>Baghdad</b> <small>House of Wisdom</small>', 'bottom'],
      [[60.6, 41.5], '<b>Khwarazm</b>', 'top'],
      [[62.19, 37.66], '<b>Marw</b>', 'right'],
      [[68.42, 33.55], '<b>Ghazni</b>', 'bottom'],
      [[36.3066, 33.5116], '<b>Damascus</b>', 'left'],
    ];
    for (const [ll, html, anchor] of pts) { if (!ctx.alive()) return; ctx.pin(ll, COLOR.mecca); ctx.label(ll, html, COLOR.mecca, { anchor, gap: 14 }); await ctx.wait(300); }
  },
  math: async (ctx) => {
    await ctx.globe();
    await ctx.travel({ center: [44, 34], zoom: globeZoom(34) + MATH_ZOOM });
    ctx.fx(mathOnGlobe());
  },
  hagia: (ctx) => building(ctx, SITES.hagia, 'Hagia Sophia'),
  zayed: (ctx) => building(ctx, SITES.zayed, 'Sheikh Zayed Grand Mosque', { zoom: 16.8, L: 300, light: 210 }),
  finale: async (ctx) => {
    await ctx.globe();
    ctx.pin(KAABA, COLOR.mecca);
    await ctx.travel({ center: [40, 22], zoom: globeZoom(22), spin: 2 });
    await ctx.finale(true);
  },
  sources: async (ctx) => {
    await ctx.globe();
    ctx.pin(KAABA, COLOR.mecca);
    await ctx.travel({ center: [40, 30], zoom: globeZoom(30) - 0.45, spin: 3, padding: { top: 0, bottom: innerHeight * 0.42, left: 0, right: 0 } });
  },
};

// ---------------------------------------------------------------- slide runner
const state = { i: -1, token: 0, slides: [] };
const card = document.getElementById('card'), notesEl = document.getElementById('notes');

function renderCard(s) {
  if (s.scene === 'cover') {
    document.getElementById('cover-title').textContent = s.dom.querySelector('h1')?.textContent || '';
    document.getElementById('cover-sub').textContent = s.dom.querySelector('p')?.textContent || '';
    return;
  }
  const cr = s.image && (window.CREDITS || {})[s.image];
  const fig = s.image ? `<figure><img src="${cr ? cr.file : `img/${s.image}.jpg`}" alt="">${cr ? `<figcaption>${cr.author} · ${cr.license} · Wikimedia Commons</figcaption>` : ''}</figure>` : '';
  card.classList.toggle('center', s.align === 'center');
  card.classList.toggle('wide', s.layout === 'wide');
  card.classList.toggle('split', s.layout === 'split');
  card.classList.toggle('closing', s.layout === 'closing');
  card.style.width = s.width ? `${parseFloat(s.width)}vw` : '';   // optional per-slide width, e.g. "width: 70"
  card.innerHTML = fig + s.html + (s.sources ? `<div class="sources">Sources: ${s.sources}</div>` : '');
  card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
}

async function go(i) {
  if (i < 0 || i >= state.slides.length) return;
  const token = ++state.token;
  state.i = i;
  stopCamera();
  draw.feats = []; redraw(); clearLabels();
  if (map.getSource('finale')) map.getSource('finale').setData({ type: 'FeatureCollection', features: [] });
  fx.clear(); spot.off(); mathState.on = false; mathPanel.classList.remove('on');
  if (map.getLayer('bldg')) map.setPaintProperty('bldg', 'fill-extrusion-opacity', BLDG_OPACITY);
  const s = state.slides[i];
  card.classList.toggle('hold', s.scene === 'scholars');   // the scholars card waits for the globe
  document.body.classList.toggle('cover', s.scene === 'cover');
  renderCard(s);
  notesEl.innerHTML = `<b>${i + 1}/${state.slides.length}</b> ${s.notes || ''}`;
  history.replaceState(null, '', `#${i + 1}`);
  const scene = SCENES[s.scene];
  if (!scene) { console.warn(`slides.md: unknown scene "${s.scene}"`); return; }
  try { await scene(makeCtx(token)); } catch (e) { console.error(`slide ${i + 1}`, e); }
}

document.getElementById('begin').addEventListener('click', (e) => { e.currentTarget.blur(); if (state.i === 0) go(1); });

document.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(state.i + 1); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(state.i - 1); }
  else if (k === 'Home') go(0);
  else if (k === 'End') go(state.slides.length - 1);
  else if (k === 'n' || k === 'N') notesEl.hidden = !notesEl.hidden;
  else if (k === 'h' || k === 'H') document.body.classList.toggle('hide-card');
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
});

// Boot: load the words, wait for the map, start where the URL says (#3 = slide 3).
const md = await fetch('slides.md', { cache: 'no-cache' }).then((r) => r.text());
state.slides = parseSlides(md);
await ready;
setProj(0);
state.slides.forEach((s) => { const cr = s.image && (window.CREDITS || {})[s.image]; if (cr) new Image().src = cr.file; });
state.slides.forEach((s) => s.dom.querySelectorAll('img').forEach((im) => { new Image().src = im.getAttribute('src'); }));   // card images too
go(Math.max(0, Math.min(state.slides.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1)));

// Preload: while the title slide is up, visit every close-up once (behind the cover) so satellite tiles and
// 3D buildings are already in the browser cache when the talk reaches them. Clicking Begin stops it.
async function preload() {
  const status = document.getElementById('cover-status');
  if (state.i !== 0) return;
  const site = (ll, z, pitch = 55, bearing = 0) => [[ll, z - 4, 0, 0], [ll, z - 2, pitch, bearing], [ll, z, pitch, bearing]];
  const views = [
    [[20, 31], 3.6, 0, 0], [[36, 23], 3.4, 0, 0], [[50, 36], 3.2, 0, 0],
    ...site(KAABA, 17.6, 60, 105), ...site(SITES.damascus.ll, 17.25), ...site(SITES.cordoba.ll, 17.2),
    ...site(SITES.hagia.ll, 17.2), ...site(SITES.zayed.ll, 16.8),
  ];
  const idle = () => new Promise((res) => { const t = setTimeout(res, 9000); map.once('idle', () => { clearTimeout(t); res(); }); });
  for (let k = 0; k < views.length; k++) {
    if (state.i !== 0) return;
    status.textContent = `Loading the map · ${Math.round((100 * k) / views.length)}%`;
    const [center, zoom, pitch, bearing] = views[k];
    map.jumpTo({ center, zoom, pitch, bearing, padding: cardPad() });
    await idle();
  }
  if (state.i !== 0) return;
  const build = new URL(import.meta.url).searchParams.get('v') || 'dev';   // set by scripts/stamp.sh
  status.textContent = `Ready · Build ${build.slice(-4)}`; status.classList.add('ready');
  go(0);
}
preload();
window.__qibla = { map, go, state, fx, spot };

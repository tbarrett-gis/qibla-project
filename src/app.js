// ============================================================================
//  Presentation engine (MapLibre). Words live in /slides.md; camera moves + drawings in SCENES below.
//  Keys: → / Space / Enter = next · ← = back · N notes · H hide text · F fullscreen
// ============================================================================
import * as ml from '../vendor/maplibre/maplibre-gl.mjs';
import { marked } from '../vendor/marked/marked.esm.js';

const CFG = window.QIBLA_CONFIG || {};
const KAABA = [39.82618, 21.42252];
const SITES = {
  provo: [-111.6585, 40.2338],
  hagia: { key: 'hagia', ll: [28.979836, 41.008599], axis: 124 },
  suley: { key: 'suley', ll: [28.963643, 41.016392], axis: 138 },
  cordoba: { key: 'cordoba', ll: [-4.77957, 37.878638], axis: 150 },
  baghdad: [44.3661, 33.3152],
  samarkand: [67.0058, 39.6744],
};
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

// Basemap: Google Maps 2D Satellite through Cesium ion; Esri World Imagery if ion refuses.
async function satelliteSource() {
  if (CFG.ionToken && CFG.satelliteAsset) {
    try {
      const r = await fetch(`https://api.cesium.com/v1/assets/${CFG.satelliteAsset}/endpoint?access_token=${CFG.ionToken}`);
      const j = await r.json();
      const o = j.options || {};
      if (j.externalType === 'GOOGLE_2D_MAPS' && o.session && o.key) {
        const base = (o.url || 'https://tile.googleapis.com/').replace(/\/?$/, '/');
        return { tiles: [`${base}v1/2dtiles/{z}/{x}/{y}?session=${o.session}&key=${o.key}`], tileSize: o.tileWidth || 256, maxzoom: 21, attribution: 'Imagery © Google' };
      }
      console.warn('ion satellite refused:', j.message || j.code || j);
    } catch (e) { console.warn('ion satellite failed', e); }
  }
  return { tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' };
}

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
const HEAD_PX = 26;   // head length on screen (CSS px) at size 1
const metersPerPx = (lat) => (40075016.7 * Math.cos(rad(lat))) / (512 * 2 ** map.getZoom());

function graticule() {
  const f = [];
  for (let lon = -180; lon <= 180; lon += 30) f.push(Array.from({ length: 33 }, (_, k) => [lon, -80 + k * 5]));
  for (let lat = -60; lat <= 80; lat += 30) f.push(Array.from({ length: 73 }, (_, k) => [-180 + k * 5, lat]));
  return { type: 'FeatureCollection', features: f.map((c) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c } })) };
}

const ready = new Promise((res) => map.on('load', res)).then(async () => {
  const sat = await satelliteSource();
  document.getElementById('attrib').textContent = sat.attribution;
  map.addSource('sat', { type: 'raster', tiles: sat.tiles, tileSize: sat.tileSize, maxzoom: sat.maxzoom });
  map.addLayer({ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 200 } });
  map.addSource('grat', { type: 'geojson', data: graticule() });
  map.addLayer({ id: 'grat', type: 'line', source: 'grat', paint: { 'line-color': '#fff', 'line-opacity': 0.18, 'line-width': 0.7 } });
  // OSM buildings (data/buildings.js): everything muted, the featured mosque lit. Only up close.
  map.setLight({ anchor: 'map', position: [1.3, 210, 35], intensity: 0.35 });
  map.addSource('bldg', { type: 'geojson', data: window.BUILDINGS || { type: 'FeatureCollection', features: [] } });
  const ext = (id, filter, color, opacity) => map.addLayer({ id, type: 'fill-extrusion', source: 'bldg', minzoom: 13, filter,
    paint: { 'fill-extrusion-color': color, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'mh'],
      'fill-extrusion-opacity': opacity, 'fill-extrusion-vertical-gradient': true } });
  ext('bldg', ['!=', ['get', 'f'], '__none__'], '#7d786e', 0.82);
  ext('bldg-focus', ['==', ['get', 'f'], '__none__'], '#fff3d6', 0.96);
  map.addSource('draw', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('finale', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'finale', type: 'line', source: 'finale', layout: { 'line-cap': 'round' },
    paint: { 'line-width': ['get', 'w'], 'line-opacity': 0, 'line-color': '#e0a93b' } });
  const isK = (k) => ['==', ['get', 'kind'], k];
  map.addLayer({ id: 'wedge', type: 'fill', source: 'draw', filter: isK('wedge'), paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.35 } });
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

function travel({ center, zoom, pitch = 0, bearing = 0, sway = null, spin = 0, speed = 1, padding = cardPad() }, alive) {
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
      const pd = (k) => pad0[k] + (padding[k] - pad0[k]) * s;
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
const ANCH = { right: [1, 0], left: [-1, 0], top: [0, -1], bottom: [0, 1] };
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

// ---------------------------------------------------------------- comets (finale)
const comets = (() => {
  const cv = document.createElement('canvas'); cv.id = 'comets'; document.body.appendChild(cv);
  const g = cv.getContext('2d');
  let lines = [], on = false, t0 = 0;
  const TAIL = 0.16, STEPS = 6;
  const at = (L, f) => { const x = f * (L.pts.length - 1), i = Math.min(L.pts.length - 2, Math.floor(x)), t = x - i;
    const a = L.pts[i], b = L.pts[i + 1], p = L.xyz[i], q = L.xyz[i + 1];
    return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]]; };
  function frame() {
    if (!on) return;
    const dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    const c = map.getCenter(), cx = Math.cos(rad(c.lat)) * Math.cos(rad(c.lng)), cy = Math.cos(rad(c.lat)) * Math.sin(rad(c.lng)), cz = Math.sin(rad(c.lat));
    const t = (performance.now() - t0) / 1000;
    for (let k = 0; k < lines.length; k++) {
      const L = lines[k], phase = t * L.speed - L.delay;
      if (phase < 0) continue;
      const head = phase % 1.25;               // 0..1 on the line, then a short rest before the next comet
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
          g.strokeStyle = `rgba(255,${200 + 40 * a | 0},${120 + 90 * a | 0},${(0.85 * a * a).toFixed(3)})`;
          g.lineWidth = (L.big ? 2.6 : 1.6) * (0.4 + 0.6 * a);
          g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(p.x, p.y); g.stroke();
        }
        prev = p;
      }
    }
    requestAnimationFrame(frame);
  }
  return {
    start(ls) {
      lines = ls.map((L, i) => ({ ...L, speed: 0.22 + ((i * 7919) % 100) / 100 * 0.14, delay: ((i * 104729) % 1000) / 1000 * 1.6 }));
      t0 = performance.now(); cv.classList.add('on');
      if (!on) { on = true; requestAnimationFrame(frame); }
    },
    stop() { on = false; cv.classList.remove('on'); g.clearRect(0, 0, cv.width, cv.height); },
  };
})();

function makeCtx(token) {
  const alive = () => token === state.token;
  const never = new Promise(() => {});
  const ctx = {
    alive,
    wait: (ms) => (alive() ? new Promise((r) => setTimeout(() => alive() && r(), ms)) : never),
    travel: (o) => (alive() ? travel(o, alive) : never),
    pin(ll, color = COLOR.mecca) { draw.feats.push(() => [{ type: 'Feature', properties: { kind: 'pin', color }, geometry: { type: 'Point', coordinates: ll } }]); redraw(); },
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
    wedge(ll, b1, b2, r, color) {
      const span = Geo.diff(b1, b2), ring = [ll];
      for (let k = 0; k <= 24; k++) ring.push(Geo.destination(ll, b1 + (span * k) / 24, r));
      ring.push(ll);
      draw.feats.push(() => [{ type: 'Feature', properties: { kind: 'wedge', color }, geometry: { type: 'Polygon', coordinates: [ring] } }]);
      redraw();
    },
    // Light up one site's mosque, mute the other buildings and dim the satellite photo around it.
    spotlight(site) {
      map.setFilter('bldg', ['!=', ['get', 'f'], site || '__none__']);
      map.setFilter('bldg-focus', ['==', ['get', 'f'], site || '__none__']);
      const b0 = map.getPaintProperty('sat', 'raster-brightness-max') ?? 1, b1 = site ? 0.62 : 1;
      return tween(900, (e) => map.setPaintProperty('sat', 'raster-brightness-max', b0 + (b1 - b0) * e), alive);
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
      if (!on) { src.setData({ type: 'FeatureCollection', features: [] }); comets.stop(); return; }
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
      comets.start(lines);
      return tween(5000, (e) => map.setPaintProperty('finale', 'line-opacity', 0.26 * e), alive);
    },
  };
  return ctx;
}

// ---------------------------------------------------------------- scenes: camera + drawings per slide
async function building(ctx, site, name) {
  await ctx.globe();
  const q = Geo.bearing(site.ll, KAABA), off = Math.abs(Geo.diff(site.axis, q)), L = 160;
  const mid = site.axis + Geo.diff(site.axis, q) / 2;
  const tipB = Geo.destination(site.ll, site.axis, L), tipQ = Geo.destination(site.ll, q, L);
  ctx.spotlight(site.key);
  await ctx.travel({ center: site.ll, zoom: 17.2, pitch: 55, bearing: mid - 90, sway: 10 });
  ctx.label(site.ll, `<b>${name}</b>`, '#fff', { away: Geo.destination(site.ll, mid, L), gap: 16 });
  ctx.line({ from: Geo.destination(site.ll, site.axis + 180, L * 0.9), to: Geo.destination(site.ll, site.axis, L * 1.5), color: '#fff', alpha: 0.6, width: 1.5, dash: true });
  await ctx.arrow({ from: site.ll, bearing: site.axis, length: L, color: COLOR.axis, width: 5, grow: 900 });
  ctx.label(tipB, `Building axis <small>${fmt(site.axis)}</small>`, '#fff', { away: site.ll });
  await ctx.wait(250);
  await ctx.arrow({ from: site.ll, bearing: q, length: L, color: COLOR.mecca, width: 5, grow: 900 });
  ctx.label(tipQ, `Mecca <small>${fmt(q)}</small>`, COLOR.mecca, { away: site.ll });
  const tone = off > 20 ? COLOR.wrong : COLOR.lapis;
  ctx.wedge(site.ll, site.axis, q, L * 0.6, tone);
  ctx.label(Geo.destination(site.ll, mid, L * 0.6), `<span class="big">${Math.round(off)}°</span>`, tone, { away: site.ll, gap: 8, bare: true, delay: 300 });
}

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
  hagia: (ctx) => building(ctx, SITES.hagia, 'Hagia Sophia'),
  suley: (ctx) => building(ctx, SITES.suley, 'Süleymaniye'),
  cordoba: (ctx) => building(ctx, SITES.cordoba, 'Mezquita of Córdoba'),
  sky: async (ctx) => {
    await ctx.globe();
    ctx.spotlight('mecca');
    await ctx.travel({ center: KAABA, zoom: 16.4, pitch: 52, bearing: 107, sway: 10 });
    const L = 300, tip = (b) => Geo.destination(KAABA, b, L);
    await ctx.arrow({ from: KAABA, bearing: 149, length: L, color: COLOR.lapis, grow: 800 });
    ctx.label(tip(149), 'Canopus rises <small>149° · long axis</small>', COLOR.lapis, { away: KAABA });
    await ctx.arrow({ from: KAABA, bearing: 65, length: L, color: COLOR.mecca, grow: 800 });
    ctx.label(tip(65), 'Midsummer sunrise <small>65° · short axis</small>', COLOR.mecca, { away: KAABA });
  },
  baghdad: async (ctx) => {
    await ctx.globe();
    await ctx.travel({ center: [42, 50], zoom: globeZoom(50) + 0.35 });
    const b = SITES.baghdad;
    ctx.pin(b, '#fff'); ctx.label(b, '<b>Baghdad</b> <small>House of Wisdom</small>', '#fff', { anchor: 'right' });
    await ctx.line({ from: b, to: [b[0], 89.9], color: '#fff', width: 2, alpha: 0.85, grow: 800 });
    await ctx.line({ from: KAABA, to: [KAABA[0], 89.9], color: '#fff', width: 2, alpha: 0.85, grow: 800 });
    ctx.label([42, 88], '<b>North Pole</b>', '#fff', { anchor: 'top' });
    await ctx.arrow({ from: b, to: KAABA, color: COLOR.mecca, width: 5, grow: 900 });
    ctx.label(KAABA, `<b>Mecca</b> <small>qibla ${fmt(Geo.bearing(b, KAABA))}</small>`, COLOR.mecca, { anchor: 'left' });
  },
  samarkand: async (ctx) => {
    await ctx.globe();
    const s = SITES.samarkand, q = Geo.bearing(s, KAABA);
    await ctx.travel({ center: s, zoom: 16.2, pitch: 45, bearing: q - 90, sway: 10 });
    await ctx.arrow({ from: s, bearing: q, length: 420, color: COLOR.mecca, grow: 900 });
    ctx.label(Geo.destination(s, q, 420), `Mecca <small>${fmt(q)} · ${Math.round(Geo.distance(s, KAABA) / 1000).toLocaleString('en-US')} km</small>`, COLOR.mecca, { away: s });
  },
  finale: async (ctx) => {
    await ctx.globe();
    ctx.pin(KAABA, COLOR.mecca);
    await ctx.travel({ center: [40, 22], zoom: globeZoom(22), spin: 2 });
    await ctx.finale(true);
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
  comets.stop();
  const s0 = state.slides[i];
  if (map.getLayer('bldg') && !['hagia', 'suley', 'cordoba', 'sky'].includes(s0.scene)) makeCtx(token).spotlight(null);
  const s = state.slides[i];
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
go(Math.max(0, Math.min(state.slides.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1)));
window.__qibla = { map, go, state };

// ============================================================================
//  ENGINE: Cesium viewer, slide runner, drawing helpers, tags/quips, fireworks.
//  Keys: → / Space / PageDown = next · ← / PageUp = back · 1–5 = jump to section
//        N = speaker notes · H = hide panel · F = fullscreen · R = replay slide
// ============================================================================
(async function () {
  const C = Cesium;
  const CFG = window.QIBLA_CONFIG || {};
  const rad = C.Math.toRadians;
  const COLORS = {
    gold: C.Color.fromCssColorString('#e8bf5c'),
    white: C.Color.fromCssColorString('#ffffff'),
    lapis: C.Color.fromCssColorString('#6fa3ff'),
    wrong: C.Color.fromCssColorString('#ff7a5c'),
  };
  const col = (c) => (typeof c === 'string' ? COLORS[c] || C.Color.fromCssColorString(c) : c);

  if (CFG.ionToken) C.Ion.defaultAccessToken = CFG.ionToken;
  if (CFG.googleMapsKey) C.GoogleMaps.defaultApiKey = CFG.googleMapsKey;

  // ---------- Viewer ----------
  const esri = new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 18,
    credit: 'Imagery © Esri, Maxar, Earthstar Geographics',
  });
  // Flat map: Google Maps 2D Satellite via ion; Esri only if the token can't read that asset.
  const satellite = (CFG.ionToken && CFG.satelliteAsset
    ? C.IonImageryProvider.fromAssetId(CFG.satelliteAsset)
    : Promise.reject(new Error('no ion token / satelliteAsset'))
  ).catch((e) => { console.warn('Google satellite unavailable, falling back to Esri:', e.message || e); return esri; });
  const viewer = new C.Viewer('cesium', {
    sceneMode: C.SceneMode.SCENE2D,
    mapProjection: new C.WebMercatorProjection(),
    baseLayer: C.ImageryLayer.fromProviderAsync(satellite),
    animation: false, timeline: false, baseLayerPicker: false, geocoder: false, homeButton: false,
    sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false,
    selectionIndicator: false, creditContainer: document.getElementById('credits'), msaaSamples: 2,
  });
  const scene = viewer.scene, camera = scene.camera;
  scene.globe.maximumScreenSpaceError = 2;
  scene.globe.baseColor = C.Color.fromCssColorString('#0b1730');
  scene.fog.enabled = true;

  const labelsLayer = viewer.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    maximumLevel: 13, credit: 'Labels © Esri',
  }));
  labelsLayer.alpha = 0.85;
  labelsLayer.show = false; // kept available via ctx.labels(true), off by default

  // Google Photorealistic 3D Tiles: the ONE basemap for every 3D view (Esri only on the flat map).
  // Loaded in the background so the show starts instantly. No separate terrain: the tiles carry
  // their own ground. (Requesting an asset the token can't read blanks the globe.)
  let tiles = null;
  const tilesWanted = !!(CFG.ionToken || CFG.googleMapsKey);
  const tilesReady = !tilesWanted ? Promise.resolve(null) : C.createGooglePhotorealistic3DTileset(
    { onlyUsingWithGoogleGeocoder: true },
    {
      maximumScreenSpaceError: 16,
      cacheBytes: 2048 * 1024 * 1024,           // keep every visited site in memory
      maximumCacheOverflowBytes: 1024 * 1024 * 1024,
      preloadFlightDestinations: true,          // fed by our own flights (see preloadAt)
      cullRequestsWhileMoving: true,            // skip tiles we're just passing over
      foveatedTimeDelay: 0.05,
      showCreditsOnScreen: false,
    },
  ).then((t) => { tiles = t; t.show = false; scene.primitives.add(t); applyPhotoreal(); return t; })
    .catch((e) => { console.warn('Photoreal tiles unavailable:', e); return null; });

  const slideDS = new C.CustomDataSource('slide');
  const globalDS = new C.CustomDataSource('global');
  viewer.dataSources.add(globalDS);
  viewer.dataSources.add(slideDS);

  // ---------- State ----------
  const state = { i: -1, token: 0, spinning: false, fw: null, lastT: performance.now() };

  // One rule, no switching back and forth: 3D = Google tiles, flat map = Esri.
  function applyPhotoreal() {
    if (!tiles) return;
    const on = scene.mode === C.SceneMode.SCENE3D;
    tiles.show = on;
    scene.globe.show = !on;
  }

  // Mecca beacon: a soft glow that reads from orbit down to street level.
  const glow = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,190,1)'); gr.addColorStop(0.18, 'rgba(232,191,92,.9)');
    gr.addColorStop(0.5, 'rgba(232,191,92,.25)'); gr.addColorStop(1, 'rgba(232,191,92,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return cv;
  })();
  const beacon = globalDS.entities.add({
    position: C.Cartesian3.fromDegrees(KAABA[0], KAABA[1], 400),
    billboard: {
      image: glow, disableDepthTestDistance: Number.POSITIVE_INFINITY,
      scale: new C.CallbackProperty(() => 0.75 + 0.18 * Math.sin(performance.now() / 380), false),
      scaleByDistance: new C.NearFarScalar(2e3, 0.5, 2e7, 1.1),
    },
    show: false,
  });

  // ---------- Path sampling ----------
  function samplePath(from, to, { rhumb = false, n = 96, h = 0, lift = 0 } = {}) {
    const a = C.Cartographic.fromDegrees(from[0], from[1]);
    const b = C.Cartographic.fromDegrees(to[0], to[1]);
    const line = rhumb ? new C.EllipsoidRhumbLine(a, b) : new C.EllipsoidGeodesic(a, b);
    const dist = line.surfaceDistance;
    const out = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      const c = line.interpolateUsingFraction(f);
      const hh = h + lift * dist * Math.sin(Math.PI * f);
      out.push(C.Cartesian3.fromRadians(c.longitude, c.latitude, hh));
    }
    return out;
  }

  function partial(full, frac) {
    if (frac >= 1) return full;
    const idx = Math.max(0, frac) * (full.length - 1);
    const i = Math.floor(idx), t = idx - i;
    const pts = full.slice(0, i + 1);
    pts.push(C.Cartesian3.lerp(full[i], full[Math.min(i + 1, full.length - 1)], t, new C.Cartesian3()));
    if (pts.length < 2) pts.push(full[0]);
    return pts;
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- Tags (HTML labels pinned to the globe) ----------
  const overlay = document.getElementById('overlay');
  const tags = [];   // {el, pos, ax, ay, dx, dy, quip, slide}
  const ANCHORS = { c: [-50, -50], l: [0, -50], r: [-100, -50], t: [-50, 0], b: [-50, -100], tl: [0, 0], tr: [-100, 0], bl: [0, -100], br: [-100, -100] };

  // away: [lon,lat] — place the label on the far side of the point, as seen from `away` on screen
  // (arrow-tip labels sit beyond the tip, so two arrows' labels fan apart instead of stacking).
  function addTag(ll, html, cls = '', { h = 0, dx = 0, dy = 0, anchor = 'c', quip = false, delay = 0, away = null, gap = 14 } = {}) {
    const el = document.createElement('div');
    el.className = quip ? 'quip' : `tag ${cls}`;
    el.innerHTML = quip ? `<span>${html}</span>` : html;
    overlay.appendChild(el);
    const [ax, ay] = quip ? [0, 0] : ANCHORS[anchor] || ANCHORS.c;
    const t = {
      el, pos: C.Cartesian3.fromDegrees(ll[0], ll[1], h), ax, ay, dx, dy, quip, gap,
      away: away ? C.Cartesian3.fromDegrees(away[0], away[1], h) : null,
      ready: delay <= 0, ny: 0, cur: null, hold: 0,
    };
    if (delay > 0) setTimeout(() => (t.ready = true), delay);
    tags.push(t);
    return t;
  }
  function clearSlideTags() {
    for (let k = tags.length - 1; k >= 0; k--) if (!tags[k].quip) { tags[k].el.remove(); tags.splice(k, 1); }
  }
  QUIPS.forEach((q) => addTag(q.ll, q.text, '', { quip: true, h: 0 }));

  const scratch = new C.Cartesian2(), scratch2 = new C.Cartesian2();
  const toWindow = C.SceneTransforms.worldToWindowCoordinates || C.SceneTransforms.wgs84ToWindowCoordinates;
  const QUIP_HOLD = 2800; // once a quip appears it stays at least this long (no flicker)
  const NUDGES = [0, -1, 1, -2, 2, -3, 3];
  function updateTags() {
    const now = performance.now();
    const morphing = scene.mode === C.SceneMode.MORPHING;
    const is3D = scene.mode === C.SceneMode.SCENE3D;
    const camH = camera.positionCartographic ? camera.positionCartographic.height : 1e9;
    const occ = is3D ? new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, camera.positionWC) : null;
    const w = overlay.clientWidth, hgt = overlay.clientHeight;
    const placed = []; // screen boxes already used this frame: slide tags, then quips already up, then new quips
    const hits = (b) => placed.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    const order = tags.slice().sort((a, b) => (a.quip - b.quip) || ((b.shown ? 1 : 0) - (a.shown ? 1 : 0)));
    for (const t of order) {
      // Is the anchor point on screen at all?
      let p = null;
      let onScreen = t.ready && !morphing && !(occ && !occ.isPointVisible(t.pos));
      if (onScreen) { p = toWindow(scene, t.pos, scratch); if (!p || p.x < -40 || p.y < -40 || p.x > w + 40 || p.y > hgt + 40) onScreen = false; }
      let vis = onScreen;
      if (vis && t.quip) {
        const wanted = state.quips && state.flying && is3D && camH < 4.5e6 && camH > 1.2e4;
        vis = wanted || (t.shown && now < t.hold);
      }
      if (vis) {
        if (!t.size) { const e = t.quip ? t.el.firstChild : t.el; t.size = [e.offsetWidth, e.offsetHeight]; }
        const [bw, bh] = t.size;
        if (t.quip) {
          const box = { x0: p.x - 8, y0: p.y - bh - 14, x1: p.x + bw + 26, y1: p.y + 8 };
          if (!t.shown && hits(box)) vis = false; else placed.push(box);
          if (vis && !t.shown) t.hold = now + QUIP_HOLD;
          if (vis) t.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
        } else {
          // Where the label wants to sit (anchor %, pixel offset)…
          let ax = t.ax, ay = t.ay, ox = t.dx, oy = t.dy;
          if (t.away) {
            const q = toWindow(scene, t.away, scratch2);
            if (q) {
              let vx = p.x - q.x, vy = p.y - q.y; const n = Math.hypot(vx, vy);
              if (n > 3) { vx /= n; vy /= n; ax = -50 + 50 * vx; ay = -50 + 50 * vy; ox = vx * t.gap; oy = vy * t.gap; }
            }
          }
          // …eased so labels glide rather than snap as the camera circles.
          const tgt = [ax, ay, ox, oy];
          t.cur = t.cur ? t.cur.map((v, k) => v + (tgt[k] - v) * 0.12) : tgt;
          [ax, ay, ox, oy] = t.cur;
          const x0 = p.x + ox + (ax / 100) * bw, y0 = p.y + oy + (ay / 100) * bh;
          // …then slid up/down just enough to clear labels already placed.
          let want = 0;
          for (const k of NUDGES) {
            const dy = k * (bh + 4);
            const box = { x0: x0 - 3, y0: y0 + dy - 3, x1: x0 + bw + 3, y1: y0 + dy + bh + 3 };
            if (!hits(box)) { want = dy; break; }
          }
          t.ny += (want - t.ny) * 0.15;
          placed.push({ x0: x0 - 3, y0: y0 + want - 3, x1: x0 + bw + 3, y1: y0 + want + bh + 3 });
          t.el.style.transform = `translate(${(x0).toFixed(1)}px, ${(y0 + t.ny).toFixed(1)}px)`;
        }
      }
      if (vis !== t.shown) { t.el.classList.toggle('show', vis); t.shown = vis; }
    }
  }

  // ---------- Fireworks: great circles from 1,250 cities converge on Mecca ----------
  function buildFireworks() {
    const coll = new C.PolylineCollection();
    const groups = 14, mats = [];
    for (let g = 0; g < groups; g++) {
      const base = C.Color.lerp(C.Color.fromCssColorString('#e8bf5c'), C.Color.fromCssColorString('#fff3cf'), (g % 5) / 5, new C.Color());
      mats.push(new C.Material({
        translucent: true,
        fabric: {
          type: `QiblaComet${g}`,
          uniforms: { color: base.withAlpha(0.95), time: 0, offset: g / groups, progress: 0 },
          source: `
            czm_material czm_getMaterial(czm_materialInput materialInput) {
              czm_material m = czm_getDefaultMaterial(materialInput);
              float s = materialInput.st.s;
              float head = fract(time * 0.22 + offset);
              float d = head - s; if (d < 0.0) d += 1.0;
              float tail = exp(-d * 10.0);
              float front = smoothstep(progress - 0.06, progress, s) * step(progress, 0.999);
              float a = 0.16 + 0.84 * max(tail, front);
              a *= step(s, progress);
              m.diffuse = color.rgb;
              m.emission = color.rgb * (0.25 + 0.9 * max(tail, front));
              m.alpha = color.a * a;
              return m;
            }`,
        },
      }));
    }
    let k = 0;
    for (const [lon, lat, , pop] of CITIES) {
      const d = Geo.distance([lon, lat], KAABA);
      if (d < 350e3 || d > 19.2e6) continue;
      const pts = samplePath([lon, lat], KAABA, { n: 64, lift: Math.min(0.1, 900e3 / d) });
      coll.add({ positions: pts, width: pop > 5e6 ? 2.4 : 1.5, material: mats[k++ % groups] });
    }
    coll.show = false;
    scene.primitives.add(coll);
    return { coll, mats, t: 0, on: false };
  }

  // ---------- Camera choreography ----------
  // One continuous move per slide, never stopping until it lands:
  //   level out to north-up overhead → rise → glide across → descend north-up → tilt → circle.
  // The rise/glide/descend is the van Wijk & Nuij "optimal zoom-and-pan" curve (the same one d3
  // and Google Earth-style viewers use), so zooming and panning blend instead of stop-start.
  // The camera is always expressed as "looking at a ground point" (center + heading/pitch/range),
  // so a flight can start from wherever the last one (or an interrupted one) left it.
  const PI2 = Math.PI / 2, OVERHEAD = -PI2 + 0.0001, ORBIT_RATE = 0.07; // rad/s ≈ 4°/s
  const RHO = 1.6;            // >√2 = zoom out a bit more than strictly optimal (more "whoosh")
  const SWAY_PERIOD = 26;     // s for one full back-and-forth in sway mode
  const cam = { view: null, orbit: null, flight: null };
  const easeIO = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const smooth01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const HPR = new C.HeadingPitchRange();

  function zoomPath(d, w0, w1, rho = RHO) {
    const r2 = rho * rho, r4 = r2 * r2;
    if (d < 1) { const S = Math.log(w1 / w0) / rho; return { S: Math.abs(S), at: (s) => ({ u: 0, w: w0 * Math.exp(rho * s * S) }) }; }
    const b0 = (w1 * w1 - w0 * w0 + r4 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r4 * d * d) / (2 * w1 * r2 * d);
    const q0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), q1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    const S = (q1 - q0) / rho, ch = Math.cosh(q0), sh = Math.sinh(q0);
    return { S, at: (s) => { const x = rho * s * S + q0; return { u: (w0 / (r2 * d)) * (ch * Math.tanh(x) - sh), w: (w0 * ch) / Math.cosh(x) }; } };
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
  // Put the camera at view = {ll, h, heading, pitch, range}.
  function applyView(v) {
    v.center = C.Cartesian3.fromDegrees(v.ll[0], v.ll[1], v.h, undefined, v.center);
    HPR.heading = v.heading; HPR.pitch = v.pitch; HPR.range = v.range;
    camera.lookAt(v.center, HPR);
  }
  function releaseCamera() {
    camera.lookAtTransform(C.Matrix4.IDENTITY);
    cam.view = null; cam.orbit = null;
    endPreload();
  }
  // Tell Cesium where we're going so the tiles there stream in during the flight
  // (Cesium only does this for its own flyTo; we feed its preload pass by hand).
  function preloadAt(v) {
    const pc = scene.preloadFlightCamera;
    if (!pc || scene.mode !== C.SceneMode.SCENE3D) return;
    pc.lookAt(C.Cartesian3.fromDegrees(v.ll[0], v.ll[1], v.h), new C.HeadingPitchRange(v.heading, v.pitch, v.range));
    pc.lookAtTransform(C.Matrix4.IDENTITY);
    scene.preloadFlightCullingVolume = pc.frustum.computeCullingVolume(pc.positionWC, pc.directionWC, pc.upWC);
    cam.flight = { cancelTween() {} };
    camera._currentFlight = cam.flight;
  }
  function endPreload() {
    if (cam.flight && camera._currentFlight === cam.flight) camera._currentFlight = undefined;
    cam.flight = null;
  }

  // Where the camera is now, as a look-at view.
  function currentView() {
    if (cam.view) return { ...cam.view };
    camera.lookAtTransform(C.Matrix4.IDENTITY);
    const c = camera.positionCartographic;
    return { ll: [C.Math.toDegrees(c.longitude), C.Math.toDegrees(c.latitude)], h: 0, heading: camera.heading, pitch: Math.min(camera.pitch, OVERHEAD), range: Math.max(c.height, 50) };
  }

  // orbit: true = circle forever; sway: {at: bearing°, amp: °} = swing back and forth around a
  // heading chosen so the slide's arrows are always seen side-on (labels never stack up).
  async function travel({ ll: target, h = 0, range, pitch = -90, orbit = false, sway = null }, alive) {
    clearTimeout(state.landTimer);
    state.flying = true;
    const circling = orbit || !!sway;
    const finalPitch = circling ? rad(pitch) : OVERHEAD;
    const endHead = sway ? rad(sway.at) : 0;
    const end = { ll: target, h, heading: endHead, pitch: finalPitch, range };

    // Already circling this same site: just re-frame, keep circling.
    if (cam.orbit && circling && Geo.distance(cam.view.ll, target) < 150) {
      const v = cam.view, p0 = v.pitch, r0 = v.range, h0 = v.h;
      await tween(1600, (t) => { v.pitch = p0 + (finalPitch - p0) * t; v.range = r0 + (range - r0) * t; v.h = h0 + (h - h0) * t; }, alive);
      return arrived(alive);
    }

    const v0 = currentView();
    cam.orbit = null;
    const d = Geo.distance(v0.ll, target);
    const path = zoomPath(d, v0.range, range);
    const g = d > 1 ? new C.EllipsoidGeodesic(C.Cartographic.fromDegrees(v0.ll[0], v0.ll[1]), C.Cartographic.fromDegrees(target[0], target[1])) : null;
    const carto = new C.Cartographic();
    const dur = C.Math.clamp(path.S * 600, circling ? 3200 : 2400, 7500) + (circling ? 900 : 0);
    const dHead0 = wrapPi(-v0.heading), dHead1 = wrapPi(endHead);
    const v = cam.view = { ll: v0.ll.slice(), h: v0.h, heading: v0.heading, pitch: v0.pitch, range: v0.range };
    preloadAt(end);

    await tween(dur, (s) => {
      const { u, w } = path.at(s);
      if (g) { g.interpolateUsingFraction(Math.min(1, Math.max(0, u)), carto); v.ll[0] = C.Math.toDegrees(carto.longitude); v.ll[1] = C.Math.toDegrees(carto.latitude); }
      v.h = v0.h + (h - v0.h) * u;
      v.range = Math.min(w, 2.6e7);
      const lv = smooth01(s / 0.28);                         // level out early…
      const tl = circling ? smooth01((s - 0.74) / 0.26) : 0;  // …tilt only on final approach
      v.heading = v0.heading + dHead0 * lv + dHead1 * tl;
      v.pitch = v0.pitch + (OVERHEAD - v0.pitch) * lv + (finalPitch - OVERHEAD) * tl;
      applyView(v);
    }, alive);
    endPreload();
    Object.assign(v, end);
    if (circling) cam.orbit = { sway, base: endHead, t0: performance.now(), vel: 0 };
    else { applyView(v); camera.lookAtTransform(C.Matrix4.IDENTITY); cam.view = null; }
    return arrived(alive);
  }
  function arrived(alive) {
    state.landTimer = setTimeout(() => { if (alive()) state.flying = false; }, 900);
  }

  // ---------- Frame loop ----------
  scene.preRender.addEventListener(() => {
    const now = performance.now(); const dt = Math.min(0.1, (now - state.lastT) / 1000); state.lastT = now;
    const o = cam.orbit, v = cam.view;
    if (o && v && scene.mode === C.SceneMode.SCENE3D) {
      const el = (now - o.t0) / 1000, ramp = smooth01(el / 4); // ease into the motion: no jolt on landing
      if (o.sway) v.heading = o.base + rad(o.sway.amp) * ramp * Math.sin((2 * Math.PI * el) / SWAY_PERIOD);
      else { o.vel += (ORBIT_RATE - o.vel) * Math.min(1, dt * 0.7); v.heading += o.vel * dt; }
      applyView(v);
    } else if (state.spinning && !v && scene.mode === C.SceneMode.SCENE3D) camera.rotate(C.Cartesian3.UNIT_Z, -0.045 * dt);
    const fw = state.fw;
    if (fw && fw.on) {
      fw.t += dt;
      fw.mats.forEach((m, g) => {
        m.uniforms.time = fw.t;
        m.uniforms.progress = Math.min(1, Math.max(0, (fw.t - g * 0.12) / 2.6));
      });
    }
  });
  scene.postRender.addEventListener(updateTags);
  scene.morphComplete.addEventListener(applyPhotoreal);

  // ---------- Slide context: what each slide's enter() can call ----------
  function makeCtx(token) {
    const alive = () => token === state.token;
    const never = new Promise(() => {});
    const guard = (fn) => (...args) => (alive() ? fn(...args) : undefined);

    const ctx = {
      alive,
      H: (siteH) => (tilesWanted ? siteH : 25),
      // Height (m, ellipsoidal) to draw a site's arrows at: just above the real 3D roofs, measured
      // from the Google tiles at the given points. Starts loading the site's tiles as a bonus.
      surface: async (lls, fallback) => {
        const t = await tilesReady;
        if (!t || !scene.sampleHeightSupported) return t ? fallback : 25;
        try {
          const carts = lls.map((ll) => C.Cartographic.fromDegrees(ll[0], ll[1]));
          const res = await Promise.race([
            scene.sampleHeightMostDetailed(carts, [beacon], 1),
            new Promise((r) => setTimeout(() => r(null), 12000)),
          ]);
          const hs = (res || []).map((c) => c && c.height).filter((x) => Number.isFinite(x));
          if (!hs.length) return fallback;
          return C.Math.clamp(Math.max(...hs) + 6, fallback - 150, fallback + 60);
        } catch (e) { console.warn('surface', e); return fallback; }
      },
      wait: (ms) => (alive() ? new Promise((res) => setTimeout(() => alive() && res(), ms)) : never),

      mode2D: () => morphTo(C.SceneMode.SCENE2D, token),
      mode3D: () => morphTo(C.SceneMode.SCENE3D, token),

      labels: guard((on) => { labelsLayer.show = on; }),
      photoreal: () => {}, // kept for slide compatibility: 3D always uses the photoreal tiles now
      beacon: guard((on) => { beacon.show = on; }),
      spin: guard((on) => { state.spinning = on; }),
      fireworks: guard((on) => {
        if (on && !state.fw) state.fw = buildFireworks();
        if (state.fw) { state.fw.on = on; state.fw.t = 0; state.fw.coll.show = on; }
      }),

      travel: (opts) => (alive() ? travel(opts, alive) : never),
      view2D: guard((ll, h, duration = 1.5) => {
        const destination = C.Cartesian3.fromDegrees(ll[0], ll[1], h);
        if (duration <= 0) camera.setView({ destination }); else camera.flyTo({ destination, duration });
      }),
      flyRect: guard((r, duration = 2) => {
        const destination = C.Rectangle.fromDegrees(...r);
        if (duration <= 0) camera.setView({ destination }); else camera.flyTo({ destination, duration });
      }),

      pin: guard((ll, color = 'gold') => slideDS.entities.add({
        position: C.Cartesian3.fromDegrees(ll[0], ll[1]),
        point: { pixelSize: 13, color: col(color), outlineColor: C.Color.BLACK.withAlpha(0.6), outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      })),

      tag: guard((ll, html, cls, opts) => addTag(ll, html, cls, opts)),

      // Polyline, optionally with arrowhead, optionally animated "growing" from its start.
      arrow: (opts) => {
        if (!alive()) return never;
        const { from, to: toLL, bearing, length, rhumb = false, color = 'gold', alpha = 1, width = 14, h = 0, lift = 0, grow = 0, head = true, dash = false } = opts;
        const to = toLL || Geo.destination(from, bearing, length);
        const full = samplePath(from, to, { rhumb, h, lift, n: Geo.distance(from, to) > 2e5 ? 128 : 24 });
        const c = col(color).withAlpha(alpha);
        const material = dash ? new C.PolylineDashMaterialProperty({ color: c, dashLength: 18 })
          : head ? new C.PolylineArrowMaterialProperty(c) : new C.ColorMaterialProperty(c);
        let frac = grow > 0 ? 0 : 1;
        slideDS.entities.add({
          polyline: {
            positions: grow > 0 ? new C.CallbackProperty(() => partial(full, frac), false) : full,
            width, material, depthFailMaterial: material, arcType: C.ArcType.NONE,
          },
        });
        if (grow <= 0) return Promise.resolve();
        return new Promise((res) => {
          const t0 = performance.now();
          const step = () => {
            if (!alive()) return;
            const t = Math.min(1, (performance.now() - t0) / grow);
            frac = ease(t);
            if (t < 1) requestAnimationFrame(step); else res();
          };
          requestAnimationFrame(step);
        });
      },
      line: (opts) => (alive() ? ctx.arrow({ head: false, ...opts }) : never),

      wedge: guard((ll, b1, b2, r, color, h = 0) => {
        const span = Geo.diff(b1, b2), pts = [ll];
        for (let k = 0; k <= 24; k++) pts.push(Geo.destination(ll, b1 + (span * k) / 24, r));
        slideDS.entities.add({
          polygon: {
            hierarchy: C.Cartesian3.fromDegreesArrayHeights(pts.flatMap((p) => [p[0], p[1], h])),
            perPositionHeight: true, material: col(color).withAlpha(0.38),
          },
        });
      }),
    };
    return ctx;
  }

  function morphTo(mode, token) {
    return new Promise((res) => {
      if (token !== state.token) return;
      if (scene.mode === mode) { applyPhotoreal(); return res(); }
      releaseCamera();
      const done = () => { scene.morphComplete.removeEventListener(done); clearTimeout(timer); if (token === state.token) res(); };
      const timer = setTimeout(done, 4500);
      scene.morphComplete.addEventListener(done);
      if (mode === C.SceneMode.SCENE3D) scene.morphTo3D(2.6); else scene.morphTo2D(1.4);
    });
  }

  // ---------- Card + nav ----------
  const card = document.getElementById('card');
  const notes = document.getElementById('notes');
  const val = (x) => (typeof x === 'function' ? x() : x);

  const fmtCoord = (at) => {
    if (!at) return '';
    if (typeof at === 'string') return at;
    const [lon, lat] = at;
    return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'} · ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
  };
  const esc = (x) => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

  function renderCard(s) {
    const cr = s.image && (window.CREDITS || {})[s.image];
    const stats = val(s.stats);
    // Slides without a photo set their numbers large in the image slot instead.
    const plate = s.image
      ? `<figure class="plate"><div class="img"><img src="${cr ? cr.file : 'img/' + s.image + '.jpg'}" alt=""></div>
          <figcaption>${cr ? `${esc(cr.author)} · ${esc(cr.license)} · Wikimedia Commons` : ''}</figcaption></figure>`
      : `<figure class="plate figures"><div class="img">${(stats || []).map((t) => `<div class="fig ${t.cls || ''}"><div class="v">${t.v}</div><div class="l">${t.l}</div></div>`).join('')}</div><figcaption>&nbsp;</figcaption></figure>`;
    const [num, kick] = /^[IVX]+ · /.test(s.kicker || '') ? s.kicker.split(' · ') : ['', s.kicker || ''];
    card.innerHTML = `<div class="neat"></div><i class="tick tl"></i><i class="tick tr"></i><i class="tick bl"></i><i class="tick br"></i><div class="scale"></div>
      <div class="inner">
        ${plate}
        <div class="meta">${num ? `<span class="num">${num}</span>` : ''}<span class="kick">${kick}</span><span class="coord">${fmtCoord(s.at)}</span></div>
        <div class="content">
          <h1 class="title">${s.title}</h1>
          ${s.sub ? `<div class="sub">${s.sub}</div>` : ''}
          ${s.quote ? `<blockquote class="quote">${s.quote}</blockquote>` : ''}
          ${stats && s.image ? `<div class="stats">${stats.map((t) => `<div class="stat ${t.cls || ''}"><div class="v">${t.v}</div><div class="l">${t.l}</div></div>`).join('')}</div>` : ''}
          ${s.body ? `<div class="body">${val(s.body)}</div>` : ''}
          ${s.points ? `<ol class="points">${s.points.map((p) => `<li>${p}</li>`).join('')}</ol>` : ''}
        </div>
        ${s.sources ? `<div class="src"><span class="lbl">Sources</span>${s.sources.join('<span class="sep">/</span>')}</div>` : ''}
      </div>`;
    card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    notes.innerHTML = `<b>Notes · ${state.i + 1}/${SLIDES.length}</b> ${s.notes || ''}`;
    // Guard against overflow: if the text doesn't fit, step the type down until it does.
    requestAnimationFrame(() => fitContent());
  }
  function fitContent() {
    const c = card.querySelector('.content');
    if (!c) return;
    c.style.zoom = 1;
    let scale = 1;
    while (c.scrollHeight > c.clientHeight + 1 && scale > 0.7) {
      scale -= 0.04;
      c.style.zoom = scale;
    }
  }
  window.addEventListener('resize', fitContent);
  document.fonts && document.fonts.ready.then(fitContent);

  // Cover (title slide): the map loads hidden behind it; Begin reveals it and moves on.
  document.getElementById('begin').addEventListener('click', (e) => { e.currentTarget.blur(); if (SLIDES[state.i] && SLIDES[state.i].cover) go(state.i + 1); });

  async function go(i) {
    if (i < 0 || i >= SLIDES.length) return;
    const token = ++state.token;
    state.i = i;
    camera.cancelFlight();
    slideDS.entities.removeAll();
    clearSlideTags();
    state.spinning = false;
    state.flying = false;
    labelsLayer.show = false;
    beacon.show = false;
    if (state.fw) { state.fw.on = false; state.fw.coll.show = false; }
    const s = SLIDES[i];
    state.quips = s.quips !== false;
    document.body.classList.toggle('cover', !!s.cover);
    renderCard(s); // hidden by CSS on the cover, but keeps speaker notes in step
    history.replaceState(null, '', `#${i + 1}`);
    try { await s.enter(makeCtx(token)); } catch (e) { console.error(`slide ${i + 1}`, e); }
  }

  // ---------- Keys ----------
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(state.i + 1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(state.i - 1); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(SLIDES.length - 1);
    else if (/^[1-5]$/.test(k)) go(SLIDES.findIndex((s) => s.section === +k - 1));
    else if (k === 'n' || k === 'N') notes.hidden = !notes.hidden;
    else if (k === 'h' || k === 'H') document.body.classList.toggle('panel-hidden');
    else if (k === 'r' || k === 'R') go(state.i);
    else if (k === 'w' || k === 'W') warmup();
    else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  });

  // ---------- Warm-up tour (W): visit every slide once before presenting ----------
  // Google tiles stream on demand; one pass fills the 2 GB in-memory cache so the real run is
  // instant. Run it right before you present (same tab, don't reload). Press W again to stop.
  const warmEl = document.createElement('div'); warmEl.id = 'warm'; warmEl.hidden = true; document.body.appendChild(warmEl);
  let warming = 0;
  async function warmup() {
    const run = ++warming;
    if (run % 2 === 0) { warmEl.hidden = true; return; } // second press cancels
    const t = await tilesReady;
    if (!t) { warmEl.hidden = false; warmEl.textContent = 'No 3D tiles configured: nothing to warm'; setTimeout(() => (warmEl.hidden = true), 2500); warming++; return; }
    warmEl.hidden = false;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < SLIDES.length && warming === run; i++) {
      warmEl.textContent = `Warming tile cache · Slide ${i + 1}/${SLIDES.length}`;
      go(i);
      await sleep(1500);
      const t0 = performance.now();
      while (warming === run && performance.now() - t0 < 20000 && (state.flying || !t.tilesLoaded)) await sleep(250);
      await sleep(2500); // let the orbit sweep around once so the sides load too
    }
    if (warming === run) { warming++; warmEl.textContent = 'Cache warm · Ready'; go(0); setTimeout(() => (warmEl.hidden = true), 2500); }
  }

  // Preload card images so transitions don't flash.
  SLIDES.forEach((s) => { if (s.image && CREDITS[s.image]) { const im = new Image(); im.src = CREDITS[s.image].file; } });

  const start = Math.max(0, Math.min(SLIDES.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1));
  go(start);
  setTimeout(() => document.getElementById('loading').classList.add('gone'), 700);
  window.__qibla = { viewer, go, state };
})();

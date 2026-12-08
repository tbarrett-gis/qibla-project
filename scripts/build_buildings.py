"""Turn raw Overpass JSON (one file per site) into data/buildings.js for the 3D building layer.

  python3 scripts/build_buildings.py <dir with hagia.json, suley.json, ...>

- Heights: height / min_height tags, else building:levels x 3.2 m, else 8 m.
- A building outline that has building:parts inside it is dropped (the parts draw it, as in OSM's
  Simple 3D Buildings scheme).
- Domes (roof:shape=dome/onion) become stacked rings, since fill-extrusion only makes flat tops.
- `focus` marks the featured mosque at each site (the building under the site point, plus its parts),
  so the map can spotlight it.
Data © OpenStreetMap contributors (ODbL).
"""
import json, math, os, sys

# The featured building at each site, by OSM id (w = way, r = relation).
FOCUS = {'hagia': 'w109862851', 'suley': 'r1564032', 'cordoba': 'r12617845', 'mecca': None}

SITES = {  # site point (lon, lat), clip radius (m)
    'hagia': ((28.979836, 41.008599), 420),
    'suley': ((28.963643, 41.016392), 420),
    'cordoba': ((-4.779570, 37.878638), 420),
    'mecca': ((39.82618, 21.42252), 650),
}

def num(v):
    if v is None:
        return None
    try:
        return float(str(v).replace('m', '').replace(',', '.').split(';')[0].strip())
    except ValueError:
        return None

def rings_of(el):
    """Closed outer rings of a way or multipolygon relation."""
    if el['type'] == 'way':
        g = [(p['lon'], p['lat']) for p in el.get('geometry', [])]
        return [g] if len(g) >= 4 and g[0] == g[-1] else []
    out, pending = [], []
    for m in el.get('members', []):
        if m.get('role') != 'outer' or 'geometry' not in m:
            continue
        g = [(p['lon'], p['lat']) for p in m['geometry']]
        if g and g[0] == g[-1] and len(g) >= 4:
            out.append(g)
        elif g:
            pending.append(g)
    # stitch open outer ways into rings
    while pending:
        ring = pending.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(pending):
                if s[0] == ring[-1]: ring += s[1:]
                elif s[-1] == ring[-1]: ring += s[::-1][1:]
                else: continue
                pending.pop(i); changed = True; break
        if ring[0] == ring[-1] and len(ring) >= 4:
            out.append(ring)
    return out

def inside(pt, ring):
    x, y = pt; c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c

def centroid(ring):
    pts = ring[:-1]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))

def dist_m(a, b):
    k = math.cos(math.radians(a[1]))
    return math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 110540)

def heights(t):
    h = num(t.get('height'))
    lv = num(t.get('building:levels'))
    if h is None and lv is not None:
        h = lv * 3.2 + (num(t.get('roof:levels')) or 0) * 3.2
    mh = num(t.get('min_height'))
    if mh is None and num(t.get('building:min_level')) is not None:
        mh = num(t.get('building:min_level')) * 3.2
    h = h if h and h > 0.5 else 8.0
    mh = mh if mh and 0 <= mh < h else 0.0
    return h, mh

def scale_ring(ring, c, f):
    return [[round(c[0] + (x - c[0]) * f, 7), round(c[1] + (y - c[1]) * f, 7)] for x, y in ring]

def main(src):
    feats = []
    for site, (pt, radius) in SITES.items():
        path = os.path.join(src, f'{site}.json')
        if not os.path.exists(path):
            print('skip', site, '(no data)'); continue
        els = json.load(open(path))['elements']
        blds, parts = [], []
        for el in els:
            t = el.get('tags', {})
            for ring in rings_of(el):
                c = centroid(ring)
                if dist_m(c, pt) > radius:
                    continue
                item = {'ring': ring, 'c': c, 't': t, 'id': f"{el['type'][0]}{el['id']}"}
                if 'building:part' in t and t['building:part'] != 'no':
                    parts.append(item)
                elif 'building' in t:
                    blds.append(item)
        # the featured building: the one under the site point, else the nearest place of worship
        focus = next((b for b in blds if b['id'] == FOCUS.get(site)), None) or next((b for b in blds if inside(pt, b['ring'])), None)
        if focus is None:
            worship = [b for b in blds if b['t'].get('amenity') == 'place_of_worship' or b['t'].get('building') in ('mosque', 'church', 'cathedral')]
            focus = min(worship, key=lambda b: dist_m(b['c'], pt), default=None)
        n0 = len(feats)
        has_parts = set()
        for b in blds:
            if any(inside(p['c'], b['ring']) for p in parts):
                has_parts.add(b['id'])
        for item, is_part in [(b, False) for b in blds] + [(p, True) for p in parts]:
            if not is_part and item['id'] in has_parts:
                continue
            t = item['t']
            h, mh = heights(t)
            is_focus = focus is not None and (item is focus or (is_part and inside(item['c'], focus['ring'])))
            props = {'f': site if is_focus else ''}
            shape = t.get('roof:shape', '')
            rh = num(t.get('roof:height')) or 0
            ring = [[round(x, 7), round(y, 7)] for x, y in item['ring']]
            if shape in ('dome', 'onion') and rh > 0.5 and h - rh >= mh:
                base = h - rh
                if base > mh + 0.3:
                    feats.append({'type': 'Feature', 'properties': {**props, 'h': round(base, 1), 'mh': round(mh, 1)}, 'geometry': {'type': 'Polygon', 'coordinates': [ring]}})
                tiers = 7
                for k in range(tiers):
                    z0, z1 = base + rh * k / tiers, base + rh * (k + 1) / tiers
                    f = math.sqrt(max(0.0, 1 - ((k + 0.5) / tiers) ** 2))
                    feats.append({'type': 'Feature', 'properties': {**props, 'h': round(z1, 1), 'mh': round(z0, 1)},
                                  'geometry': {'type': 'Polygon', 'coordinates': [scale_ring(item['ring'], item['c'], f)]}})
            else:
                feats.append({'type': 'Feature', 'properties': {**props, 'h': round(h, 1), 'mh': round(mh, 1)}, 'geometry': {'type': 'Polygon', 'coordinates': [ring]}})
        nf = sum(1 for f in feats[n0:] if f['properties']['f'])
        print(f"{site}: {len(feats) - n0} shapes, {nf} in focus ({focus['t'].get('name') if focus else 'none'})")
    out = os.path.join(os.path.dirname(__file__), '..', 'data', 'buildings.js')
    with open(out, 'w') as fh:
        fh.write('// OSM buildings around the featured sites (scripts/build_buildings.py). Data © OpenStreetMap contributors, ODbL.\n')
        fh.write('window.BUILDINGS = ' + json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':')) + ';\n')
    print('wrote', out, os.path.getsize(out) // 1024, 'KB')

if __name__ == '__main__':
    main(sys.argv[1])

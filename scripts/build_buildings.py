"""Turn raw Overpass JSON (one file per site) into data/buildings.js for the 3D building layer.

  python3 scripts/build_buildings.py <dir with hagia.json, blue.json, ...>

- Heights: height / min_height tags, else building:levels x 3.2 m, else 8 m.
- Courtyards: inner rings of multipolygons become holes.
- An outline that has building:parts inside it is dropped (the parts draw it: OSM Simple 3D Buildings).
- Colors: building:colour / roof:colour (CSS names or hex), else a light stone default.
- Roofs: MapLibre only extrudes flat tops, so roofs are stacked slabs: domes shrink round,
  pyramids/cones to a point, gables and hips toward their ridge.
- `f` marks the featured mosque at each site so the map can spotlight it.
Data © OpenStreetMap contributors (ODbL).
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from axis import min_rect_axis, local

FOCUS = {'hagia': 'w109862851', 'blue': 'r18055570', 'cordoba': 'r12617845', 'damascus': 'w315255977', 'mecca': 'w103914569', 'zayed': None}
SITES = {  # site point (lon, lat), clip radius (m)
    'hagia': ((28.979836, 41.008599), 430),
    'blue': ((28.976813, 41.005409), 430),
    'cordoba': ((-4.779570, 37.878638), 430),
    'damascus': ((36.306667, 33.511667), 430),
    'mecca': ((39.82618, 21.42252), 650),
    'zayed': ((54.474970, 24.412833), 480),
}
WALL, ROOF_DOME, ROOF_TILE = '#ece7de', '#a7aeb3', '#b4705a'

def num(v):
    if v is None: return None
    try: return float(str(v).replace('m', '').replace(',', '.').split(';')[0].strip())
    except ValueError: return None

def closed(g): return len(g) >= 4 and g[0] == g[-1]

def stitch(segs):
    out, pending = [], [s for s in segs if s]
    while pending:
        ring = pending.pop(0); changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, s in enumerate(pending):
                if s[0] == ring[-1]: ring = ring + s[1:]
                elif s[-1] == ring[-1]: ring = ring + s[::-1][1:]
                else: continue
                pending.pop(i); changed = True; break
        if closed(ring): out.append(ring)
    return out

def polys_of(el):
    """[(outer, [holes])] for a way or multipolygon relation."""
    if el['type'] == 'way':
        g = [(p['lon'], p['lat']) for p in el.get('geometry', [])]
        return [(g, [])] if closed(g) else []
    segs = {'outer': [], 'inner': []}
    for m in el.get('members', []):
        if m.get('role') in segs and 'geometry' in m:
            segs[m['role']].append([(p['lon'], p['lat']) for p in m['geometry']])
    outers, inners = stitch(segs['outer']), stitch(segs['inner'])
    return [(o, [i for i in inners if inside(i[0], o)]) for o in outers]

def inside(pt, ring):
    x, y = pt; c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c

def centroid(ring):
    pts = ring[:-1]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))

def dist_m(a, b):
    k = math.cos(math.radians(a[1]))
    return math.hypot((a[0] - b[0]) * 111320 * k, (a[1] - b[1]) * 110540)

def heights(t):
    h = num(t.get('height')) or num(t.get('est_height'))
    lv = num(t.get('building:levels'))
    if h is None and lv is not None: h = lv * 3.2 + (num(t.get('roof:levels')) or 0) * 3.2
    mh = num(t.get('min_height'))
    if mh is None and num(t.get('building:min_level')) is not None: mh = num(t.get('building:min_level')) * 3.2
    h = h if h and h > 0.5 else 8.0
    mh = mh if mh and 0 <= mh < h else 0.0
    return h, mh

def squeeze(ring, c, fu, fv, ang):
    """Scale a ring about c by fu along direction ang (radians, math angle in local metres) and fv across it."""
    k = math.cos(math.radians(c[1])); ca, sa = math.cos(ang), math.sin(ang); out = []
    for x, y in ring:
        dx, dy = (x - c[0]) * k, (y - c[1])
        u, v = dx * ca + dy * sa, -dx * sa + dy * ca
        u, v = u * fu, v * fv
        out.append([round(c[0] + (u * ca - v * sa) / k, 7), round(c[1] + (u * sa + v * ca), 7)])
    return out

def area(ring):
    pts, _ = local(ring)
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:]))) / 2

def rnd(ring): return [[round(x, 7), round(y, 7)] for x, y in ring]

def main(src):
    feats = []
    for site, (pt, radius) in SITES.items():
        path = os.path.join(src, f'{site}.json')
        if not os.path.exists(path): print('skip', site, '(no data)'); continue
        blds, parts = [], []
        for el in json.load(open(path))['elements']:
            t = el.get('tags', {})
            for outer, holes in polys_of(el):
                c = centroid(outer)
                if dist_m(c, pt) > radius: continue
                item = {'ring': outer, 'holes': holes, 'c': c, 't': t, 'id': f"{el['type'][0]}{el['id']}"}
                if 'building:part' in t and t['building:part'] != 'no': parts.append(item)
                elif 'building' in t: blds.append(item)
        focus = next((b for b in blds if b['id'] == FOCUS.get(site)), None) or next((b for b in blds if inside(pt, b['ring'])), None)
        n0 = len(feats)
        # drop an outline only when its parts actually cover it (a few dome parts on a roof don't)
        has_parts = {b['id'] for b in blds
                     if (lambda cover: cover >= 0.5 * area(b['ring']) or (cover > 0 and not any(k in b['t'] for k in ('height', 'est_height', 'building:levels'))))(
                         sum(area(p['ring']) for p in parts if inside(p['c'], b['ring'])))}
        seen = set()
        for item, is_part in [(b, False) for b in blds] + [(p, True) for p in parts]:
            key = (item['id'], item['c'])
            if key in seen or (not is_part and item['id'] in has_parts): continue
            seen.add(key)
            t = item['t']; h, mh = heights(t)
            is_focus = focus is not None and (item is focus or (is_part and inside(item['c'], focus['ring'])))
            # old-city blocks mapped as one giant untagged footprint read as white slabs: leave them out
            if not is_focus and not any(k in t for k in ('height', 'building:levels', 'est_height')) and area(item['ring']) > 2000: continue
            f = site if is_focus else ''
            shape = t.get('roof:shape') or ('dome' if t.get('building:part') == 'dome' else 'flat')
            wall = t.get('building:colour') or t.get('colour') or WALL
            roof = t.get('roof:colour') or (ROOF_DOME if shape in ('dome', 'onion', 'round') else ROOF_TILE if shape in ('gabled', 'hipped', 'half-hipped', 'pyramidal', 'cone') and site == 'cordoba' else ROOF_DOME if shape in ('gabled', 'hipped') else wall)
            _, L1, L2, _ = min_rect_axis(item['ring'])
            short = max(1.0, min(L1, L2))
            rh = num(t.get('roof:height'))
            if shape in ('dome', 'onion', 'round'): rh = rh or short / 2
            elif shape in ('pyramidal', 'cone'): rh = rh or (short * 2.5 if short < 9 else short * 0.35)
            elif shape in ('gabled', 'hipped', 'half-hipped'): rh = rh or min(short * 0.3, 6)
            else: rh = 0
            rh = min(rh, h - mh) if rh else 0
            base = h - rh
            add = lambda ring, holes, top, bot, col: feats.append({'type': 'Feature', 'properties': {'f': f, 'h': round(top, 1), 'mh': round(bot, 1), 'c': col},
                                                                   'geometry': {'type': 'Polygon', 'coordinates': [ring] + holes}})
            if base > mh + 0.2 or rh < 0.5:
                add(rnd(item['ring']), [rnd(x) for x in item['holes']], base if rh >= 0.5 else h, mh, wall)
            if rh < 0.5: continue
            # roof slabs
            pts, cc = local(item['ring'])
            # ridge direction = long side of the min rectangle
            cand, A, B, _ = min_rect_axis(item['ring'])
            ang_long = math.radians(90 - (cand[0] if A >= B else cand[1]))
            tiers = {'dome': 10, 'onion': 10, 'round': 8, 'pyramidal': 7, 'cone': 7}.get(shape, 5)
            for k in range(tiers):
                z0, z1 = base + rh * k / tiers, base + rh * (k + 1) / tiers
                s = (k + 0.5) / tiers
                if shape in ('dome', 'round'): fu = fv = math.sqrt(max(0.0, 1 - s * s))
                elif shape == 'onion': fu = fv = max(0.05, math.sin(math.pi * (0.25 + 0.75 * s)) * (1.15 - 0.2 * s) * (1 - s ** 3))
                elif shape in ('pyramidal', 'cone'): fu = fv = 1 - s
                elif shape == 'gabled': fu, fv = 1.0, 1 - s
                else: fu, fv = 1 - s * (1 - (short / max(A, B, 1)) ) , 1 - s   # hipped: ends slope too
                add(squeeze(item['ring'], cc, fu, fv, ang_long), [], z1, z0, roof)
        nf = sum(1 for x in feats[n0:] if x['properties']['f'])
        print(f"{site}: {len(feats) - n0} shapes, {nf} in focus ({focus['t'].get('name') if focus else 'none'})")
    out = os.path.join(os.path.dirname(__file__), '..', 'data', 'buildings.js')
    with open(out, 'w') as fh:
        fh.write('// OSM buildings around the featured sites (scripts/build_buildings.py). Data © OpenStreetMap contributors, ODbL.\n')
        fh.write('window.BUILDINGS = ' + json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':'), ensure_ascii=False) + ';\n')
    print('wrote', out, os.path.getsize(out) // 1024, 'KB')

if __name__ == '__main__':
    main(sys.argv[1])

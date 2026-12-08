"""Building axis from an OSM footprint: orientation of the minimum-area bounding rectangle."""
import json, math, sys
KAABA = (39.82618, 21.42252)
def bearing(a, b):
    p1, p2, dl = math.radians(a[1]), math.radians(b[1]), math.radians(b[0] - a[0])
    return (math.degrees(math.atan2(math.sin(dl) * math.cos(p2), math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl))) + 360) % 360
def local(ring):
    lat0 = sum(p[1] for p in ring) / len(ring); lon0 = sum(p[0] for p in ring) / len(ring)
    k = math.cos(math.radians(lat0))
    return [((x - lon0) * 111320 * k, (y - lat0) * 110540) for x, y in ring], (lon0, lat0)
def hull(pts):
    pts = sorted(set(pts))
    if len(pts) < 3: return pts
    cr = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
def min_rect_axis(ring):
    """Compass bearing (0-180) of the rectangle side, plus the 4 facing candidates and side lengths."""
    pts, c = local(ring); h = hull(pts); best = None
    for i in range(len(h)):
        (x1, y1), (x2, y2) = h[i], h[(i + 1) % len(h)]
        t = math.atan2(y2 - y1, x2 - x1); ct, st = math.cos(t), math.sin(t)
        us = [x * ct + y * st for x, y in h]; vs = [-x * st + y * ct for x, y in h]
        a = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or a < best[0]: best = (a, t, max(us) - min(us), max(vs) - min(vs))
    _, t, L1, L2 = best
    b = (90 - math.degrees(t)) % 360   # compass bearing of side 1
    return [round((b + 90 * k) % 360, 1) for k in range(4)], round(L1), round(L2), c
if __name__ == '__main__':
    print(min_rect_axis(json.loads(sys.argv[1])))

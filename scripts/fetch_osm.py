"""Fetch raw OSM buildings + building parts around each featured site (input for build_buildings.py).

  python3 scripts/fetch_osm.py _temp/osm            # all sites
  python3 scripts/fetch_osm.py _temp/osm zayed      # one site

Tries several Overpass mirrors, with retries (the main one often returns 502/504). _temp/ is git-ignored.
"""
import json, os, sys, time, urllib.parse, urllib.request
SITES = {  # lat, lon, radius (m): keep in step with SITES in build_buildings.py
    'hagia': (41.008599, 28.979836, 500),
    'blue': (41.005409, 28.976813, 450),
    'cordoba': (37.878638, -4.779570, 500),
    'damascus': (33.511667, 36.306667, 450),
    'mecca': (21.42252, 39.82618, 650),
    'zayed': (24.412833, 54.474970, 500),
}
URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
        'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']

def query(lat, lon, r):
    return f"""[out:json][timeout:120];
(way[building](around:{r},{lat},{lon}); way["building:part"](around:{r},{lat},{lon});
 relation[building](around:{r},{lat},{lon}); relation["building:part"](around:{r},{lat},{lon}););
out geom;"""

def get(q):
    for _ in range(6):
        for url in URLS:
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'qibla-presentation-build/1.0'})
                return json.loads(urllib.request.urlopen(req, timeout=150).read())
            except Exception as e:
                print(url.split('/')[2], 'failed:', str(e)[:80], flush=True)
        time.sleep(10)

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for key in (sys.argv[2:] or SITES):
        d = get(query(*SITES[key]))
        if d:
            json.dump(d, open(os.path.join(out, f'{key}.json'), 'w'))
            print(key, 'OK', len(d['elements']), 'elements', flush=True)

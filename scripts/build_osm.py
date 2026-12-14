#!/usr/bin/env python3
"""Bangun tile data OSM statis untuk REJEKI dari ekstrak Geofabrik (.osm.pbf).

Hasil: data/osm/index.json + data/osm/<lat>_<lng>.json.gz (tile 1°×1°).
Setiap tile: {"e": [[id, lat, lon, {tag ringkas}], ...]} — format meniru elemen Overpass
sehingga app.js memproses data lokal dan data Overpass dengan kode yang sama.

Pemakaian: python3 scripts/build_osm.py out_dir region1.osm.pbf [region2.osm.pbf ...]
Butuh: pip install osmium
"""
import gzip, json, math, os, re, sys, time
import osmium

KEEP_TAGS = ('name', 'amenity', 'shop', 'tourism', 'man_made', 'industrial', 'landuse', 'building', 'harbour',
             'craft', 'military', 'product', 'produce', 'operator', 'phone', 'contact:phone', 'website',
             'stars', 'beds', 'rooms', 'cuisine', 'religion', 'description', '_ha', 'crop')
AMEN = {'marketplace', 'restaurant', 'cafe', 'fast_food', 'food_court', 'school', 'kindergarten', 'college',
        'university', 'hospital', 'clinic', 'doctors', 'ferry_terminal'}
SHOP = {'wholesale', 'supermarket', 'seafood', 'greengrocer', 'butcher', 'farm', 'agrarian', 'convenience',
        'general', 'kiosk', 'bakery', 'coffee', 'frozen_food', 'pastry', 'deli', 'dairy'}
TOUR = {'hotel', 'guest_house', 'motel', 'hostel', 'resort'}
PLACE = {'village', 'hamlet', 'suburb', 'neighbourhood', 'town', 'city'}
NAME_RE = re.compile(r'^(pasar|peken|pusat grosir|tpi |tempat pelelangan)|\b(pks|pabrik|mill|penggilingan|gudang|bulog|'
                     r'koperasi|kud|kopdes|cold storage|pelelangan|tapioka|crumb|pengepul|distributor|pelabuhan|'
                     r'dermaga|rph|rumah potong|sppg|makan bergizi|pemenuhan gizi|katering|catering|jasa boga|'
                     r'pesantren|ponpes|asrama|yonif|kodim|batalyon|brimob)\b|dapur (mbg|gizi|sehat)', re.I)


# Leksikon usaha tematik (toko telur, agen ayam, lapak ikan, kedai kopi, …). Jaga sinkron dengan js/tema.js (QUICK)
# dan scripts/build_overture.py (NAME_RX). Tempat bernama yang cocok disimpan walau tag-nya umum (shop=yes, dll.).
THEME_RE = re.compile(r'telur|telor|ayam|unggas|broiler|puyuh|karkas|\brpa\b|daging|\bsapi\b|kambing|domba|ternak|jagal|'
                      r'aqiqah|blantik|ikan|\blele\b|\bnila\b|patin|gurame|gurami|kolam|tambak|benih|bibit|pakan|pelet|poultry|'
                      r'pemancingan|sayur|cabai|\bcabe\b|bawang|hidropon|\bbuah|durian|pisang|jeruk|mangga|fruit|kopi|coffee|roast|'
                      r'beras|gabah|penggilingan|grosir|\bagen\b|distribut|supplier|pemasok|pengepul|\bbakul\b|sembako|frozen|'
                      r'martabak|\broti\b|bakery|\bkue\b|bakso|\bsate\b|\bsoto\b|geprek|penyet|lalapan|pecel|seafood|\bjus\b|'
                      r'juice|rujak|rumah makan|warung makan|peternak|\bfarm\b|kebun|\btani\b|pupuk|saprotan|japfa|charoen|'
                      r'kelompok tani|gapoktan|universitas|institut|politeknik|sekolah tinggi|akademi|\bkost?\b|asrama|rusunawa|'
                      r'perumahan|\bperum\b|griya|residence|regency|\bestate\b|afdeling|emplas|\bmess\b|base ?camp|'
                      r'tambang|mining|batu ?bara|\bcoal\b|nikel|bauksit|hauling|\bjetty\b|kawasan industri|'
                      r'\bkandang(ku|e|nya)?\b|clos(e|ed)? ?house|\bbebek\b|\bitik\b|\bpitik\b|entok|mentok|kalkun|wedus|\bkebo\b|kerbau|'
                      r'livestock|inti plasma|plasma (ayam|broiler|unggas)|goat|pancingan|\bempang\b|warkop|angkringan|bakmi|seblak|cilok|batagor|siomay|donat|bolu|rawon|'
                      r'gulai|\bgule\b|tongseng|\biga\b|\bpeken\b|toserba|nursery|pembibitan|pempek|'
                      r'rumah sakit|\brsu?d?\b|hospital|tahfidz|boarding school', re.I)


def classify(t):
    """Kembalikan 'full' (simpan tag), 'count' (hanya untuk hitungan), atau None."""
    name = t.get('name', '')
    if t.get('amenity') in AMEN or t.get('shop') in SHOP or t.get('tourism') in TOUR:
        return 'full'
    if t.get('man_made') == 'works' or 'industrial' in t or 'harbour' in t or t.get('craft') == 'caterer':
        return 'full'
    if t.get('landuse') == 'port':
        return 'full'
    if name and (t.get('landuse') in ('industrial', 'military') or t.get('building') in ('warehouse', 'industrial')):
        return 'full'
    if name and NAME_RE.search(name):
        return 'full'
    if name and THEME_RE.search(name) and not any(k in t for k in ('highway', 'railway', 'place', 'boundary', 'natural', 'waterway', 'route')):
        return 'full'
    if name and t.get('landuse') in ('aquaculture', 'animal_keeping', 'farmyard', 'residential', 'quarry'):
        return 'full'
    if t.get('amenity') == 'place_of_worship':
        return 'count'
    return None


class H(osmium.SimpleHandler):
    def __init__(self, tiles):
        super().__init__()
        self.tiles = tiles
        self.n = 0

    def add(self, oid, lat, lon, t, kind):
        if kind == 'count':
            tg = {'amenity': 'place_of_worship'}
        else:
            tg = {k: t[k][:120] for k in KEEP_TAGS if k in t}
        k = f"{math.floor(lat)}_{math.floor(lon)}"
        self.tiles.setdefault(k, []).append([oid, round(lat, 5), round(lon, 5), tg])
        self.n += 1

    def node(self, n):
        if not n.tags:
            return
        t = {tg.k: tg.v for tg in n.tags}
        if t.get('place') in PLACE:
            k = f"{math.floor(n.location.lat)}_{math.floor(n.location.lon)}"
            self.tiles.setdefault(k, []).append(['n%d' % n.id, round(n.location.lat, 5), round(n.location.lon, 5), {'place': t['place']}])
            return
        kind = classify(t)
        if kind and n.location.valid():
            self.add('n%d' % n.id, n.location.lat, n.location.lon, t, kind)

    def way(self, w):
        if not w.tags:
            return
        t = {tg.k: tg.v for tg in w.tags}
        if 'highway' in t or 'waterway' in t or 'natural' in t:
            return
        kind = classify(t)
        if not kind:
            return
        la = lo = 0.0; c = 0; pts = []
        for nd in w.nodes:
            if nd.location.valid():
                la += nd.location.lat; lo += nd.location.lon; c += 1; pts.append((nd.location.lon, nd.location.lat))
        if c:
            if len(pts) > 3 and pts[0] == pts[-1] and ('landuse' in t or 'amenity' in t):
                # luas poligon (ha) untuk perumahan, kawasan industri, tambang, kampus
                k = math.cos(math.radians(la / c)) * 111320; a2 = 0.0
                for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                    a2 += (x0 * k) * (y1 * 110574) - (x1 * k) * (y0 * 110574)
                t = dict(t); t['_ha'] = str(round(abs(a2) / 2 / 10000, 1))
            self.add('w%d' % w.id, la / c, lo / c, t, kind)


def read_poly(path, maxpts=400):
    """Baca file .poly Geofabrik -> daftar ring luar [[lon,lat],...] (lubang '!' diabaikan, disederhanakan)."""
    lines = [l.strip() for l in open(path) if l.strip()]
    rings, i = [], 1  # baris 0 = nama
    while i < len(lines) and lines[i] != 'END':
        hole = lines[i].startswith('!'); i += 1; pts = []
        while i < len(lines) and lines[i] != 'END':
            x, y = lines[i].split()[:2]; pts.append((float(x), float(y))); i += 1
        i += 1
        if not hole and pts:
            step = max(1, len(pts) // maxpts)
            rings.append([[round(x, 3), round(y, 3)] for x, y in pts[::step]])
    return rings


def main():
    out = sys.argv[1]; pbfs = sys.argv[2:]
    polys = []
    os.makedirs(out, exist_ok=True)
    tiles = {}; cover = []
    for p in pbfs:
        t0 = time.time()
        h = H(tiles)
        h.apply_file(p, locations=True, idx='flex_mem')
        # cakupan = bbox header file (Geofabrik menulis bbox ekstrak)
        try:
            b = osmium.io.Reader(p, osmium.osm.osm_entity_bits.NOTHING).header().box()
            cover.append([round(b.bottom_left.lon, 3), round(b.bottom_left.lat, 3), round(b.top_right.lon, 3), round(b.top_right.lat, 3)])
        except Exception as e:
            print('bbox tidak terbaca:', e)
        pp = re.sub(r'(-latest)?\.osm\.pbf$', '', p) + '.poly'
        if os.path.exists(pp):
            polys += read_poly(pp)
        print(f"{p}: {h.n} objek, {time.time() - t0:.0f} s", flush=True)
    for f in os.listdir(out):
        if f.endswith('.json.gz'):
            os.remove(os.path.join(out, f))
    counts = {}
    for k, arr in tiles.items():
        with gzip.open(os.path.join(out, k + '.json.gz'), 'wt', encoding='utf-8', compresslevel=9) as f:
            json.dump({'e': arr}, f, ensure_ascii=False, separators=(',', ':'))
        counts[k] = len(arr)
    idx = {'built': time.strftime('%Y-%m-%d'), 'src': 'OpenStreetMap via Geofabrik (ODbL)', 'cover': cover, 'poly': polys, 'tiles': counts}
    with open(os.path.join(out, 'index.json'), 'w') as f:
        json.dump(idx, f, separators=(',', ':'))
    print('tile:', len(counts), 'total objek:', sum(counts.values()))


if __name__ == '__main__':
    main()

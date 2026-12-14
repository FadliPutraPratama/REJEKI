#!/usr/bin/env python3
"""Bangun tile data Overture Maps Places untuk REJEKI (Jawa & Kalimantan).

Overture Places (gabungan data Meta, Microsoft, dll., lisensi CDLA-Permissive-2.0 / ODbL) jauh lebih
lengkap daripada OSM untuk toko kecil: toko telur, agen ayam potong, lapak ikan, grosir sayur, kedai kopi.
Skrip ini hanya menyimpan tempat yang relevan untuk REJEKI: nama cocok dengan leksikon komoditas/peran
dagang, atau kategori Overture termasuk daftar putih (toko pangan, grosir, peternakan, restoran tematik).

Hasil: <out>/index.json + <out>/<lat4>_<lng4>.json.gz (tile 0,25°; kunci = floor(koord*4)).
Tiap tile: {"e": [[lat, lon, nama, idx_kategori, telepon, keyakinan_0_100], ...]}

Pemakaian: python3 scripts/build_overture.py data/ovt [RILIS]
Butuh: pip install duckdb   (membaca langsung dari S3 publik Overture, tanpa kredensial)
"""
import gzip, json, math, os, re, sys, time, urllib.request
import duckdb

# Kotak wilayah (sama dengan cakupan ekstrak Geofabrik java & kalimantan)
BOXES = {
    'jawa': (105.0, -8.95, 116.6, -5.0),
    'kalimantan': (108.5, -4.3, 119.3, 4.6),
}

# Leksikon nama (dibaca huruf kecil). Klasifikasi rinci dilakukan di peramban (js/tema.js);
# di sini cukup saringan lebar agar ukuran data tetap wajar. Jaga sinkron dengan SHOP_MODELS di js/tema.js.
NAME_RX = (r'telur|telor|ayam|unggas|broiler|petelur|puyuh|bebek|itik|karkas|\brpa\b|\brphu\b|potong (ayam|hewan|unggas)|'
           r'daging|\bsapi\b|kambing|domba|kerbau|ternak|jagal|\brph\b|aqiqah|akikah|qurban|kurban|blantik|'
           r'ikan|\blele\b|\bnila\b|patin|gurame|gurami|bawal|belut|udang|kolam|tambak|keramba|benih|bibit|pakan|pelet|'
           r'poultry|\bfeed|pemancingan|pancing|sayur|cabai|\bcabe\b|bawang|tomat|kentang|wortel|hidropon|hydropon|'
           r'\bbuah|durian|pisang|jeruk|mangga|semangka|melon|alpukat|salak|nanas|fruit|kopi|coffee|roast|sangrai|'
           r'beras|gabah|\bpadi\b|penggilingan|\brmu\b|bulog|grosir|\bagen\b|distribut|supplier|pemasok|pengepul|\bbakul\b|'
           r'bandar (sayur|ikan|buah|cabai|beras|ayam)|sembako|kelontong|frozen|cold storage|martabak|\broti\b|bakery|\bkue\b|'
           r'bakso|\bbaso\b|\bsate\b|\bsoto\b|geprek|penyet|lalapan|pecel|seafood|katering|catering|\bjus\b|juice|rujak|'
           r'warung makan|rumah makan|warteg|peternak|\bfarm\b|kebun|\btani\b|pertanian|pupuk|saprotan|koperasi|\bkud\b|'
           r'japfa|charoen|pokphand|malindo|wonokoyo|ciomas|sierad|\bpasar\b|sppg|dapur (mbg|gizi|sehat)|makan bergizi|'
           # demografi: kampus, kos, perumahan, lokasi perusahaan kebun/tambang/industri (kantong konsumen)
           r'universitas|institut|politeknik|sekolah tinggi|\bstie\b|\bstikes\b|\bstmik\b|akademi|\bkost?\b|kos-?kosan|asrama|rusunawa|'
           r'perumahan|\bperum\b|griya|residence|regency|\bcluster\b|townhouse|kompleks|komplek|\bestate\b|afdeling|\bafd\b|emplas|'
           r'\bmess\b|base ?camp|basecamp|\bcamp\b|plantation|perkebunan|tambang|mining|\bcoal\b|batu ?bara|nikel|bauksit|smelter|hauling|'
           r'\bjetty\b|kawasan industri|industrial (estate|park)|pabrik|\bpks\b|palm oil|'
           # produsen/pesaing: kandang & closed house tanpa kata "ayam" (mis. "Kandang Close House H. Darto"), ternak lokal
           r'\bkandang(ku|e|nya)?\b|clos(e|ed)? ?house|\bpitik\b|\bentok\b|entog|mentok|menthok|kalkun|\bkebo\b|wedus|wedhus|'
           r'livestock|peternakan|inti plasma|plasma (ayam|broiler|unggas)|goat|pancingan|\bempang\b|'
           # konsumen besar institusi (pesantren, RS, militer, hotel) — diklasifikasi di js/app.js (routeOther)
           r'pesantren|ponpes|boarding school|tahfidz|rumah sakit|\brsu?d?\b|\brsia\b|\brskia\b|hospital|yonif|kodim|koramil|'
           r'batalyon|brimob|lanud|lanal|\bhotel\b|resort|penginapan|losmen|\binn\b|motel|cottage|guest ?house|'
           # pengguna akhir kuliner tematik (pemakai telur, ayam, daging, ikan, kopi)
           r'warkop|angkringan|bakmi|seblak|cilok|batagor|siomay|gorengan|lumpia|donat|donut|bolu|brownies|pastry|bakeri|\bcake|'
           r'rawon|tongseng|\bgule\b|gulai|\biga\b|konro|\bcoto\b|rendang|nasi padang|masakan padang|minang|steak|\bbubur\b|nasi kuning|nasi uduk|kantin|'
           r'pujasera|food ?court|lesehan|kedai kopi|ingkung|\bbebek\b|pempek|empek|'
           # pedagang & pemasok
           r'stockist|nursery|pembibitan|\bpeken\b|toserba|swalayan')

# Kategori Overture (taxonomy.primary) yang disimpan walau namanya tidak cocok leksikon
CAT_WL = ['grocery_store', 'organic_grocery_store', 'food_and_beverage_store', 'specialty_foods_store', 'produce_store',
          'fishmonger', 'butcher_shop', 'meat_wholesaler', 'wholesale_grocer', 'food_beverage_distributor', 'wholesaler',
          'restaurant_wholesale', 'hotel_supply_service', 'farm', 'urban_farm', 'poultry_farm', 'fish_farm',
          'fish_farm_hatchery', 'agriculture', 'agricultural_service', 'agricultural_cooperative', 'farmers_market',
          'night_market', 'market', 'public_market', 'bakery', 'chicken_restaurant', 'seafood_restaurant',
          'coffee_roastery', 'coffee_shop', 'livestock_breeder', 'livestock_feed_and_supply_store', 'feed_store',
          'farm_equipment_and_supply', 'farming_equipment_store', 'catering_service', 'caterer',
          'college_university', 'b2b_mining', 'dormitory', 'industrial_estate',
          # tambahan Des 2026: peternakan, pedagang & pemasok spesifik, konsumen institusi
          'dairy_farm', 'livestock_dealer', 'produce_wholesaler', 'seafood_market', 'rice_store', 'frozen_foods_store',
          'nursery_and_gardening_store', 'agricultural_seed_store', 'hydroponic_gardening_store',
          'b2b_food_products', 'food_service', 'military_site', 'military_base', 'food_court', 'cafeteria',
          'resort']

STAC = 'https://stac.overturemaps.org/catalog.json'


def latest_release():
    try:
        j = json.load(urllib.request.urlopen(STAC, timeout=30))
        rel = j.get('latest') or ''
        if not rel:
            ids = sorted(l['href'].split('/')[1] for l in j.get('links', []) if l.get('rel') == 'child' and re.match(r'\./\d{4}-\d{2}-\d{2}', l.get('href', '')))
            rel = ids[-1] if ids else ''
        if rel:
            return rel
    except Exception as e:
        print('STAC tidak terbaca:', e)
    return '2026-11-18.0'


def main():
    out = sys.argv[1]
    rel = sys.argv[2] if len(sys.argv) > 2 else latest_release()
    print('Rilis Overture:', rel, flush=True)
    os.makedirs(out, exist_ok=True)
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; SET threads=4;")
    src = f"s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*"
    wl = ','.join("'%s'" % c for c in CAT_WL)
    cats, cidx, tiles = [], {}, {}
    total = 0
    for nm, (x0, y0, x1, y1) in BOXES.items():
        t0 = time.time()
        q = f"""
          SELECT bbox.ymin AS lat, bbox.xmin AS lon, names.primary AS name, taxonomy.primary AS cat,
                 phones[1] AS phone, confidence AS conf
          FROM read_parquet('{src}', hive_partitioning=1)
          WHERE bbox.xmin BETWEEN {x0} AND {x1} AND bbox.ymin BETWEEN {y0} AND {y1}
            AND confidence >= 0.3
            AND coalesce(operating_status, 'open') <> 'permanently_closed'
            AND names.primary IS NOT NULL
            AND coalesce(addresses[1].country, 'ID') = 'ID'
            AND (regexp_matches(lower(names.primary), '{NAME_RX}') OR taxonomy.primary IN ({wl}))
        """
        rows = con.execute(q).fetchall()
        for lat, lon, name, cat, phone, conf in rows:
            cat = cat or ''
            if cat not in cidx:
                cidx[cat] = len(cats); cats.append(cat)
            k = f"{math.floor(lat * 4)}_{math.floor(lon * 4)}"
            rec = [round(lat, 5), round(lon, 5), name[:90], cidx[cat]]
            ph = re.sub(r'[^\d+]', '', phone or '')
            if ph or conf is not None:
                rec += [ph, int(round((conf or 0) * 100))]
            tiles.setdefault(k, []).append(rec)
        total += len(rows)
        print(f"{nm}: {len(rows)} tempat, {time.time() - t0:.0f} s", flush=True)
    for f in os.listdir(out):
        if f.endswith('.json.gz'):
            os.remove(os.path.join(out, f))
    counts = {}
    for k, arr in tiles.items():
        with gzip.open(os.path.join(out, k + '.json.gz'), 'wt', encoding='utf-8', compresslevel=9) as f:
            json.dump({'e': arr}, f, ensure_ascii=False, separators=(',', ':'))
        counts[k] = len(arr)
    idx = {'built': time.strftime('%Y-%m-%d'), 'release': rel, 'res': 0.25,
           'src': 'Overture Maps Foundation, Places (CDLA-Permissive-2.0 / ODbL)',
           'boxes': BOXES, 'cats': cats, 'tiles': counts}
    with open(os.path.join(out, 'index.json'), 'w') as f:
        json.dump(idx, f, separators=(',', ':'))
    print('tile:', len(counts), 'total tempat:', total)


if __name__ == '__main__':
    main()

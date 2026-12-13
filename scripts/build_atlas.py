#!/usr/bin/env python3
"""Bangun ATLAS LAHAN & IKLIM REJEKI: grid 1 km (sejajar grid penduduk data/pop) untuk Jawa & Kalimantan.

Tiap sel menyimpan potensi alam yang dipakai analisis kesesuaian komoditas:
  int16 : elev (m), tmean (°C×10), precip (mm/tahun), soc (dg/kg, karbon organik tanah 0–5 cm)
  uint8 : slope (°), tutupan lahan % (pohon, semak, rumput, tanaman/sawah, terbangun, terbuka, air, lahan basah,
          mangrove), bulan kering (<100 mm), bulan basah (>200 mm), pH×10 (15–30 cm), liat %, pasir %,
          jarak ke air (km), jarak ke permukiman (km), sawit industri %, sawit rakyat %, tambang %

Sumber (semua terbuka; + Meta Relative Wealth Index untuk daya beli relatif):
  - Copernicus DEM GLO-90 (ESA/Airbus, AWS Open Data)          → elevasi & kemiringan
  - ESA WorldCover 10 m 2021 v200 (AWS Open Data)              → tutupan lahan, air, permukiman
  - CHELSA V2.1 klimatologi 1981–2010 (WSL)                     → suhu rata-rata, curah hujan tahunan & bulanan
  - ISRIC SoilGrids 2.0 agregat 1 km                            → pH, liat, pasir, karbon organik
  - Descals et al. 2024, Global oil palm extent 2021 (Zenodo)   → sawit industri & rakyat
  - Maus et al. 2022, Global mining polygons v2 (PANGAEA)        → area tambang

Hasil: data/atlas/index.json + data/atlas/<ti>_<tj>.bin.gz (tile 120×120 sel, kunci sama dengan data/pop).
Pemakaian: python3 scripts/build_atlas.py data/atlas [cache_dir]
Butuh: pip install rasterio numpy scipy pyogrio requests
"""
import gzip, json, math, os, sys, time, zipfile, concurrent.futures as cf
import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from scipy import ndimage
import requests

OUT = sys.argv[1]
CACHE = sys.argv[2] if len(sys.argv) > 2 else '/tmp/atlas_cache'
POP = json.load(open(os.path.join(os.path.dirname(os.path.abspath(OUT)), 'pop', 'index.json')))
LON0, LAT0, RES, T = POP['lon0'], POP['lat0'], POP['res'], POP['tile']
BOXES = {'jawa': (105.0, -8.95, 116.6, -5.0), 'kalimantan': (108.5, -4.3, 119.3, 4.6)}
W_, S_, E_, N_ = 105.0, -8.95, 119.3, 4.6
if os.environ.get('ATLAS_TEST'):  # mis. ATLAS_TEST=112.5,-3,113.5,-2 untuk uji cepat
    W_, S_, E_, N_ = map(float, os.environ['ATLAS_TEST'].split(',')); BOXES = {'uji': (W_, S_, E_, N_)}
# Grid wilayah (sejajar grid penduduk)
C0 = int(math.floor((W_ - LON0) / RES)); C1 = int(math.ceil((E_ - LON0) / RES))
R0 = int(math.floor((LAT0 - N_) / RES)); R1 = int(math.ceil((LAT0 - S_) / RES))
C0 -= C0 % T; R0 -= R0 % T; C1 += (-C1) % T; R1 += (-R1) % T
NR, NC = R1 - R0, C1 - C0
TR = from_origin(LON0 + C0 * RES, LAT0 - R0 * RES, RES, RES)
print(f'grid {NR}x{NC} sel, asal r{R0} c{C0}', flush=True)
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
SES = requests.Session()


def fetch(url, name=None):
    p = os.path.join(CACHE, name or url.split('/')[-1].split('?')[0])
    if os.path.exists(p) and os.path.getsize(p) > 0:
        return p
    for k in range(4):
        try:
            r = SES.get(url, stream=True, timeout=120)
            if r.status_code == 404:
                return None
            r.raise_for_status()
            with open(p + '.part', 'wb') as f:
                for ch in r.iter_content(1 << 20):
                    f.write(ch)
            os.replace(p + '.part', p)
            return p
        except Exception as e:
            print('  ulang', url, e, flush=True); time.sleep(3 * (k + 1))
    return None


def warp_into(dst, src_arr, src_tr, src_crs='EPSG:4326', rs=Resampling.average, nodata=np.nan):
    tmp = np.full(dst.shape, np.nan, np.float32)
    reproject(src_arr.astype(np.float32), tmp, src_transform=src_tr, src_crs=src_crs, dst_transform=TR, dst_crs='EPSG:4326',
              resampling=rs, src_nodata=nodata, dst_nodata=np.nan)
    m = ~np.isnan(tmp); dst[m] = tmp[m]


def read_global(url, rs=Resampling.average, scale=1.0, offset=0.0, nod=None):
    out = np.full((NR, NC), np.nan, np.float32)
    with rasterio.open('/vsicurl/' + url) as s:
        if s.crs and s.crs.to_epsg() == 4326 and abs(s.res[0] - RES) < 1e-6:
            # grid sama (30″): baca satu jendela besar (jauh lebih cepat daripada warp)
            win = rasterio.windows.from_bounds(TR.c, TR.f - NR * RES, TR.c + NC * RES, TR.f, s.transform)
            a = s.read(1, window=win, out_shape=(NR, NC), boundless=True, fill_value=nod if nod is not None else 0).astype(np.float32)
            if nod is not None:
                a[a == nod] = np.nan
            return a * scale + offset
        reproject(rasterio.band(s, 1), out, dst_transform=TR, dst_crs='EPSG:4326', resampling=rs,
                  src_nodata=nod if nod is not None else s.nodata, dst_nodata=np.nan)
    return out * scale + offset


def inbox(lon, lat, pad=0.0):
    return any(x0 - pad <= lon <= x1 + pad and y0 - pad <= lat <= y1 + pad for x0, y0, x1, y1 in BOXES.values())


t0 = time.time()
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR'); os.environ.setdefault('VSI_CACHE', 'TRUE')
os.environ.setdefault('VSI_CACHE_SIZE', '200000000'); os.environ.setdefault('CPL_VSIL_CURL_CHUNK_SIZE', '1048576')
os.environ.setdefault('GDAL_HTTP_MULTIRANGE', 'YES'); os.environ.setdefault('GDAL_HTTP_MERGE_CONSECUTIVE_RANGES', 'YES')
GRID_KEY = f'{R0}_{C0}_{NR}_{NC}'
CLIM = os.path.join(CACHE, f'iklim_tanah_{GRID_KEY}.npz')
# ---------- 1. iklim (CHELSA) ----------
if os.path.exists(CLIM):
    z = np.load(CLIM); tmean, precip, dry, wet, ph, clay, sand, soc = (z[k] for k in ['tmean', 'precip', 'dry', 'wet', 'ph', 'clay', 'sand', 'soc'])
    print('iklim & tanah dari cache', flush=True)
else:
  CH = 'https://os.zhdk.cloud.switch.ch/chelsav2/GLOBAL/climatologies/1981-2010/'
  tmean = read_global(CH + 'bio/CHELSA_bio1_1981-2010_V.2.1.tif', scale=.1, offset=-273.15, nod=0)
  precip = read_global(CH + 'bio/CHELSA_bio12_1981-2010_V.2.1.tif', scale=.1, nod=65535)
  dry = np.zeros((NR, NC), np.uint8); wet = np.zeros((NR, NC), np.uint8)
  for m in range(1, 13):
      pr = read_global(CH + f'pr/CHELSA_pr_{m:02d}_1981-2010_V.2.1.tif', scale=.1, nod=65535)
      dry += (pr < 100).astype(np.uint8); wet += (pr > 200).astype(np.uint8)
  print(f'iklim selesai {time.time() - t0:.0f} s', flush=True)
  # ---------- 2. tanah (SoilGrids 1 km, proyeksi Homolosine) ----------
  SG = 'https://files.isric.org/soilgrids/latest/data_aggregated/1000m/'
  ph = read_global(SG + 'phh2o/phh2o_15-30cm_mean_1000.tif', rs=Resampling.bilinear) / 10.0
  clay = read_global(SG + 'clay/clay_15-30cm_mean_1000.tif', rs=Resampling.bilinear) / 10.0
  sand = read_global(SG + 'sand/sand_15-30cm_mean_1000.tif', rs=Resampling.bilinear) / 10.0
  soc = read_global(SG + 'soc/soc_0-5cm_mean_1000.tif', rs=Resampling.bilinear)
  print(f'tanah selesai {time.time() - t0:.0f} s', flush=True)
  np.savez_compressed(CLIM, tmean=tmean, precip=precip, dry=dry, wet=wet, ph=ph, clay=clay, sand=sand, soc=soc)

# ---------- 3. elevasi & kemiringan (Copernicus DEM 90 m, petak 1°) ----------
elev = np.full((NR, NC), np.nan, np.float32); slope = np.full((NR, NC), np.nan, np.float32)
dem_tiles = [(la, lo) for la in range(-10, 5) for lo in range(105, 120) if inbox(lo + .5, la + .5, .6)]


def dem_url(la, lo):
    ns = 'N' if la >= 0 else 'S'; n = f'Copernicus_DSM_COG_30_{ns}{abs(la):02d}_00_E{lo:03d}_00_DEM'
    return f'https://copernicus-dem-90m.s3.amazonaws.com/{n}/{n}.tif'


with cf.ThreadPoolExecutor(6) as ex:
    paths = list(ex.map(lambda t: fetch(dem_url(*t)), dem_tiles))
for (la, lo), p in zip(dem_tiles, paths):
    if not p:
        continue
    with rasterio.open(p) as s:
        z = s.read(1).astype(np.float32); tr = s.transform
        z[z <= -1000] = np.nan
        latc = la + .5; dx = abs(tr.a) * 111320 * math.cos(math.radians(latc)); dy = abs(tr.e) * 110574
        gy, gx = np.gradient(np.nan_to_num(z, nan=0.0), dy, dx)
        sl = np.degrees(np.arctan(np.hypot(gx, gy))).astype(np.float32); sl[np.isnan(z)] = np.nan
        z[z < 0] = 0  # laut/garis pantai
        warp_into(elev, z, tr); warp_into(slope, sl, tr)
print(f'DEM selesai ({sum(1 for p in paths if p)} petak) {time.time() - t0:.0f} s', flush=True)

# ---------- 4. tutupan lahan (ESA WorldCover 10 m, petak 3°) ----------
CLS = [10, 20, 30, 40, 50, 60, 80, 90, 95]  # pohon, semak, rumput, tanaman, terbangun, terbuka, air, lahan basah, mangrove
lc = np.full((len(CLS), NR, NC), np.nan, np.float32)
wc_tiles = [(la, lo) for la in range(-12, 6, 3) for lo in range(105, 120, 3) if inbox(lo + 1.5, la + 1.5, 2)]


def wc_url(la, lo):
    ns = 'N' if la >= 0 else 'S'
    return f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{ns}{abs(la):02d}E{lo:03d}_Map.tif'


DEC = 5  # baca tiap 5 piksel (50 m) → 20×20 sampel per sel 1 km (grid WorldCover 1/12000° sejajar grid 1/120°)
K = int(round(RES / (DEC / 12000)))
with cf.ThreadPoolExecutor(4) as ex:
    wpaths = list(ex.map(lambda t: fetch(wc_url(*t)), wc_tiles))
for (la, lo), p in zip(wc_tiles, wpaths):
    if not p:
        continue
    with rasterio.open(p) as s:
        for dla in range(3):
            for dlo in range(3):
                x0, y0 = lo + dlo, la + dla
                if not inbox(x0 + .5, y0 + .5, .6):
                    continue
                # jendela sejajar grid wilayah: kolom/baris sel 1 km yang jatuh di petak 1° ini
                c_a = int(round((x0 - LON0) / RES)) - C0; r_a = int(round((LAT0 - (y0 + 1)) / RES)) - R0
                n = int(round(1 / RES))
                if r_a < 0 or c_a < 0 or r_a + n > NR or c_a + n > NC:
                    rr0, cc0 = max(0, r_a), max(0, c_a); rr1, cc1 = min(NR, r_a + n), min(NC, c_a + n)
                else:
                    rr0, cc0, rr1, cc1 = r_a, c_a, r_a + n, c_a + n
                if rr1 <= rr0 or cc1 <= cc0:
                    continue
                win = rasterio.windows.from_bounds(x0, y0, x0 + 1, y0 + 1, s.transform)
                a = s.read(1, window=win, out_shape=(n * K, n * K), resampling=Resampling.nearest)
                if not a.any():
                    continue
                valid = (a != 0).reshape(n, K, n, K).mean(axis=(1, 3))
                for i, c in enumerate(CLS):
                    fr = (a == c).reshape(n, K, n, K).mean(axis=(1, 3))
                    fr = np.where(valid > 0, fr / np.maximum(valid, 1e-6), np.nan).astype(np.float32)
                    lc[i, rr0:rr1, cc0:cc1] = fr[rr0 - r_a:rr1 - r_a, cc0 - c_a:cc1 - c_a]
    print(f'  WorldCover {la},{lo} {time.time() - t0:.0f} s', flush=True)
print(f'WorldCover selesai {time.time() - t0:.0f} s', flush=True)

# ---------- 5. sawit (Descals 2024: 1 industri, 2 rakyat) ----------
opi = np.zeros((NR, NC), np.float32); ops = np.zeros((NR, NC), np.float32)
opzip = fetch('https://zenodo.org/records/13379129/files/GlobalOilPalm_OP-extent.zip?download=1', 'GlobalOilPalm_OP-extent.zip')
if opzip:
    opdir = os.path.join(CACHE, 'oilpalm'); os.makedirs(opdir, exist_ok=True)
    z = zipfile.ZipFile(opzip)
    for nm in z.namelist():
        if not nm.endswith('.tif'):
            continue
        fp = os.path.join(opdir, nm)
        if not os.path.exists(fp):
            z.extract(nm, opdir)
        with rasterio.open(fp) as s:
            l, b, r, t = s.bounds
            if not (r > W_ and l < E_ and t > S_ and b < N_):
                os.remove(fp); continue
            a = s.read(1, out_shape=(s.height // DEC, s.width // DEC), resampling=Resampling.nearest)
            trw = s.transform * rasterio.Affine.scale(s.width / a.shape[1], s.height / a.shape[0])
            for val, dst in ((1, opi), (2, ops)):
                tmp = np.full((NR, NC), np.nan, np.float32)
                reproject((a == val).astype(np.float32), tmp, src_transform=trw, src_crs=s.crs, dst_transform=TR, dst_crs='EPSG:4326',
                          resampling=Resampling.average, dst_nodata=np.nan)
                k = ~np.isnan(tmp); dst[k] = np.maximum(dst[k], tmp[k])
print(f'sawit selesai {time.time() - t0:.0f} s', flush=True)

# ---------- 6. tambang (Maus et al. 2022 v2) ----------
mine = np.zeros((NR, NC), np.float32)
gp = fetch('https://download.pangaea.de/dataset/942325/files/global_mining_polygons_v2.gpkg', 'global_mining_polygons_v2.gpkg')
if gp:
    import pyogrio
    from rasterio.features import rasterize
    df = pyogrio.read_dataframe(gp, bbox=(W_, S_, E_, N_))
    if df is not None and len(df):
        F = 10  # rasterisasi 10× lebih halus lalu dirata-rata
        for r in range(0, NR, T):
            for c in range(0, NC, T):
                trc = from_origin(LON0 + (C0 + c) * RES, LAT0 - (R0 + r) * RES, RES / F, RES / F)
                x0, y1 = trc.c, trc.f; x1, y0 = x0 + T * RES, y1 - T * RES
                sub = df.cx[x0:x1, y0:y1]
                if not len(sub):
                    continue
                ras = rasterize(((g, 1) for g in sub.geometry), out_shape=(T * F, T * F), transform=trc, dtype='uint8')
                mine[r:r + T, c:c + T] = ras.reshape(T, F, T, F).mean(axis=(1, 3))
print(f'tambang selesai {time.time() - t0:.0f} s', flush=True)

# ---------- 6b. indeks kekayaan relatif (Meta/Data for Good RWI, ±2,4 km) ----------
rwi = np.full((NR, NC), np.nan, np.float32)
rp = fetch('https://data.humdata.org/dataset/76f2a2ea-ba50-40f5-b79c-db95d668b843/resource/b7238173-c1cf-4db1-bbe9-b6bd01420c7d/download/idn_relative_wealth_index.csv', 'idn_relative_wealth_index.csv')
if rp:
    import csv
    pts = np.full((NR, NC), np.nan, np.float32)
    for row in csv.DictReader(open(rp)):
        r_ = int((LAT0 - float(row['latitude'])) / RES) - R0; c_ = int((float(row['longitude']) - LON0) / RES) - C0
        if 0 <= r_ < NR and 0 <= c_ < NC:
            pts[r_, c_] = float(row['rwi'])
    dd, (ii, jj) = ndimage.distance_transform_edt(np.isnan(pts), return_indices=True)
    rwi = np.where(dd <= 2.5, pts[ii, jj], np.nan).astype(np.float32)
print(f'RWI selesai {time.time() - t0:.0f} s', flush=True)

# ---------- 7. turunan: jarak ke air & permukiman ----------
land = ~np.isnan(elev) | ~np.isnan(lc[0])
km = RES * 111.0
waterf = np.nan_to_num(lc[6])
sea = (waterf >= .5) & (np.isnan(elev) | (np.nan_to_num(elev) <= 1))
sea = ndimage.binary_opening(sea, iterations=1) | (np.isnan(elev) & np.isnan(lc[0]))
inland = (waterf >= .05) & ~sea
dist_water = ndimage.distance_transform_edt(~inland) * km
dist_coast = ndimage.distance_transform_edt(~sea) * km
built = np.nan_to_num(lc[4]) >= .25
dist_town = ndimage.distance_transform_edt(~built) * km

# ---------- 8. tulis tile ----------
def u8(a, mul=1.0, lo=0, hi=254):
    return np.where(np.isnan(a), 255, np.clip(np.round(a * mul), lo, hi)).astype(np.uint8)


def i16(a, mul=1.0):
    return np.where(np.isnan(a), -32768, np.clip(np.round(a * mul), -32767, 32767)).astype(np.int16)


I16 = [('elev', i16(elev)), ('tmean', i16(tmean, 10)), ('precip', i16(precip)), ('soc', i16(soc))]
U8 = [('slope', u8(slope))] + [(n, u8(lc[i], 100)) for i, n in enumerate(['tree', 'shrub', 'grass', 'crop', 'built', 'bare', 'water', 'wetland', 'mangrove'])] + \
     [('dry', u8(dry.astype(np.float32))), ('wet', u8(wet.astype(np.float32))), ('ph', u8(ph, 10)), ('clay', u8(clay)), ('sand', u8(sand)),
      ('dwater', u8(dist_water)), ('dcoast', u8(dist_coast)), ('dtown', u8(dist_town)), ('oilpalm_ind', u8(opi, 100)), ('oilpalm_sh', u8(ops, 100)), ('mine', u8(mine, 100)),
      ('rwi', np.where(np.isnan(rwi), 255, np.clip(np.round(rwi * 50) + 128, 0, 254)).astype(np.uint8))]
for f in os.listdir(OUT):
    if f.endswith('.bin.gz'):
        os.remove(os.path.join(OUT, f))
tiles = {}
for r in range(0, NR, T):
    for c in range(0, NC, T):
        ti, tj = (R0 + r) // T, (C0 + c) // T
        lnd = land[r:r + T, c:c + T]
        lat_c = LAT0 - (R0 + r + T / 2) * RES; lon_c = LON0 + (C0 + c + T / 2) * RES
        if lnd.sum() < 5 or not inbox(lon_c, lat_c, .6):
            continue
        buf = b''.join(a[r:r + T, c:c + T].astype('<i2').tobytes() for _, a in I16) + b''.join(a[r:r + T, c:c + T].tobytes() for _, a in U8)
        with gzip.open(os.path.join(OUT, f'{ti}_{tj}.bin.gz'), 'wb', compresslevel=9) as f:
            f.write(buf)
        tiles[f'{ti}_{tj}'] = int(lnd.sum())
idx = {'built': time.strftime('%Y-%m-%d'), 'lon0': LON0, 'lat0': LAT0, 'res': RES, 'tile': T,
       'i16': [n for n, _ in I16], 'u8': [n for n, _ in U8], 'nodata': {'i16': -32768, 'u8': 255},
       'scale': {'tmean': .1, 'ph': .1, 'tree': .01, 'shrub': .01, 'grass': .01, 'crop': .01, 'built': .01, 'bare': .01, 'water': .01,
                 'wetland': .01, 'mangrove': .01, 'oilpalm_ind': .01, 'oilpalm_sh': .01, 'mine': .01, 'rwi': .02},
       'offset': {'rwi': -128},
       'src': ['Copernicus DEM GLO-90', 'ESA WorldCover 2021 v200', 'CHELSA V2.1 1981–2010', 'ISRIC SoilGrids 2.0 (1 km)',
               'Descals et al. 2024 Global oil palm extent 2021', 'Maus et al. 2022 Global mining polygons v2',
               'Meta Data for Good Relative Wealth Index (HDX)'],
       'tiles': tiles}
json.dump(idx, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
print(f'selesai: {len(tiles)} tile, {time.time() - t0:.0f} s')

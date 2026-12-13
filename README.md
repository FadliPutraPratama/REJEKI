# REJEKI

**Radar peluang pasar** untuk mengobservasi tiga sisi pasar di sekitar titik mana pun di Indonesia (fokus Jawa dan Kalimantan: Ketapang, Kotawaringin Barat, Kotawaringin Timur):

1. **Pasar fisik**: pasar tradisional, pasar induk, grosir, pedagang, dan komoditas yang diperdagangkan.
2. **Offtaker**: pabrik, pengolah, gudang, TPI, RPH, koperasi, pelabuhan (pembeli volume besar) serta kebun, peternakan, dan saprotan (mitra pemasok).
3. **Pasar konsumen**: penduduk dalam jangkauan (WorldPop 2025), ukuran pasar per komoditas (BPS Susenas 2024), dan pembeli akhir besar (dapur SPPG/MBG, katering, hotel, rumah sakit, pesantren, restoran).

🔗 **Buka aplikasi:** https://fadliputrapratama.github.io/REJEKI/

Bisa dibuka di laptop dan HP. Di HP pilih *Tambahkan ke layar utama* agar tampil seperti aplikasi.

## Fitur

- **Takeover lahan**: unggah/gambar poligon → skor kesiapan, profil fisik & iklim, 10 risiko, kesesuaian 23 komoditas, akses pasar, biaya perolehan, daftar periksa due diligence
- **Rintis usaha**: worksheet 13 model usaha (unggas closed/open house/umbaran, lele & nila bioflok/RAS, hortikultura lahan/greenhouse/hidroponik) dengan asumsi bersumber, kecocokan lokasi, arus kas 5 tahun, IRR/NPV, harga impas, sensitivitas

- **Peta tematik interaktif**: 6 peta dasar, 8 lapisan (kepadatan penduduk, celah layanan pasar, daya beli, kesesuaian lahan, tutupan lahan, elevasi, curah hujan, sawit & tambang) dengan legenda berkelas & porsi luas, opasitas, dan baca nilai sel; titik per kategori & peta panas per lensa
- **Dasbor Ringkasan**: skor, sub-skor, metrik kunci, peringkat usaha tematik, sebaran per jarak
- Tampilan imersif: rail ikon di laptop, peta layar penuh + bottom sheet di HP

- **Lahan & iklim**: atlas 1 km (elevasi, kemiringan, iklim, tanah, gambut, air, tutupan lahan, sawit, tambang), tren cuaca NASA POWER 1991–kini, kesesuaian 23 komoditas dengan faktor pembatas, lapisan peta
- **Kantong konsumen**: pusat kepadatan penduduk, kampus, kos, perumahan, daya beli relatif (Meta RWI), dan perkiraan pekerja kebun sawit/PKS/tambang
- **Usaha tematik**: skor & rantai nilai untuk ayam petelur, ayam pedaging, ikan air tawar, sayuran, buah, kopi, sapi & kambing, padi & beras — termasuk rasio pasokan provinsi dan kesetaraan kapasitas usaha
- **Toko & agen sebagai offtaker / pengguna akhir**: agen telur, lapak ayam potong, RPA, pengepul ikan, grosir sayur/buah, roastery, poultry shop, warung ayam, martabak, pecel lele, kedai kopi, dll. (Overture Maps + OSM + Mapbox + Google)
- Jangkauan per radius (5–50 km) atau waktu tempuh (15–60 menit, Mapbox Isochrone)
- Skor REJEKI 0–100 dengan tiga sub-skor (pasar fisik, offtaker, konsumen) dan temuan utama otomatis
- Estimasi penduduk per pita jarak dan nilai pasar konsumen bulanan (isi harga sendiri atau dari survei)
- Pencocokan bisnis: cari pembeli atau pemasok untuk satu komoditas, diberi skor
- Rute kunjungan teroptimasi, survei harga lapangan, ekspor CSV, laporan PDF
- Analisis AI (Claude) opsional dengan kunci API milik pengguna

## Struktur

| Path | Isi |
|---|---|
| `index.html` | Halaman & tata letak |
| `css/rejeki.css` | Gaya tampilan (responsif) |
| `js/app.js` | Logika aplikasi |
| `js/geo.js`, `js/takeover.js`, `js/rintis.js` | Geometri poligon, analisis takeover lahan, worksheet Rintis |
| `js/data.js` | Komoditas, jenis tempat, profil wilayah, konsumsi per kapita |
| `js/tema.js` | Tema usaha, leksikon & klasifikasi model toko, produksi provinsi, konsumsi kab/kota |
| `js/ovt.js` | Pembaca tile Overture Places |
| `js/atlas.js`, `js/lahan.js` | Pembaca atlas lahan & iklim; syarat tumbuh, kesesuaian, demografi pekerja |
| `data/atlas/` | Atlas 1 km Jawa & Kalimantan (DEM, WorldCover, CHELSA, SoilGrids, sawit, tambang, RWI) |
| `docs/METODE.md` | Metode & teknologi |
| `data/ovt/` | Overture Maps Places (toko & usaha pangan) Jawa & Kalimantan, tile 0,25°, bulanan |
| `data/konsumsi_kab.json` | BPS Susenas 2024 konsumsi per kapita per kab/kota |
| `js/pop.js` | Pembaca grid penduduk |
| `js/config.js` | Konfigurasi publik; token Mapbox diisi saat deploy dari secret `MAPBOX_TOKEN` |
| `data/pop/` | Grid penduduk WorldPop 2025, 1 km, per tile 1° |
| `sw.js`, `manifest.webmanifest`, `icons/` | Mode aplikasi & offline |
| `.github/workflows/deploy.yml` | Deploy otomatis ke GitHub Pages setiap push ke `main` |
| `docs/` | Roadmap & catatan pengembangan |

## Pengembangan

Tidak ada langkah build. Ubah file, commit, push ke `main` — GitHub Actions memasang versi baru dalam ±1 menit. Lihat `CLAUDE.md` untuk alur kerja lengkap dan `docs/ROADMAP.md` untuk arah pengembangan.

## Sumber data

OpenStreetMap (Geofabrik/Overpass), Overture Maps Places, Copernicus DEM, ESA WorldCover, CHELSA, ISRIC SoilGrids, Descals et al. (sawit), Maus et al. (tambang), Meta RWI, NASA POWER, Mapbox Search Box/Isochrone/Matrix/Optimization, WorldPop Global2 R2025A, BPS (Susenas 2024 nasional & kab/kota, produksi peternakan & perikanan per provinsi 2024–2025), USDA FAS (kopi), Bapanas, profil Bappeda/BPS kabupaten. Skor adalah heuristik pembanding, bukan studi kelayakan.

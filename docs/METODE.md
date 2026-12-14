# Metode & teknologi REJEKI

Ringkasan cara REJEKI menilai potensi komoditas dari **geodata potensi alam** dan **geodata demografi**, serta teknologi yang ditinjau.

## 1. Potensi alam (tab *Lahan & iklim*)

### Data yang dipakai (atlas 1 km, `data/atlas/`, dibangun `scripts/build_atlas.py`)
| Lapisan | Sumber | Resolusi asal | Catatan |
|---|---|---|---|
| Elevasi & kemiringan | Copernicus DEM GLO-90 (AWS Open Data) | 90 m | kemiringan dihitung di 90 m lalu dirata-rata per sel |
| Tutupan lahan, air, permukiman | ESA WorldCover 2021 v200 (AWS) | 10 m | dibaca tiap 50 m → fraksi 9 kelas per sel; jarak ke air tawar, pantai, permukiman |
| Iklim normal | CHELSA V2.1 1981–2010 | 1 km | suhu rata-rata, hujan tahunan, jumlah bulan kering (<100 mm) & basah (>200 mm) |
| Tanah | ISRIC SoilGrids 2.0 agregat 1 km | 1 km | pH & tekstur 15–30 cm, karbon organik 0–5 cm (indikasi gambut) |
| Kebun sawit | Descals et al. 2024, *Global oil palm extent 2021* | 10 m | industri vs rakyat |
| Tambang | Maus et al. 2022, *Global mining polygons v2* | vektor | luas tapak tambang |
| Daya beli relatif | Meta Data for Good, *Relative Wealth Index* (HDX) | ±2,4 km | indeks −1,5…+2,5 |

### Data langsung saat memindai
- **NASA POWER** (API bulanan, 0,5°, domain publik, CORS terbuka): curah hujan & suhu 1991–tahun lalu → tren per dekade, pola bulanan, anomali 5 tahun terakhir.

### Metode kesesuaian lahan
- Kerangka **FAO Framework for Land Evaluation** (faktor pembatas / hukum minimum): tiap faktor (elevasi, suhu, hujan, bulan kering, pH, kemiringan, jarak air, jarak pantai, gambut, kepadatan bangunan, pakan hijauan, jarak pasar) diberi nilai 0–1; nilai sel = faktor terendah.
- Kelas S1 (≥0,75), S2 (0,5–0,75), S3 (0,25–0,5), N (<0,25). Faktor pembatas utama ditampilkan.
- Syarat tumbuh indikatif 23 komoditas/usaha dari FAO ECOCROP dan *Petunjuk Teknis Evaluasi Lahan untuk Komoditas Pertanian* (BBSDLP, 2011), disesuaikan untuk tanah masam & iklim basah Kalimantan.
- **Lahan tersedia** = sawah/tanaman + rumput + semak + 30% lahan terbuka (hutan tidak dihitung agar tidak mendorong pembukaan hutan).
- Zona agroklimat Oldeman diperkirakan dari jumlah bulan basah & kering.
- Skor usaha tematik dikalikan **faktor lahan** (×0,75–1,2) dari persen jangkauan yang sesuai.

## 2. Demografi (tab *Konsumen* → *Kantong konsumen*)
- **Kantong penduduk**: puncak lokal grid WorldPop 2025 1 km, dijumlah 3×3 sel (±1,5 km), dengan kampus/kos/perumahan dalam 2 km.
- **Kampus, kos/asrama, perumahan, lokasi perusahaan**: OSM (Geofabrik, termasuk luas poligon perumahan/kawasan) + Overture Maps Places, diklasifikasikan dari nama & kategori.
- **Pekerja perusahaan (sentra kebun & tambang)**:
  - kebun sawit industri × 0,10 pekerja/ha (rasio pekerja kebun, kajian IPB 2021);
  - pabrik kelapa sawit × ±158 pekerja (PKS 30 t TBS/jam, Siregar 2005);
  - tapak tambang × 0,39 pekerja/ha (308.107 TKI + 2.074 TKA sektor pertambangan 2023, ESDM ÷ 8.020 km² tapak tambang Indonesia, Maus et al.).
  - Pekerja ditampilkan sebagai **saluran B2B** (koperasi karyawan, kantin, mess) dan masuk skor tematik sebagai pengguna akhir.
- **Daya beli relatif**: Meta RWI rata-rata berbobot luas.

## 3. Teknologi yang ditinjau
| Teknologi | Status | Alasan |
|---|---|---|
| COG + range request (GDAL/rasterio) di GitHub Actions | **dipakai** | bangun atlas tanpa server; data statis di GitHub Pages |
| DuckDB + S3 Overture | **dipakai** | ambil jutaan POI per wilayah dalam detik |
| NASA POWER API | **dipakai** | gratis termasuk komersial, CORS, data 1981–kini |
| Open-Meteo (arsip & CMIP6) | ditinjau | bagus & CORS, tetapi API gratis hanya non-komersial |
| CHIRPS (hujan 5 km harian) | kandidat | lebih detail untuk hujan; perlu pemrosesan besar |
| Google Earth Engine / Planetary Computer | kandidat | NDVI Sentinel-2 musiman (produktivitas lahan), banjir; butuh akun/server |
| JRC Global Surface Water | kandidat | frekuensi genangan musiman (risiko banjir, potensi kolam) |
| VIIRS lampu malam (Black Marble) | kandidat | aktivitas ekonomi; unduhan butuh login NASA Earthdata |
| Google Open Buildings v3 | kandidat | jumlah bangunan → rumah tangga & perumahan baru; data sangat besar |
| Peta gambut KLHK / BRGM, konsesi HGU/IUP (ESDM One Map) | kandidat | batas resmi; ketersediaan & lisensi perlu dicek |
| BPS Susenas per kab/kota | **dipakai** | konsumsi lokal (lihat tab Usaha tematik) |

## 4. Standar visualisasi peta (lapisan tematik)

Semua lapisan tematik digambar dari grid 1 km yang sama (`drawLayer()` + `lyrDefs()` di `js/app.js`) dengan aturan berikut:

| Prinsip | Penerapan di REJEKI |
|---|---|
| **Kelas tetap, bukan peregangan otomatis** | Batas kelas sama di semua lokasi (mis. penduduk <100 · 100–500 · 500–1.000 · 1.000–2.500 · 2.500–5.000 · ≥5.000 jiwa/km²), sehingga warna Sampit dan Yogyakarta bisa dibandingkan langsung. |
| **Jenis palet sesuai jenis data** | Sekuensial untuk besaran (penduduk YlOrRd, hujan YlGnBu, elevasi hipsometrik), divergen untuk nilai di sekitar titik tengah (RWI: RdYlBu), ordinal untuk kelas kesesuaian (S1→S3 hijau tua→muda, N abu), kategorikal untuk tutupan lahan (palet resmi ESA WorldCover). Palet ColorBrewer, aman untuk buta warna merah-hijau (tidak ada pasangan merah-hijau untuk "buruk–baik"). |
| **Legenda lengkap** | Judul, satuan, label kelas, dan **porsi luas (atau penduduk) jangkauan per kelas** sebagai batang mini, plus sumber data. |
| **Peta dasar netral** | Bawaan "Otomatis": abu terang/gelap (Esri Canvas) mengikuti tema aplikasi agar warna data menonjol; label peta dasar digambar **di atas** lapisan tematik (pane `labels`). Jalan, satelit, topografi tetap bisa dipilih. |
| **Urutan lapisan** | peta dasar → raster tematik (pane `thematic`, z 350) → area jangkauan → peta panas → titik → label. |
| **Opasitas dapat diatur** | Penggeser opasitas 20–100% agar peta dasar tetap terbaca. |
| **Titik: warna + bentuk** | Lingkaran = pasar (cincin = pedagang), belah ketupat = offtaker/pemasok/produsen/logistik, kotak = konsumen. Bentuk membantu pembaca buta warna dan saat dicetak hitam-putih. |
| **Peta panas sekuensial** | Gradien kuning→merah tua (bukan pelangi), bisa dipilih per lensa. |
| **Baca nilai di tempat** | Ketuk peta: popup menampilkan kelas dan nilai sel; titik baru hanya dipindai lewat tombol "Pindai di sini" (tidak ada pindai tak sengaja). |

**Celah layanan pasar** (lapisan baru): untuk setiap sel penduduk ≥10 jiwa/km² dihitung jarak garis lurus ke pasar fisik terdekat hasil pindaian, lalu dikelompokkan <2 · 2–5 · 5–10 · ≥10 km. Legenda dan Ringkasan menampilkan porsi **penduduk** (bukan luas) per kelas. Ini proksi aksesibilitas; jarak tempuh sebenarnya bisa lebih jauh.

## 6. Takeover lahan (tab *Takeover*)

Input: poligon yang digambar di peta, ditempel (GeoJSON, KML, WKT, daftar lat,lng — desimal koma & derajat-menit-detik dikenali), atau diunggah (`js/geo.js`).

| Langkah | Metode |
|---|---|
| Geometri | Luas geodesik (rumus Chamberlain–Duquette), keliling, indeks kekompakan Polsby–Popper 4πA/P², titik pusat berbobot luas |
| Nilai lahan | ±1.200 titik sampel merata di dalam poligon dipetakan ke sel atlas 1 km → rata-rata terbobot luas irisan. Pembanding: sel radius 5 km di luar poligon |
| Profil | Elevasi & rentang, lereng (5 kelas 0–2–5–9–15°), suhu, hujan, bulan kering/basah (Oldeman), pH & tekstur, indikasi gambut, jarak ke air/pantai/kota, tutupan lahan, sawit industri/rakyat, tambang, RWI; penduduk 5/10/25 km (WorldPop); tren iklim NASA POWER |
| Risiko (rendah/sedang/tinggi) | Banjir/genangan, gambut, kebakaran, erosi, intrusi air asin, tumpang tindih sawit (indikasi HGU), tambang (indikasi WIUP), tutupan hutan (indikasi kawasan hutan), sawah (indikasi LSD/LP2B), permukiman padat |
| Skor kesiapan | 25% fisik + 20% air & iklim + 20% risiko + 15% akses & pasar + 20% status lahan indikatif. Bila hutan, tambang, atau gambut tingkat tinggi → putusan "Risiko tinggi" apa pun skornya |
| Kesesuaian | 23 komoditas (metode faktor pembatas FAO, `js/lahan.js`) dihitung per sel lalu dibobot luas |
| Biaya perolehan | Harga penawaran + BPHTB/PPAT/balik nama (% dapat diubah) + biaya penyiapan per ha dibobot tutupan lahan (asumsi dapat diubah) |

Batasan: lahan < 50 ha lebih kecil dari satu sel atlas, sehingga nilai menggambarkan kawasan sekitarnya. Status hukum tidak dapat dipastikan dari citra; daftar periksa due diligence menautkan ke BHUMI ATR/BPN, SIGAP KLHK, GISTARU, OSS, InaRISK, Geoportal ESDM.

## 7. Rintis usaha (tab *Rintis*)

Worksheet perencanaan untuk 13 model: broiler closed/open house, petelur closed/open house, petelur umbaran (ayam bahagia), ayam kampung/KUB umbaran; lele & nila bioflok, lele & nila RAS; hortikultura lahan terbuka, greenhouse/screen house, hidroponik (14 komoditas: cabai rawit & merah, bawang merah, tomat, terong, mentimun, kacang panjang, sawi, pakcoy, kangkung, selada, melon, semangka, pisang).

- **Asumsi**: setiap angka bawaan diberi label *sumber* (tautan ke publikasi/berita harga 2026, ATAP Hortikultura 2024, jurnal) atau *asumsi* (perkiraan REJEKI). Semua bisa diubah; angka yang diubah diberi tanda.
- **Penyesuaian lokasi** (bisa dimatikan): unggas open house di atas 27°C → FCR +2,5%/°C, kematian +15%/°C, produksi telur −1,5%/°C; closed house → energi +8%/°C; ikan di bawah 25°C → siklus +7%/°C; hortikultura lahan terbuka → hasil × (0,55 + 0,45 × kesesuaian FAO); sayur daun hidroponik di atas 28°C → hasil −15%; Kalimantan → input & harga jual +8% (asumsi ongkos angkut).
- **Kecocokan lokasi**: faktor suhu, ketinggian, air, lereng, banjir, gambut, akses kota, kepadatan bangunan (bau), daya beli (produk premium), kesesuaian FAO, rasio pasokan provinsi (BPS), dan jumlah offtaker tematik.
- **Satu rumus, dua tempat**: setiap model ditulis sekali sebagai rumus (DSL kecil di `js/rintis.js`: aritmetika, nama parameter, MAX/MIN/ABS/INT/ROUND/PI/IF). Rumus yang sama dijalankan aplikasi dan diterjemahkan ke rumus Excel oleh `js/rintis-xl.js`, sehingga angka aplikasi = angka Excel. Diuji dengan menghitung ulang file di LibreOffice dan membandingkan ±1.700 rumus per model.
- **Keuangan** (horizon 5 tahun): arus kas bulanan 0–59 + bulan 60 (nilai sisa). Investasi di bulan 0; produksi mulai setelah masa pembangunan; siklus ke-k mulai pada bulan mulai + (k−1) × (lama siklus + jeda)/30,44; biaya awal siklus saat mulai, penjualan saat panen; penerimaan/biaya bulanan (telur, pakan ikan, listrik) menurut porsi bulan dalam masa produksi; aset diganti sesuai umur ekonomis; penyusutan garis lurus; nilai sisa = sisa umur ekonomis.
- **Kriteria**: NPV (diskonto bulanan setara), IRR (IRR bulanan disetahunkan), Net B/C (arus kas terdiskonto tahunan, Gittinger), Gross B/C, R/C tahun stabil, balik modal (kas kumulatif terakhir kali negatif + 1; juga versi terdiskonto), harga impas (BEP harga), volume impas (BEP produksi), margin keamanan, ROI, nilai pengganti (switching value: harga, volume, biaya variabel, investasi), DSCR bila meminjam (anuitas, masa tenggang bunga saja; acuan KUR 6% efektif, tenor investasi ≤ 5 thn). Pajak final UMKM 0,5% omzet dapat diubah/0.
- **Kesimpulan**: LAYAK bila NPV > 0, IRR > diskonto, Net B/C > 1 dan tidak ada kriteria lain gagal (Gross B/C, R/C, balik modal ≤ 5 thn, margin keamanan ≥ 10%, DSCR ≥ 1,25, kecocokan lokasi ≥ 50, porsi produksi ≤ 25% kebutuhan lokal); LAYAK BERSYARAT bila kriteria utama lolos tetapi ada catatan; selain itu TIDAK LAYAK.
- **Indikator teknis per komoditas** vs acuan: broiler (Indeks Performa, FCR, deplesi, ADG), petelur (HDP, massa telur, FCR telur, biaya pakan/kg telur, mortalitas flok), ayam kampung (FCR, mortalitas), ikan (biomassa kg/m³, SR, FCR, pakan & listrik per siklus), hortikultura (produktivitas vs ATAP nasional, susut, biaya produksi/kg).
- **Excel**: sel kuning = isian (tidak dikunci, dengan validasi angka/daftar), sel putih = rumus (lembar dikunci tanpa kata sandi), sel abu = data REJEKI. Lembar: Petunjuk, Keputusan, Asumsi, Perhitungan (dengan kolom "Cara hitung"), Investasi, Jadwal Siklus, Arus Kas, Laba Rugi, Pembiayaan, Sensitivitas, Teknis, Lokasi & Pasar, Perizinan & Risiko, Skenario, Sumber & Metode. Unggah kembali membaca lembar Asumsi dan status Perizinan.
- **Serapan pasar**: produksi tahunan dibandingkan kebutuhan rumah tangga (Susenas 2024) di jangkauan pindai.
- **Sinkron takeover**: bila ada lahan takeover yang sudah dianalisis, profil lahan, risiko, dan luasnya dipakai otomatis.

## 8. Deteksi titik (pasar, offtaker, konsumen, pesaing)
Sumber: OSM (Geofabrik), Overture Maps Places, Mapbox, dan—bila ada kunci—Google Places lewat *Pindai tema lebih dalam*. Tiap titik diklasifikasikan dari **nama + kategori sumber** (`js/tema.js` → `classify()`), urutannya:
1. Nama tempat dibuang dari teks (Kp. Kandang, Kedung Kandang, Jl. Kandang Roda…) agar tidak terbaca sebagai usaha.
2. Pengecualian (bank, bengkel, sekolah, ikan hias, dll.).
3. Pola kuat: inti/plasma, RPA, pakan, poultry shop, **kontraktor & peralatan kandang**, benih ikan, toko tani, peternakan, kolam, kebun.
4. Pola dagang, hidangan (pengguna akhir), dan komoditas saja.
5. Petunjuk kategori sumber (mis. `poultry_farm`, `dairy_farm`, `livestock_breeder`).

**Peternakan/pesaing**: tempat produksi (*kandang, peternakan, ternak, farm, budidaya, plasma*) + jenis ternak (*ayam, broiler, petelur, bebek, entok, pitik, puyuh, sapi, kambing, wedus, kebo*…), atau **closed house** / *kandang CH/tertutup/panggung* (dibaca peternakan unggas). "Kandang X" tanpa jenis ternak hanya dihitung bila kategori sumbernya peternakan/farm, karena nama "kandang" juga dipakai klub motor, komunitas, kafe, dan peliharaan. Kandang burung, kucing, kelinci, kuda, ayam hias/aduan (bangkok, pelung, serama, jago) tidak dihitung sebagai pesaing pangan. Penjual peralatan/kontraktor kandang masuk **pemasok input**, bukan pesaing; *pupuk kandang* masuk toko tani.

**Konsumen institusi** dari Overture (SPPG, katering, pesantren, RS, militer, hotel) dan **offtaker spesifik** (PKS, Bulog/penggilingan, RPH, TPI/cold storage, koperasi, pabrik es/tapioka/karet) dikenali lewat jalur cadangan `routeOther()` di `js/app.js`, dengan saringan nama & kategori (mis. "PKS" partai, "RPH" Perhutani, koperasi simpan pinjam, "Duren Sawit" tidak dihitung).

Audit Des 2026 pada 1,39 juta tempat Overture di Jawa & Kalimantan: data tersimpan naik dari ±250 ribu menjadi ±316 ribu tempat; ±42 ribu konsumen institusi (sebelumnya terbuang), pemasok input +73%, produsen/pesaing +20%, dan tempat yang diunduh tetapi tidak terpakai turun dari ±58 ribu menjadi ±53 ribu.

## 9. Batasan
Resolusi 1 km cocok untuk penyaringan awal. Syarat tumbuh disederhanakan; tidak menggantikan uji tanah, survei hidrologi, atau status lahan (kawasan hutan, HGU, izin). Perkiraan pekerja adalah rasio rata-rata, bukan data perusahaan. Peternakan sering tidak tercatat di OSM/Overture: untuk memetakan kandang/closed house secara lengkap pakai *Pindai tema lebih dalam* dengan kunci Google Places.

# REJEKI — panduan untuk Claude

Aplikasi web statis (HTML/CSS/JS murni, tanpa build) untuk observasi pasar fisik, offtaker, dan pasar konsumen. Dihosting di GitHub Pages: https://fadliputrapratama.github.io/REJEKI/

## Alur update (wajib setiap perubahan)

1. Clone/pull repo `FadliPutraPratama/REJEKI` (branch `main`).
2. Edit file. Jaga tanpa build step. Library pihak ketiga disimpan di `vendor/` (bukan CDN) agar tidak terblokir ad-blocker dan bisa offline.
3. Cek: `for f in js/*.js sw.js; do node --check "$f"; done`
4. Tambahkan entri di `CHANGELOG.md` (tanggal, ringkas, Bahasa Indonesia).
5. Commit dengan pesan Bahasa Indonesia yang jelas, push ke `main`.
   GitHub Actions (`.github/workflows/deploy.yml`) mengganti `__BUILD__`/`__DATE__` lalu deploy ke Pages (±1 menit).
6. Verifikasi situs live (desktop + viewport HP 375 px), konsol tanpa error.
7. Salin juga isi repo ke folder lokal pengguna `~/Downloads/REJEKI/app/` bila folder itu terhubung (tanpa `.git`).

## Konvensi

- Antarmuka & teks: Bahasa Indonesia, ringkas, tanpa jargon.
- Responsif: uji 375 px (HP) dan ≥1280 px (laptop). Desktop: peta kiri, panel kanan dengan rail ikon (tab vertikal); tombol "Peta penuh" menyembunyikan panel. HP (≤900 px): peta layar penuh + bottom sheet (`setSheet('peek'|'half'|'full')`), tab horizontal di dalam sheet.
- Kontrol peta terpusat di toolbar kanan + panel **Lapisan** (`#mpanel`): peta dasar (`BASES`), lapisan tematik (`lyrDefs()`), titik per kategori (`PT`, `CFG.show`), peta panas per lensa, area & rute. Legenda dinamis `renderLegend()`. Lapisan tematik baru: tambahkan ke `lyrDefs()` dengan kelas tetap + palet ColorBrewer (lihat `docs/METODE.md` §4).
- Tiga lensa adalah tulang punggung: Pasar (`S.markets`), Offtaker (`S.offs`), Konsumen (`S.cons`, `S.pop`, `S.demand`). Fitur baru sebaiknya memperkuat salah satunya dan masuk ke skor di `oppIndex()`.
- Data referensi (komoditas, jenis tempat, wilayah, konsumsi per kapita) di `js/data.js`, selalu dengan sumber.
- Kunci API pengguna (Google, Anthropic) hanya di localStorage, jangan pernah di repo. Token Mapbox juga tidak di repo: diinjeksi saat deploy dari secret `MAPBOX_TOKEN` (push protection GitHub memblokir token Mapbox).
- Naikkan nama cache SW otomatis lewat `__BUILD__` (jangan hardcode versi).
- Data penduduk: `data/pop/` dibuat dari WorldPop `idn_pop_2025_CN_1km_R2025A_UA_v1.tif`, tile 120×120 sel Uint16 gzip; indeks di `data/pop/index.json`.

- Data OSM: `data/osm/` dibangun oleh workflow `Bangun data OSM` (`scripts/build_osm.py`, Geofabrik java + kalimantan, tiap Senin atau manual). Jangan edit tangan. `js/osm.js` memakai tile ini dan jatuh ke Overpass di luar cakupan poligon.

- Data Overture: `data/ovt/` dibangun oleh workflow `Bangun data Overture` (`scripts/build_overture.py`, bulanan atau saat skrip berubah). Jangan edit tangan. `js/ovt.js` membacanya.
- Usaha tematik & model toko: `js/tema.js` (THEMES, SHOP_MODELS, leksikon, PROV, ITEMS). Leksikon nama dipakai juga sebagai saringan di `scripts/build_overture.py` (NAME_RX) dan `scripts/build_osm.py` (THEME_RE): bila menambah kata kunci model baru, tambahkan juga di kedua skrip itu. Skor tematik dihitung di `themeEval()` (js/app.js).
- Uji klasifikasi cepat: muat `js/data.js` + `js/tema.js` di Node dengan `global.window={}` lalu panggil `REJEKI_TEMA.classify(nama, [kategori])`.

- Atlas lahan & iklim: `data/atlas/` dibangun oleh workflow `Bangun atlas lahan & iklim` (`scripts/build_atlas.py`, saat skrip berubah atau manual). Grid sejajar `data/pop`. Kesesuaian & demografi pekerja di `js/lahan.js`; analisis di `landAnalyze()`/`demoAnalyze()` (js/app.js). Metode di `docs/METODE.md`.

- Modul terpisah dimuat setelah `js/app.js`: `js/geo.js` (geometri poligon, parsing), `js/takeover.js` (tab Takeover), `js/rintis.js` (tab Rintis). Mereka memakai `window.REJEKI.api` (fungsi internal app.js yang diekspos) dan `window.REJEKI.hooks` (dipanggil dengan `'scan'` setiap `renderAll()`). Takeover mengekspos `REJEKI.tko.get()/profile()/risks()`, Rintis mengekspos `REJEKI.rintis.open(sektor)`. `js/xlsx.js` (dimuat sebelum rintis.js) menyediakan `REJEKI_XLSX.write/read/readCsv` tanpa library luar (gaya sel, proteksi, validasi, format bersyarat). Model Rintis ditulis SEKALI sebagai rumus DSL (`broilerS`, `layerS`, `fishS`, `hortiS`… di js/rintis.js: vars, cap, cyc/cont, fixed, kpi); `simulate()` menjalankannya dan `js/rintis-xl.js` menerjemahkannya ke rumus Excel (sel kuning = isian, putih = rumus, abu = data REJEKI). Bila mengubah mesin hitung, ubah keduanya lalu uji: unduh Excel, hitung ulang dengan LibreOffice (`OOXMLRecalcMode`=0), bandingkan nilai cache vs hasil hitung ulang — harus 0 selisih. Unggah membaca lembar *Asumsi* (Kunci · Nilai · Bawaan) dan status *Perizinan & Risiko*. Angka acuan Rintis ada di `SRC` (js/rintis.js) — selalu dengan tautan sumber, atau beri label asumsi.

## Arah pengembangan

Lihat `docs/ROADMAP.md`.

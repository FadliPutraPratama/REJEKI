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
- Responsif: uji 375 px (HP) dan ≥1280 px (laptop). Tab sticky di HP, peta 48vh.
- Tiga lensa adalah tulang punggung: Pasar (`S.markets`), Offtaker (`S.offs`), Konsumen (`S.cons`, `S.pop`, `S.demand`). Fitur baru sebaiknya memperkuat salah satunya dan masuk ke skor di `oppIndex()`.
- Data referensi (komoditas, jenis tempat, wilayah, konsumsi per kapita) di `js/data.js`, selalu dengan sumber.
- Kunci API pengguna (Google, Anthropic) hanya di localStorage, jangan pernah di repo. Token Mapbox juga tidak di repo: diinjeksi saat deploy dari secret `MAPBOX_TOKEN` (push protection GitHub memblokir token Mapbox).
- Naikkan nama cache SW otomatis lewat `__BUILD__` (jangan hardcode versi).
- Data penduduk: `data/pop/` dibuat dari WorldPop `idn_pop_2025_CN_1km_R2025A_UA_v1.tif`, tile 120×120 sel Uint16 gzip; indeks di `data/pop/index.json`.

- Data OSM: `data/osm/` dibangun oleh workflow `Bangun data OSM` (`scripts/build_osm.py`, Geofabrik java + kalimantan, tiap Senin atau manual). Jangan edit tangan. `js/osm.js` memakai tile ini dan jatuh ke Overpass di luar cakupan poligon.

## Arah pengembangan

Lihat `docs/ROADMAP.md`.

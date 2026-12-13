# Catatan perubahan

## 13-12-2026 — v3.0 REJEKI
- Rebranding "Peta Pasar & Komoditas" menjadi **REJEKI**.
- Navigasi disusun ulang menjadi tiga lensa: Pasar, Offtaker, Konsumen (+ Ringkasan, Cocokkan bisnis, Lapangan, Wilayah, Atur).
- Baru: lensa **Konsumen** — estimasi penduduk dalam jangkauan (WorldPop 2025, 1 km), ukuran pasar rumah tangga per komoditas (BPS Susenas 2024) dengan input harga, sinyal permintaan, dan daftar pembeli akhir besar (SPPG/MBG, katering, hotel, RS, pesantren, militer, restoran).
- Baru: **Skor REJEKI** dengan tiga sub-skor dan "Temuan utama" otomatis.
- Offtaker dipisah per peran: pembeli/pengolah, pemasok & mitra, logistik. Koperasi Desa Merah Putih dikenali.
- Cocokkan bisnis kini menyertakan konsumen besar sebagai calon pembeli.
- Tampilan HP diperbaiki: tab sticky, kontrol peta bisa digeser, tema terang/gelap.
- Deploy otomatis ke GitHub Pages via GitHub Actions; versi build tampil di tab Atur.
- Data OSM statis Jawa & Kalimantan (dibangun mingguan dari Geofabrik oleh GitHub Actions) sehingga pindai tidak bergantung pada server Overpass; Overpass hanya cadangan di luar cakupan.
- Library peta (Leaflet dll.) disimpan di situs sendiri (`vendor/`), tidak lagi dari CDN: tidak terblokir ad-blocker dan bisa offline.
- Pindai progresif: hasil tampil per sumber (penduduk instan, OSM/Mapbox menyusul); Overpass dengan 4 server cadangan, batas waktu 40 detik, dan cache 24 jam.

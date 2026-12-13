# Catatan perubahan

## 13-12-2026 — v3.1 Usaha tematik & toko offtaker
- Baru: tab **Usaha tematik** untuk 8 jenis usaha (ayam petelur, ayam pedaging, ikan air tawar, sayuran, buah, kopi, sapi & kambing, padi & beras). Tiap tema punya skor 0–100, rantai nilai (pemasok input → produsen → offtaker → pengguna akhir), ukuran pasar, kesetaraan dengan usaha standar (mis. "setara 15 kandang layer 5.000 ekor"), daftar prospek dengan telepon/WhatsApp, ide usaha, risiko, dan pertanyaan validasi. Peringkat semua tema ditampilkan di tab ini dan di Ringkasan.
- Baru: **rasio pasokan provinsi** (produksi per kapita vs nasional, BPS 2024–2025) untuk telur, ayam pedaging, daging sapi, dan ikan budidaya air tawar di Jawa & Kalimantan. Contoh: Kalimantan Tengah hanya ±8% rata-rata nasional untuk telur.
- Baru: **konsumsi per kabupaten/kota** (BPS Susenas 2024: telur, ayam, sapi/kambing, ikan air tawar, sayur, cabai, bawang, buah) menggantikan angka nasional bila kab/kota titik dikenali (`data/konsumsi_kab.json`).
- Lebih sensitif menangkap **toko & usaha kecil**: klasifikasi 40 model (agen/toko telur, agen ayam potong, RPA, toko daging, pengepul ikan, pemancingan, grosir sayur/buah, roastery, penggilingan, grosir sembako, poultry shop, benih & pakan ikan, toko tani, peternakan, kolam, kebun, warung ayam, martabak/roti, pecel lele, warung sate/bakso, kedai kopi, jus) dari leksikon nama Bahasa Indonesia + kategori sumber. Toko pembeli masuk lensa Offtaker; warung/kedai masuk lensa Konsumen.
- Baru: sumber data **Overture Maps Places** (dibangun bulanan oleh workflow `Bangun data Overture`, tile 0,25° di `data/ovt/`) — jauh lebih lengkap untuk toko kecil, banyak yang ada nomor teleponnya.
- Data OSM kini menyimpan toko bernama yang relevan (shop=yes, butcher, seafood, greengrocer, coffee, frozen_food, dll.); workflow OSM jalan ulang otomatis bila skripnya berubah.
- Baru: **Pindai tema lebih dalam** — pencarian teks Mapbox dan (opsional) Google Places per sel grid untuk kata kunci tema ("agen telur", "poultry shop", "pengepul ikan", …).
- Lensa Offtaker dipisah: pembeli/toko/agen, pemasok input, produsen, logistik. Lapisan peta tematik berwarna per peran.
- Analisis AI dan laporan PDF menyertakan skor usaha tematik.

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

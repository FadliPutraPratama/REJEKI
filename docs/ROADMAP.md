# Roadmap REJEKI

Tujuan: alat yang efisien dan informatif untuk menemukan **di mana menjual, kepada siapa, dan seberapa besar pasarnya** — untuk pasar fisik, offtaker, dan konsumen akhir.

## Prinsip
1. Setiap fitur menjawab salah satu dari tiga pertanyaan: *Siapa pembelinya? Berapa besar pasarnya? Bagaimana menjangkaunya?*
2. Data gratis/terbuka dulu (OSM, WorldPop, BPS), API berbayar opsional.
3. Satu ketukan dari HP di lapangan: lokasi → pindai → hubungi/rute.
4. Angka selalu dengan sumber dan tingkat keyakinan.

## Sudah ada (v3.1)
- Tiga lensa + skor REJEKI, estimasi penduduk & pasar konsumen, konsumen besar, offtaker per peran, cocokkan bisnis, rute, survei harga, AI, PWA.
- Usaha tematik (8 tema) dengan skor, rantai nilai, rasio pasokan provinsi, konsumsi kab/kota, kesetaraan usaha standar.
- Klasifikasi 40 model toko/usaha (offtaker, pengguna akhir, input, produsen) dari OSM, Overture Places, Mapbox, Google.

## Infrastruktur data
- `data/pop/` — penduduk WorldPop 2025 (statis).
- `data/osm/` — POI OSM Jawa & Kalimantan, dibangun ulang otomatis tiap Senin dari Geofabrik.
- `data/ovt/` — Overture Maps Places Jawa & Kalimantan (toko & usaha pangan), dibangun ulang tiap bulan (workflow `Bangun data Overture`, DuckDB langsung dari S3 publik Overture).
- `data/konsumsi_kab.json` — BPS Susenas 2024 per kab/kota (statis; perbarui saat Susenas baru terbit). Tambah wilayah: tambahkan nama ekstrak Geofabrik di `.github/workflows/build-osm.yml`.

## Berikutnya (prioritas)
| # | Fitur | Lensa | Catatan |
|---|---|---|---|
| 1 | Harga acuan otomatis per provinsi (Panel Harga Bapanas / PIHPS BI) untuk mengisi kolom harga | Konsumen | perlu cek CORS/API; fallback isi manual |
| 2 | Data dasar kabupaten/kota: penduduk BPS, PDRB per kapita, pengeluaran per kapita → koreksi daya beli | Konsumen | tabel statis di `data/`, sumber BPS |
| 3 | Lapisan dapur SPPG resmi (BGN) bila datanya terbuka | Konsumen/Offtaker | MBG = pembeli pangan rutin terbesar baru |
| 4 | Peta panas penduduk (grid 1 km) sebagai lapisan peta | Konsumen | dari `data/pop/` yang sudah ada |
| 5 | Perbandingan beberapa titik berdampingan (skor 3 lensa, penduduk, pembeli besar) | Semua | memperluas "Lokasi tersimpan" |
| 6 | Direktori offtaker kurasi manual (PKS, crumb rubber, RMU, cold storage) Kalbar/Kalteng/Jawa dengan kapasitas | Offtaker | `data/offtaker.json`, bisa diisi pengguna |
| 7 | Sinkron survei & lokasi tersimpan antar perangkat (login ringan) | Lapangan | butuh backend; opsi: Supabase/Firebase |
| 8 | Mode kunjungan lapangan: daftar periksa per pasar, foto, harga, kontak | Lapangan | offline-first |
| 9 | Ekspor laporan PDF bermerek per titik | Semua | |

## Sudah ada (v3.2)
- Atlas lahan & iklim 1 km, tren cuaca NASA POWER, kesesuaian 23 komoditas, lapisan peta, kantong konsumen & pekerja perusahaan. Lihat `docs/METODE.md`.

## Berikutnya untuk lahan & demografi
| # | Fitur | Catatan |
|---|---|---|
| L1 | NDVI musiman Sentinel-2 (produktivitas & pola tanam) | Planetary Computer / GEE di Actions |
| L2 | Frekuensi genangan (JRC Global Surface Water) & risiko banjir | tambahkan pita atlas |
| L3 | CHIRPS 5 km untuk tren hujan lebih detail & awal musim hujan | prapengolahan di Actions |
| L4 | Proyeksi iklim 2030–2050 (CMIP6) | cek lisensi sumber |
| L5 | Jumlah bangunan (Google Open Buildings) → rumah tangga & perumahan baru | data besar, potong per wilayah |
| L6 | Batas resmi konsesi kebun/tambang & gambut (KLHK, ESDM One Map) | cek ketersediaan & lisensi |

## Berikutnya untuk usaha tematik
| # | Fitur | Catatan |
|---|---|---|
| T1 | Rasio pasokan provinsi untuk sayur, buah, kopi, padi (BPS produksi hortikultura/perkebunan/padi per provinsi) | tambah kolom di `PROV` (js/tema.js) |
| T2 | Harga acuan otomatis per tema (PIHPS/Panel Harga) untuk mengisi kolom harga | cek CORS |
| T3 | Kalkulator kelayakan sederhana per tema (modal, biaya pakan, harga jual, BEP) | asumsi bisa diubah |
| T4 | Koreksi klasifikasi oleh pengguna (tandai "bukan offtaker") tersimpan lokal | memperbaiki leksikon dari lapangan |
| T5 | Tema tambahan: itik/bebek, udang/tambak, jagung pakan, sawit plasma, olahan frozen food | tambah di `THEMES` + model |

## Ide lanjutan
- Arus komoditas antarwilayah (asal pasokan pasar induk) dari survei.
- Skor pesaing per komoditas (berapa pedagang sejenis per 10 ribu penduduk).
- Kalender musim panen per komoditas per wilayah.

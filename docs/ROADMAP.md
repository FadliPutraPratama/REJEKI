# Roadmap REJEKI

Tujuan: alat yang efisien dan informatif untuk menemukan **di mana menjual, kepada siapa, dan seberapa besar pasarnya** — untuk pasar fisik, offtaker, dan konsumen akhir.

## Prinsip
1. Setiap fitur menjawab salah satu dari tiga pertanyaan: *Siapa pembelinya? Berapa besar pasarnya? Bagaimana menjangkaunya?*
2. Data gratis/terbuka dulu (OSM, WorldPop, BPS), API berbayar opsional.
3. Satu ketukan dari HP di lapangan: lokasi → pindai → hubungi/rute.
4. Angka selalu dengan sumber dan tingkat keyakinan.

## Sudah ada (v3.0)
- Tiga lensa + skor REJEKI, estimasi penduduk & pasar konsumen, konsumen besar, offtaker per peran, cocokkan bisnis, rute, survei harga, AI, PWA.

## Infrastruktur data
- `data/pop/` — penduduk WorldPop 2025 (statis).
- `data/osm/` — POI OSM Jawa & Kalimantan, dibangun ulang otomatis tiap Senin dari Geofabrik. Tambah wilayah: tambahkan nama ekstrak Geofabrik di `.github/workflows/build-osm.yml`.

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

## Ide lanjutan
- Arus komoditas antarwilayah (asal pasokan pasar induk) dari survei.
- Skor pesaing per komoditas (berapa pedagang sejenis per 10 ribu penduduk).
- Kalender musim panen per komoditas per wilayah.

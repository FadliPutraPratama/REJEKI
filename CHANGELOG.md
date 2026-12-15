# Catatan perubahan

## 15-12-2026 — v3.5.1 Deteksi lebih luas: kandang, closed house, konsumen institusi
- **Kandang & closed house kini terdeteksi sebagai produsen/pesaing**: "Kandang Close House H. Darto", "Closed House …", "Kandang CH 2", "Kandang Wedus/Kebo", peternakan bebek/entok/kalkun/pitik. Sebelumnya nama tanpa kata "ayam" lolos dan bahkan tidak ikut terunduh dari Overture/OSM.
- "Kandang X" tanpa jenis ternak dihitung hanya bila kategori sumbernya peternakan; kandang burung/kucing/kelinci/kuda, ayam hias/aduan, klub motor & nama kampung (Kp. Kandang, Kedungkandang, Kandangan) tidak lagi salah terbaca.
- Baru: jenis **Kontraktor & peralatan kandang** (pemasok input) dan **Peternakan/kandang (jenis belum jelas)**. Penjual alat closed house tidak lagi dihitung sebagai pesaing.
- **Perbaikan besar**: SPPG, katering, pesantren, RS, militer, hotel, serta PKS, gudang Bulog, RPH, TPI, koperasi dari Overture dulu terunduh tetapi dibuang; kini masuk lensa Konsumen & Offtaker.
- Kata kunci lebih luas untuk pengguna akhir (warkop, angkringan, bakmi, soto, bebek goreng, pempek, seblak, donat, sop kambing…) dan pedagang (toserba, pembibitan, pemancingan/empang).
- Pindai tema lebih dalam menambah kueri "kandang ayam", "closed house", "kandang ayam petelur", "kandang sapi/kambing", "kolam ikan".
- Skor *Buka usaha* kini menghitung produsen sejenis sebagai tekanan pesaing.
- Perbaikan salah klasifikasi lama: "pendidikan"/"kebaikan" terbaca ikan, "Bank Mandiri" membuang semua nama ber-"Mandiri", "veteran" terbaca dokter hewan, "Duren Sawit"/partai PKS terbaca pabrik sawit.
- Bangunan kandang yang dipetakan di OSM (mis. "Kandang", "Kandang H. Wardim" bertag bangunan peternakan) ikut terhitung; kandang babi tidak dihitung (di luar tema).
- Data Overture & OSM dibangun ulang otomatis dengan saringan baru. Metode: `docs/METODE.md` §8.

## 13-12-2026 — v3.5 Rintis: studi kelayakan & Excel hidup
- **Excel kini model hidup**: sel kuning diisi manual, sel putih adalah rumus Excel yang langsung menghitung ulang (Excel, Google Sheets, LibreOffice). Lembar dikunci tanpa kata sandi agar rumus aman; isian diberi validasi angka/daftar. 15 lembar: Petunjuk, Keputusan, Asumsi, Perhitungan (dengan kolom "Cara hitung"), Investasi, Jadwal Siklus, Arus Kas 60 bulan, Laba Rugi, Pembiayaan, Sensitivitas, Teknis, Lokasi & Pasar, Perizinan & Risiko, Skenario, Sumber & Metode.
- **Angka aplikasi = angka Excel**: tiap model ditulis sekali sebagai rumus lalu dipakai aplikasi dan diterjemahkan ke Excel; diuji 11 model (±19 ribu rumus) cocok dengan perhitungan ulang LibreOffice.
- **Kriteria kelayakan standar** di aplikasi & Excel: NPV, IRR, Net B/C (tahunan), Gross B/C, R/C, balik modal (kas kumulatif & terdiskonto), harga & volume impas, margin keamanan, ROI, nilai pengganti, DSCR. Kesimpulan otomatis LAYAK / LAYAK BERSYARAT / TIDAK LAYAK.
- **Pembiayaan**: porsi pinjaman, bunga (KUR 6% efektif), tenor, masa tenggang → angsuran, total bunga, dana sendiri, DSCR per tahun; garis kas setelah pinjaman di grafik.
- **Indikator teknis per komoditas** dengan acuan bersumber: Indeks Performa & ADG broiler, HDP & FCR telur, SR & biomassa ikan, produktivitas vs ATAP nasional.
- Pajak & tingkat diskonto pindah ke kelompok asumsi *Keuangan & pembiayaan*. Status perizinan di Excel ikut terbaca saat diunggah. File lama tetap bisa diunggah.
- Skenario mencatat kesimpulan kelayakan; balik modal kini dihitung dari kas kumulatif (termasuk masa pembangunan & modal kerja).

## 13-12-2026 — v3.4.1 Rintis ⇄ Excel
- Baru: worksheet **Rintis bisa diunduh sebagai Excel (.xlsx)** dan **diunggah kembali**. Lembar *Asumsi* berisi semua angka dengan kolom Nilai berwarna kuning (pilihan model, pola usaha & komoditas berupa daftar tarik-turun), bawaan REJEKI, dan sumbernya. Ubah di Excel, Google Sheets, atau LibreOffice, lalu unggah: asumsi, nama skenario, pajak, diskonto, dan lahan tersedia langsung dipakai menghitung ulang.
- File juga memuat lembar *Ringkasan* (KPI, investasi, struktur biaya), *Laba Rugi* 5 tahun & tahun stabil (dengan rumus), *Arus Kas* 60 bulan (dengan rumus kumulatif), *Analisis* (kecocokan lokasi, sensitivitas, serapan pasar), *Skenario* tersimpan, dan *Daftar kode*.
- Skenario tersimpan ikut terbawa di file: unggah di perangkat lain (laptop ⇄ HP) untuk memindahkan tabel perbandingan.
- Angka tidak valid diabaikan dan disebutkan; format angka Indonesia (7.250 / 5,5) dikenali. File juga bisa diseret ke panel Rintis. CSV lama tetap bisa diunggah; tombol Ekspor CSV diganti Unduh Excel.
- Modul `js/xlsx.js` membaca/menulis .xlsx tanpa library luar (kompresi bawaan browser).

## 13-12-2026 — v3.4 Takeover lahan & Rintis usaha
- Baru: tab **Takeover** — analisis holistik lahan dari poligon (gambar di peta, tempel GeoJSON/KML/WKT/daftar koordinat, atau unggah file). Profil fisik, iklim 30 tahun, tanah, tutupan lahan vs sekitar 5 km, kemiringan, matriks 10 risiko (banjir, gambut, kebakaran, erosi, air asin, sawit/HGU, tambang, hutan, sawah dilindungi, permukiman), kesesuaian 23 komoditas, akses pasar & offtaker, skor kesiapan takeover dengan bendera merah, biaya perolehan (harga, pajak & balik nama, penyiapan lahan), daftar periksa due diligence bertaut ke BHUMI, SIGAP, GISTARU, OSS, InaRISK, Geoportal ESDM. Batas bisa diubah dengan menggeser titik sudut; lahan bisa disimpan dan diekspor (GeoJSON/KML), laporan bisa dicetak.
- Baru: tab **Rintis** — worksheet perencanaan usaha 13 model: broiler & petelur closed/open house, petelur umbaran (ayam bahagia), ayam kampung/KUB umbaran, lele & nila bioflok/RAS, hortikultura lahan terbuka/greenhouse/hidroponik (14 komoditas). Asumsi bersumber (harga 2026, ATAP 2024, jurnal) dan bisa diubah; kecocokan lokasi; penyesuaian asumsi otomatis menurut suhu, kesesuaian lahan, dan wilayah; simulasi kas 60 bulan, laba stabil, total dana dibutuhkan, balik modal, IRR, NPV, HPP, harga impas, sensitivitas tornado, serapan pasar lokal, kebutuhan lahan, perizinan & risiko; simpan & bandingkan skenario, ekspor CSV, cetak.
- Rintis tersinkron dengan Takeover: lahan yang sudah dianalisis otomatis menjadi lokasi worksheet; dari daftar kesesuaian komoditas di Takeover bisa langsung "rancang usaha".
- Metode baru didokumentasikan di `docs/METODE.md` §6–7.

## 13-12-2026 — v3.3 Tata letak analisis & peta tematik
- **Tata letak baru.** Desktop: rail ikon di sisi panel (semua bagian terlihat tanpa menggulir tab), tombol *Peta penuh* untuk menyembunyikan panel. HP: peta layar penuh dengan **bottom sheet** yang bisa digeser (ringkas · setengah · penuh); KPI dan tab selalu terlihat di posisi ringkas. "Cocokkan bisnis" dan "Lapangan" digabung menjadi tab **Aksi**.
- **Kontrol peta terpadu.** Toolbar kanan (zoom, lokasi saya, tampilkan area, lapisan, legenda, peta penuh) dan panel **Lapisan**: 6 peta dasar (Otomatis, Terang, Gelap, Jalan, Satelit, Topografi), lapisan tematik + opasitas, titik per kategori dengan jumlah, kelompokkan titik, peta panas per lensa, area & rute.
- **Legenda dinamis**: hanya kategori yang aktif beserta jumlahnya; lapisan tematik dengan satuan, kelas, dan porsi luas/penduduk per kelas; berganti ke peran rantai nilai saat tab Usaha dibuka.
- **Lapisan tematik sesuai standar geo-dataviz**: kelas tetap yang bisa dibandingkan antar lokasi, palet ColorBrewer & ESA WorldCover yang aman buta warna (RWI tidak lagi merah-hijau, kesesuaian N kini abu, bukan merah yang menutupi peta), label peta dasar di atas data, ketuk peta untuk membaca nilai sel.
- Lapisan baru **Celah layanan pasar**: penduduk yang tinggal 2–5, 5–10, ≥10 km dari pasar fisik terdekat.
- Titik peta memakai satu palet tiga lensa (warna + bentuk); warna sumber data dihapus (sumber tetap ada di popup).
- **Ringkasan jadi dasbor**: gauge skor + tiga sub-skor, metrik kunci (penduduk per pasar, % penduduk jauh dari pasar, pembeli besar, pekerja perusahaan, lahan sesuai), peringkat 8 usaha tematik, sebaran titik & penduduk per jarak, komoditas teratas, tabel peluang per komoditas. Teks naratif dipindah ke bagian lipat.
- Ketuk peta kini membuka popup (nilai lapisan + "Pindai di sini") sehingga tidak ada pindai tak sengaja.
- Pesan status hilang otomatis; metode visualisasi peta didokumentasikan di `docs/METODE.md` §4.

## 13-12-2026 — v3.2 Lahan & iklim, kantong konsumen
- Baru: tab **Lahan & iklim** dari atlas 1 km Jawa & Kalimantan (`data/atlas/`, workflow `Bangun atlas lahan & iklim`): elevasi & kemiringan (Copernicus DEM), tutupan lahan, air & permukiman (ESA WorldCover 2021), iklim normal & bulan kering/basah (CHELSA 1981–2010), pH/tekstur/indikasi gambut (SoilGrids), kebun sawit industri & rakyat (Descals et al.), tapak tambang (Maus et al.).
- Baru: **tren cuaca** 1991–kini dari NASA POWER (hujan & suhu per dekade, pola bulanan, anomali 5 tahun terakhir) dengan grafik.
- Baru: **kesesuaian lahan** 23 komoditas/usaha (padi, jagung, singkong, cabai, bawang, sayur dataran tinggi/rendah, kopi robusta/arabika, kakao, sawit, karet, kelapa, durian, pisang, jeruk, nanas, alpukat, lada, kolam ikan, tambak, kandang ayam, sapi) dengan kelas S1–N, lahan tersedia, dan faktor pembatas (metode faktor pembatas FAO).
- Baru: **lapisan peta** kesesuaian, tutupan lahan, elevasi, curah hujan, sawit & tambang, kepadatan penduduk, dan indeks kekayaan relatif.
- Baru: **Kantong konsumen** di tab Konsumen: pusat kepadatan penduduk, kampus, kos/asrama, perumahan, daya beli relatif (Meta RWI), dan untuk sentra kebun/tambang **perkiraan pekerja perusahaan** (kebun sawit, PKS, tambang) beserta lokasi kantor kebun/site.
- Skor usaha tematik kini memperhitungkan kesesuaian lahan & iklim serta lokasi perusahaan sebagai pembeli B2B. Analisis AI menerima ringkasan lahan dan demografi.
- Data OSM & Overture kini juga menyimpan kampus, kos, perumahan (dengan luas), lokasi kebun/tambang/kawasan industri.
- Dokumentasi metode & teknologi: `docs/METODE.md`.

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

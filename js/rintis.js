/* REJEKI — Rintis: worksheet perencanaan usaha sebelum membangun.
   Sektor: unggas (closed house / open house / umbaran), ikan air tawar (bioflok & RAS: lele, nila), hortikultura (lahan terbuka, greenhouse, hidroponik).
   Asumsi bawaan bersumber (lihat SRC) dan bisa diubah; kecocokan lokasi & penyesuaian asumsi memakai data lahan takeover atau area pindai.
   Keuangan: simulasi arus kas bulanan 60 bulan → laba/rugi tahunan, NPV, IRR, balik modal, dana puncak, BEP, sensitivitas. */
(() => {
const R = window.REJEKI; if (!R?.api) return;
const A = R.api, S = R.S, CFG = R.CFG;
const {$, $$, esc, LS, fmtN, fmtBig, fmtDec, status, activateTab, LAHAN, TH} = A;
const rp = n => n == null || !isFinite(n) ? '–' : (n < 0 ? '−' : '') + 'Rp ' + fmtBig(Math.abs(n));
const pct = (v, d = 0) => v == null || !isFinite(v) ? '–' : (v * 100).toFixed(d).replace('.', ',') + '%';
const fr = (x, [a, b, c, d]) => { if (x == null || isNaN(x)) return null; if (x >= b && x <= c) return 1; if (x < b) return b === a ? (x >= a ? 1 : 0) : Math.max(0, (x - a) / (b - a)); return d === c ? (x <= d ? 1 : 0) : Math.max(0, (d - x) / (d - c)); };
const sat = (x, k) => 1 - Math.exp(-x / k);
const MO = 30.44;

/* ---------- sumber angka acuan ---------- */
const SRC = {
  lb: {l: 'Livebird rata-rata Jan–Agu 2026 Rp20.652/kg; rekor Agu Rp24.351/kg (Kabar Bursa/Bisnis, data Mirae Asset)', u: 'https://market.bisnis.com/read/20260918/189/2005177/harga-ayam-naik-30-prospek-emiten-unggas-menguat'},
  doc: {l: 'DOC broiler rata-rata Jan–Agu 2026 Rp5.992/ekor, Agu Rp7.275/ekor (Bisnis.com)', u: 'https://market.bisnis.com/read/20260918/189/2005177/harga-ayam-naik-30-prospek-emiten-unggas-menguat'},
  pakanb: {l: 'Pakan broiler pabrik ±Rp9.500/kg (GOPAN, Kontan Agu 2026); simulasi GPMT Rp9.754/kg Agu 2026', u: 'https://industri.kontan.co.id/news/harga-ayam-hidup-naik-apa-penyebabnya'},
  bep: {l: 'HPP peternak broiler Rp23.000–23.500/kg (Permindo, detik Okt 2026)', u: 'https://finance.detik.com/berita-ekonomi-bisnis/d-8691259/harga-ayam-di-kandang-anjlok-lagi'},
  ip: {l: 'IP closed house 351,9 vs open house 320,6 (Jurnal Unpad)', u: 'https://journals.unpad.ac.id/jnttip/article/download/46766/20600'},
  fcrch: {l: 'Closed house: FCR 1,45, bobot 2,16 kg umur 35 hari (Polije 2026)', u: 'https://sipora.polije.ac.id/59424/1/RINGKASAN%20TA.pdf'},
  chcap: {l: 'Kandang CH 12×120 m Rp1,38 M + genset 25 kVA Rp160 jt + sumur & listrik (proposal usaha CH)', u: 'https://pubhtml5.com/dkts/hrti/basic/'},
  plasma: {l: 'Pendapatan plasma CH Rp1.824–3.491/ekor/periode (UGM 2022, mitra Ciomas)', u: 'https://etd.repository.ugm.ac.id/home/detail_pencarian_downloadfiles/1105761'},
  ohcap: {l: 'Investasi open house 3.000 ekor Rp16.835/ekor (bahan ajar UMM; disesuaikan inflasi)', u: 'https://lms.umm.ac.id/mod/resource/view.php?id=27871'},
  telur: {l: 'Telur di peternak Rp23.676/kg (Bapanas, 21 Jul 2026); harga acuan minimum Rp24.000/kg (Kementan, 15 Jul 2026)', u: 'https://industri.kontan.co.id/news/bapanas-harga-telur-ayam-mulai-pulih-pemerintah-jaga-peternak-dari-ancaman-rugi'},
  pakanl: {l: 'Pakan jadi layer Rp7.800–8.000/kg; telur di peternak Rp19.000–22.000/kg (APLN, Kontan Okt 2026)', u: 'https://industri.kontan.co.id/news/peternak-ayam-petelur-afkir-35-ayam-produktif-harga-telur-tak-kunjung-naik'},
  intake: {l: 'Kebutuhan pakan ayam petelur produktif 80–120 g/ekor/hari (Direktorat Pakan, Mar 2026)', u: 'https://repository.pertanian.go.id/bitstreams/93848f6f-df9f-45f9-838b-0d70dd5021e6/download'},
  cf: {l: 'Telur ayam bebas sangkar >Rp32.000/kg vs telur biasa ±Rp25.000 (Mongabay 2025)', u: 'https://mongabay.co.id/2025/09/06/mengenal-kelompok-peternak-ayam-tanpa-sangkar-di-jogja/amp/'},
  cfguide: {l: 'Pedoman sistem produksi ayam petelur bebas sangkar (Ditjen PKH)', u: 'https://ditjenpkh.pertanian.go.id/storage/master/file/aONroQaT_BUKU_CageFree.pdf'},
  lele: {l: 'Lele kolam bulat Ø3 m: 800 ekor/m³, 105 hari, 88 kg/m³, FCR 1,03 (UGM)', u: 'https://etd.repository.ugm.ac.id/home/detail_pencarian_downloadfiles/1541796'},
  lele2: {l: 'Lele bak Ø3 m: 696 ekor/m³, 80–105 hari, 5–8 ekor/kg, FCR 1,11, SR 85,4%, R/C 1,2 (UGM, Bantul)', u: 'https://etd.repository.ugm.ac.id/home/detail_pencarian_downloadfiles/1540064'},
  kolam: {l: 'Tata letak kolam bulat butuh ±12,25 m² per kolam (UGM)', u: 'https://etd.repository.ugm.ac.id/penelitian/detail/257864'},
  nila: {l: 'Nila bioflok 120 ekor/m³: FCR 1,07, SR 97,8% (Undip)', u: 'https://ejournal2.undip.ac.id/index.php/sat/article/download/11824/pdf'},
  nilakkp: {l: 'Juknis bantuan bioflok KKP: target nila maks 112 kg/kolam/siklus; SR bioflok nila ±90%', u: 'https://www.kkp.go.id/storage/Materi/petunjuk-teknis-penyaluran-bantuan-pemerintah-sarana-dan-prasarana-budi-daya-ikan-lele-atau-ikan-nila-sistem-bioflok-tahun-anggaran-202568b90185f0b3b/materi-68b9018602919.pdf'},
  nilap: {l: 'Harga nila di produsen Rp26.667/kg (2024, Indramayu)', u: 'https://agriwiralodra.unwir.ac.id/index.php/agriwiralodra/article/download/181/101/804'},
  pakani: {l: 'Pelet ikan komersial Rp13.000–14.000/kg (Semnas ITI 2025)', u: 'https://semnas.iti.ac.id/tpx/index.php/c/article/download/464/145/977'},
  ras: {l: 'RAS: FCR 1,08 dan payback < masa usaha (Torani, Unhas)', u: 'https://journal.unhas.ac.id/index.php/torani/article/view/50655/14639'},
  atap: {l: 'Produktivitas nasional 2024: cabai rawit 8,18 t/ha, cabai besar 10,62, bawang merah 11,05, tomat 19,54, terung 14,19, mentimun 10,44, sawi 9,99, kangkung 5,59, kacang panjang 7,31 (ATAP Hortikultura 2024)', u: 'https://hortikultura.pertanian.go.id/wp-content/uploads/2025/08/buku_ATAP_2024.pdf'},
  hap: {l: 'Harga acuan konsumen cabai rawit Rp40.000–57.000/kg, cabai keriting Rp37.000–55.000/kg (Panel Harga Bapanas)', u: 'https://www.industry.co.id/read/160255/harga-cabai-rawit-rp82-ribu-jelang-nataru-ini-daftar-harga-pangan'},
  melon: {l: 'Melon premium GH 160 m²: 554 tanaman, 598 kg, Rp35.000/kg, investasi Rp95,7 jt (Pertanian.go.id)', u: 'https://repository.pertanian.go.id/handle/123456789/24542'},
  selada: {l: 'Selada NFT 560 m²: 8 periode/thn, 4.800 kg, penerimaan Rp144 jt (Polije 2026)', u: 'https://sipora.polije.ac.id/56761/'},
  pakcoy: {l: 'Pakcoy DFT 1.000 lubang: 134 kg/periode, Rp8.908/kg (Kementan)', u: 'https://repository.pertanian.go.id/bitstreams/d0337a53-4ef3-4ecf-8853-58ebed4c7611/download'},
  gambut: {l: 'PP 57/2016: gambut ≥3 m dalam KHG ditetapkan fungsi lindung', u: 'https://peraturan.bpk.go.id/Download/27762/PP%20Nomor%2057%20Tahun%202016.pdf'},
  gfp: {l: 'Permentan 31/2014 Pedoman Budi Daya Ayam Pedaging & Petelur yang Baik', u: 'https://peraturan.go.id/files/bn259-2014.pdf'},
};
const s = k => SRC[k] ? k : null;

/* ---------- parameter: [kunci, label, satuan, bawaan, grup, sumber, {min,max,step}] ---------- */
const P_ = (k, l, u, v, g, src, o = {}) => ({k, l, u, v, g, src: src || null, ...o});
const GL = {skala: 'Skala', tek: 'Teknis', harga: 'Harga', biaya: 'Biaya operasional', inv: 'Investasi', pola: 'Pola usaha'};
const KAL = ctx => ctx?.reg === 'kal';

/* ===== UNGGAS ===== */
const broilerP = (ch) => [
  P_('pola', 'Pola usaha', '', 'mandiri', 'pola', s('plasma'), {opt: [['mandiri', 'Mandiri (beli DOC & pakan, jual sendiri)'], ['mitra', 'Kemitraan / plasma (fee per ekor)']]}),
  P_('cap', 'Populasi per siklus', 'ekor', ch ? 20000 : 5000, 'skala', null, {step: 500}),
  P_('days', 'Lama pemeliharaan', 'hari', 35, 'tek', s('fcrch')),
  P_('gap', 'Istirahat kandang', 'hari', ch ? 18 : 21, 'tek'),
  P_('mort', 'Deplesi / mortalitas', '%', ch ? 4 : 6.5, 'tek', s('ip'), {step: .5}),
  P_('bw', 'Bobot panen', 'kg/ekor', ch ? 2.05 : 1.9, 'tek', s('fcrch'), {step: .05}),
  P_('fcr', 'FCR (kg pakan/kg bobot)', '', ch ? 1.5 : 1.65, 'tek', s('fcrch'), {step: .01}),
  P_('dens', 'Kepadatan kandang', 'ekor/m²', ch ? 15 : 8, 'tek'),
  P_('doc', 'Harga DOC', 'Rp/ekor', 6500, 'harga', s('doc'), {step: 100}),
  P_('pakan', 'Harga pakan', 'Rp/kg', 9500, 'harga', s('pakanb'), {step: 100}),
  P_('lb', 'Harga jual ayam hidup', 'Rp/kg', 21000, 'harga', s('lb'), {step: 250, main: 1}),
  P_('fee', 'Fee plasma (bila kemitraan)', 'Rp/ekor panen', 3500, 'harga', s('plasma'), {step: 100}),
  P_('ovk', 'Obat, vaksin, vitamin', 'Rp/ekor', 900, 'biaya'),
  P_('ener', 'Listrik, pemanas, sekam', 'Rp/ekor', ch ? 1400 : 700, 'biaya'),
  P_('tk', 'Tenaga kandang', 'orang', ch ? 2 : 1, 'biaya'),
  P_('umr', 'Upah per orang', 'Rp/bulan', 3000000, 'biaya', null, {step: 100000}),
  P_('capu', 'Investasi kandang + peralatan', 'Rp/ekor kapasitas', ch ? 76000 : 25000, 'inv', s(ch ? 'chcap' : 'ohcap'), {step: 1000}),
  P_('cons', 'Masa pembangunan', 'bulan', ch ? 3 : 2, 'inv'),
];
function broiler(p, ctx){
  const alive = p.cap * (1 - p.mort / 100), kg = alive * p.bw, mitra = p.pola === 'mitra';
  const feed = kg * p.fcr * p.pakan, doc = p.cap * p.doc;
  return {
    cap: [{l: 'Bangunan kandang & gudang', v: p.cap * p.capu * .65, life: 15}, {l: 'Peralatan (pakan, minum, pemanas, kipas, genset)', v: p.cap * p.capu * .35, life: 7}],
    cyc: {days: p.days, gap: p.gap,
      start: mitra ? [{l: 'Biaya operasional siklus', v: p.cap * p.ener}] : [{l: 'DOC', v: doc}, {l: 'Pakan', v: feed}, {l: 'Obat & vaksin', v: p.cap * p.ovk}, {l: 'Listrik, pemanas, sekam', v: p.cap * p.ener}],
      end: mitra ? [{l: 'Fee kemitraan', v: alive * p.fee}] : [{l: 'Penjualan ayam hidup', v: kg * p.lb}]},
    fixed: [{l: 'Upah tenaga kandang', v: p.tk * p.umr}, {l: 'Pemeliharaan & lain-lain', v: p.cap * p.capu * .01 / 12}],
    start: p.cons, out: {q: kg, u: 'kg hidup', per: 'siklus', item: 'ayam', toItem: .72, l: 'Ayam hidup'},
    land: p.cap / p.dens * 3.2, unitCost: null, mainKey: mitra ? 'fee' : 'lb', mainQ: mitra ? alive : kg,
    sens: mitra ? ['fee', 'mort', 'ener', 'capu'] : ['lb', 'pakan', 'fcr', 'doc', 'mort', 'capu'],
  };
}
const layerP = (kind) => {
  const ch = kind === 'ch', fr_ = kind === 'fr';
  return [
    P_('pop', 'Populasi ayam', 'ekor', ch ? 10000 : fr_ ? 2000 : 5000, 'skala', null, {step: 100}),
    P_('lay', 'Masa produksi per flok', 'bulan', 18, 'tek'),
    P_('gap', 'Jeda ganti flok', 'hari', 30, 'tek'),
    P_('hd', 'Produksi telur rata-rata (hen-day)', '%', ch ? 82 : fr_ ? 70 : 78, 'tek', null, {step: .5}),
    P_('bpk', 'Butir per kg', 'butir', 16, 'tek'),
    P_('feedg', 'Konsumsi pakan', 'g/ekor/hari', fr_ ? 125 : 115, 'tek', s('intake')),
    P_('mortm', 'Mortalitas', '%/bulan', ch ? .5 : fr_ ? 1 : .7, 'tek', null, {step: .1}),
    P_('dens', fr_ ? 'Kepadatan kandang malam' : 'Kepadatan kandang', 'ekor/m²', ch ? 25 : fr_ ? 6 : 12, 'tek'),
    ...(fr_ ? [P_('outd', 'Lahan umbaran', 'm²/ekor', 4, 'tek', s('cfguide'))] : []),
    P_('pullet', 'Harga pullet siap bertelur', 'Rp/ekor', 75000, 'harga', null, {step: 1000}),
    P_('pakan', 'Harga pakan', 'Rp/kg', fr_ ? 8200 : 7900, 'harga', s('pakanl'), {step: 100}),
    P_('telur', fr_ ? 'Harga telur ayam bahagia' : 'Harga telur di kandang', 'Rp/kg', fr_ ? 32000 : 23000, 'harga', s(fr_ ? 'cf' : 'telur'), {step: 250, main: 1}),
    P_('afkir', 'Harga ayam afkir', 'Rp/ekor', 32000, 'harga', null, {step: 1000}),
    P_('ovk', 'Obat & vaksin', 'Rp/ekor/bulan', 300, 'biaya'),
    P_('ener', 'Listrik & air', 'Rp/ekor/bulan', ch ? 250 : 60, 'biaya'),
    P_('pack', 'Kemasan & pemasaran', 'Rp/kg telur', fr_ ? 2500 : 300, 'biaya'),
    P_('tk', 'Tenaga kandang', 'orang', Math.max(1, Math.round((ch ? 10000 : fr_ ? 2000 : 5000) / (ch ? 5000 : fr_ ? 1000 : 2500))), 'biaya'),
    P_('umr', 'Upah per orang', 'Rp/bulan', 3000000, 'biaya', null, {step: 100000}),
    P_('capu', 'Investasi kandang + peralatan', 'Rp/ekor', ch ? 120000 : fr_ ? 60000 : 55000, 'inv', fr_ ? s('cfguide') : null, {step: 1000}),
    P_('cons', 'Masa pembangunan', 'bulan', ch ? 4 : 2, 'inv'),
  ];
};
function layer(p, ctx, kind){
  const months = p.lay, avgPop = p.pop * (1 - p.mortm / 100 * months / 2), eggsMo = avgPop * p.hd / 100 * MO, kgMo = eggsMo / p.bpk;
  const feedMo = avgPop * p.feedg / 1000 * MO * p.pakan, endPop = p.pop * (1 - p.mortm / 100 * months);
  return {
    cap: [{l: 'Bangunan kandang', v: p.pop * p.capu * .6, life: 15}, {l: kind === 'fr' ? 'Sarang, tenggeran, pagar umbaran' : 'Baterai, pakan & minum otomatis', v: p.pop * p.capu * .4, life: 8}],
    cyc: {days: months * MO, gap: p.gap, start: [{l: 'Pullet', v: p.pop * p.pullet}],
      run: [{l: 'Penjualan telur', v: kgMo * p.telur}], runCost: [{l: 'Pakan', v: feedMo}, {l: 'Obat & vaksin', v: avgPop * p.ovk}, {l: 'Listrik & air', v: avgPop * p.ener}, {l: 'Kemasan & pemasaran', v: kgMo * p.pack}],
      end: [{l: 'Ayam afkir', v: endPop * p.afkir}]},
    fixed: [{l: 'Upah tenaga kandang', v: p.tk * p.umr}, {l: 'Pemeliharaan', v: p.pop * p.capu * .01 / 12}],
    start: p.cons, out: {q: kgMo * 12, u: 'kg telur', per: 'tahun', item: 'telur', toItem: p.bpk, l: 'Telur'},
    land: p.pop / p.dens * 2.5 + (kind === 'fr' ? p.pop * (p.outd || 4) : 0), mainKey: 'telur', mainQ: kgMo * 12,
    sens: ['telur', 'pakan', 'hd', 'pullet', 'capu'],
  };
}
const kubP = [
  P_('cap', 'Populasi per siklus', 'ekor', 2000, 'skala', null, {step: 100}),
  P_('days', 'Lama pemeliharaan', 'hari', 70, 'tek'), P_('gap', 'Istirahat kandang', 'hari', 20, 'tek'),
  P_('mort', 'Mortalitas', '%', 6, 'tek'), P_('bw', 'Bobot panen', 'kg/ekor', 1.0, 'tek', null, {step: .05}), P_('fcr', 'FCR', '', 2.8, 'tek', null, {step: .05}),
  P_('dens', 'Kepadatan kandang malam', 'ekor/m²', 8, 'tek'), P_('outd', 'Lahan umbaran', 'm²/ekor', 1, 'tek'),
  P_('doc', 'Harga DOC ayam kampung/KUB', 'Rp/ekor', 8000, 'harga', null, {step: 100}), P_('pakan', 'Harga pakan', 'Rp/kg', 8500, 'harga', null, {step: 100}),
  P_('lb', 'Harga jual ayam kampung hidup', 'Rp/kg', 38000, 'harga', null, {step: 500, main: 1}),
  P_('ovk', 'Obat & vaksin', 'Rp/ekor', 1200, 'biaya'), P_('tk', 'Tenaga kandang', 'orang', 1, 'biaya'), P_('umr', 'Upah per orang', 'Rp/bulan', 3000000, 'biaya', null, {step: 100000}),
  P_('capu', 'Investasi kandang + pagar umbaran', 'Rp/ekor kapasitas', 40000, 'inv', null, {step: 1000}), P_('cons', 'Masa pembangunan', 'bulan', 2, 'inv'),
];
function kub(p){
  const alive = p.cap * (1 - p.mort / 100), kg = alive * p.bw;
  return {cap: [{l: 'Kandang & pagar umbaran', v: p.cap * p.capu * .7, life: 10}, {l: 'Peralatan', v: p.cap * p.capu * .3, life: 5}],
    cyc: {days: p.days, gap: p.gap, start: [{l: 'DOC', v: p.cap * p.doc}, {l: 'Pakan', v: kg * p.fcr * p.pakan}, {l: 'Obat & vaksin', v: p.cap * p.ovk}], end: [{l: 'Penjualan ayam kampung', v: kg * p.lb}]},
    fixed: [{l: 'Upah', v: p.tk * p.umr}], start: p.cons, out: {q: kg, u: 'kg hidup', per: 'siklus', item: 'ayam', toItem: .7, l: 'Ayam kampung'},
    land: p.cap / p.dens * 2 + p.cap * p.outd, mainKey: 'lb', mainQ: kg, sens: ['lb', 'pakan', 'fcr', 'doc', 'mort']};
}

/* ===== IKAN ===== */
const fishP = (sp, sys) => {
  const lele = sp === 'lele', bf = sys === 'bf';
  return [
    ...(bf ? [P_('n', 'Jumlah kolam bulat', 'kolam', 10, 'skala'), P_('dia', 'Diameter kolam', 'm', 3, 'skala', null, {step: .5}), P_('dep', 'Kedalaman air', 'm', 1, 'skala', null, {step: .1})]
           : [P_('vol', 'Volume total tangki', 'm³', 60, 'skala', null, {step: 5})]),
    P_('dens', 'Padat tebar', 'ekor/m³', lele ? (bf ? 800 : 1000) : (bf ? 100 : 150), 'tek', s(lele ? 'lele' : 'nila')),
    P_('sr', 'Kelangsungan hidup (SR)', '%', lele ? (bf ? 85 : 90) : 90, 'tek', s(lele ? 'lele2' : 'nilakkp')),
    P_('days', 'Lama pemeliharaan', 'hari', lele ? (bf ? 100 : 90) : (bf ? 120 : 130), 'tek', s(lele ? 'lele2' : null)),
    P_('gap', 'Jeda persiapan kolam', 'hari', bf ? 15 : 10, 'tek'),
    P_('size', 'Ukuran panen', 'ekor/kg', lele ? 7 : 4, 'tek', s(lele ? 'lele2' : null), {step: .5}),
    P_('fcr', 'FCR', '', lele ? (bf ? 1.05 : 1.0) : (bf ? 1.1 : 1.15), 'tek', s(bf ? (lele ? 'lele' : 'nila') : 'ras'), {step: .01}),
    P_('benih', 'Harga benih', 'Rp/ekor', lele ? 250 : 400, 'harga', null, {step: 10}),
    P_('pakan', 'Harga pakan', 'Rp/kg', 13500, 'harga', s('pakani'), {step: 100}),
    P_('harga', 'Harga jual ikan', 'Rp/kg', lele ? 21000 : 27000, 'harga', s(lele ? null : 'nilap'), {step: 250, main: 1}),
    P_('prob', bf ? 'Probiotik, molase, kapur' : 'Bahan filter, garam, obat', 'Rp/kg ikan', bf ? 350 : 250, 'biaya'),
    P_('kwh', 'Energi listrik', 'kWh/kg ikan', bf ? 0.9 : (lele ? 1.5 : 2.0), 'biaya', null, {step: .1}),
    P_('tarif', 'Tarif listrik', 'Rp/kWh', 1700, 'biaya', null, {step: 50}),
    P_('tk', 'Tenaga kerja', 'orang', bf ? 1 : 2, 'biaya'), P_('umr', 'Upah per orang', 'Rp/bulan', 3000000, 'biaya', null, {step: 100000}),
    ...(bf ? [P_('capk', 'Investasi per kolam (rangka, terpal, aerasi)', 'Rp/kolam', 6500000, 'inv', null, {step: 250000}), P_('capx', 'Genset/blower cadangan & instalasi', 'Rp', 15000000, 'inv', null, {step: 500000})]
           : [P_('capm', 'Investasi RAS (tangki, filter mekanik & biologis, pompa, UV, blower)', 'Rp/m³', 3000000, 'inv', null, {step: 100000}), P_('capb', 'Bangunan/atap & instalasi listrik', 'Rp', 60000000, 'inv', null, {step: 1000000})]),
    P_('cons', 'Masa pembangunan', 'bulan', bf ? 1 : 3, 'inv'),
  ];
};
function fish(p, ctx, sp, sys){
  const bf = sys === 'bf', vol = bf ? p.n * Math.PI * (p.dia / 2) ** 2 * p.dep : p.vol, fry = vol * p.dens, kg = fry * p.sr / 100 / p.size;
  const runMo = p.days / MO;
  return {
    cap: bf ? [{l: 'Kolam bulat + aerasi', v: p.n * p.capk, life: 5}, {l: 'Genset/blower cadangan & instalasi', v: p.capx, life: 7}]
            : [{l: 'Sistem RAS (tangki, filter, pompa, UV)', v: vol * p.capm, life: 8}, {l: 'Bangunan & instalasi', v: p.capb, life: 15}],
    cyc: {days: p.days, gap: p.gap, start: [{l: 'Benih', v: fry * p.benih}],
      runCost: [{l: 'Pakan', v: kg * p.fcr * p.pakan / runMo}, {l: bf ? 'Probiotik & bahan' : 'Bahan filter & obat', v: kg * p.prob / runMo}, {l: 'Listrik', v: kg * p.kwh * p.tarif / runMo}],
      end: [{l: 'Penjualan ikan', v: kg * p.harga}]},
    fixed: [{l: 'Upah', v: p.tk * p.umr}], start: p.cons, vol,
    out: {q: kg, u: 'kg ikan', per: 'siklus', item: 'ikan_tawar', toItem: 1, l: sp === 'lele' ? 'Lele' : 'Nila'},
    land: bf ? p.n * 12.25 * 1.4 : vol / 1.2 * 2.2, mainKey: 'harga', mainQ: kg, sens: ['harga', 'pakan', 'fcr', 'sr', bf ? 'capk' : 'capm'],
  };
}

/* ===== HORTIKULTURA ===== */
const CR = LAHAN.CR;
const req = (o) => ({id: 'x', l: '', ...o});
const HC = [
  {id: 'cabai_rawit', l: 'Cabai rawit', it: 'cabai', rq: CR.cabai, lahan: {y: 8180, d: 240, g: 45, pr: 25000, c: 110e6}, gh: {y: 2.5, d: 240, g: 30, pr: 28000, c: 15000, cap: 250000}},
  {id: 'cabai_merah', l: 'Cabai merah besar/keriting', it: 'cabai', rq: CR.cabai, lahan: {y: 10620, d: 210, g: 40, pr: 20000, c: 100e6}, gh: {y: 3.0, d: 210, g: 30, pr: 23000, c: 15000, cap: 250000}},
  {id: 'bawang', l: 'Bawang merah', it: 'bawang', rq: CR.bawang, lahan: {y: 11050, d: 70, g: 20, pr: 22000, c: 120e6}},
  {id: 'tomat', l: 'Tomat', it: 'sayur', rq: req({elev: [0, 200, 1200, 1800], t: [15, 20, 27, 32], rain: [400, 700, 2000, 3000], dry: [-1, 1, 5, 7], ph: [5, 5.8, 7, 8], slope: [0, 0, 15, 25], dwater: [0, 0, 3, 10]}), lahan: {y: 19540, d: 110, g: 20, pr: 7000, c: 70e6}, gh: {y: 12, d: 180, g: 30, pr: 9000, c: 25000, cap: 250000}},
  {id: 'terong', l: 'Terong', it: 'sayur', rq: req({elev: [0, 0, 1000, 1500], t: [18, 22, 32, 35], rain: [600, 1000, 3000, 4000], ph: [5, 5.5, 7, 8], slope: [0, 0, 15, 25], dwater: [0, 0, 3, 10]}), lahan: {y: 14190, d: 120, g: 20, pr: 6000, c: 45e6}},
  {id: 'mentimun', l: 'Mentimun', it: 'sayur', rq: req({elev: [0, 0, 1000, 1500], t: [18, 22, 30, 35], rain: [600, 1000, 2500, 4000], ph: [5.5, 6, 7, 8], slope: [0, 0, 15, 25], dwater: [0, 0, 3, 10]}), lahan: {y: 10440, d: 70, g: 15, pr: 5000, c: 35e6}, gh: {y: 8, d: 90, g: 20, pr: 9000, c: 15000, cap: 250000}},
  {id: 'kacang_panjang', l: 'Kacang panjang', it: 'sayur', rq: req({elev: [0, 0, 800, 1500], t: [18, 22, 32, 35], rain: [600, 1000, 3000, 4500], ph: [5, 5.5, 7, 8], slope: [0, 0, 15, 25]}), lahan: {y: 7310, d: 75, g: 15, pr: 7000, c: 30e6}},
  {id: 'sawi', l: 'Sawi / caisim', it: 'sayur', rq: CR.sayur_rendah, lahan: {y: 9990, d: 40, g: 10, pr: 5000, c: 25e6}, hidro: {y: 2.5, d: 35, g: 7, pr: 12000, c: 9000, cap: 400000}},
  {id: 'pakcoy', l: 'Pakcoy', it: 'sayur', rq: CR.sayur_rendah, lahan: {y: 9990, d: 40, g: 10, pr: 6000, c: 25e6}, hidro: {y: 2.5, d: 35, g: 7, pr: 10000, c: 9000, cap: 400000, src: 'pakcoy'}},
  {id: 'kangkung', l: 'Kangkung', it: 'sayur', rq: CR.sayur_rendah, lahan: {y: 5590, d: 30, g: 7, pr: 5000, c: 15e6}, hidro: {y: 2.0, d: 25, g: 5, pr: 12000, c: 7000, cap: 400000}},
  {id: 'selada', l: 'Selada', it: 'sayur', rq: req({elev: [0, 500, 1500, 2200], t: [10, 15, 24, 30], rain: [600, 1000, 2500, 4000], ph: [5.5, 6, 7, 8], slope: [0, 0, 15, 25], dwater: [0, 0, 2, 6]}), lahan: {y: 8000, d: 50, g: 10, pr: 10000, c: 40e6}, hidro: {y: 1.0, d: 40, g: 5, pr: 30000, c: 10000, cap: 400000, src: 'selada'}},
  {id: 'melon', l: 'Melon', it: 'buah', rq: req({elev: [0, 0, 500, 1000], t: [20, 24, 30, 35], rain: [300, 600, 2000, 3000], dry: [-2, 2, 6, 8], ph: [5.5, 6, 7, 8], slope: [0, 0, 8, 15], dwater: [0, 0, 3, 10]}), lahan: {y: 15679, d: 70, g: 20, pr: 12000, c: 60e6}, gh: {y: 3.74, d: 75, g: 25, pr: 35000, c: 52000, cap: 600000, src: 'melon'}},
  {id: 'semangka', l: 'Semangka', it: 'buah', rq: req({elev: [0, 0, 500, 1000], t: [20, 24, 30, 35], rain: [300, 600, 2000, 3000], dry: [-2, 2, 6, 8], ph: [5.5, 6, 7, 8], slope: [0, 0, 8, 15]}), lahan: {y: 13512, d: 70, g: 20, pr: 5000, c: 45e6}},
  {id: 'pisang', l: 'Pisang', it: 'buah', rq: CR.pisang, lahan: {y: 25000, d: 365, g: 0, pr: 4000, c: 30e6, per: 1, est: 35e6}},
];
const HCM = Object.fromEntries(HC.map(c => [c.id, c]));
const SYS = {lahan: 'Lahan terbuka', gh: 'Greenhouse / screen house (tanah/polybag + irigasi tetes)', hidro: 'Hidroponik NFT/DFT dalam screen house'};
const hortiP = (sys, crop) => {
  const c = HCM[crop] || HC[0], d = c[sys] || c.lahan, land = sys === 'lahan';
  return [
    P_('crop', 'Komoditas', '', c.id, 'skala', null, {opt: HC.filter(x => x[sys]).map(x => [x.id, x.l])}),
    P_('area', land ? 'Luas tanam' : 'Luas bangunan produksi', land ? 'ha' : 'm²', land ? 1 : sys === 'gh' ? 1000 : 500, 'skala', null, {step: land ? .1 : 10}),
    P_('y', 'Hasil per musim', land ? 'kg/ha' : 'kg/m²', d.y, 'tek', s(d.src || (land ? 'atap' : null)), {step: land ? 100 : .1}),
    P_('d', d.per ? 'Panen' : 'Lama tanam s/d panen selesai', 'hari', d.d, 'tek'),
    P_('g', 'Jeda persiapan lahan', 'hari', d.g, 'tek'),
    P_('loss', 'Susut & tidak layak jual', '%', land ? 10 : 5, 'tek'),
    P_('pr', 'Harga jual di petani', 'Rp/kg', d.pr, 'harga', s(d.src || (crop.startsWith('cabai') ? 'hap' : null)), {step: 250, main: 1}),
    P_('c', land ? 'Biaya produksi per musim (benih, pupuk, pestisida, mulsa, upah harian)' : 'Biaya produksi per musim (benih, nutrisi/pupuk, media, listrik)', land ? 'Rp/ha' : 'Rp/m²', d.c, 'biaya', s(d.src), {step: land ? 1e6 : 500}),
    P_('tk', 'Tenaga tetap', 'orang', 1, 'biaya'), P_('umr', 'Upah per orang', 'Rp/bulan', 2800000, 'biaya', null, {step: 100000}),
    P_('sewa', 'Sewa lahan (0 bila milik sendiri)', 'Rp/ha/tahun', 0, 'biaya', null, {step: 500000}),
    ...(land ? [P_('capha', d.per ? 'Pembukaan kebun & bibit' : 'Peralatan & irigasi (pompa, sprayer, selang)', 'Rp/ha', d.est || 15e6, 'inv', null, {step: 1e6}), P_('capx', 'Gudang, sumur & lantai jemur', 'Rp', 40e6, 'inv', null, {step: 1e6})]
            : [P_('capm', sys === 'gh' ? 'Greenhouse + irigasi tetes' : 'Screen house + instalasi NFT/DFT', 'Rp/m²', d.cap, 'inv', s(d.src), {step: 10000}), P_('capx', 'Rumah semai, tandon, pompa, genset', 'Rp', 35e6, 'inv', null, {step: 1e6})]),
    P_('cons', 'Masa persiapan', 'bulan', land ? 1 : 2, 'inv'),
  ];
};
function horti(p, ctx, sys){
  const c = HCM[p.crop] || HC[0], land = sys === 'lahan', unitA = land ? p.area : p.area;
  const kg = p.y * unitA * (1 - p.loss / 100), per = !!c.lahan.per && land;
  const cap = land ? [{l: per ? 'Pembukaan kebun & bibit' : 'Peralatan & irigasi', v: p.capha * p.area, life: per ? 10 : 5}, {l: 'Gudang, sumur & lantai jemur', v: p.capx, life: 15}]
                   : [{l: sys === 'gh' ? 'Greenhouse + irigasi tetes' : 'Screen house + instalasi hidroponik', v: p.capm * p.area, life: 8}, {l: 'Rumah semai, tandon, pompa, genset', v: p.capx, life: 8}];
  const fixed = [{l: 'Upah tenaga tetap', v: p.tk * p.umr}, ...(p.sewa ? [{l: 'Sewa lahan', v: p.sewa * (land ? p.area : p.area / 1e4 * 1.3) / 12}] : [])];
  if (per) return {cap, cont: {delay: 11, rev: kg * p.pr / 12, cost: p.c * p.area / 12}, fixed, start: p.cons, out: {q: kg, u: 'kg', per: 'tahun', item: c.it, toItem: 1, l: c.l},
    land: p.area * 1e4, mainKey: 'pr', mainQ: kg, sens: ['pr', 'y', 'c', 'capha']};
  return {cap, cyc: {days: p.d, gap: p.g, start: [{l: 'Biaya produksi musim', v: p.c * unitA}], end: [{l: 'Penjualan ' + c.l.toLowerCase(), v: kg * p.pr}]},
    fixed, start: p.cons, out: {q: kg, u: 'kg', per: 'musim', item: c.it, toItem: 1, l: c.l},
    land: land ? p.area * 1e4 * 1.1 : p.area * 1.35, mainKey: 'pr', mainQ: kg, sens: ['pr', 'y', 'c', land ? 'capha' : 'capm']};
}

/* ---------- katalog model ---------- */
const SECT = {
  unggas: {l: 'Unggas', ic: '🐔', tema: {broiler: 'broiler', layer: 'petelur'}},
  ikan: {l: 'Ikan air tawar', ic: '🐟', tema: 'ikan'},
  horti: {l: 'Hortikultura', ic: '🥬', tema: 'sayur'},
};
const MODELS = [
  {id: 'broiler_ch', sec: 'unggas', l: 'Broiler closed house', d: 'Kandang tertutup, suhu terkendali, FCR & IP terbaik, modal besar', P: () => broilerP(true), f: (p, c) => broiler(p, c), lahan: 'ayam', tema: 'broiler', heat: 'ch'},
  {id: 'broiler_oh', sec: 'unggas', l: 'Broiler open house', d: 'Kandang terbuka panggung, modal kecil, rentan cuaca panas', P: () => broilerP(false), f: (p, c) => broiler(p, c), lahan: 'ayam', tema: 'broiler', heat: 'oh'},
  {id: 'layer_ch', sec: 'unggas', l: 'Petelur closed house', d: 'Baterai bertingkat otomatis, produksi stabil', P: () => layerP('ch'), f: (p, c) => layer(p, c, 'ch'), lahan: 'ayam', tema: 'petelur', heat: 'ch'},
  {id: 'layer_oh', sec: 'unggas', l: 'Petelur open house', d: 'Baterai konvensional, paling umum di peternak rakyat', P: () => layerP('oh'), f: (p, c) => layer(p, c, 'oh'), lahan: 'ayam', tema: 'petelur', heat: 'oh'},
  {id: 'layer_fr', sec: 'unggas', l: 'Petelur umbaran (ayam bahagia)', d: 'Bebas sangkar + lahan umbaran, telur premium, butuh pasar khusus', P: () => layerP('fr'), f: (p, c) => layer(p, c, 'fr'), lahan: 'ayam', tema: 'petelur', heat: 'oh', premium: 1},
  {id: 'kub_fr', sec: 'unggas', l: 'Ayam kampung/KUB umbaran', d: 'Pedaging lokal semi-intensif, harga tinggi, siklus 70 hari', P: () => kubP, f: kub, lahan: 'ayam', tema: 'broiler', heat: 'oh'},
  {id: 'lele_bf', sec: 'ikan', l: 'Lele bioflok', d: 'Kolam bulat terpal, padat tebar tinggi, hemat lahan & air', P: () => fishP('lele', 'bf'), f: (p, c) => fish(p, c, 'lele', 'bf'), lahan: 'kolam', tema: 'ikan', sp: 'lele'},
  {id: 'nila_bf', sec: 'ikan', l: 'Nila bioflok', d: 'Harga lebih tinggi dari lele, siklus lebih lama', P: () => fishP('nila', 'bf'), f: (p, c) => fish(p, c, 'nila', 'bf'), lahan: 'kolam', tema: 'ikan', sp: 'nila'},
  {id: 'lele_ras', sec: 'ikan', l: 'Lele RAS', d: 'Resirkulasi tertutup, produktivitas tertinggi, butuh listrik stabil', P: () => fishP('lele', 'ras'), f: (p, c) => fish(p, c, 'lele', 'ras'), lahan: 'kolam', tema: 'ikan', sp: 'lele', ras: 1},
  {id: 'nila_ras', sec: 'ikan', l: 'Nila RAS', d: 'Resirkulasi untuk nila, cocok dekat kota & air terbatas', P: () => fishP('nila', 'ras'), f: (p, c) => fish(p, c, 'nila', 'ras'), lahan: 'kolam', tema: 'ikan', sp: 'nila', ras: 1},
  {id: 'h_lahan', sec: 'horti', l: 'Lahan terbuka', d: 'Sayur & buah di lahan; hasil ikut iklim & tanah', P: c => hortiP('lahan', c), f: (p, c) => horti(p, c, 'lahan'), sys: 'lahan', tema: 'sayur'},
  {id: 'h_gh', sec: 'horti', l: 'Greenhouse / screen house', d: 'Cabai, tomat, mentimun, melon premium; terlindung hujan', P: c => hortiP('gh', c), f: (p, c) => horti(p, c, 'gh'), sys: 'gh', tema: 'sayur'},
  {id: 'h_hidro', sec: 'horti', l: 'Hidroponik', d: 'Selada, pakcoy, sawi, kangkung; panen 4–6 minggu', P: c => hortiP('hidro', c), f: (p, c) => horti(p, c, 'hidro'), sys: 'hidro', tema: 'sayur', premium: 1},
];
const MM = Object.fromEntries(MODELS.map(m => [m.id, m]));

/* ---------- konteks lokasi ---------- */
function siteCtx(){
  const src = W.src, tko = R.tko?.get();
  let P = null, risks = null, label = '', ha = null, c = null, kind = null;
  if (src !== 'scan' && tko){ P = tko.P; risks = tko.risks; ha = tko.ha; c = tko.c; label = `Lahan takeover “${esc(tko.name)}” (${fmtDec(ha, ha < 10 ? 2 : 1)} ha)`; kind = 'tko'; }
  else if (S.scanned && S.atlas?.n && R.tko?.profile){
    if (!S._rinP || S._rinP.n !== S.atlas.n || S._rinP.c !== S.center){ const n = S.atlas.n, w = new Float64Array(n).fill(1 / n); const pp = R.tko.profile(S.atlas, w); S._rinP = {n, c: S.center, P: pp, risks: R.tko.risks(pp, null)}; }
    P = S._rinP.P; risks = S._rinP.risks; c = [S.center.lat, S.center.lng]; label = `Area pindai ${esc(S.label || '')} (rata-rata ${S.mode === 'time' ? S.minutes + ' mnt' : S.radius + ' km'})`; kind = 'scan';
  }
  if (!c && S.center) c = [S.center.lat, S.center.lng];
  const reg = c ? (c[1] > 108.6 && c[0] > -4.3 ? 'kal' : c[0] < -5.6 && c[1] < 116 ? 'jawa' : 'lain') : null;
  return {P, risks, label, ha, c, kind, reg, tko};
}
const flood = ctx => ctx.risks?.find(r => r.id === 'banjir')?.lv ?? null;

/** Penyesuaian asumsi menurut lokasi (dapat dimatikan). Mengembalikan {k:{v, why}}. */
function locAdj(m, ctx){
  const out = {}, P = ctx.P; if (!W.adj) return out;
  const t = P?.tmean, kal = KAL(ctx);
  const pr = (k, f, why) => { out[k] = {f, why}; };
  if (m.sec === 'unggas' && t != null && !isNaN(t)){
    if (m.heat === 'oh' && t > 27){ const dT = t - 27; pr('fcr', 1 + .025 * dT, `suhu rata-rata ${fmtDec(t)}°C: cekaman panas menaikkan FCR`); pr('mort', 1 + .15 * dT, 'cekaman panas menaikkan kematian'); pr('mortm', 1 + .15 * dT, 'cekaman panas'); pr('hd', 1 - .015 * dT, 'cekaman panas menurunkan produksi telur'); }
    if (m.heat === 'ch' && t > 27) pr('ener', 1 + .08 * (t - 27), `suhu ${fmtDec(t)}°C: kipas & pendingin bekerja lebih keras`);
    if (t < 20) pr('ener', 1.25, `suhu ${fmtDec(t)}°C: biaya pemanas brooding lebih tinggi`);
  }
  if (m.sec === 'ikan' && t != null && !isNaN(t)){
    if (t < 25 && !m.ras) pr('days', 1 + .07 * (25 - t), `air lebih dingin (${fmtDec(t)}°C): pertumbuhan lebih lambat`);
    if (t > 31) pr('sr', .97, 'suhu tinggi: oksigen terlarut turun');
  }
  if (m.sec === 'horti' && P){
    const c = HCM[W.p.crop || W.crop] || HC[0];
    if (m.sys === 'lahan'){ const sc = suitOf(c, P); if (sc != null) pr('y', .55 + .45 * sc, `kesesuaian lahan & iklim ${Math.round(sc * 100)}/100 untuk ${c.l.toLowerCase()}`); }
    else if (t > 28 && /selada|pakcoy|sawi/.test(c.id)) pr('y', .85, `suhu ${fmtDec(t)}°C: sayur daun cepat berbunga/layu di dataran rendah panas`);
  }
  if (kal){ // ongkos angkut input & harga output di Kalimantan
    ['pakan', 'doc', 'pullet', 'benih'].forEach(k => pr(k, 1.08, 'Kalimantan: ongkos angkut input dari Jawa (asumsi +8%)'));
    ['lb', 'telur', 'harga'].forEach(k => pr(k, 1.08, 'Kalimantan: harga jual lokal umumnya lebih tinggi (asumsi +8%)'));
  }
  return out;
}
function suitOf(cropDef, P){
  if (!P || !cropDef.rq) return null;
  const cell = {elev: P.elev, tmean: P.tmean, precip: P.precip, dry: P.dry, ph: P.ph, slope: P.slope, dwater: P.dwater, dcoast: P.dcoast, soc: P.soc, built: P.lc?.built, grass: P.lc?.grass, shrub: P.lc?.shrub, crop: P.lc?.crop, clay: P.clay, dtown: P.dtown};
  return LAHAN.suit(cropDef.rq, cell).s;
}

/* ---------- worksheet aktif ---------- */
const W = Object.assign({sec: 'unggas', model: 'broiler_ch', p: {}, src: 'auto', adj: true, crop: 'cabai_rawit', name: ''}, LS.get('rintis_ws', {}));
const saveW = () => LS.set('rintis_ws', {...W, _last: undefined});
function params(){
  const m = MM[W.model], defs = m.P(W.p.crop || W.crop), ctx = siteCtx(), adj = locAdj(m, ctx), p = {}, meta = {};
  defs.forEach(d => { let v = d.v, why = null;
    if (adj[d.k] && typeof v === 'number'){ v = +(v * adj[d.k].f).toPrecision(4); why = adj[d.k].why; }
    const user = W.p[d.k]; p[d.k] = user != null && user !== '' ? (typeof d.v === 'number' ? +user : user) : v; meta[d.k] = {def: v, why, user: user != null && user !== ''}; });
  if (m.sec === 'horti' && p.crop !== (W.p.crop || W.crop)) p.crop = W.p.crop || W.crop;
  return {m, defs, p, meta, ctx};
}

/* ---------- simulasi keuangan ---------- */
const H = 60;
function simulate(m, p){
  const X = m.f(p, null), cf = new Float64Array(H), rev = new Float64Array(H), varc = new Float64Array(H), fix = new Float64Array(H);
  const capTot = X.cap.reduce((s2, c) => s2 + c.v, 0); cf[0] -= capTot;
  const st = Math.max(0, Math.round(X.start || 0));
  const fixMo = X.fixed.reduce((s2, c) => s2 + c.v, 0);
  for (let i = st; i < H; i++){ fix[i] += fixMo; }
  if (X.cyc){
    const len = X.cyc.days / MO, step = (X.cyc.days + X.cyc.gap) / MO, sc = X.cyc.start || [], ec = X.cyc.end || [], rc = X.cyc.run || [], rcc = X.cyc.runCost || [];
    const sum = a => a.reduce((s2, c) => s2 + c.v, 0), sC = sum(sc), eR = sum(ec), rR = sum(rc), rC = sum(rcc);
    for (let t = st; t + len < H; t += step){
      const s0 = Math.floor(t); varc[s0] += sC;
      if (rR || rC) for (let k = 0; k < Math.ceil(len) && s0 + k < H; k++){ const f = Math.max(0, Math.min(1, len - k)); rev[s0 + k] += rR * f; varc[s0 + k] += rC * f; }
      const e = Math.floor(t + len); if (e < H) rev[e] += eR; // siklus yang belum selesai di bulan 60 tidak dihitung
    }
  }
  if (X.cont){ for (let i = st; i < H; i++){ varc[i] += X.cont.cost; if (i >= st + X.cont.delay) rev[i] += X.cont.rev; } }
  X.cap.forEach(c => { for (let y = c.life; y * 12 < H; y += c.life) cf[y * 12] -= c.v; }); // penggantian aset
  const taxR = CFG.rinTax === false ? 0 : .005;
  for (let i = 0; i < H; i++) cf[i] += rev[i] - varc[i] - fix[i] - rev[i] * taxR;
  // tahunan
  const dep = X.cap.reduce((s2, c) => s2 + c.v / c.life, 0);
  const yrs = [0, 1, 2, 3, 4].map(y => { let r = 0, v = 0, f = 0, c = 0; for (let i = y * 12; i < y * 12 + 12; i++){ r += rev[i]; v += varc[i]; f += fix[i]; c += cf[i]; }
    const tax = r * taxR, ebitda = r - v - f - tax; return {r, v, f, tax, ebitda, dep, net: ebitda - dep, cash: c}; });
  // indikator
  let cum = 0, minC = 0, pay = null; const cumA = new Float64Array(H);
  for (let i = 0; i < H; i++){ cum += cf[i]; cumA[i] = cum; if (cum < minC) minC = cum; }
  let cross = null; for (let i = 1; i < H; i++) if (cumA[i] >= 0 && cumA[i - 1] < 0){ cross = i; break; }
  const rate = (CFG.rinRate ?? 12) / 100, rm = Math.pow(1 + rate, 1 / 12) - 1;
  const npvAt = r => cf.reduce((s2, v, i) => s2 + v / Math.pow(1 + r, i), 0) + (CFG.rinTV === false ? 0 : salvage(X) / Math.pow(1 + r, H));
  const npv = npvAt(rm);
  // IRR tahunan dari arus kas per tahun (lebih stabil daripada bulanan untuk usaha siklus)
  const ycf = [0, 1, 2, 3, 4].map(y => { let c = 0; for (let i = y * 12; i < y * 12 + 12; i++) c += cf[i] + (i === 0 ? capTot : 0); return c; });
  const sv = CFG.rinTV === false ? 0 : salvage(X);
  const npvY = r => -capTot + ycf.reduce((s2, v, i) => s2 + v / Math.pow(1 + r, i + .5), 0) + sv / Math.pow(1 + r, 5);
  let lo = -.95, hi = 5, irr = null; if (npvY(lo) > 0 && npvY(hi) < 0){ for (let k = 0; k < 80; k++){ const mid = (lo + hi) / 2; if (npvY(mid) > 0) lo = mid; else hi = mid; } irr = lo; }
  else if (npvY(lo) <= 0) irr = -1;
  // laba tahunan kondisi stabil (analitis per siklus, bebas efek potongan kalender)
  const steady = (() => { let r = 0, v = 0;
    if (X.cyc){ const n = 365 / (X.cyc.days + X.cyc.gap), len = X.cyc.days / MO, sm = a => (a || []).reduce((s2, c) => s2 + c.v, 0);
      r = n * (sm(X.cyc.end) + sm(X.cyc.run) * len); v = n * (sm(X.cyc.start) + sm(X.cyc.runCost) * len); }
    if (X.cont){ r += X.cont.rev * 12; v += X.cont.cost * 12; }
    const f = fixMo * 12, tax = r * taxR, ebitda = r - v - f - tax; return {r, v, f, tax, ebitda, dep, net: ebitda - dep}; })();
  const qYear = X.out.per === 'tahun' ? X.out.q : X.cyc ? X.out.q * 365 / (X.cyc.days + X.cyc.gap) : X.out.q;
  const totCost = steady.v + steady.f + steady.tax + steady.dep;
  pay = steady.ebitda > 0 ? capTot / steady.ebitda * 12 : null; // periode balik modal sederhana = investasi ÷ EBITDA tahunan
  return {X, cf, cumA, rev, varc, fix, yrs, capTot, minC, pay, cross, npv, irr, steady, qYear, hpp: qYear ? totCost / qYear : null, rc: totCost ? steady.r / totCost : null, dep};
}
const salvage = X => X.cap.reduce((s2, c) => { let lb = 0; for (let y = c.life; y * 12 < H; y += c.life) lb = y; return s2 + c.v * Math.max(0, 1 - (H / 12 - lb) / c.life); }, 0);
/** Harga impas (laba bersih tahun stabil = 0) dengan pendekatan linear. */
function bepPrice(m, p, base){
  const k = m.f(p).mainKey, v0 = p[k]; if (!v0) return null;
  const q = {...p, [k]: v0 * 1.1}, b = simulate(m, q).steady.net, a = base.steady.net, slope = (b - a) / (v0 * .1);
  return slope > 0 ? v0 - a / slope : null;
}
function tornado(m, p, base, keys, defs){
  return keys.filter(k => typeof p[k] === 'number' && p[k]).map(k => {
    const lo = simulate(m, {...p, [k]: p[k] * .9}).steady.net, hi = simulate(m, {...p, [k]: p[k] * 1.1}).steady.net;
    return {k, l: defs.find(d => d.k === k)?.l || k, lo: lo - base.steady.net, hi: hi - base.steady.net};
  }).sort((a, b) => (Math.abs(b.hi - b.lo)) - (Math.abs(a.hi - a.lo)));
}

/* ---------- kecocokan lokasi ---------- */
function fitRows(m, p, ctx){
  const P = ctx.P, rows = []; if (!P) return rows;
  const add = (l, v, sc, note, w = 1) => { if (sc == null) return; rows.push({l, v, s: Math.max(0, Math.min(1, sc)), note, w}); };
  const fl = flood(ctx);
  if (m.sec === 'unggas'){
    const sc = fr(P.tmean, [15, 18, 27, 32]);
    add('Suhu udara', fmtDec(P.tmean) + '°C', sc == null ? null : m.heat === 'ch' ? Math.max(.6, sc) : sc, m.heat === 'ch' ? 'Closed house mengatasi panas, tapi biaya listrik naik' : 'Optimal 18–27°C; di atas itu FCR & kematian naik', 1.5);
    add('Ketinggian', fmtN(P.elev) + ' m', fr(P.elev, [0, 0, 1200, 2000]), 'Dataran tinggi sejuk lebih nyaman, akses pakan bisa lebih mahal');
    add('Kepadatan bangunan', pct(P.lc?.built), fr((P.lc?.built || 0) * 100, [0, 0, 8, 30]), 'Jauhi permukiman (bau, lalat) — cek RTRW & Permentan 31/2014', 1.2);
    add('Akses ke kota', fmtN(P.dtown) + ' km', fr(P.dtown, [0, 0, 15, 45]), 'Pengiriman DOC, pakan, dan panen tiap siklus');
    if (m.premium) add('Daya beli sekitar (RWI)', isNaN(P.rwi) ? '–' : fmtDec(P.rwi, 2), fr(P.rwi, [-1.2, -.1, 2, 3]), 'Telur premium butuh konsumen kota menengah-atas, hotel, kafe', 1.2);
  }
  if (m.sec === 'ikan'){
    add('Suhu air (≈ udara)', fmtDec(P.tmean) + '°C', fr(P.tmean, [20, 25, 31, 34]), 'Lele & nila optimal 25–31°C', 1.3);
    add('Sumber air', fmtDec(P.dwater) + ' km ke air permukaan', m.ras ? fr(P.dwater, [0, 0, 5, 15]) : fr(P.dwater, [0, 0, 2, 6]), m.ras ? 'RAS hemat air, cukup sumur bor' : 'Bioflok butuh air awal & tambahan; uji debit sumur', 1.3);
    add('Akses ke kota / listrik', fmtN(P.dtown) + ' km', fr(P.dtown, [0, 0, 10, 35]), m.ras ? 'RAS wajib listrik stabil 24 jam + genset' : 'Aerasi 24 jam — siapkan genset', m.ras ? 1.4 : 1);
  }
  if (m.sec === 'horti'){
    const c = HCM[p.crop] || HC[0], sc = suitOf(c, P);
    if (m.sys === 'lahan'){ add(`Kesesuaian lahan & iklim ${c.l.toLowerCase()}`, sc == null ? '–' : Math.round(sc * 100) + '/100', sc, 'Elevasi, suhu, hujan, bulan kering, pH, lereng (metode faktor pembatas FAO)', 2);
      add('Curah hujan', fmtN(P.precip) + ' mm/thn', fr(P.precip, [500, 900, 2800, 4000]), 'Hujan berlebih memicu penyakit (antraknosa cabai, busuk buah)');
      add('Sumber air irigasi', fmtDec(P.dwater) + ' km', fr(P.dwater, [0, 0, 2, 8]), 'Musim kemarau butuh sumur/embung');
      add('Gambut', pct(P.peat), 1 - (P.peat || 0), 'Gambut perlu ameliorasi (kapur, pupuk kandang) & drainase terkendali'); }
    else { add('Suhu udara', fmtDec(P.tmean) + '°C', /selada|pakcoy|sawi/.test(c.id) ? fr(P.tmean, [14, 17, 26, 31]) : fr(P.tmean, [16, 20, 30, 34]), 'Rumah tanam di dataran rendah panas butuh ventilasi/paranet', 1.3);
      add('Akses ke kota', fmtN(P.dtown) + ' km', fr(P.dtown, [0, 0, 15, 40]), 'Sayur daun & melon premium harus cepat sampai ke pembeli', 1.2);
      if (m.premium || c.id === 'melon') add('Daya beli sekitar (RWI)', isNaN(P.rwi) ? '–' : fmtDec(P.rwi, 2), fr(P.rwi, [-1.2, -.1, 2, 3]), 'Produk premium: supermarket, hotel, kafe, toko buah'); }
  }
  add('Kemiringan', fmtDec(P.slope) + '°', fr(P.slope, m.sec === 'horti' && m.sys === 'lahan' ? [0, 0, 8, 20] : [0, 0, 4, 12]), 'Bangunan/kolam butuh lahan datar; lereng menambah biaya cut & fill');
  if (fl != null) add('Risiko banjir/genangan', ['rendah', 'sedang', 'tinggi'][fl], [1, .55, .15][fl], 'Tinggikan lantai/kolam & drainase', 1.3);
  if (P.peat > .02) add('Indikasi gambut', pct(P.peat), 1 - Math.min(1, P.peat * 1.3), 'Fondasi bangunan di gambut mahal; cek fungsi lindung (PP 57/2016)');
  // pasar
  const tm = m.tema, e = S.scanned && TH[tm] ? A.themeEval(TH[tm]) : null;
  if (e){
    if (e.lq != null) add(`Pasokan ${e.provName || 'provinsi'}`, Math.round(e.lq * 100) + '% rata-rata nasional', e.lq < .6 ? 1 : e.lq < 1.2 ? .7 : .45, e.lq < .6 ? 'Produksi lokal rendah: peluang menggantikan pasokan luar daerah' : 'Pasokan provinsi sudah besar: bersaing harga', 1.2);
    add('Offtaker & pembeli tematik', fmtN(e.by.off.length) + ' offtaker · ' + fmtN(e.by.end.length) + ' pengguna', sat(e.by.off.length + .3 * e.by.end.length, 6), 'Dari hasil pindai di sekitar titik', 1.2);
  }
  return rows;
}

/* ---------- serapan pasar ---------- */
function absorption(m, sim){
  const it = sim.X.out.item, tm = it === 'buah' ? 'buah' : m.tema;
  if (!S.scanned || !TH[tm]) return null;
  const e = A.themeEval(TH[tm]), d = e.dem.find(x => x.id === it) || (it === 'buah' ? null : e.dem[0]);
  let dem = d ? d.mo * 12 : null, u = d?.u;
  if (!dem && it === 'buah' && S.pop){ const w = A.TEMA.itemWk('buah', S.county); if (w){ dem = w.wk * 52.143 * S.pop.total; u = 'kg'; } }
  if (!dem) return null;
  const prod = sim.qYear * (sim.X.out.toItem || 1);
  return {prod, dem, u, share: prod / dem, l: d?.l || 'Buah-buahan', P: S.pop?.total, off: e.by.off.length, end: e.by.end.length, nProd: e.nProd, top: e.by.off.slice(0, 5).map(x => x.p)};
}

/* ---------- perizinan & risiko ---------- */
const PERMIT = {
  unggas: ['NIB & KBLI peternakan ayam (OSS); skala menengah-besar wajib PKKPR & persetujuan lingkungan (SPPL/UKL-UPL)', 'Lokasi sesuai RTRW, jauh dari permukiman; ikuti Permentan 31/2014 budi daya ayam yang baik', 'Sertifikat NKV (Nomor Kontrol Veteriner) bila memasok pasar modern/SPPG', 'Biosekuriti: pagar, desinfeksi, kandang karantina; vaksinasi ND, AI, Gumboro', 'Pengelolaan kotoran (kompos/BSF) untuk mencegah keluhan bau & lalat'],
  ikan: ['NIB & KBLI pembesaran ikan air tawar (OSS)', 'Sertifikat CBIB (Cara Budidaya Ikan yang Baik) dari dinas perikanan untuk pasar modern/ekspor', 'Izin pengambilan air tanah bila debit besar', 'Pengelolaan limbah air kolam (endapan bioflok untuk pupuk)', 'Asuransi usaha perikanan (AUPKecil) bila tersedia'],
  horti: ['NIB & KBLI hortikultura (OSS); registrasi kebun/lahan usaha', 'Sertifikasi Prima 3 / GAP & registrasi rumah kemas untuk supermarket', 'Benih bersertifikat (label biru/ungu)', 'Pestisida terdaftar & catatan penggunaan (batas residu)', 'Kontrak dengan pengepul/supermarket/SPPG sebelum tanam skala besar'],
};
const RISK = {
  unggas: [['Harga ayam/telur anjlok di bawah HPP (sering di Jawa saat pasokan berlebih)', 'Kemitraan atau kontrak SPPG/RPA, jual langsung ke warung & katering, diversifikasi umur panen'], ['Kenaikan harga pakan & DOC', 'Beli kolektif via koperasi, pakan campur sendiri (layer), stok pakan saat harga turun'], ['Penyakit (AI, ND, Gumboro)', 'Biosekuriti ketat, vaksinasi terjadwal, all-in all-out'], ['Cekaman panas & listrik padam (closed house)', 'Genset otomatis, alarm suhu, atap insulasi'], ['Penolakan warga (bau)', 'Jarak aman, sabuk pohon, pengolahan kotoran']],
  ikan: [['Listrik padam → ikan mati massal dalam hitungan jam', 'Genset otomatis + aerator baterai, alarm DO'], ['Kualitas air (amonia, nitrit) & flok berlebih', 'Uji air rutin, buang endapan, padat tebar bertahap'], ['Harga lele turun saat panen serentak', 'Jadwal tebar bergilir per kolam, kontrak pecel lele/SPPG, olahan (fillet, abon)'], ['Benih kualitas rendah (SR rendah)', 'Beli dari balai/UPR bersertifikat, karantina benih'], ['Banjir menjebol kolam', 'Tinggikan dinding, jaring penutup']],
  horti: [['Harga sangat fluktuatif (cabai, bawang)', 'Tanam di luar musim puncak, kontrak harga, jual ke pasar induk & industri sambal'], ['Hama & penyakit (antraknosa, virus kuning, layu)', 'Varietas tahan, mulsa, rotasi, PHT'], ['Cuaca ekstrem (hujan berlebih/kemarau)', 'Greenhouse/naungan, drainase, irigasi tetes, embung'], ['Susut pascapanen tinggi (sayur daun)', 'Panen pagi, rantai dingin sederhana, pembeli dekat'], ['Ketersediaan tenaga kerja saat panen', 'Jadwal tanam bergilir, tenaga borongan']],
};

/* ---------- tampilan ---------- */
function svgCash(sim){
  const W0 = 640, H0 = 200, pad = {l: 56, r: 12, t: 12, b: 26}, iw = W0 - pad.l - pad.r, ih = H0 - pad.t - pad.b, c = sim.cumA;
  let mn = Math.min(0, ...c), mx = Math.max(0, ...c); if (mx === mn) mx = mn + 1;
  const x = i => pad.l + i / (H - 1) * iw, y = v => pad.t + (mx - v) / (mx - mn) * ih;
  const pts = Array.from(c, (v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = [mn, mn / 2, 0, mx / 2, mx].filter((v, i, a) => a.indexOf(v) === i);
  return `<svg viewBox="0 0 ${W0} ${H0}" class="cashc" role="img" aria-label="Arus kas kumulatif 60 bulan">
    <defs><clipPath id="cpos"><rect x="0" y="0" width="${W0}" height="${y(0)}"/></clipPath><clipPath id="cneg"><rect x="0" y="${y(0)}" width="${W0}" height="${H0}"/></clipPath></defs>
    ${ticks.map(v => `<line x1="${pad.l}" x2="${W0 - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)" ${v === 0 ? 'stroke-width="1.5" stroke="var(--mut)"' : ''}/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${rp(v).replace('Rp ', '')}</text>`).join('')}
    ${[0, 12, 24, 36, 48, 59].map(i => `<text x="${x(i)}" y="${H0 - 8}" text-anchor="middle" class="ax">${i === 59 ? 'bln 60' : 'bln ' + i}</text>`).join('')}
    <polygon points="${x(0)},${y(0)} ${pts} ${x(H - 1)},${y(0)}" fill="#1a7f37" opacity=".18" clip-path="url(#cpos)"/>
    <polygon points="${x(0)},${y(0)} ${pts} ${x(H - 1)},${y(0)}" fill="#c2410c" opacity=".18" clip-path="url(#cneg)"/>
    <polyline points="${pts}" fill="none" stroke="var(--teal)" stroke-width="2.2"/>
    ${sim.cross != null ? `<line x1="${x(sim.cross)}" x2="${x(sim.cross)}" y1="${pad.t}" y2="${pad.t + ih}" stroke="#1a7f37" stroke-dasharray="4 3"/><text x="${x(sim.cross) + 4}" y="${pad.t + 10}" class="ax" fill="#1a7f37">kas kumulatif positif</text>` : ''}
    ${(() => { const i = Array.from(c).indexOf(sim.minC); return i >= 0 && sim.minC < 0 ? `<circle cx="${x(i)}" cy="${y(sim.minC)}" r="4" fill="#c2410c"/><text x="${x(i) + 6}" y="${y(sim.minC) + 4}" class="ax" fill="#c2410c">dana puncak</text>` : ''; })()}
  </svg>`;
}
function render(){
  const el = $('#rinout'); if (!el) return;
  if (!MM[W.model] || MM[W.model].sec !== W.sec) W.model = MODELS.find(m => m.sec === W.sec).id;
  const {m, defs, p, meta, ctx} = params(), sim = simulate(m, p), X = sim.X;
  const fit = fitRows(m, p, ctx), fitScore = fit.length ? Math.round(100 * fit.reduce((a, r) => a + r.s * r.w, 0) / fit.reduce((a, r) => a + r.w, 0)) : null;
  const bep = bepPrice(m, p, sim), tor = tornado(m, p, sim, X.sens, defs), ab = absorption(m, sim);
  const mainDef = defs.find(d => d.k === X.mainKey);
  const st = sim.steady, haNeed = X.land / 1e4, haHave = ctx.kind === 'tko' ? ctx.ha : (+W.landHave || null);
  const kp = [
    ['Investasi awal', rp(sim.capTot), 'bangunan & peralatan'],
    ['Total dana dibutuhkan', rp(-sim.minC), 'investasi + modal kerja sampai arus kas positif', sim.minC < 0 ? '' : ''],
    ['Laba bersih / tahun', rp(st.net), 'kondisi stabil, setelah penyusutan & pajak', st.net < 0 ? 'hot' : ''],
    ['Balik modal', sim.pay != null ? fmtDec(sim.pay / 12, 1) + ' thn' : 'tidak kembali', 'investasi ÷ laba operasional (EBITDA)/thn', sim.pay == null || sim.pay > 48 ? 'hot' : ''],
    ['IRR', sim.irr === -1 ? '< −95%' : sim.irr != null ? pct(sim.irr, 1) : '–', `NPV ${rp(sim.npv)} @${CFG.rinRate ?? 12}%`, sim.irr != null && sim.irr < (CFG.rinRate ?? 12) / 100 ? 'hot' : ''],
    ['Kecocokan lokasi', fitScore != null ? fitScore + '/100' : '–', ctx.P ? (ctx.kind === 'tko' ? 'lahan takeover' : 'area pindai') : 'pilih lokasi', fitScore != null && fitScore < 50 ? 'hot' : ''],
  ];
  const groups = Object.keys(GL).filter(g => defs.some(d => d.g === g));
  const inp = d => { const mt = meta[d.k], v = p[d.k];
    const srcA = d.src ? `<a class="src" href="${SRC[d.src].u}" target="_blank" rel="noopener" title="${esc(SRC[d.src].l)}">sumber</a>` : '<span class="src asm" title="Asumsi REJEKI — ganti dengan angka setempat">asumsi</span>';
    const ctl = d.opt ? `<select class="inp" data-rp="${d.k}">${d.opt.map(([k, l]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : `<input class="inp" type="number" data-rp="${d.k}" value="${+(+v).toPrecision(6)}" step="${d.step || (Math.abs(d.v) >= 1000 ? 100 : Math.abs(d.v) >= 10 ? 1 : .1)}" min="${d.min ?? 0}">`;
    return `<label class="rf ${mt.user ? 'usr' : ''}"><span class="rl">${esc(d.l)}${d.u ? ` <i>${esc(d.u)}</i>` : ''}</span>${ctl}<span class="rm">${mt.why ? `<span class="adj" title="${esc(mt.why)}">disesuaikan lokasi</span>` : ''}${mt.user ? `<button type="button" class="lnk" data-rreset="${d.k}" title="Kembali ke ${esc(String(mt.def))}">reset</button>` : srcA}</span></label>`; };
  const costParts = (() => { const a = []; const X2 = sim.X, f = 365 / ((X2.cyc?.days || 365) + (X2.cyc?.gap || 0));
    if (X2.cyc){ (X2.cyc.start || []).forEach(c => a.push({l: c.l, v: c.v * f})); (X2.cyc.runCost || []).forEach(c => a.push({l: c.l, v: c.v * 12 * (X2.cyc.days / MO) / ((X2.cyc.days + X2.cyc.gap) / MO)})); }
    if (X2.cont) a.push({l: 'Biaya produksi', v: X2.cont.cost * 12});
    X2.fixed.forEach(c => a.push({l: c.l, v: c.v * 12})); a.push({l: 'Penyusutan', v: sim.dep}); a.push({l: 'Pajak UMKM 0,5%', v: st.tax});
    const t = a.reduce((s2, x) => s2 + x.v, 0) || 1; return a.filter(x => x.v > 0).map(x => ({...x, s: x.v / t})).sort((x, y) => y.v - x.v); })();
  const PAL = ['#0b5d63', '#2a9d8f', '#b7791f', '#c2410c', '#6b4fa0', '#2f5fb3', '#64748b', '#9db7d8', '#d9a52b'];
  const torMax = Math.max(1, ...tor.flatMap(t => [Math.abs(t.lo), Math.abs(t.hi)]));
  const saved = LS.get('rintis_saved', []);
  const srcOpts = [['auto', R.tko?.get() ? 'Lahan takeover (otomatis)' : 'Otomatis'], ['scan', 'Area pindai']];
  el.innerHTML = `
    <h2 class="sec">Rintis usaha</h2>
    <div class="seg rsec" role="group" aria-label="Sektor">${Object.entries(SECT).map(([k, v]) => `<button type="button" data-rsec="${k}" aria-pressed="${W.sec === k}">${v.ic} ${esc(v.l)}</button>`).join('')}</div>
    <div class="rmodels">${MODELS.filter(x => x.sec === W.sec).map(x => `<button type="button" class="rmod" data-rmod="${x.id}" aria-pressed="${W.model === x.id}"><b>${esc(x.l)}</b><span>${esc(x.d)}</span></button>`).join('')}</div>
    <div class="rsrc"><span>📍 ${ctx.P ? ctx.label : '<b>Belum ada data lokasi.</b> Pindai area atau analisis lahan di tab Takeover agar asumsi & kecocokan lokasi terisi otomatis.'}</span>
      <span class="bar"><select class="inp" id="rsrc" aria-label="Sumber data lokasi">${srcOpts.map(([k, l]) => `<option value="${k}" ${W.src === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="tg"><input type="checkbox" id="radj" ${W.adj ? 'checked' : ''}> Sesuaikan asumsi dengan lokasi</label></span></div>
    <div class="ktiles rk">${kp.map(([l, v, sub, h]) => `<div class="kt ${h || ''}"><b>${v}</b><span>${esc(l)}<br>${esc(sub)}</span></div>`).join('')}</div>
    <p class="note">${esc(X.out.l)}: ${fmtBig(X.out.q)} ${esc(X.out.u)} per ${X.out.per} · ±${fmtBig(sim.qYear)} ${esc(X.out.u)}/tahun · HPP ${rp(sim.hpp)}/${esc(X.out.u.split(' ')[0])} · harga impas ${bep ? rp(bep) : '–'}${mainDef ? ` vs ${esc(mainDef.l.toLowerCase())} ${rp(p[X.mainKey])}` : ''} · R/C ${sim.rc ? fmtDec(sim.rc, 2) : '–'}</p>

    <h3 class="dsec">Kecocokan lokasi ${fitScore != null ? `<small>${fitScore}/100 · ${ctx.kind === 'tko' ? 'lahan takeover' : 'rata-rata area pindai'}</small>` : ''}</h3>
    ${fit.length ? `<div class="scroll"><table class="t fit"><tr><th>Faktor</th><th>Kondisi</th><th></th><th>Catatan</th></tr>${fit.map(r => `<tr><td>${esc(r.l)}</td><td class="num">${esc(r.v)}</td><td><span class="lv ${r.s >= .75 ? 'ok' : r.s >= .45 ? 'warn' : 'bad'}">${r.s >= .75 ? 'Baik' : r.s >= .45 ? 'Cukup' : 'Lemah'}</span></td><td class="note">${esc(r.note)}</td></tr>`).join('')}</table></div>` : '<p class="note">Belum ada data lokasi.</p>'}

    <h3 class="dsec">Skala & asumsi <small>ubah angka sesuai penawaran & harga setempat · <b>sumber</b> = angka acuan terbit, <b>asumsi</b> = perkiraan REJEKI</small></h3>
    ${groups.map((g, i) => `<details class="rgrp" ${i < 3 ? 'open' : ''}><summary>${GL[g]}</summary><div class="rform">${defs.filter(d => d.g === g).map(inp).join('')}</div></details>`).join('')}
    <div class="bar rxl"><span class="note">Lebih nyaman mengisi di Excel? Unduh, ubah kolom kuning, lalu unggah kembali.</span><span class="rxlb"><button class="btn sm" data-ract="xlsx">⬇ Unduh Excel</button><button class="btn sm" data-ract="xlsxin">⬆ Unggah Excel</button></span></div>
    <div class="bar" style="margin-top:6px"><button class="btn sm" data-ract="resetall">Kembalikan semua asumsi</button>
      <label class="tg"><input type="checkbox" id="rtax" ${CFG.rinTax === false ? '' : 'checked'}> Pajak final UMKM 0,5% omzet</label>
      <label class="tg">Tingkat diskonto <input class="inp" type="number" id="rrate" value="${CFG.rinRate ?? 12}" min="0" max="40" step="1" style="width:64px;height:32px">%/thn</label></div>

    <h3 class="dsec">Arus kas kumulatif 5 tahun</h3>${svgCash(sim)}
    <div class="scroll"><table class="t yrs"><tr><th></th>${sim.yrs.map((y, i) => `<th class="num">Thn ${i + 1}</th>`).join('')}</tr>
      <tr><td>Penerimaan</td>${sim.yrs.map(y => `<td class="num">${rp(y.r)}</td>`).join('')}</tr>
      <tr><td>Biaya variabel</td>${sim.yrs.map(y => `<td class="num">${rp(-y.v)}</td>`).join('')}</tr>
      <tr><td>Biaya tetap</td>${sim.yrs.map(y => `<td class="num">${rp(-y.f)}</td>`).join('')}</tr>
      <tr><td>Pajak UMKM</td>${sim.yrs.map(y => `<td class="num">${rp(-y.tax)}</td>`).join('')}</tr>
      <tr><th>EBITDA</th>${sim.yrs.map(y => `<th class="num ${y.ebitda < 0 ? 'neg' : ''}">${rp(y.ebitda)}</th>`).join('')}</tr>
      <tr><td>Penyusutan</td>${sim.yrs.map(y => `<td class="num">${rp(-y.dep)}</td>`).join('')}</tr>
      <tr><th>Laba bersih</th>${sim.yrs.map(y => `<th class="num ${y.net < 0 ? 'neg' : ''}">${rp(y.net)}</th>`).join('')}</tr>
      <tr><td>Arus kas (termasuk investasi & ganti aset)</td>${sim.yrs.map(y => `<td class="num ${y.cash < 0 ? 'neg' : ''}">${rp(y.cash)}</td>`).join('')}</tr></table></div>
    <h3 class="dsec">Struktur biaya tahun stabil</h3>
    <div class="bandch"><span class="stk" style="height:18px">${costParts.map((c, i) => `<i style="width:${c.s * 100}%;background:${PAL[i % PAL.length]}" title="${esc(c.l)} ${pct(c.s)}"></i>`).join('')}</span>
      <span class="lgi">${costParts.map((c, i) => `<i style="background:${PAL[i % PAL.length]}"></i>${esc(c.l)} ${pct(c.s)}`).join(' ')}</span></div>
    <h3 class="dsec">Sensitivitas laba bersih <small>perubahan ±10% satu asumsi</small></h3>
    <div class="torn">${tor.map(t => { const a = Math.min(t.lo, t.hi), b = Math.max(t.lo, t.hi);
      return `<div class="tr"><span>${esc(t.l)}</span><span class="tt"><i class="z"></i><i class="n" style="left:${50 + Math.min(0, a) / torMax * 50}%;width:${(Math.min(0, b) - Math.min(0, a)) / torMax * 50}%"></i><i class="p" style="left:${50 + Math.max(0, a) / torMax * 50}%;width:${(Math.max(0, b) - Math.max(0, a)) / torMax * 50}%"></i></span><b>${rp(a)} s/d ${rp(b)}</b></div>`; }).join('')}</div>
    <p class="note">Batang terpanjang = asumsi paling menentukan; validasi angka itu lebih dulu di lapangan.</p>

    <h3 class="dsec">Serapan pasar & offtaker</h3>
    ${ab ? `<div class="bandch"><div class="br"><span class="bl">Produksi</span><span class="pp"><i style="width:${Math.min(100, ab.share * 100)}%;background:${ab.share > .25 ? 'var(--brick)' : 'var(--teal)'}"></i><em>${pct(ab.share, ab.share < .1 ? 1 : 0)} kebutuhan</em></span><span></span></div></div>
      <p class="note">Produksi ±${fmtBig(ab.prod)} ${esc(ab.u)}/thn vs kebutuhan rumah tangga ${esc(ab.l.toLowerCase())} ±${fmtBig(ab.dem)} ${esc(ab.u)}/thn untuk ±${fmtBig(ab.P)} penduduk di jangkauan pindai. ${ab.share > .25 ? '<b>Porsi besar:</b> perlu offtaker/pasar luar daerah atau kontrak sebelum membangun.' : ab.share > .1 ? 'Porsi sedang: siapkan 2–3 pembeli tetap.' : 'Porsi kecil: pasar lokal cukup menyerap.'} ${fmtN(ab.off)} offtaker & ${fmtN(ab.end)} pengguna tematik, ${fmtN(ab.nProd)} produsen sejenis terpetakan.</p>
      ${ab.top.length ? `<p class="note">Offtaker terkuat: ${ab.top.map(o => esc(o.name)).join(', ')}.</p>` : ''}` : '<p class="note">Pindai area untuk membandingkan produksi dengan kebutuhan pasar & daftar offtaker.</p>'}

    <h3 class="dsec">Kebutuhan lahan</h3>
    <div class="bandch"><div class="br"><span class="bl">Dibutuhkan</span><span class="pp"><i style="width:${haHave ? Math.min(100, haNeed / haHave * 100) : 100}%;background:${haHave && haNeed > haHave ? 'var(--brick)' : 'var(--gold)'}"></i><em>${haNeed < 1 ? fmtN(X.land) + ' m²' : fmtDec(haNeed, 2) + ' ha'}</em></span><span></span></div></div>
    <p class="note">Termasuk jarak antarbangunan, gudang, jalan, ${m.sec === 'ikan' ? 'saluran & tandon' : m.sec === 'unggas' ? 'sabuk hijau' : 'jalan kebun & rumah kemas'}. ${haHave ? `Lahan tersedia ${fmtDec(haHave, 2)} ha → ${haNeed > haHave ? '<b>tidak cukup</b>, kecilkan skala' : (haHave / haNeed > 20 ? 'jauh lebih luas dari kebutuhan; sisa lahan bisa untuk usaha lain atau ekspansi' : 'cukup; skala maksimum ±' + fmtDec(haHave / haNeed, 1) + '× skala ini')}.` : `<label>Lahan tersedia (ha) <input class="inp" type="number" id="rland" step=".1" min="0" style="width:90px;height:32px" value="${W.landHave || ''}"></label>`}</p>

    <h3 class="dsec">Perizinan & kesiapan</h3><ul class="chk">${PERMIT[m.sec].map((x, i) => `<li><label><input type="checkbox" data-rchk="${m.sec}-p${i}" ${(W.chk || {})[m.sec + '-p' + i] ? 'checked' : ''}> ${esc(x)}</label></li>`).join('')}</ul>
    <h3 class="dsec">Risiko utama & mitigasi</h3><div class="scroll"><table class="t"><tr><th>Risiko</th><th>Mitigasi</th></tr>${RISK[m.sec].map(([a, b]) => `<tr><td>${esc(a)}</td><td class="note">${esc(b)}</td></tr>`).join('')}</table></div>

    <div class="bar" style="margin-top:16px"><input id="rname" class="inp" placeholder="Nama skenario" value="${esc(W.name || '')}" style="flex:1;min-width:160px"><button class="btn pri" data-ract="save">Simpan skenario</button><button class="btn" data-ract="xlsx">Unduh Excel</button><button class="btn" data-ract="xlsxin">Unggah Excel</button><button class="btn" data-ract="print">Cetak / PDF</button></div>
    ${saved.length ? `<h3 class="dsec">Bandingkan skenario</h3><div class="scroll"><table class="t"><tr><th>Skenario</th><th class="num">Investasi</th><th class="num">Dana puncak</th><th class="num">Laba/thn</th><th class="num">Balik modal</th><th class="num">IRR</th><th class="num">Lokasi</th><th></th></tr>${saved.map(x => `<tr><td><button class="lnk" data-ropen="${x.id}">${esc(x.name)}</button><br><span class="note">${esc(MM[x.model]?.l || '')}${x.crop ? ' · ' + esc(HCM[x.crop]?.l || '') : ''}</span></td><td class="num">${rp(x.k.cap)}</td><td class="num">${rp(x.k.peak)}</td><td class="num ${x.k.net < 0 ? 'neg' : ''}">${rp(x.k.net)}</td><td class="num">${x.k.pay != null ? fmtDec(x.k.pay / 12, 1) + ' thn' : '–'}</td><td class="num">${x.k.irr != null ? pct(x.k.irr, 1) : '–'}</td><td class="num">${x.k.fit ?? '–'}</td><td><button class="lnk" data-rdel="${x.id}">hapus</button></td></tr>`).join('')}</table></div>` : ''}
    <details class="fold"><summary>Metode & sumber</summary><p class="note">Simulasi bulanan 60 bulan (tanpa kredit pakan/input): investasi di bulan 0, produksi mulai setelah masa pembangunan; biaya siklus dibayar di awal siklus, penjualan di akhir siklus (telur & pakan petelur per bulan). Aset diganti sesuai umur ekonomis; NPV memperhitungkan nilai sisa aset. Laba tahunan = kondisi stabil per siklus × siklus per tahun. Balik modal = investasi ÷ EBITDA tahunan. IRR dari arus kas tahunan + nilai sisa aset. Harga impas = harga jual yang membuat laba bersih = 0. Total dana dibutuhkan = titik terendah kas kumulatif (investasi + modal kerja siklus pertama). Penyesuaian lokasi: cekaman panas unggas di atas 27°C, pertumbuhan ikan di bawah 25°C, hasil hortikultura menurut kesesuaian lahan (metode FAO), dan ongkos angkut Kalimantan. Angka acuan:</p>
      <ul class="note">${Object.values(SRC).map(x => `<li><a href="${x.u}" target="_blank" rel="noopener">${esc(x.l)}</a></li>`).join('')}</ul><p class="note">Hasil adalah perkiraan perencanaan, bukan jaminan. Harga komoditas 2026 sangat berfluktuasi — gunakan tabel sensitivitas & harga impas untuk menilai daya tahan usaha.</p></details>`;
  W._last = {sim, fitScore, m, p, defs, meta, ctx, fit, bep, tor, ab, costParts};
}

/* ---------- Excel: unduh & unggah ---------- */
const XL = () => window.REJEKI_XLSX;
const plain = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent.trim(); };
const SETK = [['_pajak', 'Pajak final UMKM 0,5% omzet', '1 = ya, 0 = tidak'], ['_diskonto', 'Tingkat diskonto (untuk NPV)', '%/thn'], ['_lahan', 'Lahan tersedia (kosongkan bila belum tahu)', 'ha']];
const num = raw => { if (typeof raw === 'number') return raw; if (typeof raw === 'boolean') return +raw; let t = String(raw ?? '').replace(/rp|%|\s| /gi, ''); if (!t) return NaN;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ''); else t = t.replace(',', '.');
  return Number(t); };
const optOf = (d, raw) => { const s2 = String(raw ?? '').trim().toLowerCase(); const o = d.opt.find(([k, l]) => k.toLowerCase() === s2 || l.toLowerCase() === s2); return o ? o[0] : null; };
const xlName = m => 'REJEKI-Rintis-' + String(W.name || m.l).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '.xlsx';

async function exportXlsx(){
  const X_ = XL(); if (!X_) return status('Modul Excel belum dimuat; muat ulang halaman.', true);
  render(); const L0 = W._last; if (!L0) return;
  const {sim, fitScore, m, p, defs, meta, ctx, fit, bep, tor, ab, costParts} = L0, X = sim.X, st = sim.steady, rate = CFG.rinRate ?? 12;
  const crop = m.sec === 'horti' ? HCM[p.crop] : null, title = m.l + (crop ? ' · ' + crop.l : ''), now = new Date().toLocaleString('id-ID');
  const H_ = l => l.map(v => ({v, s: 'h'})), sec = l => [{v: l, s: 'b'}];

  /* Asumsi (lembar yang bisa diisi & diunggah) */
  const A_ = [[{v: 'REJEKI · Worksheet Rintis — ' + title, s: 't'}],
    [{v: 'Isi kolom Nilai (kuning), simpan, lalu unggah kembali di tab Rintis → Unggah Excel. Kolom Kunci jangan diubah; kosongkan Nilai untuk memakai bawaan REJEKI.', s: 'm'}],
    [{v: 'Lokasi: ' + (ctx.P ? plain(ctx.label) : 'belum dipilih (asumsi tanpa penyesuaian lokasi)') + ' · diekspor ' + now, s: 'm'}], [],
    H_(['Kunci', 'Parameter', 'Nilai', 'Satuan', 'Bawaan REJEKI', 'Grup', 'Sumber / catatan'])];
  const valid = [], rowN = () => A_.length + 1;
  valid.push({ref: 'C' + rowN(), list: MODELS.map(x => x.id)});
  A_.push(['_model', 'Model usaha (kode)', {v: m.id, s: 'in'}, 'kode', m.id, 'Model', m.l + '. Kode lain ada di lembar "Daftar kode"; ganti model = asumsi lain kembali ke bawaan.']);
  A_.push(['_nama', 'Nama skenario', {v: W.name || '', s: 'in'}, '', '', 'Model', '']);
  Object.keys(GL).forEach(g => { const ds = defs.filter(d => d.g === g); if (!ds.length) return;
    A_.push([null, {v: GL[g], s: 'b'}]);
    ds.forEach(d => { const mt = meta[d.k], src = d.src ? SRC[d.src].l + ' — ' + SRC[d.src].u : 'Asumsi REJEKI — ganti dengan angka setempat';
      const note = (d.opt ? 'Pilihan: ' + d.opt.map(([k, l]) => k + ' = ' + l).join('; ') + '. ' : '') + (mt.why ? 'Disesuaikan lokasi: ' + mt.why + '. ' : '') + (d.opt ? '' : src);
      if (d.opt) valid.push({ref: 'C' + rowN(), list: d.opt.map(o => o[0])});
      A_.push([d.k, d.l, {v: d.opt ? String(p[d.k]) : +p[d.k], s: 'in'}, d.u || (d.opt ? 'kode' : ''), d.opt ? String(mt.def) : mt.def, GL[g], note]); }); });
  A_.push([null, {v: 'Pengaturan', s: 'b'}]);
  valid.push({ref: 'C' + rowN(), list: ['1', '0']});
  A_.push(['_pajak', SETK[0][1], {v: CFG.rinTax === false ? 0 : 1, s: 'in'}, SETK[0][2], 1, 'Pengaturan', '']);
  A_.push(['_diskonto', SETK[1][1], {v: rate, s: 'in'}, SETK[1][2], 12, 'Pengaturan', 'Biaya modal / bunga pinjaman yang dipakai menghitung NPV']);
  A_.push(['_lahan', SETK[2][1], {v: ctx.kind === 'tko' ? '' : (W.landHave || ''), s: 'in'}, SETK[2][2], '', 'Pengaturan', ctx.kind === 'tko' ? 'Memakai luas lahan takeover' : '']);

  /* Ringkasan */
  const unit = X.out.u.split(' ')[0];
  const R_ = [[{v: 'Ringkasan — ' + title, s: 't'}], [{v: 'Dihitung REJEKI dari lembar Asumsi saat ekspor. Ubah asumsi lalu unggah kembali untuk menghitung ulang.', s: 'm'}], [], H_(['Indikator', 'Nilai', 'Keterangan']),
    ['Investasi awal (Rp)', {v: sim.capTot, s: 'nb'}, 'Bangunan & peralatan'],
    ['Total dana dibutuhkan (Rp)', {v: -sim.minC, s: 'nb'}, 'Investasi + modal kerja sampai arus kas positif'],
    ['Penerimaan per tahun (Rp)', {v: st.r, s: 'n'}, 'Kondisi stabil'],
    ['Biaya variabel per tahun (Rp)', {v: st.v, s: 'n'}, ''], ['Biaya tetap per tahun (Rp)', {v: st.f, s: 'n'}, ''], ['Pajak UMKM per tahun (Rp)', {v: st.tax, s: 'n'}, ''],
    ['EBITDA per tahun (Rp)', {v: st.ebitda, s: 'nb'}, 'Laba operasional sebelum penyusutan'], ['Penyusutan per tahun (Rp)', {v: st.dep, s: 'n'}, ''],
    ['Laba bersih per tahun (Rp)', {v: st.net, s: 'nb'}, 'Setelah penyusutan & pajak'],
    ['Balik modal (tahun)', sim.pay != null ? {v: sim.pay / 12, s: 'd'} : 'tidak kembali', 'Investasi ÷ EBITDA tahunan'],
    ['IRR', sim.irr === -1 ? '< −95%' : sim.irr != null ? {v: sim.irr, s: 'p'} : '–', 'Dari arus kas 5 tahun + nilai sisa aset'],
    [`NPV @${rate}% (Rp)`, {v: sim.npv, s: 'n'}, ''],
    [`Produksi ${X.out.l.toLowerCase()} per tahun (${X.out.u})`, {v: sim.qYear, s: 'n'}, `${fmtBig(X.out.q)} ${X.out.u} per ${X.out.per}`],
    [`HPP (Rp/${unit})`, {v: sim.hpp, s: 'n'}, 'Total biaya ÷ produksi'],
    [`Harga impas (Rp/${unit})`, bep ? {v: bep, s: 'n'} : '–', 'Harga jual yang membuat laba bersih = 0'],
    ...(defs.find(d => d.k === X.mainKey) ? [[defs.find(d => d.k === X.mainKey).l + ' (asumsi)', {v: +p[X.mainKey], s: 'n'}, '']] : []),
    ['R/C', sim.rc ? {v: sim.rc, s: 'd'} : '–', 'Penerimaan ÷ total biaya'],
    ['Kecocokan lokasi (0–100)', fitScore ?? '–', ctx.P ? (ctx.kind === 'tko' ? 'Lahan takeover' : 'Rata-rata area pindai') : 'Belum ada data lokasi'],
    ['Kebutuhan lahan (m²)', {v: X.land, s: 'n'}, 'Termasuk jarak antarbangunan, jalan, gudang'],
    [], sec('Investasi awal'), H_(['Komponen', 'Nilai (Rp)', 'Umur ekonomis (thn)'])];
  const c0 = R_.length + 1; X.cap.forEach(c => R_.push([c.l, {v: c.v, s: 'n'}, c.life]));
  R_.push([{v: 'Total', s: 'b'}, {f: `SUM(B${c0}:B${R_.length})`, v: sim.capTot, s: 'nb'}]);
  R_.push([], sec('Struktur biaya tahun stabil'), H_(['Komponen', 'Rp per tahun', 'Porsi']));
  costParts.forEach(c => R_.push([c.l, {v: c.v, s: 'n'}, {v: c.s, s: 'p'}]));

  /* Laba rugi 5 tahun */
  const yr = sim.yrs, L_ = [[{v: 'Laba rugi 5 tahun (Rp)', s: 't'}], [{v: 'Tahun 1 termasuk masa pembangunan; kolom "Tahun stabil" = rata-rata siklus × siklus per tahun.', s: 'm'}], [],
    H_(['', 'Thn 1', 'Thn 2', 'Thn 3', 'Thn 4', 'Thn 5', 'Tahun stabil'])];
  const lr = (l, k, sty = 'n') => L_.push([l, ...yr.map(y => ({v: y[k], s: sty})), k === 'cash' ? null : {v: st[k], s: sty}]);
  lr('Penerimaan', 'r'); lr('Biaya variabel', 'v'); lr('Biaya tetap', 'f'); lr('Pajak UMKM', 'tax');
  const rE = L_.length + 1; L_.push([{v: 'EBITDA', s: 'b'}, ...[...yr, st].map((y, i) => { const c = X_.colL(i + 1); return {f: `${c}${rE - 4}-${c}${rE - 3}-${c}${rE - 2}-${c}${rE - 1}`, v: y.ebitda, s: 'nb'}; })]);
  lr('Penyusutan', 'dep');
  const rN = L_.length + 1; L_.push([{v: 'Laba bersih', s: 'b'}, ...[...yr, st].map((y, i) => { const c = X_.colL(i + 1); return {f: `${c}${rN - 2}-${c}${rN - 1}`, v: y.net, s: 'nb'}; })]);
  lr('Arus kas (termasuk investasi & ganti aset)', 'cash');

  /* Arus kas bulanan */
  const tR = CFG.rinTax === false ? 0 : .005, K_ = [[{v: 'Arus kas bulanan 60 bulan (Rp)', s: 't'}], [{v: 'Investasi di bulan 0; biaya siklus dibayar di awal siklus, penjualan di akhir siklus.', s: 'm'}], [],
    H_(['Bulan', 'Penerimaan', 'Biaya variabel', 'Biaya tetap', 'Pajak UMKM', 'Investasi & ganti aset', 'Arus kas', 'Kumulatif'])];
  for (let i = 0; i < H; i++){ const r = K_.length + 1, rv = Math.round(sim.rev[i]), vc = Math.round(sim.varc[i]), fx = Math.round(sim.fix[i]), tx = Math.round(sim.rev[i] * tR), cf = Math.round(sim.cf[i]), inv = rv - vc - fx - tx - cf;
    K_.push([i, {v: rv, s: 'n'}, {v: vc, s: 'n'}, {v: fx, s: 'n'}, {v: tx, s: 'n'}, {v: inv, s: 'n'}, {f: `B${r}-C${r}-D${r}-E${r}-F${r}`, v: cf, s: 'n'}, {f: i ? `H${r - 1}+G${r}` : `G${r}`, v: Math.round(sim.cumA[i]), s: 'nb'}]); }

  /* Analisis */
  const N_ = [[{v: 'Analisis lokasi, sensitivitas & pasar', s: 't'}], [{v: ctx.P ? 'Lokasi: ' + plain(ctx.label) : 'Belum ada data lokasi: pindai area atau analisis lahan di tab Takeover.', s: 'm'}], [],
    sec('Kecocokan lokasi' + (fitScore != null ? ` — ${fitScore}/100` : '')), H_(['Faktor', 'Kondisi', 'Skor (0–1)', 'Penilaian', 'Catatan'])];
  fit.forEach(r => N_.push([r.l, r.v, {v: r.s, s: 'd'}, r.s >= .75 ? 'Baik' : r.s >= .45 ? 'Cukup' : 'Lemah', r.note]));
  N_.push([], sec('Sensitivitas laba bersih per tahun (perubahan ±10% satu asumsi)'), H_(['Asumsi', 'Nilai sekarang', 'Perubahan laba bila −10% (Rp)', 'Perubahan laba bila +10% (Rp)']));
  tor.forEach(t => N_.push([t.l, +p[t.k], {v: t.lo, s: 'n'}, {v: t.hi, s: 'n'}]));
  if (ab) N_.push([], sec('Serapan pasar di jangkauan pindai'), H_(['Indikator', 'Nilai', 'Satuan']),
    ['Produksi per tahun', {v: ab.prod, s: 'n'}, ab.u], [`Kebutuhan rumah tangga ${ab.l.toLowerCase()} per tahun`, {v: ab.dem, s: 'n'}, ab.u], ['Porsi produksi terhadap kebutuhan', {v: ab.share, s: 'p'}, ''],
    ['Penduduk di jangkauan', {v: ab.P || 0, s: 'n'}, 'jiwa'], ['Offtaker tematik', ab.off, 'tempat'], ['Pengguna akhir tematik', ab.end, 'tempat'], ['Produsen sejenis terpetakan', ab.nProd ?? '–', 'tempat'],
    ...(ab.top.length ? [['Offtaker terkuat', ab.top.map(o => o.name).join(', ')]] : []));

  /* Skenario tersimpan (bisa dipindah ke perangkat lain) */
  const saved = LS.get('rintis_saved', []), S_ = [[{v: 'Skenario tersimpan', s: 't'}], [{v: 'Mengunggah file ini di perangkat lain menambahkan skenario di bawah ke tabel perbandingan. Kolom Data jangan diubah.', s: 'm'}], [],
    H_(['ID', 'Nama', 'Kode model', 'Model', 'Komoditas', 'Investasi (Rp)', 'Dana puncak (Rp)', 'Laba bersih/thn (Rp)', 'Balik modal (thn)', 'IRR', 'Kecocokan lokasi', 'Disimpan', 'Data'])];
  saved.forEach(x => S_.push([x.id, x.name, x.model, MM[x.model]?.l || '', x.crop ? HCM[x.crop]?.l || x.crop : '', {v: x.k.cap, s: 'n'}, {v: x.k.peak, s: 'n'}, {v: x.k.net, s: 'n'}, x.k.pay != null ? {v: x.k.pay / 12, s: 'd'} : '–', x.k.irr != null ? {v: x.k.irr, s: 'p'} : '–', x.k.fit ?? '–', new Date(x.t || 0).toLocaleDateString('id-ID'), JSON.stringify(x)]));

  /* Daftar kode */
  const D_ = [[{v: 'Daftar kode', s: 't'}], [{v: 'Salin kode ke kolom Nilai di lembar Asumsi.', s: 'm'}], [], sec('Model usaha (_model)'), H_(['Kode', 'Model', 'Sektor', 'Keterangan'])];
  MODELS.forEach(x => D_.push([x.id, x.l, SECT[x.sec].l, x.d]));
  D_.push([], sec('Komoditas hortikultura (crop)'), H_(['Kode', 'Komoditas', 'Sistem yang tersedia']));
  HC.forEach(c => D_.push([c.id, c.l, Object.keys(SYS).filter(k => c[k]).map(k => SYS[k]).join('; ')]));

  const blob = await X_.write([
    {name: 'Asumsi', rows: A_, cols: [12, 44, 16, 18, 16, 18, 90], freeze: 5, valid},
    {name: 'Ringkasan', rows: R_, cols: [44, 20, 52]},
    {name: 'Laba Rugi', rows: L_, cols: [40, 16, 16, 16, 16, 16, 16], freeze: 4},
    {name: 'Arus Kas', rows: K_, cols: [8, 16, 16, 16, 14, 20, 16, 18], freeze: 4},
    {name: 'Analisis', rows: N_, cols: [44, 26, 26, 26, 70]},
    ...(saved.length ? [{name: 'Skenario', rows: S_, cols: [10, 30, 12, 28, 18, 16, 16, 16, 12, 10, 10, 12, 20], freeze: 4}] : []),
    {name: 'Daftar kode', rows: D_, cols: [16, 34, 22, 60]},
  ]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = xlName(m); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  status('Excel diunduh: ' + a.download);
}

/** Terapkan baris lembar Asumsi (atau CSV lama) ke worksheet. Mengembalikan null bila tidak ada asumsi. */
function applyRows(rows){
  const map = {}, base = {}; let h = rows.findIndex(r => String(r?.[0] ?? '').trim().toLowerCase() === 'kunci');
  if (h >= 0){ const hdr = rows[h].map(x => String(x ?? '').trim().toLowerCase()), vi = Math.max(0, hdr.indexOf('nilai')), bi = hdr.findIndex(x => x.startsWith('bawaan'));
    rows.slice(h + 1).forEach(r => { const k = String(r?.[0] ?? '').trim(); if (k){ map[k] = r[vi]; if (bi >= 0) base[k] = r[bi]; } }); }
  else rows.forEach(r => { const k = String(r?.[0] ?? '').trim(); if (k === 'model') map._model = r[1]; else if (k.startsWith('asumsi_')) map[k.slice(7)] = r[1]; });
  if (map._model == null) return null;
  const want = String(map._model).trim(), m = MM[want] || MODELS.find(x => x.l.toLowerCase() === want.toLowerCase());
  if (!m) throw new Error(`kode model "${want}" tidak dikenal (lihat lembar Daftar kode)`);
  W.sec = m.sec; W.model = m.id; W.p = {};
  if (m.sec === 'horti'){ const cd = m.P(W.crop).find(d => d.k === 'crop'), c = map.crop != null ? optOf(cd, map.crop) : null;
    W.crop = W.p.crop = c || (HCM[W.crop]?.[m.sys] ? W.crop : HC.find(x => x[m.sys]).id); }
  // model atau komoditas diganti di file → angka lain milik model lama, jadi pakai bawaan model baru
  const swapped = (base._model != null && String(base._model).trim() !== '' && String(base._model).trim() !== m.id) || (m.sec === 'horti' && base.crop != null && String(base.crop).trim() !== W.p.crop);
  const {defs, meta} = params(), bad = []; let changed = 0;
  defs.forEach(d => { if (swapped || d.k === 'crop' || !(d.k in map)) return; const raw = map[d.k]; if (raw == null || String(raw).trim() === '') return;
    if (d.opt){ const o = optOf(d, raw); if (!o) return bad.push(d.l); if (o !== String(meta[d.k].def)){ W.p[d.k] = o; changed++; } return; }
    const n = num(raw); if (!isFinite(n) || n < (d.min ?? 0)) return bad.push(d.l);
    if (Math.abs(n - meta[d.k].def) > 1e-9 * Math.max(1, Math.abs(meta[d.k].def))){ W.p[d.k] = n; changed++; } });
  if ('_pajak' in map && String(map._pajak ?? '').trim() !== ''){ const t = String(map._pajak).trim().toLowerCase(); CFG.rinTax = !(t === '0' || t === 'tidak' || t === 'false' || map._pajak === false); }
  if ('_diskonto' in map && String(map._diskonto ?? '').trim() !== ''){ const n = num(map._diskonto); if (isFinite(n) && n >= 0 && n <= 100) CFG.rinRate = n; else bad.push('Tingkat diskonto'); }
  if ('_lahan' in map){ const n = num(map._lahan); W.landHave = isFinite(n) && n > 0 ? n : null; }
  if ('_nama' in map) W.name = String(map._nama ?? '').trim();
  A.saveCfg();
  return {m, changed, bad, swapped};
}
/** Gabungkan lembar Skenario ke daftar perbandingan. */
function mergeSaved(rows){
  const h = rows.findIndex(r => String(r?.[0] ?? '').trim().toLowerCase() === 'id'); if (h < 0) return 0;
  const hdr = rows[h].map(x => String(x ?? '').trim().toLowerCase()), di = hdr.indexOf('data'), ni = hdr.indexOf('nama'); if (di < 0) return 0;
  const l = LS.get('rintis_saved', []); let n = 0;
  rows.slice(h + 1).forEach(r => { let x; try { x = JSON.parse(r?.[di] || ''); } catch (e){ return; }
    const m = MM[x?.model]; if (!m || !x.k || typeof x.k !== 'object') return;
    const keys = new Set(m.P(x.p?.crop || x.crop).map(d => d.k)), p = {};
    Object.entries(x.p || {}).forEach(([k, v]) => { if (keys.has(k) && (typeof v === 'number' || typeof v === 'string') && String(v).length < 40) p[k] = v; });
    const k = {}; ['cap', 'peak', 'net', 'pay', 'irr', 'fit'].forEach(f => { k[f] = typeof x.k[f] === 'number' && isFinite(x.k[f]) ? x.k[f] : null; });
    const y = {id: String(x.id || Date.now().toString(36)).slice(0, 20), name: String((ni >= 0 && r[ni]) || x.name || m.l).slice(0, 120), sec: m.sec, model: m.id, p, crop: HCM[p.crop] ? p.crop : undefined, t: +x.t || Date.now(), k};
    const i = l.findIndex(z => z.id === y.id); if (i >= 0) l[i] = y; else l.unshift(y); n++; });
  LS.set('rintis_saved', l.slice(0, 30)); return n;
}
async function importFile(f){
  if (!f) return; const X_ = XL(); if (!X_) return status('Modul Excel belum dimuat; muat ulang halaman.', true);
  try {
    status('Membaca ' + f.name + '…');
    let tab = null, ns = 0;
    if (/\.(csv|tsv|txt)$/i.test(f.name)) tab = X_.readCsv(await f.text());
    else { if (!/\.(xlsx|xlsm)$/i.test(f.name)) throw new Error('pakai file .xlsx (Excel/Google Sheets/LibreOffice) atau .csv');
      const wb = await X_.read(f), an = wb.names.find(n => /asumsi/i.test(n)) || wb.names[0], sk = wb.names.find(n => /skenario/i.test(n));
      tab = wb.sheets[an]; if (sk) ns = mergeSaved(wb.sheets[sk]); }
    const res = tab ? applyRows(tab) : null;
    if (!res && !ns) throw new Error('lembar "Asumsi" dengan kolom Kunci & Nilai tidak ditemukan. Unduh Excel dari REJEKI dulu sebagai templat.');
    reRender(); $('#p-rin').scrollTop = 0;
    status((res ? `Excel dimuat: ${res.m.l}` + (res.swapped ? ' (model/komoditas diganti: asumsi memakai bawaan model baru, unduh lagi untuk mengisinya)' : `, ${res.changed} asumsi diubah dari bawaan`) + (res.bad.length ? `; diabaikan karena tidak valid: ${res.bad.join(', ')}` : '') : 'Excel dimuat') + (ns ? `; ${ns} skenario masuk tabel perbandingan` : '') + '.', !!res?.bad.length);
  } catch (e){ status('Gagal membaca file: ' + e.message, true); }
}
const fileIn = Object.assign(document.createElement('input'), {type: 'file', accept: '.xlsx,.xlsm,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv', hidden: true});
fileIn.addEventListener('change', () => { importFile(fileIn.files[0]); fileIn.value = ''; });
document.body.appendChild(fileIn);
$('#p-rin')?.addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
$('#p-rin')?.addEventListener('drop', e => { const f = e.dataTransfer?.files?.[0]; if (f && /\.(xlsx|xlsm|csv)$/i.test(f.name)){ e.preventDefault(); importFile(f); } });

/* ---------- interaksi ---------- */
const reRender = () => { saveW(); render(); };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-rsec],[data-rmod],[data-rreset],[data-ract],[data-ropen],[data-rdel]'); if (!t || !t.closest('#rinout')) return;
  const d = t.dataset;
  if (d.rsec){ W.sec = d.rsec; W.model = MODELS.find(m => m.sec === d.rsec).id; W.p = W.sec === 'horti' ? {crop: W.crop} : {}; reRender(); }
  else if (d.rmod){ const keepCrop = W.p.crop; W.model = d.rmod; W.p = {}; if (MM[d.rmod].sec === 'horti'){ const sys = MM[d.rmod].sys, c = HCM[keepCrop || W.crop]; W.p.crop = c && c[sys] ? c.id : HC.find(x => x[sys]).id; } reRender(); }
  else if (d.rreset){ delete W.p[d.rreset]; reRender(); }
  else if (d.ract === 'resetall'){ const c = W.p.crop; W.p = c ? {crop: c} : {}; reRender(); }
  else if (d.ract === 'save'){ const L0 = W._last; if (!L0) return; const l = LS.get('rintis_saved', []); const id = Date.now().toString(36);
    l.unshift({id, name: ($('#rname').value.trim() || MM[W.model].l + ' ' + new Date().toLocaleDateString('id-ID')), sec: W.sec, model: W.model, p: {...W.p}, crop: W.p.crop, t: Date.now(),
      k: {cap: L0.sim.capTot, peak: -L0.sim.minC, net: L0.sim.steady.net, pay: L0.sim.pay, irr: L0.sim.irr, fit: L0.fitScore}}); LS.set('rintis_saved', l.slice(0, 30)); status('Skenario disimpan.'); render(); }
  else if (d.ropen){ const x = LS.get('rintis_saved', []).find(y => y.id === d.ropen); if (x){ W.sec = x.sec; W.model = x.model; W.p = {...x.p}; W.name = x.name; reRender(); $('#p-rin').scrollTop = 0; } }
  else if (d.rdel){ LS.set('rintis_saved', LS.get('rintis_saved', []).filter(y => y.id !== d.rdel)); render(); }
  else if (d.ract === 'xlsx') exportXlsx().catch(err => status('Gagal membuat Excel: ' + err.message, true));
  else if (d.ract === 'xlsxin') fileIn.click();
  else if (d.ract === 'print'){ const w = window.open('', '_blank'); if (!w) return status('Izinkan pop-up untuk mencetak.', true);
    w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Rintis — ${esc(MM[W.model].l)}</title><link rel="stylesheet" href="${new URL('css/rejeki.css', location.href)}"><style>body{overflow:auto;padding:24px;max-width:960px;margin:auto}.bar,.rsec,.rmodels button[aria-pressed=false],[data-ract],[data-rdel]{display:none!important}details{display:block}</style></head><body><p class="note">REJEKI · Worksheet Rintis · ${new Date().toLocaleString('id-ID')}</p>${$('#rinout').innerHTML}</body></html>`);
    w.document.close(); w.onload = () => { w.document.querySelectorAll('details').forEach(x => x.open = true); w.print(); }; }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.closest('#rinout')) return;
  if (t.dataset.rp){ const k = t.dataset.rp; W.p[k] = t.value; if (k === 'crop'){ W.crop = t.value; Object.keys(W.p).forEach(x => { if (x !== 'crop') delete W.p[x]; }); } reRender(); }
  else if (t.id === 'rsrc'){ W.src = t.value; reRender(); }
  else if (t.id === 'radj'){ W.adj = t.checked; reRender(); }
  else if (t.id === 'rtax'){ CFG.rinTax = t.checked; A.saveCfg(); render(); }
  else if (t.id === 'rrate'){ CFG.rinRate = +t.value; A.saveCfg(); render(); }
  else if (t.id === 'rland'){ W.landHave = +t.value || null; reRender(); }
  else if (t.id === 'rname'){ W.name = t.value; saveW(); }
  else if (t.dataset.rchk){ W.chk = W.chk || {}; W.chk[t.dataset.rchk] = t.checked; saveW(); }
});

R.hooks.push(ev => { if (ev === 'scan'){ S._rinP = null; if (!$('#p-rin').hidden) render(); } });
new MutationObserver(() => { if (!$('#p-rin').hidden) render(); }).observe($('#p-rin'), {attributes: true, attributeFilter: ['hidden']});
const CROP_OF = {cabai: 'cabai_rawit', bawang: 'bawang', sayur_rendah: 'sawi', sayur_tinggi: 'tomat', pisang: 'pisang'};
R.rintis = {
  open(sec, o = {}){ W.sec = sec; W.src = o.fromTko ? 'auto' : W.src; W.model = MODELS.find(m => m.sec === sec).id; W.p = {};
    if (sec === 'horti'){ const c = CROP_OF[o.crop] || W.crop; W.crop = c; W.p.crop = c; }
    saveW(); activateTab('rin'); render(); },
  simulate, MODELS, SRC,
};
render();
})();

/* REJEKI — Rintis: worksheet studi kelayakan usaha sebelum membangun.
   Sektor: unggas (closed house / open house / umbaran), ikan air tawar (bioflok & RAS: lele, nila), hortikultura (lahan terbuka, greenhouse, hidroponik).
   Setiap model ditulis SEKALI sebagai rumus (DSL kecil di bawah). Rumus yang sama dijalankan di aplikasi dan diterjemahkan
   menjadi rumus Excel oleh js/rintis-xl.js, sehingga angka aplikasi = angka Excel.
   Keuangan: arus kas bulanan 60 bulan + nilai sisa → laba rugi, NPV, IRR, Net/Gross B/C, R/C, balik modal, BEP, nilai pengganti, DSCR. */
(() => {
const R = window.REJEKI; if (!R?.api) return;
const A = R.api, S = R.S, CFG = R.CFG;
const {$, $$, esc, LS, fmtN, fmtBig, fmtDec, status, activateTab, LAHAN, TH} = A;
const rp = n => n == null || !isFinite(n) ? '–' : (n < 0 ? '−' : '') + 'Rp ' + fmtBig(Math.abs(n));
const pct = (v, d = 0) => v == null || !isFinite(v) ? '–' : (v * 100).toFixed(d).replace('.', ',') + '%';
const fr = (x, [a, b, c, d]) => { if (x == null || isNaN(x)) return null; if (x >= b && x <= c) return 1; if (x < b) return b === a ? (x >= a ? 1 : 0) : Math.max(0, (x - a) / (b - a)); return d === c ? (x <= d ? 1 : 0) : Math.max(0, (d - x) / (d - c)); };
const sat = (x, k) => 1 - Math.exp(-x / k);
const MO = 30.44, H = 60;

/* ---------- sumber angka acuan ---------- */
const SRC = {
  lb: {l: 'Livebird rata-rata Jan–Agu 2026 Rp20.652/kg; rekor Agu Rp24.351/kg (Kabar Bursa/Bisnis, data Mirae Asset)', u: 'https://market.bisnis.com/read/20260918/189/2005177/harga-ayam-naik-30-prospek-emiten-unggas-menguat'},
  doc: {l: 'DOC broiler rata-rata Jan–Agu 2026 Rp5.992/ekor, Agu Rp7.275/ekor (Bisnis.com)', u: 'https://market.bisnis.com/read/20260918/189/2005177/harga-ayam-naik-30-prospek-emiten-unggas-menguat'},
  pakanb: {l: 'Pakan broiler pabrik ±Rp9.500/kg (GOPAN, Kontan Agu 2026); simulasi GPMT Rp9.754/kg Agu 2026', u: 'https://industri.kontan.co.id/news/harga-ayam-hidup-naik-apa-penyebabnya'},
  bep: {l: 'HPP peternak broiler Rp23.000–23.500/kg (Permindo, detik Okt 2026)', u: 'https://finance.detik.com/berita-ekonomi-bisnis/d-8691259/harga-ayam-di-kandang-anjlok-lagi'},
  ip: {l: 'IP closed house 351,9 vs open house 320,6 (Jurnal Unpad)', u: 'https://journals.unpad.ac.id/jnttip/article/download/46766/20600'},
  ipcls: {l: 'Kelas Indeks Performa broiler: < 300 kurang, 301–325 cukup, 326–350 baik (Jurnal IPTHP IPB)', u: 'https://journal.ipb.ac.id/index.php/ipthp/article/download/23646/15471'},
  fcrch: {l: 'Closed house: FCR 1,45, bobot 2,16 kg umur 35 hari, ADG 60,7 g/hari (Polije 2026)', u: 'https://sipora.polije.ac.id/59424/1/RINGKASAN%20TA.pdf'},
  chcap: {l: 'Kandang CH 12×120 m Rp1,38 M + genset 25 kVA Rp160 jt + sumur & listrik (proposal usaha CH)', u: 'https://pubhtml5.com/dkts/hrti/basic/'},
  plasma: {l: 'Pendapatan plasma CH Rp1.824–3.491/ekor/periode (UGM 2022, mitra Ciomas)', u: 'https://etd.repository.ugm.ac.id/home/detail_pencarian_downloadfiles/1105761'},
  ohcap: {l: 'Investasi open house 3.000 ekor Rp16.835/ekor (bahan ajar UMM; disesuaikan inflasi)', u: 'https://lms.umm.ac.id/mod/resource/view.php?id=27871'},
  telur: {l: 'Telur di peternak Rp23.676/kg (Bapanas, 21 Jul 2026); harga acuan minimum Rp24.000/kg (Kementan, 15 Jul 2026)', u: 'https://industri.kontan.co.id/news/bapanas-harga-telur-ayam-mulai-pulih-pemerintah-jaga-peternak-dari-ancaman-rugi'},
  pakanl: {l: 'Pakan jadi layer Rp7.800–8.000/kg; telur di peternak Rp19.000–22.000/kg (APLN, Kontan Okt 2026)', u: 'https://industri.kontan.co.id/news/peternak-ayam-petelur-afkir-35-ayam-produktif-harga-telur-tak-kunjung-naik'},
  intake: {l: 'Kebutuhan pakan ayam petelur produktif 80–120 g/ekor/hari (Direktorat Pakan, Mar 2026)', u: 'https://repository.pertanian.go.id/bitstreams/93848f6f-df9f-45f9-838b-0d70dd5021e6/download'},
  layerstd: {l: 'Petelur ISA Brown umur 24–28 minggu: HDP 92,8%, FCR 1,89, konsumsi 101 g/ekor/hari (Polinela)', u: 'https://garuda.kemdiktisaintek.go.id/documents/detail/1920209'},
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
  kur: {l: 'KUR 2026: bunga 6% efektif per tahun, kredit investasi tenor maks. 5 tahun, KUR kecil plafon s.d. Rp500 jt (Bisnis.com, Feb 2026)', u: 'https://finansial.bisnis.com/read/20260218/90/1953718/update-tabel-kur-bri-2026-cicilan-mulai-segini-simak-syarat-dan-cara-ajukannya'},
  pajak: {l: 'PPh final UMKM 0,5% omzet (omzet s.d. Rp4,8 M/thn; orang pribadi: omzet s.d. Rp500 jt/thn tidak kena pajak) — PP 55/2022 jo. PP 20/2026', u: 'https://www.pajak.go.id/index.php/en/node/113670'},
};
const s = k => SRC[k] ? k : null;

/* ---------- DSL rumus: aritmetika + nama parameter/variabel + MAX MIN ABS INT ROUND PI IF + perbandingan ----------
   Dijalankan di aplikasi (ev) dan diterjemahkan ke rumus Excel (xl) atau kalimat (desc). Sengaja tanpa eval(). */
const DSL = (() => {
  const cache = new Map();
  const lex = src => { const t = []; let i = 0;
    while (i < src.length){ const c = src[i], rest = src.slice(i);
      if (/\s/.test(c)){ i++; continue; }
      let m;
      if ((m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest))){ t.push({t: 'n', v: +m[0]}); i += m[0].length; continue; }
      if ((m = /^[A-Za-z_]\w*/.exec(rest))){ t.push({t: 'id', v: m[0]}); i += m[0].length; continue; }
      if (c === '"'){ const j = src.indexOf('"', i + 1); t.push({t: 's', v: src.slice(i + 1, j)}); i = j + 1; continue; }
      if ((m = /^(==|!=|<=|>=|[-+*/^(),<>])/.exec(rest))){ t.push({t: 'op', v: m[0]}); i += m[0].length; continue; }
      throw new Error('Rumus tidak dikenal: ' + src); }
    return t; };
  const parse = src => { src = String(src); if (cache.has(src)) return cache.get(src);
    const t = lex(src); let i = 0; const pk = () => t[i], isOp = (...v) => pk()?.t === 'op' && v.includes(pk().v);
    const eat = v => { if (!isOp(v)) throw new Error(`Rumus: '${v}' hilang di ${src}`); i++; };
    const cmp = () => { let a = add(); if (isOp('==', '!=', '<', '>', '<=', '>=')){ const o = t[i++].v; a = {k: 'b', o, a, b: add()}; } return a; };
    const add = () => { let a = mul(); while (isOp('+', '-')){ const o = t[i++].v; a = {k: 'b', o, a, b: mul()}; } return a; };
    const mul = () => { let a = pw(); while (isOp('*', '/')){ const o = t[i++].v; a = {k: 'b', o, a, b: pw()}; } return a; };
    const pw = () => { const a = un(); if (isOp('^')){ i++; return {k: 'b', o: '^', a, b: un()}; } return a; };
    const un = () => { if (isOp('-')){ i++; return {k: 'neg', a: un()}; } return pr(); };
    const pr = () => { const x = t[i++]; if (!x) throw new Error('Rumus terpotong: ' + src);
      if (x.t === 'n') return {k: 'n', v: x.v}; if (x.t === 's') return {k: 's', v: x.v};
      if (x.t === 'op' && x.v === '('){ const e = cmp(); eat(')'); return {k: 'p', a: e}; }
      if (x.t === 'id'){ if (isOp('(')){ i++; const args = []; if (!isOp(')')){ args.push(cmp()); while (isOp(',')){ i++; args.push(cmp()); } } eat(')'); return {k: 'f', f: x.v.toUpperCase(), args}; } return {k: 'id', v: x.v}; }
      throw new Error('Rumus: ' + src); };
    const e = cmp(); if (i < t.length) throw new Error('Rumus berlebih: ' + src); cache.set(src, e); return e; };
  const FN = {MAX: Math.max, MIN: Math.min, ABS: Math.abs, INT: Math.floor, ROUND: (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d, PI: () => Math.PI};
  const ev = (n, env) => { switch (n.k){
    case 'n': case 's': return n.v; case 'p': return ev(n.a, env); case 'neg': return -ev(n.a, env);
    case 'id': { const v = env(n.v); if (v === undefined) throw new Error('Nama tidak dikenal di rumus: ' + n.v); return v; }
    case 'f': if (n.f === 'IF') return ev(n.args[0], env) ? ev(n.args[1], env) : ev(n.args[2], env); return FN[n.f](...n.args.map(a => ev(a, env)));
    case 'b': { const a = ev(n.a, env), b = ev(n.b, env);
      switch (n.o){ case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b; case '^': return a ** b;
        case '==': return a == b ? 1 : 0; case '!=': return a != b ? 1 : 0; case '<': return a < b ? 1 : 0; case '>': return a > b ? 1 : 0; case '<=': return a <= b ? 1 : 0; case '>=': return a >= b ? 1 : 0; } } } };
  const XO = {'==': '=', '!=': '<>'};
  const xl = (n, ref) => { switch (n.k){
    case 'n': return String(n.v); case 's': return `"${n.v}"`; case 'p': return '(' + xl(n.a, ref) + ')'; case 'neg': return '-' + xl(n.a, ref);
    case 'id': return ref(n.v);
    case 'f': return n.f === 'PI' ? 'PI()' : `${n.f}(${n.args.map(a => xl(a, ref)).join(',')})`;
    case 'b': return /[=<>!]/.test(n.o) ? `IF(${xl(n.a, ref)}${XO[n.o] || n.o}${xl(n.b, ref)},1,0)` : xl(n.a, ref) + n.o + xl(n.b, ref); } };
  const PO = {'*': ' × ', '/': ' ÷ ', '+': ' + ', '-': ' − ', '^': '^', '==': ' = ', '!=': ' ≠ ', '<': ' < ', '>': ' > ', '<=': ' ≤ ', '>=': ' ≥ '};
  const desc = (n, nm) => { switch (n.k){
    case 'n': return fmtDec(n.v, n.v % 1 ? 2 : 0); case 's': return '“' + n.v + '”'; case 'p': return '(' + desc(n.a, nm) + ')'; case 'neg': return '−' + desc(n.a, nm);
    case 'id': return nm(n.v); case 'f': return n.f === 'PI' ? 'π' : n.f === 'IF' ? `bila ${desc(n.args[0], nm)} maka ${desc(n.args[1], nm)}, selain itu ${desc(n.args[2], nm)}` : `${n.f}(${n.args.map(a => desc(a, nm)).join('; ')})`;
    case 'b': return desc(n.a, nm) + PO[n.o] + desc(n.b, nm); } };
  return {parse, ev: (e, env) => ev(parse(e), env), xl: (e, ref) => xl(parse(e), ref), desc: (e, nm) => desc(parse(e), nm)};
})();

/* ---------- parameter: [kunci, label, satuan, bawaan, grup, sumber, {min,max,step,opt}] ---------- */
const P_ = (k, l, u, v, g, src, o = {}) => ({k, l, u, v, g, src: src || null, ...o});
const GL = {skala: 'Skala', tek: 'Teknis', harga: 'Harga', biaya: 'Biaya operasional', inv: 'Investasi', pola: 'Pola usaha', keu: 'Keuangan & pembiayaan'};
const KAL = ctx => ctx?.reg === 'kal';
const KEU = () => [
  P_('pajak', 'Pajak final UMKM (isi 0 bila omzet < Rp500 jt/thn & orang pribadi)', '% omzet', CFG.rinTax === false ? 0 : .5, 'keu', s('pajak'), {step: .1, max: 100}),
  P_('diskonto', 'Tingkat diskonto (biaya modal / bunga deposito + premi risiko)', '%/thn', CFG.rinRate ?? 12, 'keu', null, {step: .5, max: 100}),
  P_('pinj', 'Porsi pinjaman dari total dana dibutuhkan (0 = modal sendiri)', '%', 0, 'keu', null, {step: 5, max: 100}),
  P_('bunga', 'Bunga pinjaman (efektif)', '%/thn', 6, 'keu', s('kur'), {step: .25, max: 100}),
  P_('tenor', 'Tenor pinjaman', 'tahun', 5, 'keu', s('kur'), {step: 1, min: 1, max: 5}),
  P_('tenggang', 'Masa tenggang (hanya bayar bunga)', 'bulan', 0, 'keu', null, {step: 1, max: 24}),
];
const it = (l, e, o = {}) => ({l, e, ...o});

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
const broilerS = (ch) => ({
  vars: [
    {k: 'mitra', l: 'Pola kemitraan (1 = ya, 0 = mandiri)', u: '', e: 'pola=="mitra"'},
    {k: 'hidup', l: 'Ayam hidup saat panen', u: 'ekor/siklus', e: 'cap*(1-mort/100)'},
    {k: 'kgPanen', l: 'Bobot hidup dipanen', u: 'kg/siklus', e: 'hidup*bw'},
    {k: 'kgPakan', l: 'Kebutuhan pakan', u: 'kg/siklus', e: 'kgPanen*fcr'},
    {k: 'luasKdg', l: 'Luas lantai kandang', u: 'm²', e: 'cap/dens'},
  ],
  cap: [it('Bangunan kandang & gudang', 'cap*capu*0.65', {life: 15}), it('Peralatan (pakan, minum, pemanas, kipas, genset)', 'cap*capu*0.35', {life: 7})],
  cyc: {days: 'days', gap: 'gap',
    start: [it('DOC', '(1-mitra)*cap*doc'), it('Pakan', '(1-mitra)*kgPakan*pakan'), it('Obat & vaksin', '(1-mitra)*cap*ovk'), it('Listrik, pemanas, sekam', 'cap*ener')],
    end: [it('Penjualan ayam hidup', '(1-mitra)*kgPanen*lb', {main: 1}), it('Fee kemitraan', 'mitra*hidup*fee', {main: 1})]},
  fixed: [it('Upah tenaga kandang', 'tk*umr'), it('Pemeliharaan bangunan & alat (1%/thn)', 'cap*capu*0.01/12')],
  start: 'cons', out: {q: 'kgPanen', u: 'kg hidup', per: 'siklus', item: 'ayam', toItem: '0.72', l: 'Ayam hidup'},
  land: 'luasKdg*3.2', price: 'IF(mitra,fee,lb)', qMain: 'IF(mitra,hidup,kgPanen)*nCyc',
  mainUnit: p => p.pola === 'mitra' ? 'ekor' : 'kg', mainKey: p => p.pola === 'mitra' ? 'fee' : 'lb',
  sens: p => p.pola === 'mitra' ? ['fee', 'mort', 'ener', 'capu'] : ['lb', 'pakan', 'fcr', 'doc', 'mort', 'capu'],
  kpi: [
    {l: 'Indeks Performa (IP)', e: '(100-mort)*bw/(fcr*days)*100', f: 'n', ok: 'v>=326', bench: '≥ 326 baik · 301–325 cukup · < 300 kurang', src: 'ipcls'},
    {l: 'FCR', e: 'fcr', f: 'd', ok: ch ? 'v<=1.55' : 'v<=1.7', bench: ch ? '≤ 1,55 (riset closed house 1,45)' : '≤ 1,70 (asumsi open house)', src: ch ? 'fcrch' : null},
    {l: 'Deplesi', e: 'mort', u: '%', f: 'd', ok: ch ? 'v<=5' : 'v<=7', bench: ch ? '≤ 5% (asumsi)' : '≤ 7% (asumsi)'},
    {l: 'Pertambahan bobot harian (ADG)', e: 'bw/days*1000', u: 'g/ekor/hari', f: 'd', ok: 'v>=50', bench: '≥ 50 g (riset closed house 60,7 g)', src: 'fcrch'},
    {l: 'Kebutuhan pakan per siklus', e: 'kgPakan', u: 'kg', f: 'n'},
    {l: 'Setara sak pakan 50 kg', e: 'kgPakan/50', u: 'sak/siklus', f: 'n'},
    {l: 'Luas lantai kandang', e: 'luasKdg', u: 'm²', f: 'n'},
    {l: 'Siklus per tahun', e: 'nCyc', u: 'siklus', f: 'd'},
  ]});
const layerP = (kind) => {
  const ch = kind === 'ch', fr_ = kind === 'fr';
  return [
    P_('pop', 'Populasi ayam', 'ekor', ch ? 10000 : fr_ ? 2000 : 5000, 'skala', null, {step: 100}),
    P_('lay', 'Masa produksi per flok', 'bulan', 18, 'tek'),
    P_('gap', 'Jeda ganti flok', 'hari', 30, 'tek'),
    P_('hd', 'Produksi telur rata-rata (hen-day)', '%', ch ? 82 : fr_ ? 70 : 78, 'tek', s('layerstd'), {step: .5}),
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
const layerS = (kind) => { const fr_ = kind === 'fr'; return {
  vars: [
    {k: 'popRata', l: 'Populasi rata-rata selama produksi', u: 'ekor', e: 'pop*(1-mortm/100*lay/2)'},
    {k: 'popAkhir', l: 'Populasi akhir saat afkir', u: 'ekor', e: 'pop*(1-mortm/100*lay)'},
    {k: 'butirBln', l: 'Produksi telur', u: 'butir/bulan', e: 'popRata*hd/100*30.44'},
    {k: 'kgBln', l: 'Produksi telur', u: 'kg/bulan', e: 'butirBln/bpk'},
    {k: 'pakanBln', l: 'Kebutuhan pakan', u: 'kg/bulan', e: 'popRata*feedg/1000*30.44'},
  ],
  cap: [it('Bangunan kandang', 'pop*capu*0.6', {life: 15}), it(fr_ ? 'Sarang, tenggeran, pagar umbaran' : 'Baterai, pakan & minum otomatis', 'pop*capu*0.4', {life: 8})],
  cyc: {days: 'lay*30.44', gap: 'gap', start: [it('Pullet siap bertelur', 'pop*pullet')],
    run: [it('Penjualan telur', 'kgBln*telur', {main: 1})],
    runCost: [it('Pakan', 'pakanBln*pakan'), it('Obat & vaksin', 'popRata*ovk'), it('Listrik & air', 'popRata*ener'), it('Kemasan & pemasaran', 'kgBln*pack')],
    end: [it('Penjualan ayam afkir', 'popAkhir*afkir')]},
  fixed: [it('Upah tenaga kandang', 'tk*umr'), it('Pemeliharaan bangunan & alat (1%/thn)', 'pop*capu*0.01/12')],
  start: 'cons', out: {q: 'kgBln*lenMo*nCyc', u: 'kg telur', per: 'tahun', item: 'telur', toItem: 'bpk', l: 'Telur'},
  land: fr_ ? 'pop/dens*2.5+pop*outd' : 'pop/dens*2.5', price: 'telur', qMain: 'kgBln*lenMo*nCyc', mainUnit: () => 'kg', mainKey: () => 'telur',
  sens: () => ['telur', 'pakan', 'hd', 'pullet', 'capu'],
  kpi: [
    {l: 'Hen-day production rata-rata flok', e: 'hd', u: '%', f: 'd', ok: 'v>=75', bench: '≥ 75% rata-rata 18 bln (puncak > 90%)', src: 'layerstd'},
    {l: 'Massa telur', e: 'hd/100*1000/bpk', u: 'g/ekor/hari', f: 'd', ok: 'v>=45', bench: '≥ 45 g (asumsi)'},
    {l: 'FCR telur (kg pakan per kg telur)', e: 'feedg/(hd/100*1000/bpk)', f: 'd', ok: 'v<=2.4', bench: '≤ 2,4 rata-rata flok (riset puncak 1,89)', src: 'layerstd'},
    {l: 'Biaya pakan per kg telur', e: 'feedg/(hd/100*1000/bpk)*pakan', u: 'Rp/kg', f: 'n', ok: 'v<telur*0.75', bench: '< 75% harga telur (asumsi)'},
    {l: 'Produksi telur per hari', e: 'butirBln/30.44', u: 'butir', f: 'n'},
    {l: 'Produksi telur per hari (berat)', e: 'kgBln/30.44', u: 'kg', f: 'd'},
    {l: 'Kebutuhan pakan per hari', e: 'pakanBln/30.44', u: 'kg', f: 'n'},
    {l: 'Mortalitas selama satu flok', e: 'mortm*lay', u: '%', f: 'd', ok: 'v<=12', bench: '≤ 12% per flok (asumsi)'},
  ]}; };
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
const kubS = () => ({
  vars: [{k: 'hidup', l: 'Ayam hidup saat panen', u: 'ekor/siklus', e: 'cap*(1-mort/100)'}, {k: 'kgPanen', l: 'Bobot hidup dipanen', u: 'kg/siklus', e: 'hidup*bw'}, {k: 'kgPakan', l: 'Kebutuhan pakan', u: 'kg/siklus', e: 'kgPanen*fcr'}],
  cap: [it('Kandang & pagar umbaran', 'cap*capu*0.7', {life: 10}), it('Peralatan', 'cap*capu*0.3', {life: 5})],
  cyc: {days: 'days', gap: 'gap', start: [it('DOC', 'cap*doc'), it('Pakan', 'kgPakan*pakan'), it('Obat & vaksin', 'cap*ovk')], end: [it('Penjualan ayam kampung', 'kgPanen*lb', {main: 1})]},
  fixed: [it('Upah tenaga kandang', 'tk*umr')], start: 'cons', out: {q: 'kgPanen', u: 'kg hidup', per: 'siklus', item: 'ayam', toItem: '0.7', l: 'Ayam kampung'},
  land: 'cap/dens*2+cap*outd', price: 'lb', qMain: 'kgPanen*nCyc', mainUnit: () => 'kg', mainKey: () => 'lb', sens: () => ['lb', 'pakan', 'fcr', 'doc', 'mort'],
  kpi: [
    {l: 'FCR', e: 'fcr', f: 'd', ok: 'v<=3', bench: '≤ 3,0 (asumsi)'},
    {l: 'Mortalitas', e: 'mort', u: '%', f: 'd', ok: 'v<=8', bench: '≤ 8% (asumsi)'},
    {l: 'Pertambahan bobot harian', e: 'bw/days*1000', u: 'g/ekor/hari', f: 'd'},
    {l: 'Kebutuhan pakan per siklus', e: 'kgPakan', u: 'kg', f: 'n'},
    {l: 'Siklus per tahun', e: 'nCyc', u: 'siklus', f: 'd'},
  ]});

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
const fishS = (sp, sys) => { const lele = sp === 'lele', bf = sys === 'bf'; return {
  vars: [
    {k: 'volume', l: 'Volume air total', u: 'm³', e: bf ? 'n*PI()*(dia/2)^2*dep' : 'vol'},
    {k: 'benihEkor', l: 'Benih ditebar', u: 'ekor/siklus', e: 'volume*dens'},
    {k: 'kgPanen', l: 'Hasil panen', u: 'kg/siklus', e: 'benihEkor*sr/100/size'},
    {k: 'kgPakan', l: 'Kebutuhan pakan', u: 'kg/siklus', e: 'kgPanen*fcr'},
  ],
  cap: bf ? [it('Kolam bulat + aerasi', 'n*capk', {life: 5}), it('Genset/blower cadangan & instalasi', 'capx', {life: 7})]
          : [it('Sistem RAS (tangki, filter, pompa, UV)', 'volume*capm', {life: 8}), it('Bangunan & instalasi', 'capb', {life: 15})],
  cyc: {days: 'days', gap: 'gap', start: [it('Benih', 'benihEkor*benih')],
    runCost: [it('Pakan', 'kgPakan*pakan/lenMo'), it(bf ? 'Probiotik & bahan' : 'Bahan filter & obat', 'kgPanen*prob/lenMo'), it('Listrik', 'kgPanen*kwh*tarif/lenMo')],
    end: [it('Penjualan ikan', 'kgPanen*harga', {main: 1})]},
  fixed: [it('Upah', 'tk*umr')], start: 'cons', out: {q: 'kgPanen', u: 'kg ikan', per: 'siklus', item: 'ikan_tawar', toItem: '1', l: lele ? 'Lele' : 'Nila'},
  land: bf ? 'n*12.25*1.4' : 'volume/1.2*2.2', price: 'harga', qMain: 'kgPanen*nCyc', mainUnit: () => 'kg', mainKey: () => 'harga',
  sens: () => ['harga', 'pakan', 'fcr', 'sr', bf ? 'capk' : 'capm'],
  kpi: [
    {l: 'Produktivitas (biomassa panen)', e: 'kgPanen/volume', u: 'kg/m³', f: 'd', ...(lele && bf ? {ok: 'v>=60', bench: '≥ 60 kg/m³ (riset 88 kg/m³)', src: 'lele'} : {})},
    {l: 'Kelangsungan hidup (SR)', e: 'sr', u: '%', f: 'd', ok: lele ? 'v>=80' : 'v>=85', bench: lele ? '≥ 80% (riset 85,4%)' : '≥ 85% (KKP ±90%)', src: lele ? 'lele2' : 'nilakkp'},
    {l: 'FCR', e: 'fcr', f: 'd', ok: lele ? 'v<=1.1' : 'v<=1.2', bench: lele ? '≤ 1,10 (riset 1,03–1,11)' : '≤ 1,20 (riset 1,07)', src: lele ? 'lele2' : 'nila'},
    {l: 'Kebutuhan pakan per siklus', e: 'kgPakan', u: 'kg', f: 'n'},
    {l: 'Setara sak pelet 30 kg', e: 'kgPakan/30', u: 'sak/siklus', f: 'n'},
    ...(bf ? [{l: 'Hasil per kolam', e: 'kgPanen/n', u: 'kg/siklus', f: 'n'}] : []),
    {l: 'Kebutuhan listrik per siklus', e: 'kgPanen*kwh', u: 'kWh', f: 'n'},
    {l: 'Siklus per tahun', e: 'nCyc', u: 'siklus', f: 'd'},
  ]}; };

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
    P_('pr', 'Harga jual di petani', 'Rp/kg', d.pr, 'harga', s(d.src || (crop?.startsWith?.('cabai') ? 'hap' : null)), {step: 250, main: 1}),
    P_('c', land ? 'Biaya produksi per musim (benih, pupuk, pestisida, mulsa, upah harian)' : 'Biaya produksi per musim (benih, nutrisi/pupuk, media, listrik)', land ? 'Rp/ha' : 'Rp/m²', d.c, 'biaya', s(d.src), {step: land ? 1e6 : 500}),
    P_('tk', 'Tenaga tetap', 'orang', 1, 'biaya'), P_('umr', 'Upah per orang', 'Rp/bulan', 2800000, 'biaya', null, {step: 100000}),
    P_('sewa', 'Sewa lahan (0 bila milik sendiri)', 'Rp/ha/tahun', 0, 'biaya', null, {step: 500000}),
    ...(land ? [P_('capha', d.per ? 'Pembukaan kebun & bibit' : 'Peralatan & irigasi (pompa, sprayer, selang)', 'Rp/ha', d.est || 15e6, 'inv', null, {step: 1e6}), P_('capx', 'Gudang, sumur & lantai jemur', 'Rp', 40e6, 'inv', null, {step: 1e6})]
            : [P_('capm', sys === 'gh' ? 'Greenhouse + irigasi tetes' : 'Screen house + instalasi NFT/DFT', 'Rp/m²', d.cap, 'inv', s(d.src), {step: 10000}), P_('capx', 'Rumah semai, tandon, pompa, genset', 'Rp', 35e6, 'inv', null, {step: 1e6})]),
    P_('cons', 'Masa persiapan', 'bulan', land ? 1 : 2, 'inv'),
  ];
};
const hortiS = (sys, cropId) => {
  const c = HCM[cropId] || HC[0], land = sys === 'lahan', per = land && !!c.lahan.per, nat = c.lahan.y;
  const vars = [{k: 'kgJual', l: 'Hasil layak jual', u: per ? 'kg/tahun' : 'kg/musim', e: 'y*area*(1-loss/100)'}];
  const cap = land ? [it(per ? 'Pembukaan kebun & bibit' : 'Peralatan & irigasi', 'capha*area', {life: per ? 10 : 5}), it('Gudang, sumur & lantai jemur', 'capx', {life: 15})]
                   : [it(sys === 'gh' ? 'Greenhouse + irigasi tetes' : 'Screen house + instalasi hidroponik', 'capm*area', {life: 8}), it('Rumah semai, tandon, pompa, genset', 'capx', {life: 8})];
  const fixed = [it('Upah tenaga tetap', 'tk*umr'), it('Sewa lahan', land ? 'sewa*area/12' : 'sewa*area/10000*1.3/12')];
  const kpi = [land ? {l: 'Produktivitas', e: 'y/1000', u: 't/ha/musim', f: 'd', ok: `v>=${+(nat / 1000 * .9).toFixed(2)}`, bench: `≥ 90% rata-rata nasional ${fmtDec(nat / 1000, 1)} t/ha`, src: 'atap'}
                     : {l: 'Produktivitas', e: 'y', u: 'kg/m²/musim', f: 'd', bench: c[sys]?.src ? 'lihat sumber riset' : 'asumsi REJEKI', src: c[sys]?.src || null},
    {l: 'Susut & tidak layak jual', e: 'loss', u: '%', f: 'd', ok: land ? 'v<=15' : 'v<=10', bench: land ? '≤ 15% (asumsi)' : '≤ 10% (asumsi)'},
    ...(per ? [] : [{l: 'Musim tanam per tahun', e: 'nCyc', u: 'musim', f: 'd'}]),
    {l: 'Produksi per tahun', e: per ? 'kgJual' : 'kgJual*nCyc', u: 'kg', f: 'n'},
    {l: 'Biaya produksi langsung per kg', e: 'c*area/kgJual', u: 'Rp/kg', f: 'n', ok: 'v<pr*0.7', bench: '< 70% harga jual (asumsi)'}];
  const base = {vars, cap, fixed, start: 'cons', price: 'pr', mainUnit: () => 'kg', mainKey: () => 'pr', sens: () => ['pr', 'y', 'c', land ? 'capha' : 'capm'], kpi};
  if (per) return {...base, cont: {delay: 11, rev: it('Penjualan ' + c.l.toLowerCase(), 'kgJual*pr/12', {main: 1}), cost: it('Biaya produksi', 'c*area/12')},
    out: {q: 'kgJual', u: 'kg', per: 'tahun', item: c.it, toItem: '1', l: c.l}, land: 'area*10000', qMain: 'kgJual'};
  return {...base, cyc: {days: 'd', gap: 'g', start: [it('Biaya produksi musim', 'c*area')], end: [it('Penjualan ' + c.l.toLowerCase(), 'kgJual*pr', {main: 1})]},
    out: {q: 'kgJual', u: 'kg', per: 'musim', item: c.it, toItem: '1', l: c.l}, land: land ? 'area*10000*1.1' : 'area*1.35', qMain: 'kgJual*nCyc'};
};

/* ---------- katalog model ---------- */
const SECT = {
  unggas: {l: 'Unggas', ic: '🐔', tema: {broiler: 'broiler', layer: 'petelur'}},
  ikan: {l: 'Ikan air tawar', ic: '🐟', tema: 'ikan'},
  horti: {l: 'Hortikultura', ic: '🥬', tema: 'sayur'},
};
const MODELS = [
  {id: 'broiler_ch', sec: 'unggas', l: 'Broiler closed house', d: 'Kandang tertutup, suhu terkendali, FCR & IP terbaik, modal besar', P: () => broilerP(true), S: () => broilerS(true), lahan: 'ayam', tema: 'broiler', heat: 'ch'},
  {id: 'broiler_oh', sec: 'unggas', l: 'Broiler open house', d: 'Kandang terbuka panggung, modal kecil, rentan cuaca panas', P: () => broilerP(false), S: () => broilerS(false), lahan: 'ayam', tema: 'broiler', heat: 'oh'},
  {id: 'layer_ch', sec: 'unggas', l: 'Petelur closed house', d: 'Baterai bertingkat otomatis, produksi stabil', P: () => layerP('ch'), S: () => layerS('ch'), lahan: 'ayam', tema: 'petelur', heat: 'ch'},
  {id: 'layer_oh', sec: 'unggas', l: 'Petelur open house', d: 'Baterai konvensional, paling umum di peternak rakyat', P: () => layerP('oh'), S: () => layerS('oh'), lahan: 'ayam', tema: 'petelur', heat: 'oh'},
  {id: 'layer_fr', sec: 'unggas', l: 'Petelur umbaran (ayam bahagia)', d: 'Bebas sangkar + lahan umbaran, telur premium, butuh pasar khusus', P: () => layerP('fr'), S: () => layerS('fr'), lahan: 'ayam', tema: 'petelur', heat: 'oh', premium: 1},
  {id: 'kub_fr', sec: 'unggas', l: 'Ayam kampung/KUB umbaran', d: 'Pedaging lokal semi-intensif, harga tinggi, siklus 70 hari', P: () => kubP, S: kubS, lahan: 'ayam', tema: 'broiler', heat: 'oh'},
  {id: 'lele_bf', sec: 'ikan', l: 'Lele bioflok', d: 'Kolam bulat terpal, padat tebar tinggi, hemat lahan & air', P: () => fishP('lele', 'bf'), S: () => fishS('lele', 'bf'), lahan: 'kolam', tema: 'ikan', sp: 'lele'},
  {id: 'nila_bf', sec: 'ikan', l: 'Nila bioflok', d: 'Harga lebih tinggi dari lele, siklus lebih lama', P: () => fishP('nila', 'bf'), S: () => fishS('nila', 'bf'), lahan: 'kolam', tema: 'ikan', sp: 'nila'},
  {id: 'lele_ras', sec: 'ikan', l: 'Lele RAS', d: 'Resirkulasi tertutup, produktivitas tertinggi, butuh listrik stabil', P: () => fishP('lele', 'ras'), S: () => fishS('lele', 'ras'), lahan: 'kolam', tema: 'ikan', sp: 'lele', ras: 1},
  {id: 'nila_ras', sec: 'ikan', l: 'Nila RAS', d: 'Resirkulasi untuk nila, cocok dekat kota & air terbatas', P: () => fishP('nila', 'ras'), S: () => fishS('nila', 'ras'), lahan: 'kolam', tema: 'ikan', sp: 'nila', ras: 1},
  {id: 'h_lahan', sec: 'horti', l: 'Lahan terbuka', d: 'Sayur & buah di lahan; hasil ikut iklim & tanah', P: c => hortiP('lahan', c), S: c => hortiS('lahan', c), sys: 'lahan', tema: 'sayur'},
  {id: 'h_gh', sec: 'horti', l: 'Greenhouse / screen house', d: 'Cabai, tomat, mentimun, melon premium; terlindung hujan', P: c => hortiP('gh', c), S: c => hortiS('gh', c), sys: 'gh', tema: 'sayur'},
  {id: 'h_hidro', sec: 'horti', l: 'Hidroponik', d: 'Selada, pakcoy, sawi, kangkung; panen 4–6 minggu', P: c => hortiP('hidro', c), S: c => hortiS('hidro', c), sys: 'hidro', tema: 'sayur', premium: 1},
];
const MM = Object.fromEntries(MODELS.map(m => [m.id, m]));
const defsOf = (m, crop) => [...m.P(crop), ...KEU()];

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

/** Penyesuaian asumsi menurut lokasi (dapat dimatikan). Mengembalikan {k:{f, why}}. */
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
delete W._last;
const saveW = () => LS.set('rintis_ws', {...W, _last: undefined});
function params(){
  const m = MM[W.model], defs = defsOf(m, W.p.crop || W.crop), ctx = siteCtx(), adj = locAdj(m, ctx), p = {}, meta = {};
  defs.forEach(d => { let v = d.v, why = null;
    if (adj[d.k] && typeof v === 'number'){ v = +(v * adj[d.k].f).toPrecision(4); why = adj[d.k].why; }
    const user = W.p[d.k]; p[d.k] = user != null && user !== '' ? (typeof d.v === 'number' ? +user : user) : v; meta[d.k] = {def: v, why, user: user != null && user !== ''}; });
  if (m.sec === 'horti' && p.crop !== (W.p.crop || W.crop)) p.crop = W.p.crop || W.crop;
  return {m, defs, p, meta, ctx};
}

/* ---------- mesin hitung (sama persis dengan rumus Excel di js/rintis-xl.js) ---------- */
const sumV = a => (a || []).reduce((t, c) => t + c.v, 0);
/** Evaluasi rumus model → nilai per komponen. */
function evalModel(m, p){
  const sp = m.S(p.crop), vals = {};
  const env = k => k in vals ? vals[k] : k in p ? p[k] : undefined;
  const E = e => +DSL.ev(e, env);
  sp.vars.forEach(v => { vals[v.k] = E(v.e); });
  let cyc = null;
  if (sp.cyc){
    const days = Math.max(1, E(sp.cyc.days)), gap = Math.max(0, E(sp.cyc.gap));
    Object.assign(vals, {hariSiklus: days, jedaSiklus: gap, lenMo: days / MO, stepMo: (days + gap) / MO, nCyc: 365 / (days + gap)});
    const L = a => (a || []).map(x => ({...x, v: E(x.e)}));
    cyc = {days, gap, start: L(sp.cyc.start), run: L(sp.cyc.run), runCost: L(sp.cyc.runCost), end: L(sp.cyc.end)};
  }
  vals.mulai = Math.max(0, Math.round(E(sp.start)));
  const kpi = sp.kpi.map(k => { const v = E(k.e); return {...k, v, okv: k.ok ? !!DSL.ev(k.ok, x => x === 'v' ? v : env(x)) : null}; });
  return {sp, vals, cyc, cap: sp.cap.map(c => ({...c, v: E(c.e)})), fixed: sp.fixed.map(c => ({...c, v: E(c.e)})),
    cont: sp.cont ? {delay: sp.cont.delay, rev: E(sp.cont.rev.e), cost: E(sp.cont.cost.e), revL: sp.cont.rev.l, costL: sp.cont.cost.l} : null,
    start: vals.mulai, out: {...sp.out, q: E(sp.out.q), toItem: E(sp.out.toItem)}, land: E(sp.land), price: E(sp.price), qMain: E(sp.qMain),
    mainKey: sp.mainKey(p), mainUnit: sp.mainUnit(p), sens: sp.sens(p), kpi};
}
const salvageOf = c => c.v * Math.max(0, 1 - (5 - c.life * (Math.ceil(5 / c.life) - 1)) / c.life);
/** Simulasi bulanan 0–59 + bulan 60 (nilai sisa), kriteria investasi, tahun stabil, pembiayaan. */
function simulate(m, p){
  const X = evalModel(m, p), N = H + 1, Z = () => new Float64Array(N);
  const nStart = Z(), nEnd = Z(), act = Z(), revM = Z(), revO = Z(), varc = Z(), fix = Z(), tax = Z(), capex = Z(), salv = Z(), cf = Z();
  const tR = Math.max(0, +p.pajak || 0) / 100, r = Math.max(0, +p.diskonto || 0) / 100, rm = Math.pow(1 + r, 1 / 12) - 1;
  const capTot = sumV(X.cap), st = X.start, fixMo = sumV(X.fixed);
  const ps = {start: 0, endM: 0, endO: 0, runM: 0, runO: 0, runC: 0}; let len = 0, step = 0, nCyc = 0;
  if (X.cyc){ const c = X.cyc; len = c.days / MO; step = (c.days + c.gap) / MO; nCyc = 365 / (c.days + c.gap);
    Object.assign(ps, {start: sumV(c.start), endM: sumV(c.end.filter(x => x.main)), endO: sumV(c.end.filter(x => !x.main)), runM: sumV(c.run.filter(x => x.main)), runO: sumV(c.run.filter(x => !x.main)), runC: sumV(c.runCost)});
    for (let k = 0; k < 2000; k++){ const s0 = st + k * step, e0 = s0 + len; if (!(e0 < H)) break;
      nStart[Math.floor(s0)]++; nEnd[Math.floor(e0)]++;
      for (let i = Math.floor(s0); i <= Math.floor(e0) && i < H; i++) act[i] += Math.max(0, Math.min(i + 1, e0) - Math.max(i, s0)); }
  }
  for (let i = 0; i < H; i++){
    if (X.cyc){ revM[i] = nEnd[i] * ps.endM + act[i] * ps.runM; revO[i] = nEnd[i] * ps.endO + act[i] * ps.runO; varc[i] = nStart[i] * ps.start + act[i] * ps.runC; }
    if (X.cont){ act[i] = i >= st ? 1 : 0; varc[i] = i >= st ? X.cont.cost : 0; revM[i] = i >= st + X.cont.delay ? X.cont.rev : 0; }
    fix[i] = i >= st ? fixMo : 0; tax[i] = (revM[i] + revO[i]) * tR;
  }
  capex[0] = capTot; X.cap.forEach(c => { for (let i = 1; i < H; i++) if (i % (c.life * 12) === 0) capex[i] += c.v; });
  const salvT = X.cap.reduce((t, c) => t + salvageOf(c), 0); salv[H] = salvT;
  for (let i = 0; i <= H; i++) cf[i] = revM[i] + revO[i] - varc[i] - fix[i] - tax[i] - capex[i] + salv[i];
  // kumulatif, diskonto, kriteria
  const cum = Z(), disc = Z(), dcf = Z(), dcum = Z(); let c0 = 0, d0 = 0;
  for (let i = 0; i <= H; i++){ c0 += cf[i]; cum[i] = c0; disc[i] = 1 / Math.pow(1 + rm, i); dcf[i] = cf[i] * disc[i]; d0 += dcf[i]; dcum[i] = d0; }
  const npv = d0, pv = a => a.reduce((t, v, i) => t + v * disc[i], 0);
  const PV = {M: pv(revM), O: pv(revO), V: pv(varc), F: pv(fix), T: pv(tax), K: pv(capex), S: pv(salv)};
  let minC = 0; for (let i = 0; i < H; i++) minC = Math.min(minC, cum[i]); const peak = -minC;
  const backAt = a => { let last = -1; for (let i = 0; i < H; i++) if (a[i] < 0) last = i; return last === H - 1 ? null : last + 1; };
  const pbp = backAt(cum), dpbp = backAt(dcum);
  const f = x => cf.reduce((t, v, i) => t + v / Math.pow(1 + x, i), 0);
  let irrM = null; { let lo = -.99, hi = 1, flo = f(lo), fhi = f(hi); if (flo * fhi < 0){ for (let k = 0; k < 120; k++){ const mid = (lo + hi) / 2, fm = f(mid); if (fm * flo > 0){ lo = mid; flo = fm; } else hi = mid; } irrM = (lo + hi) / 2; } }
  const irr = irrM == null ? null : Math.pow(1 + irrM, 12) - 1;
  // Net B/C dari arus kas terdiskonto per TAHUN (standar Gittinger); nilai sisa masuk tahun ke-5
  const ydcf = [0, 1, 2, 3, 4].map(y => { let t = 0; for (let i = y * 12; i < y * 12 + 12; i++) t += dcf[i]; return t + (y === 4 ? dcf[H] : 0); });
  let pos = 0, neg = 0; ydcf.forEach(v => { if (v > 0) pos += v; else neg -= v; });
  const netBC = neg > 0 ? pos / neg : null, grossBC = (PV.V + PV.F + PV.T + PV.K) > 0 ? (PV.M + PV.O + PV.S) / (PV.V + PV.F + PV.T + PV.K) : null;
  // tahun stabil
  const dep = X.cap.reduce((t, c) => t + c.v / c.life, 0);
  let Rm = 0, Ro = 0, V = 0;
  if (X.cyc){ Rm = nCyc * (ps.endM + ps.runM * len); Ro = nCyc * (ps.endO + ps.runO * len); V = nCyc * (ps.start + ps.runC * len); }
  if (X.cont){ Rm += X.cont.rev * 12; V += X.cont.cost * 12; }
  const F = fixMo * 12, T = tR * (Rm + Ro), ebitda = Rm + Ro - V - F - T, net = ebitda - dep, TC = V + F + T + dep;
  const qYear = X.out.per === 'tahun' ? X.out.q : X.out.q * nCyc;
  const bepNum = V + F + dep - (1 - tR) * Ro;
  const bep = X.qMain > 0 && tR < 1 ? bepNum / (X.qMain * (1 - tR)) : null;
  const steady = {Rm, Ro, r: Rm + Ro, v: V, f: F, tax: T, ebitda, dep, net, TC, qYear, hpp: qYear ? TC / qYear : null, rc: TC ? (Rm + Ro) / TC : null,
    price: X.price, qMain: X.qMain, bep, margin: X.price > 0 && bep != null ? 1 - bep / X.price : null, bepVol: X.price > 0 && tR < 1 ? bepNum / ((1 - tR) * X.price) : null,
    roi: capTot ? net / capTot : null, paySimple: ebitda > 0 ? capTot / ebitda : null};
  // pembiayaan
  const P = Math.max(0, Math.min(100, +p.pinj || 0)) / 100 * peak, rmL = Math.max(0, +p.bunga || 0) / 100 / 12;
  const Nn = Math.round(Math.min(60, Math.max(1, (+p.tenor || 1) * 12))), g = Math.max(0, Math.min(Nn - 1, Math.round(+p.tenggang || 0)));
  const ann = !P ? 0 : rmL ? P * rmL / (1 - Math.pow(1 + rmL, -(Nn - g))) : P / (Nn - g);
  const pay = Z(), eq = Z(), cumEq = Z(); let ce = 0;
  for (let i = 0; i <= H; i++){ pay[i] = !P || i === 0 ? 0 : i <= g ? P * rmL : i <= Nn ? ann : 0; eq[i] = cf[i] + (i === 0 ? P : 0) - pay[i]; ce += eq[i]; cumEq[i] = ce; }
  const own = Math.max(0, -Math.min(...cumEq));
  // tahunan
  const yrs = [0, 1, 2, 3, 4].map(y => { const o = {rm: 0, ro: 0, v: 0, f: 0, tax: 0, cap: 0, cash: 0, ds: 0};
    for (let i = y * 12; i < y * 12 + 12; i++){ o.rm += revM[i]; o.ro += revO[i]; o.v += varc[i]; o.f += fix[i]; o.tax += tax[i]; o.cap += capex[i]; o.cash += cf[i]; o.ds += pay[i]; }
    o.r = o.rm + o.ro; o.ebitda = o.r - o.v - o.f - o.tax; o.dep = dep; o.net = o.ebitda - dep; o.dscr = o.ds > 0 ? o.ebitda / o.ds : null; return o; });
  const fin = {P, rmL, N: Nn, g, ann, pay, eq, cumEq, own, interest: pay.reduce((t, v) => t + v, 0) - P,
    dscr: P > 0 && ann > 0 ? ebitda / (ann * 12) : null, dscrMin: (() => { const d = yrs.map(y => y.dscr).filter(v => v != null); return d.length ? Math.min(...d) : null; })()};
  // nilai pengganti (switching value) dari PV
  const div = (a, b) => b > 0 ? a / b : null;
  const sv = npv <= 0 ? null : {price: div(npv, (1 - tR) * PV.M), vol: div(npv, (1 - tR) * (PV.M + PV.O)), varc: div(npv, PV.V), inv: div(npv, PV.K - PV.S)};
  return {X, p, tR, r, rm, st, len, step, ps, fixMo, nStart, nEnd, act, revM, revO, varc, fix, tax, capex, salv, cf, cum, disc, dcf, dcum,
    cumA: cum.slice(0, H), ydcf, capTot, salvT, npv, irr, netBC, grossBC, PV, peak, minC, pbp, dpbp, cross: pbp, pay: pbp, dep, steady, yrs, fin, sv, qYear};
}
/** Kriteria kelayakan & kesimpulan (rumus yang sama dipakai di lembar Keputusan). */
function criteria(sim, fitScore, ab){
  const st = sim.steady, f = sim.fin, ok = (c, t) => ({ok: c, t});
  const rows = [
    {id: 'npv', core: 1, l: `NPV @${fmtDec(sim.r * 100, 1)}%`, v: rp(sim.npv), syarat: '> 0', ...ok(sim.npv > 0)},
    {id: 'irr', core: 1, l: 'IRR', v: sim.irr == null ? 'tidak ada' : pct(sim.irr, 1), syarat: `> diskonto ${fmtDec(sim.r * 100, 1)}%`, ...ok(sim.irr != null && sim.irr > sim.r)},
    {id: 'nbc', core: 1, l: 'Net B/C (tahunan)', v: sim.netBC == null ? '–' : fmtDec(sim.netBC, 2), syarat: '> 1', ...ok(sim.netBC != null && sim.netBC > 1)},
    {id: 'gbc', l: 'Gross B/C', v: sim.grossBC == null ? '–' : fmtDec(sim.grossBC, 2), syarat: '> 1', ...ok(sim.grossBC != null && sim.grossBC > 1)},
    {id: 'rc', l: 'R/C tahun stabil', v: st.rc == null ? '–' : fmtDec(st.rc, 2), syarat: '> 1', ...ok(st.rc != null && st.rc > 1)},
    {id: 'pbp', l: 'Balik modal (kas kumulatif)', v: sim.pbp == null ? '> 5 thn' : fmtDec(sim.pbp / 12, 1) + ' thn', syarat: '≤ 5 thn', ...ok(sim.pbp != null)},
    {id: 'mos', l: 'Margin keamanan harga jual', v: pct(st.margin, 0), syarat: '≥ 10% di atas harga impas', ...ok(st.margin != null && st.margin >= .1)},
    {id: 'dscr', l: 'DSCR tahun stabil (bila meminjam)', v: f.dscr == null ? 'tidak meminjam' : fmtDec(f.dscr, 2), syarat: '≥ 1,25', ...ok(f.dscr == null ? null : f.dscr >= 1.25)},
    {id: 'fit', l: 'Kecocokan lokasi (REJEKI)', v: fitScore == null ? 'belum dinilai' : fitScore + '/100', syarat: '≥ 50', ...ok(fitScore == null ? null : fitScore >= 50)},
    {id: 'abs', l: 'Porsi produksi terhadap kebutuhan lokal', v: ab ? pct(ab.share, ab.share < .1 ? 1 : 0) : 'belum dinilai', syarat: '≤ 25% (atau ada offtaker)', ...ok(ab ? ab.share <= .25 : null)},
  ];
  const core = rows.filter(x => x.core).every(x => x.ok), extra = rows.filter(x => !x.core).every(x => x.ok !== false);
  const verdict = !core ? 'TIDAK LAYAK' : extra ? 'LAYAK' : 'LAYAK BERSYARAT';
  return {rows, verdict, cls: verdict === 'LAYAK' ? 'ok' : verdict === 'TIDAK LAYAK' ? 'bad' : 'warn'};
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
  const eqPts = sim.fin.P > 0 ? Array.from(sim.fin.cumEq.slice(0, H), (v, i) => `${x(i).toFixed(1)},${y(Math.max(mn, Math.min(mx, v))).toFixed(1)}`).join(' ') : '';
  return `<svg viewBox="0 0 ${W0} ${H0}" class="cashc" role="img" aria-label="Arus kas kumulatif 60 bulan">
    <defs><clipPath id="cpos"><rect x="0" y="0" width="${W0}" height="${y(0)}"/></clipPath><clipPath id="cneg"><rect x="0" y="${y(0)}" width="${W0}" height="${H0}"/></clipPath></defs>
    ${ticks.map(v => `<line x1="${pad.l}" x2="${W0 - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)" ${v === 0 ? 'stroke-width="1.5" stroke="var(--mut)"' : ''}/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${rp(v).replace('Rp ', '')}</text>`).join('')}
    ${[0, 12, 24, 36, 48, 59].map(i => `<text x="${x(i)}" y="${H0 - 8}" text-anchor="middle" class="ax">${i === 59 ? 'bln 60' : 'bln ' + i}</text>`).join('')}
    <polygon points="${x(0)},${y(0)} ${pts} ${x(H - 1)},${y(0)}" fill="#1a7f37" opacity=".18" clip-path="url(#cpos)"/>
    <polygon points="${x(0)},${y(0)} ${pts} ${x(H - 1)},${y(0)}" fill="#c2410c" opacity=".18" clip-path="url(#cneg)"/>
    <polyline points="${pts}" fill="none" stroke="var(--teal)" stroke-width="2.2"/>
    ${eqPts ? `<polyline points="${eqPts}" fill="none" stroke="var(--gold)" stroke-width="1.6" stroke-dasharray="5 3"/><text x="${W0 - pad.r}" y="${pad.t + 10}" text-anchor="end" class="ax" fill="var(--gold)">- - setelah pinjaman</text>` : ''}
    ${sim.pbp != null && sim.pbp > 0 ? `<line x1="${x(sim.pbp)}" x2="${x(sim.pbp)}" y1="${pad.t}" y2="${pad.t + ih}" stroke="#1a7f37" stroke-dasharray="4 3"/><text x="${x(sim.pbp) + 4}" y="${pad.t + 22}" class="ax" fill="#1a7f37">balik modal</text>` : ''}
    ${(() => { const i = Array.from(c).indexOf(sim.minC); return i >= 0 && sim.minC < 0 ? `<circle cx="${x(i)}" cy="${y(sim.minC)}" r="4" fill="#c2410c"/><text x="${x(i) + 6}" y="${y(sim.minC) + 4}" class="ax" fill="#c2410c">dana puncak</text>` : ''; })()}
  </svg>`;
}
const fmtK = (v, f) => v == null || !isFinite(v) ? '–' : f === 'n' ? fmtN(Math.round(v)) : f === 'p' ? pct(v / 100, 1) : fmtDec(v, Math.abs(v) >= 100 ? 0 : 2);
function render(){
  const el = $('#rinout'); if (!el) return;
  if (!MM[W.model] || MM[W.model].sec !== W.sec) W.model = MODELS.find(m => m.sec === W.sec).id;
  let L;
  try { L = params(); } catch (e){ W.p = {}; L = params(); }
  const {m, defs, p, meta, ctx} = L;
  let sim; try { sim = simulate(m, p); } catch (e){ console.error(e); el.innerHTML = `<p class="note">Rumus model gagal dihitung: ${esc(e.message)}. <button class="lnk" data-ract="resetall">Kembalikan asumsi</button></p>`; return; }
  const X = sim.X, st = sim.steady, f = sim.fin;
  const fit = fitRows(m, p, ctx), fitScore = fit.length ? Math.round(100 * fit.reduce((a, r) => a + r.s * r.w, 0) / fit.reduce((a, r) => a + r.w, 0)) : null;
  const tor = tornado(m, p, sim, X.sens, defs), ab = absorption(m, sim), cr = criteria(sim, fitScore, ab);
  const mainDef = defs.find(d => d.k === X.mainKey), unit = X.mainUnit;
  const haNeed = X.land / 1e4, haHave = ctx.kind === 'tko' ? ctx.ha : (+W.landHave || null);
  const kp = [
    ['Investasi awal', rp(sim.capTot), 'bangunan & peralatan'],
    ['Total dana dibutuhkan', rp(sim.peak), f.P > 0 ? `dana sendiri ${rp(f.own)} + pinjaman ${rp(f.P)}` : 'investasi + modal kerja sampai kas positif'],
    ['Laba bersih / tahun', rp(st.net), 'tahun stabil, setelah penyusutan & pajak', st.net < 0 ? 'hot' : ''],
    ['Balik modal', sim.pbp != null ? fmtDec(sim.pbp / 12, 1) + ' thn' : '> 5 thn', 'kas kumulatif kembali positif', sim.pbp == null || sim.pbp > 48 ? 'hot' : ''],
    ['IRR', sim.irr == null ? 'tidak ada' : pct(sim.irr, 1), `NPV ${rp(sim.npv)} @${fmtDec(sim.r * 100, 1)}%`, sim.irr == null || sim.irr < sim.r ? 'hot' : ''],
    ['Kecocokan lokasi', fitScore != null ? fitScore + '/100' : '–', ctx.P ? (ctx.kind === 'tko' ? 'lahan takeover' : 'area pindai') : 'pilih lokasi', fitScore != null && fitScore < 50 ? 'hot' : ''],
  ];
  const groups = Object.keys(GL).filter(g => defs.some(d => d.g === g));
  const inp = d => { const mt = meta[d.k], v = p[d.k];
    const srcA = d.src ? `<a class="src" href="${SRC[d.src].u}" target="_blank" rel="noopener" title="${esc(SRC[d.src].l)}">sumber</a>` : '<span class="src asm" title="Asumsi REJEKI — ganti dengan angka setempat">asumsi</span>';
    const ctl = d.opt ? `<select class="inp" data-rp="${d.k}">${d.opt.map(([k, l]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : `<input class="inp" type="number" data-rp="${d.k}" value="${+(+v).toPrecision(6)}" step="${d.step || (Math.abs(d.v) >= 1000 ? 100 : Math.abs(d.v) >= 10 ? 1 : .1)}" min="${d.min ?? 0}"${d.max != null ? ` max="${d.max}"` : ''}>`;
    return `<label class="rf ${mt.user ? 'usr' : ''}"><span class="rl">${esc(d.l)}${d.u ? ` <i>${esc(d.u)}</i>` : ''}</span>${ctl}<span class="rm">${mt.why ? `<span class="adj" title="${esc(mt.why)}">disesuaikan lokasi</span>` : ''}${mt.user ? `<button type="button" class="lnk" data-rreset="${d.k}" title="Kembali ke ${esc(String(mt.def))}">reset</button>` : srcA}</span></label>`; };
  const costParts = (() => { const a = [], X2 = X, n = X2.cyc ? 365 / (X2.cyc.days + X2.cyc.gap) : 0;
    if (X2.cyc){ X2.cyc.start.forEach(c => a.push({l: c.l, v: c.v * n})); X2.cyc.runCost.forEach(c => a.push({l: c.l, v: c.v * sim.len * n})); }
    if (X2.cont) a.push({l: X2.cont.costL, v: X2.cont.cost * 12});
    X2.fixed.forEach(c => a.push({l: c.l, v: c.v * 12})); a.push({l: 'Penyusutan', v: sim.dep}); a.push({l: 'Pajak UMKM', v: st.tax});
    const t = a.reduce((s2, x) => s2 + x.v, 0) || 1; return a.filter(x => x.v > 0).map(x => ({...x, s: x.v / t})).sort((x, y) => y.v - x.v); })();
  const PAL = ['#0b5d63', '#2a9d8f', '#b7791f', '#c2410c', '#6b4fa0', '#2f5fb3', '#64748b', '#9db7d8', '#d9a52b'];
  const torMax = Math.max(1, ...tor.flatMap(t => [Math.abs(t.lo), Math.abs(t.hi)]));
  const saved = LS.get('rintis_saved', []);
  const srcOpts = [['auto', R.tko?.get() ? 'Lahan takeover (otomatis)' : 'Otomatis'], ['scan', 'Area pindai']];
  const lvl = o => o === true ? '<span class="lv ok">Memenuhi</span>' : o === false ? '<span class="lv bad">Tidak</span>' : '<span class="lv">–</span>';
  const svL = (l, v) => v == null ? '' : `${l} <b>${pct(v, 0)}</b>`;
  el.innerHTML = `
    <h2 class="sec">Rintis usaha</h2>
    <div class="seg rsec" role="group" aria-label="Sektor">${Object.entries(SECT).map(([k, v]) => `<button type="button" data-rsec="${k}" aria-pressed="${W.sec === k}">${v.ic} ${esc(v.l)}</button>`).join('')}</div>
    <div class="rmodels">${MODELS.filter(x => x.sec === W.sec).map(x => `<button type="button" class="rmod" data-rmod="${x.id}" aria-pressed="${W.model === x.id}"><b>${esc(x.l)}</b><span>${esc(x.d)}</span></button>`).join('')}</div>
    <div class="rsrc"><span>📍 ${ctx.P ? ctx.label : '<b>Belum ada data lokasi.</b> Pindai area atau analisis lahan di tab Takeover agar asumsi & kecocokan lokasi terisi otomatis.'}</span>
      <span class="bar"><select class="inp" id="rsrc" aria-label="Sumber data lokasi">${srcOpts.map(([k, l]) => `<option value="${k}" ${W.src === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="tg"><input type="checkbox" id="radj" ${W.adj ? 'checked' : ''}> Sesuaikan asumsi dengan lokasi</label></span></div>
    <div class="ktiles rk">${kp.map(([l, v, sub, h]) => `<div class="kt ${h || ''}"><b>${v}</b><span>${esc(l)}<br>${esc(sub)}</span></div>`).join('')}</div>

    <h3 class="dsec">Kelayakan <span class="lv ${cr.cls} rverd">${cr.verdict}</span></h3>
    <div class="scroll"><table class="t fit"><tr><th>Kriteria</th><th class="num">Nilai</th><th>Syarat</th><th></th></tr>${cr.rows.map(r => `<tr${r.core ? ' class="core"' : ''}><td>${esc(r.l)}</td><td class="num">${esc(r.v)}</td><td class="note">${esc(r.syarat)}</td><td>${lvl(r.ok)}</td></tr>`).join('')}</table></div>
    <p class="note">Layak = tiga kriteria utama (NPV, IRR, Net B/C) terpenuhi dan tidak ada kriteria lain yang gagal; bersyarat = kriteria utama lolos tetapi ada catatan.${sim.sv ? ` Nilai pengganti: ${[svL('harga jual boleh turun', sim.sv.price), svL('volume', sim.sv.vol), svL('biaya variabel boleh naik', sim.sv.varc)].filter(Boolean).join(' · ')} sebelum NPV = 0.` : ''}</p>
    <p class="note">${esc(X.out.l)}: ${fmtBig(X.out.q)} ${esc(X.out.u)} per ${X.out.per} · ±${fmtBig(sim.qYear)} ${esc(X.out.u)}/tahun · HPP ${rp(st.hpp)}/${esc(X.out.u.split(' ')[0])} · harga impas ${st.bep != null ? rp(st.bep) : '–'}/${esc(unit)}${mainDef ? ` vs ${esc(mainDef.l.toLowerCase())} ${rp(st.price)}` : ''} · R/C ${st.rc ? fmtDec(st.rc, 2) : '–'} · ROI ${pct(st.roi, 0)}/thn</p>
    ${f.P > 0 ? `<p class="note"><b>Pinjaman</b> ${rp(f.P)} · angsuran ${rp(f.ann)}/bln${f.g ? ` (bunga saja ${rp(f.P * f.rmL)}/bln selama ${f.g} bln)` : ''} · total bunga ${rp(f.interest)} · DSCR stabil ${f.dscr != null ? fmtDec(f.dscr, 2) : '–'}${f.dscrMin != null ? `, terendah ${fmtDec(f.dscrMin, 2)}` : ''} · dana sendiri ${rp(f.own)}</p>` : ''}

    <h3 class="dsec">Kecocokan lokasi ${fitScore != null ? `<small>${fitScore}/100 · ${ctx.kind === 'tko' ? 'lahan takeover' : 'rata-rata area pindai'}</small>` : ''}</h3>
    ${fit.length ? `<div class="scroll"><table class="t fit"><tr><th>Faktor</th><th>Kondisi</th><th></th><th>Catatan</th></tr>${fit.map(r => `<tr><td>${esc(r.l)}</td><td class="num">${esc(r.v)}</td><td><span class="lv ${r.s >= .75 ? 'ok' : r.s >= .45 ? 'warn' : 'bad'}">${r.s >= .75 ? 'Baik' : r.s >= .45 ? 'Cukup' : 'Lemah'}</span></td><td class="note">${esc(r.note)}</td></tr>`).join('')}</table></div>` : '<p class="note">Belum ada data lokasi.</p>'}

    <h3 class="dsec">Indikator teknis</h3>
    <div class="scroll"><table class="t fit"><tr><th>Indikator</th><th class="num">Nilai</th><th>Acuan</th><th></th></tr>${X.kpi.map(k => `<tr><td>${esc(k.l)}${k.u ? ` <span class="note">${esc(k.u)}</span>` : ''}</td><td class="num">${fmtK(k.v, k.f)}</td><td class="note">${k.bench ? esc(k.bench) : ''}${k.src && SRC[k.src] ? ` <a class="src" href="${SRC[k.src].u}" target="_blank" rel="noopener" title="${esc(SRC[k.src].l)}">sumber</a>` : ''}</td><td>${k.okv == null ? '' : k.okv ? '<span class="lv ok">Sesuai</span>' : '<span class="lv warn">Di bawah acuan</span>'}</td></tr>`).join('')}</table></div>

    <h3 class="dsec">Skala & asumsi <small>ubah angka sesuai penawaran & harga setempat · <b>sumber</b> = angka acuan terbit, <b>asumsi</b> = perkiraan REJEKI</small></h3>
    <div class="bar rxl"><span class="note">Lebih nyaman di Excel? Unduh: sel kuning diisi, sel putih otomatis berupa rumus. Unggah kembali untuk memperbarui di sini.</span><span class="rxlb"><button class="btn sm" data-ract="xlsx">⬇ Unduh Excel</button><button class="btn sm" data-ract="xlsxin">⬆ Unggah Excel</button></span></div>
    ${groups.map((g, i) => `<details class="rgrp" ${i < 3 ? 'open' : ''}><summary>${GL[g]}</summary><div class="rform">${defs.filter(d => d.g === g).map(inp).join('')}</div></details>`).join('')}
    <div class="bar" style="margin-top:6px"><button class="btn sm" data-ract="resetall">Kembalikan semua asumsi</button></div>

    <h3 class="dsec">Arus kas kumulatif 5 tahun</h3>${svgCash(sim)}
    <div class="scroll"><table class="t yrs"><tr><th></th>${sim.yrs.map((y, i) => `<th class="num">Thn ${i + 1}</th>`).join('')}<th class="num">Stabil</th></tr>
      <tr><td>Penerimaan</td>${sim.yrs.map(y => `<td class="num">${rp(y.r)}</td>`).join('')}<td class="num">${rp(st.r)}</td></tr>
      <tr><td>Biaya variabel</td>${sim.yrs.map(y => `<td class="num">${rp(-y.v)}</td>`).join('')}<td class="num">${rp(-st.v)}</td></tr>
      <tr><td>Biaya tetap</td>${sim.yrs.map(y => `<td class="num">${rp(-y.f)}</td>`).join('')}<td class="num">${rp(-st.f)}</td></tr>
      <tr><td>Pajak UMKM</td>${sim.yrs.map(y => `<td class="num">${rp(-y.tax)}</td>`).join('')}<td class="num">${rp(-st.tax)}</td></tr>
      <tr><th>EBITDA</th>${sim.yrs.map(y => `<th class="num ${y.ebitda < 0 ? 'neg' : ''}">${rp(y.ebitda)}</th>`).join('')}<th class="num ${st.ebitda < 0 ? 'neg' : ''}">${rp(st.ebitda)}</th></tr>
      <tr><td>Penyusutan</td>${sim.yrs.map(y => `<td class="num">${rp(-y.dep)}</td>`).join('')}<td class="num">${rp(-st.dep)}</td></tr>
      <tr><th>Laba bersih</th>${sim.yrs.map(y => `<th class="num ${y.net < 0 ? 'neg' : ''}">${rp(y.net)}</th>`).join('')}<th class="num ${st.net < 0 ? 'neg' : ''}">${rp(st.net)}</th></tr>
      <tr><td>Arus kas (termasuk investasi & ganti aset)</td>${sim.yrs.map(y => `<td class="num ${y.cash < 0 ? 'neg' : ''}">${rp(y.cash)}</td>`).join('')}<td></td></tr>
      ${f.P > 0 ? `<tr><td>Angsuran pinjaman</td>${sim.yrs.map(y => `<td class="num">${rp(-y.ds)}</td>`).join('')}<td class="num">${rp(-f.ann * 12)}</td></tr><tr><td>DSCR</td>${sim.yrs.map(y => `<td class="num ${y.dscr != null && y.dscr < 1.25 ? 'neg' : ''}">${y.dscr != null ? fmtDec(y.dscr, 2) : '–'}</td>`).join('')}<td class="num">${f.dscr != null ? fmtDec(f.dscr, 2) : '–'}</td></tr>` : ''}</table></div>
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
    ${saved.length ? `<h3 class="dsec">Bandingkan skenario</h3><div class="scroll"><table class="t"><tr><th>Skenario</th><th class="num">Investasi</th><th class="num">Dana puncak</th><th class="num">Laba/thn</th><th class="num">Balik modal</th><th class="num">IRR</th><th class="num">Lokasi</th><th>Kelayakan</th><th></th></tr>${saved.map(x => `<tr><td><button class="lnk" data-ropen="${x.id}">${esc(x.name)}</button><br><span class="note">${esc(MM[x.model]?.l || '')}${x.crop ? ' · ' + esc(HCM[x.crop]?.l || '') : ''}</span></td><td class="num">${rp(x.k.cap)}</td><td class="num">${rp(x.k.peak)}</td><td class="num ${x.k.net < 0 ? 'neg' : ''}">${rp(x.k.net)}</td><td class="num">${x.k.pay != null ? fmtDec(x.k.pay / 12, 1) + ' thn' : '–'}</td><td class="num">${x.k.irr != null ? pct(x.k.irr, 1) : '–'}</td><td class="num">${x.k.fit ?? '–'}</td><td>${x.k.v ? `<span class="lv ${x.k.v === 'LAYAK' ? 'ok' : x.k.v === 'TIDAK LAYAK' ? 'bad' : 'warn'}">${esc(x.k.v)}</span>` : ''}</td><td><button class="lnk" data-rdel="${x.id}">hapus</button></td></tr>`).join('')}</table></div>` : ''}
    <details class="fold"><summary>Metode & sumber</summary><p class="note">Studi kelayakan dengan horizon 5 tahun (60 bulan) + nilai sisa aset. Investasi di bulan 0; produksi mulai setelah masa pembangunan; siklus berjalan berurutan (lama siklus + jeda). Biaya awal siklus dibayar saat siklus mulai, penjualan saat panen; telur, pakan ikan & listrik dihitung per bulan selama siklus aktif. Aset diganti sesuai umur ekonomis; penyusutan garis lurus. Kriteria: NPV, IRR (dari arus kas bulanan, disetahunkan), Net B/C & Gross B/C (nilai kini), R/C, balik modal (kas kumulatif), harga impas & BEP volume, margin keamanan, nilai pengganti, dan DSCR bila memakai pinjaman (anuitas, masa tenggang bunga saja). Laba tahun stabil = rata-rata siklus × siklus per tahun. Penyesuaian lokasi: cekaman panas unggas di atas 27°C, pertumbuhan ikan di bawah 25°C, hasil hortikultura menurut kesesuaian lahan (metode FAO), dan ongkos angkut Kalimantan. Rumus yang sama tersedia di file Excel. Angka acuan:</p>
      <ul class="note">${Object.values(SRC).map(x => `<li><a href="${x.u}" target="_blank" rel="noopener">${esc(x.l)}</a></li>`).join('')}</ul><p class="note">Hasil adalah perkiraan perencanaan, bukan jaminan. Harga komoditas 2026 sangat berfluktuasi — gunakan nilai pengganti, sensitivitas & harga impas untuk menilai daya tahan usaha.</p></details>`;
  W._last = {sim, fitScore, m, p, defs, meta, ctx, fit, tor, ab, cr, costParts};
}

/* ---------- Excel: unggah (unduh ada di js/rintis-xl.js) ---------- */
const num = raw => { if (typeof raw === 'number') return raw; if (typeof raw === 'boolean') return +raw; let t = String(raw ?? '').replace(/rp|%|\s| /gi, ''); if (!t) return NaN;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ''); else t = t.replace(',', '.');
  return Number(t); };
const optOf = (d, raw) => { const s2 = String(raw ?? '').trim().toLowerCase(); const o = d.opt.find(([k, l]) => k.toLowerCase() === s2 || l.toLowerCase() === s2); return o ? o[0] : null; };
/** Terapkan baris lembar Asumsi (atau CSV lama) ke worksheet. Mengembalikan null bila tidak ada asumsi. */
function applyRows(rows){
  const map = {}, base = {}; const h = rows.findIndex(r => String(r?.[0] ?? '').trim().toLowerCase() === 'kunci');
  if (h >= 0){ const hdr = rows[h].map(x => String(x ?? '').trim().toLowerCase()), vi = Math.max(0, hdr.indexOf('nilai')), bi = hdr.findIndex(x => x.startsWith('bawaan'));
    rows.slice(h + 1).forEach(r => { const k = String(r?.[0] ?? '').trim(); if (k){ map[k] = r[vi]; if (bi >= 0) base[k] = r[bi]; } }); }
  else rows.forEach(r => { const k = String(r?.[0] ?? '').trim(); if (k === 'model') map._model = r[1]; else if (k.startsWith('asumsi_')) map[k.slice(7)] = r[1]; });
  if (map._model == null) return null;
  const want = String(map._model).trim(), m = MM[want] || MODELS.find(x => x.l.toLowerCase() === want.toLowerCase());
  if (!m) throw new Error(`kode model "${want}" tidak dikenal`);
  W.sec = m.sec; W.model = m.id; W.p = {};
  if (m.sec === 'horti'){ const cd = m.P(W.crop).find(d => d.k === 'crop'), c = map.crop != null ? optOf(cd, map.crop) : null;
    W.crop = W.p.crop = c || (HCM[W.crop]?.[m.sys] ? W.crop : HC.find(x => x[m.sys]).id); }
  // model atau komoditas diganti di file → angka lain milik model lama, jadi pakai bawaan model baru
  const swapped = (base._model != null && String(base._model).trim() !== '' && String(base._model).trim() !== m.id) || (m.sec === 'horti' && base.crop != null && String(base.crop).trim() !== '' && String(base.crop).trim() !== W.p.crop);
  // format lama: _pajak (1/0) & _diskonto
  if (!('pajak' in map) && '_pajak' in map && String(map._pajak ?? '').trim() !== ''){ const t = String(map._pajak).trim().toLowerCase(); map.pajak = (t === '0' || t === 'tidak' || map._pajak === false) ? 0 : .5; }
  if (!('diskonto' in map) && '_diskonto' in map) map.diskonto = map._diskonto;
  const {defs, meta} = params(), bad = []; let changed = 0;
  defs.forEach(d => { if (d.k === 'crop' || !(d.k in map)) return; if (swapped && d.g !== 'keu') return; const raw = map[d.k]; if (raw == null || String(raw).trim() === '') return;
    if (d.opt){ const o = optOf(d, raw); if (!o) return bad.push(d.l); if (o !== String(meta[d.k].def)){ W.p[d.k] = o; changed++; } return; }
    const n = num(raw); if (!isFinite(n) || n < (d.min ?? 0) || (d.max != null && n > d.max)) return bad.push(d.l);
    if (Math.abs(n - meta[d.k].def) > 1e-9 * Math.max(1, Math.abs(meta[d.k].def))){ W.p[d.k] = n; changed++; } });
  if ('_lahan' in map){ const n = num(map._lahan); W.landHave = isFinite(n) && n > 0 ? n : null; }
  if ('_nama' in map) W.name = String(map._nama ?? '').trim();
  return {m, changed, bad, swapped};
}
/** Status perizinan dari lembar "Perizinan & Risiko". */
function applyPermit(rows){
  const h = rows.findIndex(r => String(r?.[0] ?? '').trim().toLowerCase() === 'kode'); if (h < 0) return 0;
  const hdr = rows[h].map(x => String(x ?? '').trim().toLowerCase()), si = hdr.indexOf('status'); if (si < 0) return 0;
  W.chk = W.chk || {}; let n = 0;
  rows.slice(h + 1).forEach(r => { const k = String(r?.[0] ?? '').trim(); if (!/^(unggas|ikan|horti)-p\d+$/.test(k)) return; W.chk[k] = /selesai/i.test(String(r[si] ?? '')); n++; });
  return n;
}
/** Gabungkan lembar Skenario ke daftar perbandingan. */
function mergeSaved(rows){
  const h = rows.findIndex(r => String(r?.[0] ?? '').trim().toLowerCase() === 'id'); if (h < 0) return 0;
  const hdr = rows[h].map(x => String(x ?? '').trim().toLowerCase()), di = hdr.indexOf('data'), ni = hdr.indexOf('nama'); if (di < 0) return 0;
  const l = LS.get('rintis_saved', []); let n = 0;
  rows.slice(h + 1).forEach(r => { let x; try { x = JSON.parse(r?.[di] || ''); } catch (e){ return; }
    const m = MM[x?.model]; if (!m || !x.k || typeof x.k !== 'object') return;
    const keys = new Set(defsOf(m, x.p?.crop || x.crop).map(d => d.k)), p = {};
    Object.entries(x.p || {}).forEach(([k, v]) => { if (keys.has(k) && (typeof v === 'number' || typeof v === 'string') && String(v).length < 40) p[k] = v; });
    const k = {}; ['cap', 'peak', 'net', 'pay', 'irr', 'fit'].forEach(f => { k[f] = typeof x.k[f] === 'number' && isFinite(x.k[f]) ? x.k[f] : null; });
    if (['LAYAK', 'LAYAK BERSYARAT', 'TIDAK LAYAK'].includes(x.k.v)) k.v = x.k.v;
    const y = {id: String(x.id || Date.now().toString(36)).slice(0, 20), name: String((ni >= 0 && r[ni]) || x.name || m.l).slice(0, 120), sec: m.sec, model: m.id, p, crop: HCM[p.crop] ? p.crop : undefined, t: +x.t || Date.now(), k};
    const i = l.findIndex(z => z.id === y.id); if (i >= 0) l[i] = y; else l.unshift(y); n++; });
  LS.set('rintis_saved', l.slice(0, 30)); return n;
}
async function importFile(f){
  if (!f) return; const X_ = window.REJEKI_XLSX; if (!X_) return status('Modul Excel belum dimuat; muat ulang halaman.', true);
  try {
    status('Membaca ' + f.name + '…');
    let tab = null, ns = 0, np = 0;
    if (/\.(csv|tsv|txt)$/i.test(f.name)) tab = X_.readCsv(await f.text());
    else { if (!/\.(xlsx|xlsm)$/i.test(f.name)) throw new Error('pakai file .xlsx (Excel/Google Sheets/LibreOffice) atau .csv');
      const wb = await X_.read(f), an = wb.names.find(n => /^asumsi/i.test(n)) || wb.names.find(n => /asumsi/i.test(n)) || wb.names[0], sk = wb.names.find(n => /skenario/i.test(n)), pz = wb.names.find(n => /perizinan/i.test(n));
      tab = wb.sheets[an]; if (sk) ns = mergeSaved(wb.sheets[sk]); if (pz) np = applyPermit(wb.sheets[pz]); }
    const res = tab ? applyRows(tab) : null;
    if (!res && !ns) throw new Error('lembar "Asumsi" dengan kolom Kunci & Nilai tidak ditemukan. Unduh Excel dari REJEKI dulu sebagai templat.');
    reRender(); $('#p-rin').scrollTop = 0;
    status((res ? `Excel dimuat: ${res.m.l}` + (res.swapped ? ' (model/komoditas diganti: asumsi memakai bawaan model baru, unduh lagi untuk mengisinya)' : `, ${res.changed} asumsi diubah dari bawaan`) +
      (res.bad.length ? `; diabaikan karena tidak valid: ${res.bad.join(', ')}` : '') : 'Excel dimuat') + (np ? '; status perizinan diperbarui' : '') + (ns ? `; ${ns} skenario masuk tabel perbandingan` : '') + '.', !!res?.bad.length);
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
      k: {cap: L0.sim.capTot, peak: L0.sim.peak, net: L0.sim.steady.net, pay: L0.sim.pbp, irr: L0.sim.irr, fit: L0.fitScore, v: L0.cr.verdict}}); LS.set('rintis_saved', l.slice(0, 30)); status('Skenario disimpan.'); render(); }
  else if (d.ropen){ const x = LS.get('rintis_saved', []).find(y => y.id === d.ropen); if (x){ W.sec = x.sec; W.model = x.model; W.p = {...x.p}; W.name = x.name; if (x.crop) W.crop = x.crop; reRender(); $('#p-rin').scrollTop = 0; } }
  else if (d.rdel){ LS.set('rintis_saved', LS.get('rintis_saved', []).filter(y => y.id !== d.rdel)); render(); }
  else if (d.ract === 'xlsx'){ if (!R.rintis.exportXlsx) return status('Modul Excel belum dimuat; muat ulang halaman.', true); render(); R.rintis.exportXlsx(W._last).catch(err => { console.error(err); status('Gagal membuat Excel: ' + err.message, true); }); }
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
  /* untuk js/rintis-xl.js */
  _: {DSL, MM, HC, HCM, SYS, SECT, GL, SRC, PERMIT, RISK, H, MO, salvageOf, criteria, rp, pct, W, get saved(){ return LS.get('rintis_saved', []); }},
};
render();
})();

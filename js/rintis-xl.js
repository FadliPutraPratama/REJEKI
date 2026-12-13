/* REJEKI — Rintis → Excel hidup (studi kelayakan).
   Sel KUNING = isian pengguna (tidak dikunci), sel PUTIH = rumus Excel (dikunci tanpa kata sandi), sel ABU = data tetap dari REJEKI.
   Rumus model diambil dari DSL di js/rintis.js lalu diterjemahkan ke referensi sel, sehingga hasil Excel = hasil aplikasi.
   Nilai hasil hitungan aplikasi ikut disimpan sebagai nilai cache setiap rumus. */
(() => {
const R = window.REJEKI; if (!R?.rintis?._) return;
const {DSL, HCM, SECT, GL, SRC, PERMIT, RISK, H} = R.rintis._;
const {fmtDec, status} = R.api;
const q = n => /^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`;
const RF = (sh, c, r) => `${q(sh)}!$${c}$${r}`;
const RG = (sh, c1, r1, c2, r2) => `${q(sh)}!$${c1}$${r1}:$${c2}$${r2}`;
const plain = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent.trim(); };
const fin = v => typeof v === 'number' && isFinite(v);
const nz = (v, alt = '–') => fin(v) ? v : alt;
const short = l => String(l).replace(/\s*\(.*$/, '');
const fmtOf = v => fin(v) && Math.abs(v) >= 1000 ? 'n' : 'd';
const OK = '✔ Memenuhi', NO = '✖ Tidak memenuhi', NA = '– Tidak dinilai';
class Sh {
  constructor(name, o = {}){ Object.assign(this, {name, rows: [], valid: [], cf: [], protect: true}, o); }
  add(...cells){ this.rows.push(cells); return this.rows.length; }
  hdr(...l){ return this.add(...l.map(v => ({v, s: 'h'}))); }
  sec(l){ this.add(); return this.add({v: l, s: 'sec'}); }
}
const SN = {pet: 'Petunjuk', kep: 'Keputusan', asu: 'Asumsi', hit: 'Perhitungan', inv: 'Investasi', jad: 'Jadwal Siklus', ak: 'Arus Kas', lr: 'Laba Rugi', pb: 'Pembiayaan', sen: 'Sensitivitas', tek: 'Teknis', lok: 'Lokasi & Pasar', izn: 'Perizinan & Risiko', sk: 'Skenario', src: 'Sumber & Metode'};

async function exportXlsx(L0){
  const X_ = window.REJEKI_XLSX; if (!X_) return status('Modul Excel belum dimuat; muat ulang halaman.', true);
  if (!L0) return;
  const {sim, fitScore, m, p, defs, meta, ctx, fit, tor, ab, cr} = L0, X = sim.X, sp = X.sp, st = sim.steady, f = sim.fin, W = R.rintis._.W;
  const crop = m.sec === 'horti' ? HCM[p.crop] : null, title = m.l + (crop ? ' · ' + crop.l : ''), now = new Date().toLocaleString('id-ID');
  const NAME = {}, LBL = {};
  const ref = k => { if (!NAME[k]) throw new Error('Referensi rumus tidak ada: ' + k); return NAME[k]; };
  const xl = e => DSL.xl(e, ref), desc = e => DSL.desc(e, k => LBL[k] || k);
  const AK = SN.ak, A0 = 6, A60 = A0 + H, AT = A60 + 1, akr = i => A0 + i;   // baris bulan i di Arus Kas
  const nA = X.cap.length, IV0 = 6, IVT = IV0 + nA;                           // baris aset & total di Investasi
  const PB = r => RF(SN.pb, 'B', r), LRr = (c, r) => RF(SN.lr, c, r);

  /* ===== Asumsi ===== */
  const AS = new Sh(SN.asu, {cols: [12, 66, 16, 16, 16, 80], freeze: 5, tab: 'FFF1C40F'});
  AS.add({v: 'Asumsi — ' + title, s: 't'});
  AS.add({v: 'Isi atau ubah sel KUNING saja. Sel abu-abu adalah data REJEKI. Semua lembar lain dihitung otomatis dari lembar ini. Kosongkan Nilai untuk memakai bawaan REJEKI.', s: 'm'});
  AS.add({v: 'Lokasi: ' + (ctx.P ? plain(ctx.label) : 'belum dipilih (asumsi tanpa penyesuaian lokasi)') + ' · diekspor ' + now, s: 'm'});
  AS.add();
  AS.hdr('Kunci', 'Parameter', 'Nilai', 'Satuan', 'Bawaan REJEKI', 'Sumber / catatan');
  AS.add('_model', 'Model usaha', {v: m.id, s: 'g'}, 'kode', {v: m.id, s: 'g'}, {v: m.l + ' — ganti model di aplikasi REJEKI lalu unduh lagi.', s: 'm'});
  if (crop){ const r = AS.add('crop', 'Komoditas', {v: crop.id, s: 'g'}, 'kode', {v: crop.id, s: 'g'}, {v: crop.l + ' — ganti komoditas di aplikasi lalu unduh lagi (angka bawaan berbeda per komoditas).', s: 'm'}); NAME.crop = RF(SN.asu, 'C', r); }
  AS.add('_nama', 'Nama skenario', {v: W.name || '', s: 'in'}, '', '', {v: 'Dipakai sebagai nama skenario saat diunggah.', s: 'm'});
  Object.keys(GL).forEach(g => { const ds = defs.filter(d => d.g === g && d.k !== 'crop'); if (!ds.length) return;
    AS.add(); AS.add(null, {v: GL[g], s: 'sec'});
    ds.forEach(d => { const mt = meta[d.k], v = p[d.k], r = AS.rows.length + 1;
      const src = d.src ? SRC[d.src].l + ' — ' + SRC[d.src].u : 'Asumsi REJEKI — ganti dengan angka setempat.';
      const note = (d.opt ? 'Pilihan: ' + d.opt.map(([k, l]) => `${k} = ${l}`).join('; ') + '. ' : '') + (mt.why ? 'Disesuaikan lokasi: ' + mt.why + '. ' : '') + (d.opt ? '' : src);
      AS.valid.push(d.opt ? {ref: 'C' + r, list: d.opt.map(o => o[0])} : {ref: 'C' + r, min: d.min ?? 0, max: d.max});
      AS.add(d.k, d.l, d.opt ? {v: String(v), s: 'in'} : {v: +v, s: Number.isInteger(+v) && Math.abs(+v) >= 1000 ? 'inn' : 'in'}, d.u || (d.opt ? 'kode' : ''),
        {v: d.opt ? String(mt.def) : mt.def, s: d.opt ? 'g' : (fin(mt.def) && Math.abs(mt.def) >= 1000 ? 'gn' : 'g')}, {v: note, s: 'm'});
      NAME[d.k] = RF(SN.asu, 'C', r); LBL[d.k] = short(d.l); }); });
  AS.add(); AS.add(null, {v: 'Pengaturan', s: 'sec'});
  { const r = AS.rows.length + 1; AS.valid.push({ref: 'C' + r, min: 0});
    AS.add('_lahan', 'Lahan tersedia (kosongkan bila belum tahu)', {v: ctx.kind === 'tko' ? '' : (W.landHave || ''), s: 'in'}, 'ha', '', {v: ctx.kind === 'tko' ? 'Memakai luas lahan takeover.' : 'Untuk membandingkan dengan kebutuhan lahan.', s: 'm'}); NAME._lahan = RF(SN.asu, 'C', r); }

  /* ===== Perhitungan ===== */
  const PH = new Sh(SN.hit, {cols: [50, 20, 16, 90], freeze: 4});
  PH.add({v: 'Perhitungan — ' + title, s: 't'});
  PH.add({v: 'Semua sel putih adalah rumus dari lembar Asumsi. Kolom "Cara hitung" menjelaskan rumusnya. Jangan diubah di sini; ubah sel kuning di Asumsi.', s: 'm'});
  PH.add();
  PH.hdr('Komponen', 'Nilai', 'Satuan', 'Cara hitung');
  const putF = (name, label, formula, val, unit = '', fmt, note = '') => { const r = PH.add(label, {f: formula, v: fin(val) ? val : (val ?? '–'), s: fmt || fmtOf(val)}, unit, {v: note, s: 'mw'});
    if (name){ NAME[name] = RF(SN.hit, 'B', r); LBL[name] = short(label); } return r; };
  const put = (name, label, e, val, unit, fmt) => putF(name, label, xl(e), val, unit, fmt, desc(e));
  const cell = r => 'B' + r;
  PH.sec('A. Variabel teknis');
  sp.vars.forEach(v => put(v.k, v.l, v.e, X.vals[v.k], v.u, v.k === 'mitra' ? 'f' : undefined));
  if (X.cyc){
    put('hariSiklus', 'Lama satu siklus produksi', `MAX(1,${sp.cyc.days})`, X.cyc.days, 'hari');
    put('jedaSiklus', 'Jeda antarsiklus (persiapan / istirahat)', `MAX(0,${sp.cyc.gap})`, X.cyc.gap, 'hari');
    putF('lenMo', 'Lama satu siklus', `${ref('hariSiklus')}/30.44`, sim.len, 'bulan', 'd', 'Lama siklus (hari) ÷ 30,44 hari per bulan');
    putF('stepMo', 'Jarak antar-mulai siklus', `(${ref('hariSiklus')}+${ref('jedaSiklus')})/30.44`, sim.step, 'bulan', 'd', '(Lama siklus + jeda) ÷ 30,44');
    putF('nCyc', 'Siklus per tahun', `365/(${ref('hariSiklus')}+${ref('jedaSiklus')})`, X.vals.nCyc, 'siklus', 'd', '365 hari ÷ (lama siklus + jeda)');
  }
  put('mulai', 'Produksi dimulai pada bulan ke-', `MAX(0,ROUND(${sp.start},0))`, X.vals.mulai, 'bulan', 'f');
  putF('tR', 'Tarif pajak final', `${ref('pajak')}/100`, sim.tR, 'desimal', 'p', 'Pajak (% omzet) ÷ 100');
  putF('rY', 'Tingkat diskonto per tahun', `${ref('diskonto')}/100`, sim.r, 'desimal', 'p', 'Diskonto ÷ 100');
  putF('rm', 'Tingkat diskonto per bulan (setara)', `(1+${ref('rY')})^(1/12)-1`, sim.rm, 'desimal', 'p', '(1 + diskonto tahunan)^(1/12) − 1');

  const items = (title_, arr, unit, name, val, mainOnly) => { // arr: komponen; name: nama total
    const rs = arr.map(x => put(null, '   ' + x.l + (x.main != null && mainOnly == null ? (x.main ? ' (produk utama)' : ' (produk sampingan)') : ''), x.e, x.v, unit, 'n'));
    return rs; };
  const total = (name, label, rows, val, unit) => putF(name, label, rows.length ? rows.map(cell).join('+') : '0', val, unit, 'nb', rows.length ? 'Jumlah komponen di atas' : 'Tidak ada komponen');
  if (X.cyc){
    PH.sec('B. Per siklus');
    PH.add({v: 'Biaya di awal setiap siklus', s: 'b'});
    const rS = items('', X.cyc.start, 'Rp/siklus'); total('sStart', 'Total biaya awal siklus', rS, sim.ps.start, 'Rp/siklus');
    PH.add({v: 'Penerimaan saat panen / akhir siklus', s: 'b'});
    const rE = X.cyc.end.map(x => put(null, '   ' + x.l + (x.main ? ' (produk utama)' : ' (produk sampingan)'), x.e, x.v, 'Rp/siklus', 'n'));
    total('sEndM', 'Penerimaan produk utama per siklus', rE.filter((r, i) => X.cyc.end[i].main), sim.ps.endM, 'Rp/siklus');
    total('sEndO', 'Penerimaan sampingan per siklus', rE.filter((r, i) => !X.cyc.end[i].main), sim.ps.endO, 'Rp/siklus');
    PH.add({v: 'Selama siklus berjalan (per bulan aktif)', s: 'b'});
    const rR = X.cyc.run.map(x => put(null, '   ' + x.l + (x.main ? ' (produk utama)' : ' (produk sampingan)'), x.e, x.v, 'Rp/bulan', 'n'));
    total('sRunM', 'Penerimaan produk utama per bulan aktif', rR.filter((r, i) => X.cyc.run[i].main), sim.ps.runM, 'Rp/bulan');
    total('sRunO', 'Penerimaan sampingan per bulan aktif', rR.filter((r, i) => !X.cyc.run[i].main), sim.ps.runO, 'Rp/bulan');
    const rC = X.cyc.runCost.map(x => put(null, '   ' + x.l, x.e, x.v, 'Rp/bulan', 'n'));
    total('sRunC', 'Biaya per bulan aktif', rC, sim.ps.runC, 'Rp/bulan');
  } else {
    PH.sec('B. Tanaman tahunan (per bulan)');
    put('contRev', sp.cont.rev.l + ' (produk utama)', sp.cont.rev.e, X.cont.rev, 'Rp/bulan', 'n');
    put('contCost', sp.cont.cost.l, sp.cont.cost.e, X.cont.cost, 'Rp/bulan', 'n');
    const r = PH.add('Panen mulai setelah tanam', {v: X.cont.delay, s: 'g'}, 'bulan', {v: 'Masa tunggu sebelum panen pertama (data REJEKI).', s: 'mw'}); NAME.contDelay = RF(SN.hit, 'B', r);
  }
  PH.sec('C. Biaya tetap per bulan (mulai bulan produksi)');
  const rF = X.fixed.map(x => put(null, '   ' + x.l, x.e, x.v, 'Rp/bulan', 'n'));
  total('fixMo', 'Total biaya tetap per bulan', rF, sim.fixMo, 'Rp/bulan');
  PH.sec('D. Investasi (rincian di lembar Investasi)');
  putF('capTot', 'Total investasi awal', RF(SN.inv, 'B', IVT), sim.capTot, 'Rp', 'nb', 'Dari lembar Investasi');
  putF('_dep', 'Penyusutan per tahun', RF(SN.inv, 'D', IVT), sim.dep, 'Rp/thn', 'n', 'Garis lurus: nilai ÷ umur ekonomis');
  putF('salv', 'Nilai sisa aset akhir tahun ke-5', RF(SN.inv, 'F', IVT), sim.salvT, 'Rp', 'n', 'Bagian umur ekonomis yang belum terpakai');

  PH.sec('E. Tahun stabil (operasi penuh satu tahun)');
  if (X.cyc){
    putF('Rm', 'Penerimaan produk utama per tahun', `${ref('nCyc')}*(${ref('sEndM')}+${ref('sRunM')}*${ref('lenMo')})`, st.Rm, 'Rp/thn', 'n', 'Siklus per tahun × (penerimaan panen + penerimaan per bulan aktif × lama siklus)');
    putF('Ro', 'Penerimaan sampingan per tahun', `${ref('nCyc')}*(${ref('sEndO')}+${ref('sRunO')}*${ref('lenMo')})`, st.Ro, 'Rp/thn', 'n', 'Idem untuk produk sampingan');
    putF('V', 'Biaya variabel per tahun', `${ref('nCyc')}*(${ref('sStart')}+${ref('sRunC')}*${ref('lenMo')})`, st.v, 'Rp/thn', 'n', 'Siklus per tahun × (biaya awal siklus + biaya per bulan aktif × lama siklus)');
  } else {
    putF('Rm', 'Penerimaan produk utama per tahun', `${ref('contRev')}*12`, st.Rm, 'Rp/thn', 'n', 'Penerimaan per bulan × 12');
    putF('Ro', 'Penerimaan sampingan per tahun', '0', st.Ro, 'Rp/thn', 'n', '');
    putF('V', 'Biaya variabel per tahun', `${ref('contCost')}*12`, st.v, 'Rp/thn', 'n', 'Biaya produksi per bulan × 12');
  }
  putF('Rt', 'Total penerimaan per tahun', `${ref('Rm')}+${ref('Ro')}`, st.r, 'Rp/thn', 'nb', 'Utama + sampingan');
  putF('F', 'Biaya tetap per tahun', `${ref('fixMo')}*12`, st.f, 'Rp/thn', 'n', 'Biaya tetap per bulan × 12');
  putF('T', 'Pajak per tahun', `${ref('tR')}*${ref('Rt')}`, st.tax, 'Rp/thn', 'n', 'Tarif pajak × total penerimaan');
  putF('EBITDA', 'Laba operasional (EBITDA) per tahun', `${ref('Rt')}-${ref('V')}-${ref('F')}-${ref('T')}`, st.ebitda, 'Rp/thn', 'nb', 'Penerimaan − biaya variabel − biaya tetap − pajak');
  putF('net', 'Laba bersih per tahun', `${ref('EBITDA')}-${ref('_dep')}`, st.net, 'Rp/thn', 'nb', 'EBITDA − penyusutan');
  putF('qYear', `Produksi ${X.out.l.toLowerCase()} per tahun`, X.out.per === 'tahun' ? xl(sp.out.q) : `${xl(sp.out.q)}*${ref('nCyc')}`, sim.qYear, X.out.u, 'n', X.out.per === 'tahun' ? desc(sp.out.q) : desc(sp.out.q) + ' × siklus per tahun');
  putF('TC', 'Total biaya per tahun (termasuk penyusutan)', `${ref('V')}+${ref('F')}+${ref('T')}+${ref('_dep')}`, st.TC, 'Rp/thn', 'n', 'Variabel + tetap + pajak + penyusutan');
  putF('hpp', 'HPP (biaya pokok) per ' + X.out.u.split(' ')[0], `IF(${ref('qYear')}>0,${ref('TC')}/${ref('qYear')},"–")`, nz(st.hpp), 'Rp', 'n', 'Total biaya ÷ produksi');
  putF('rc', 'R/C (penerimaan ÷ biaya)', `IF(${ref('TC')}>0,${ref('Rt')}/${ref('TC')},"–")`, nz(st.rc), '', 'd', 'Layak bila > 1');
  put('_harga', 'Harga jual produk utama', sp.price, st.price, 'Rp/' + X.mainUnit, 'n');
  put('qMain', 'Volume produk utama per tahun', sp.qMain, st.qMain, X.mainUnit, 'n');
  const bepN = `(${ref('V')}+${ref('F')}+${ref('_dep')}-(1-${ref('tR')})*${ref('Ro')})`;
  putF('bep', 'Harga impas (BEP harga)', `IF(AND(${ref('qMain')}>0,${ref('tR')}<1),${bepN}/(${ref('qMain')}*(1-${ref('tR')})),"–")`, nz(st.bep), 'Rp/' + X.mainUnit, 'n', 'Harga jual yang membuat laba bersih = 0: (biaya variabel + tetap + penyusutan − penerimaan sampingan setelah pajak) ÷ (volume × (1 − pajak))');
  putF('margin', 'Margin keamanan harga', `IF(AND(ISNUMBER(${ref('bep')}),${ref('_harga')}>0),1-${ref('bep')}/${ref('_harga')},"–")`, nz(st.margin), '', 'p', '1 − harga impas ÷ harga jual; aman bila ≥ 10%');
  putF('bepVol', 'Volume impas (BEP produksi)', `IF(AND(${ref('_harga')}>0,${ref('tR')}<1),${bepN}/((1-${ref('tR')})*${ref('_harga')}),"–")`, nz(st.bepVol), X.mainUnit + '/thn', 'n', 'Volume yang harus terjual per tahun agar tidak rugi');
  putF('roi', 'ROI (laba bersih ÷ investasi)', `IF(${ref('capTot')}>0,${ref('net')}/${ref('capTot')},"–")`, nz(st.roi), '/thn', 'p', '');
  putF('paySimple', 'Balik modal sederhana', `IF(${ref('EBITDA')}>0,${ref('capTot')}/${ref('EBITDA')},"–")`, nz(st.paySimple), 'tahun', 'd', 'Investasi ÷ EBITDA tahun stabil (tanpa masa pembangunan)');

  PH.sec('F. Kriteria investasi 5 tahun (dari lembar Arus Kas)');
  const ak = (c, a = A0, b = A60) => RG(AK, c, a, c, b);
  putF('npv', 'NPV (nilai kini bersih)', `SUM(${ak('P')})`, sim.npv, 'Rp', 'nb', 'Jumlah arus kas terdiskonto bulan 0–60 (termasuk nilai sisa)');
  putF('irr', 'IRR (tingkat pengembalian internal)', `IFERROR((1+IRR(${ak('M')},0.01))^12-1,IFERROR((1+IRR(${ak('M')},-0.03))^12-1,IFERROR((1+IRR(${ak('M')},-0.1))^12-1,"tidak ada")))`, sim.irr == null ? 'tidak ada' : sim.irr, 'per tahun', 'p', 'IRR bulanan dari arus kas, disetahunkan: (1 + IRR)^12 − 1');
  putF('netBC', 'Net B/C', `IFERROR(SUMIF(${RG(SN.lr, 'B', 20, 'F', 20)},">0")/-SUMIF(${RG(SN.lr, 'B', 20, 'F', 20)},"<0"),"–")`, nz(sim.netBC), '', 'd', 'Jumlah arus kas terdiskonto tahunan yang positif ÷ yang negatif (Laba Rugi baris 20)');
  putF('grossBC', 'Gross B/C', `IFERROR(SUMPRODUCT(${ak('F')}+${ak('G')}+${ak('L')},${ak('O')})/SUMPRODUCT(${ak('H')}+${ak('I')}+${ak('J')}+${ak('K')},${ak('O')}),"–")`, nz(sim.grossBC), '', 'd', 'Nilai kini manfaat ÷ nilai kini biaya');
  putF('peak', 'Total dana dibutuhkan (dana puncak)', `MAX(0,-MIN(${ak('N', A0, A60 - 1)}))`, sim.peak, 'Rp', 'nb', 'Titik terendah kas kumulatif: investasi + modal kerja sampai usaha menghasilkan');
  putF('pbp', 'Balik modal (kas kumulatif kembali positif)', `IF(MAX(${ak('V', A0, A60 - 1)})=${H - 1},"> 60",MAX(${ak('V', A0, A60 - 1)})+1)`, sim.pbp == null ? '> 60' : sim.pbp, 'bulan ke-', 'f', 'Bulan setelah kas kumulatif terakhir kali negatif');
  putF('dpbp', 'Balik modal terdiskonto', `IF(MAX(${ak('W', A0, A60 - 1)})=${H - 1},"> 60",MAX(${ak('W', A0, A60 - 1)})+1)`, sim.dpbp == null ? '> 60' : sim.dpbp, 'bulan ke-', 'f', 'Idem dengan arus kas terdiskonto');
  PH.add({v: 'Nilai kini (PV) per komponen — dipakai lembar Sensitivitas', s: 'b'});
  [['pvM', 'PV penerimaan produk utama', 'F', sim.PV.M], ['pvO', 'PV penerimaan sampingan', 'G', sim.PV.O], ['pvV', 'PV biaya variabel', 'H', sim.PV.V], ['pvF', 'PV biaya tetap', 'I', sim.PV.F], ['pvT', 'PV pajak', 'J', sim.PV.T], ['pvK', 'PV investasi & ganti aset', 'K', sim.PV.K], ['pvS', 'PV nilai sisa', 'L', sim.PV.S]]
    .forEach(([n, l, c, v]) => putF(n, '   ' + l, `SUMPRODUCT(${ak(c)},${ak('O')})`, v, 'Rp', 'n', `Kolom ${c} × faktor diskonto (kolom O)`));

  /* ===== Investasi ===== */
  const IV = new Sh(SN.inv, {cols: [46, 18, 14, 18, 18, 20, 60], freeze: 5});
  IV.add({v: 'Investasi, penyusutan & nilai sisa', s: 't'});
  IV.add({v: 'Nilai investasi dihitung dari skala & biaya investasi di lembar Asumsi. Umur ekonomis (abu-abu) adalah standar REJEKI.', s: 'm'});
  IV.add({v: 'Penyusutan garis lurus. Aset diganti saat umur ekonomis habis; nilai sisa = bagian umur yang belum terpakai pada akhir tahun ke-5.', s: 'm'});
  IV.add();
  IV.hdr('Komponen', 'Nilai (Rp)', 'Umur ekonomis (thn)', 'Penyusutan per thn (Rp)', 'Diganti pada bulan ke-', 'Nilai sisa akhir thn 5 (Rp)', 'Cara hitung');
  X.cap.forEach((c, i) => { const r = IV0 + i, rep = []; for (let k = 1; k < H; k++) if (k % (c.life * 12) === 0) rep.push(k);
    IV.add(c.l, {f: xl(c.e), v: c.v, s: 'n'}, {v: c.life, s: 'g'}, {f: `B${r}/C${r}`, v: c.v / c.life, s: 'n'}, {v: rep.length ? rep.join(', ') : '–', s: 'g'},
      {f: `B${r}*MAX(0,1-(5-C${r}*(ROUNDUP(5/C${r},0)-1))/C${r})`, v: R.rintis._.salvageOf(c), s: 'n'}, {v: desc(c.e), s: 'mw'}); });
  IV.add({v: 'Total', s: 'b'}, {f: `SUM(B${IV0}:B${IVT - 1})`, v: sim.capTot, s: 'nb'}, '', {f: `SUM(D${IV0}:D${IVT - 1})`, v: sim.dep, s: 'nb'}, '', {f: `SUM(F${IV0}:F${IVT - 1})`, v: sim.salvT, s: 'nb'});

  /* ===== Jadwal Siklus ===== */
  let JS = null, J0 = 6, J1 = 6;
  if (X.cyc){
    const K = Math.min(400, Math.ceil(H / Math.max(.05, sim.step * .5)) + 2); J1 = J0 + K - 1;
    JS = new Sh(SN.jad, {cols: [10, 16, 12, 12, 16, 14], freeze: 5});
    JS.add({v: 'Jadwal siklus produksi', s: 't'});
    JS.add({v: 'Siklus ke-k mulai = bulan mulai produksi + (k − 1) × jarak antar-mulai siklus. Hanya siklus yang panen sebelum bulan 60 dihitung.', s: 'm'});
    JS.add({v: 'Baris dibuat berlebih agar tetap cukup bila lama siklus diperpendek di lembar Asumsi.', s: 'm'}); JS.add();
    JS.hdr('Siklus ke-', 'Mulai (bulan, desimal)', 'Bulan mulai', 'Bulan panen', 'Panen (bulan, desimal)', 'Dihitung (1/0)');
    for (let k = 0; k < K; k++){ const r = J0 + k, s0 = sim.st + k * sim.step, e0 = s0 + sim.len;
      JS.add(k + 1, {f: `${ref('mulai')}+(A${r}-1)*${ref('stepMo')}`, v: s0, s: 'd'}, {f: `INT(B${r})`, v: Math.floor(s0), s: 'f'}, {f: `INT(E${r})`, v: Math.floor(e0), s: 'f'}, {f: `B${r}+${ref('lenMo')}`, v: e0, s: 'd'}, {f: `IF(E${r}<${H},1,0)`, v: e0 < H ? 1 : 0, s: 'f'}); }
  }

  /* ===== Arus Kas ===== */
  const KS = new Sh(AK, {cols: [8, 10, 9, 9, 10, 17, 15, 17, 15, 13, 17, 15, 17, 17, 10, 17, 17, 15, 15, 17, 17, 9, 9], freeze: 5});
  KS.add({v: 'Arus kas bulanan 60 bulan + nilai sisa (Rp)', s: 't'});
  KS.add({v: X.cyc ? 'C = siklus yang mulai bulan ini, D = siklus yang panen bulan ini, E = porsi bulan ini yang berada dalam masa produksi (dari lembar Jadwal Siklus).' : 'E = 1 bila kebun sudah berjalan. Penerimaan mulai setelah masa tunggu panen.', s: 'm'});
  KS.add({v: 'Biaya awal siklus dibayar saat siklus mulai, penjualan saat panen, biaya/penerimaan bulanan selama siklus aktif. Kolom R–U: setelah pinjaman (lembar Pembiayaan). V–W: kolom bantu balik modal.', s: 'm'});
  KS.add();
  KS.hdr('Bulan', 'Tahun', 'Siklus mulai', 'Panen', 'Bulan aktif', 'Penerimaan utama', 'Penerimaan sampingan', 'Biaya variabel', 'Biaya tetap', 'Pajak', 'Investasi & ganti aset', 'Nilai sisa aset', 'Arus kas bersih', 'Kumulatif', 'Faktor diskonto', 'Arus kas terdiskonto', 'Kumulatif terdiskonto', 'Pencairan pinjaman', 'Angsuran pinjaman', 'Arus kas setelah pinjaman', 'Kumulatif dana sendiri', 'Bantu PBP', 'Bantu DPBP');
  const JR = c => RG(SN.jad, c, J0, c, J1);
  for (let i = 0; i <= H; i++){ const r = akr(i), a = `A${r}`, last = i === H;
    const capF = [`IF(${a}=0,${ref('capTot')},0)`, ...X.cap.map((c, k) => `IF(AND(${a}>0,MOD(${a},12*${RF(SN.inv, 'C', IV0 + k)})=0),${RF(SN.inv, 'B', IV0 + k)},0)`)].join('+');
    const row = [i];
    if (last){ row.push({v: 'akhir', s: 'g'}, {v: 0, s: 'f'}, {v: 0, s: 'f'}, {v: 0, s: 'd'}, {v: 0, s: 'n'}, {v: 0, s: 'n'}, {v: 0, s: 'n'}, {v: 0, s: 'n'}, {v: 0, s: 'n'}, {v: 0, s: 'n'}, {f: ref('salv'), v: sim.salvT, s: 'n'}); }
    else {
      row.push({f: `INT(${a}/12)+1`, v: Math.floor(i / 12) + 1, s: 'f'});
      if (X.cyc){
        const lo = `(${a}+${JR('B')}+ABS(${a}-${JR('B')}))/2`, hi = `(${a}+1+${JR('E')}-ABS(${a}+1-${JR('E')}))/2`;
        row.push({f: `COUNTIFS(${JR('C')},${a},${JR('F')},1)`, v: sim.nStart[i], s: 'f'}, {f: `COUNTIFS(${JR('D')},${a},${JR('F')},1)`, v: sim.nEnd[i], s: 'f'},
          {f: `SUMPRODUCT(${JR('F')},((${hi}-${lo})+ABS(${hi}-${lo}))/2)`, v: sim.act[i], s: 'd'},
          {f: `D${r}*${ref('sEndM')}+E${r}*${ref('sRunM')}`, v: sim.revM[i], s: 'n'}, {f: `D${r}*${ref('sEndO')}+E${r}*${ref('sRunO')}`, v: sim.revO[i], s: 'n'},
          {f: `C${r}*${ref('sStart')}+E${r}*${ref('sRunC')}`, v: sim.varc[i], s: 'n'});
      } else {
        row.push({v: '', s: 'f'}, {v: '', s: 'f'}, {f: `IF(${a}>=${ref('mulai')},1,0)`, v: sim.act[i], s: 'd'},
          {f: `IF(${a}>=${ref('mulai')}+${ref('contDelay')},${ref('contRev')},0)`, v: sim.revM[i], s: 'n'}, {v: 0, s: 'n'},
          {f: `IF(${a}>=${ref('mulai')},${ref('contCost')},0)`, v: sim.varc[i], s: 'n'});
      }
      row.push({f: `IF(${a}>=${ref('mulai')},${ref('fixMo')},0)`, v: sim.fix[i], s: 'n'}, {f: `(F${r}+G${r})*${ref('tR')}`, v: sim.tax[i], s: 'n'}, {f: capF, v: sim.capex[i], s: 'n'}, {v: 0, s: 'n'});
    }
    row.push({f: `F${r}+G${r}-H${r}-I${r}-J${r}-K${r}+L${r}`, v: sim.cf[i], s: 'n'}, {f: i ? `N${r - 1}+M${r}` : `M${r}`, v: sim.cum[i], s: 'nb'},
      {f: `1/(1+${ref('rm')})^${a}`, v: sim.disc[i], s: 'd'}, {f: `M${r}*O${r}`, v: sim.dcf[i], s: 'n'}, {f: i ? `Q${r - 1}+P${r}` : `P${r}`, v: sim.dcum[i], s: 'n'},
      {f: `IF(${a}=0,${PB(10)},0)`, v: i === 0 ? f.P : 0, s: 'n'},
      {f: `IF(OR(${a}=0,${PB(10)}=0),0,IF(${a}<=${PB(13)},${PB(10)}*${PB(11)},IF(${a}<=${PB(12)},${PB(15)},0)))`, v: f.pay[i], s: 'n'},
      {f: `M${r}+R${r}-S${r}`, v: f.eq[i], s: 'n'}, {f: i ? `U${r - 1}+T${r}` : `T${r}`, v: f.cumEq[i], s: 'n'});
    if (!last) row.push({f: `IF(N${r}<0,${a},-1)`, v: sim.cum[i] < 0 ? i : -1, s: 'f'}, {f: `IF(Q${r}<0,${a},-1)`, v: sim.dcum[i] < 0 ? i : -1, s: 'f'});
    KS.add(...row);
  }
  { const sumC = c => ({f: `SUM(${c}${A0}:${c}${A60})`, s: 'nb'}), arr = {F: sim.revM, G: sim.revO, H: sim.varc, I: sim.fix, J: sim.tax, K: sim.capex, L: sim.salv, M: sim.cf, R: null, S: f.pay}, tot = a => a.reduce((t, v) => t + v, 0);
    KS.add({v: 'Total', s: 'b'}, '', '', '', '', ...['F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'].map(c => ({...sumC(c), v: tot(arr[c])})), '', '', {...sumC('P'), v: sim.npv}, '', {...sumC('R'), v: f.P}, {...sumC('S'), v: tot(f.pay)}); }

  /* ===== Laba Rugi (baris tetap; dirujuk lembar lain) ===== */
  const LR = new Sh(SN.lr, {cols: [40, 16, 16, 16, 16, 16, 16, 50], freeze: 4});
  LR.add({v: 'Laba rugi & arus kas tahunan (Rp)', s: 't'});
  LR.add({v: 'Tahun 1 termasuk masa pembangunan. "Tahun stabil" = operasi penuh (lembar Perhitungan bagian E).', s: 'm'}); LR.add();
  LR.hdr('Uraian', 'Thn 1', 'Thn 2', 'Thn 3', 'Thn 4', 'Thn 5', 'Tahun stabil', 'Keterangan');
  const yrs = sim.yrs, YC = ['B', 'C', 'D', 'E', 'F'];
  const sumifs = (c, y) => `SUMIFS(${RG(AK, c, A0, c, A60 - 1)},${RG(AK, 'B', A0, 'B', A60 - 1)},${y})`;
  const lrRow = (l, col, key, stF, stV, sty = 'n', note = '') => LR.add(l, ...yrs.map((y, i) => ({f: sumifs(col, i + 1), v: y[key], s: sty})), stF == null ? '' : {f: stF, v: stV, s: sty}, {v: note, s: 'm'});
  lrRow('Penerimaan produk utama', 'F', 'rm', ref('Rm'), st.Rm);                              // 5
  lrRow('Penerimaan sampingan', 'G', 'ro', ref('Ro'), st.Ro);                                 // 6
  LR.add({v: 'Total penerimaan', s: 'b'}, ...[...YC, 'G'].map((c, i) => ({f: `${c}5+${c}6`, v: i < 5 ? yrs[i].r : st.r, s: 'nb'})));              // 7
  lrRow('Biaya variabel', 'H', 'v', ref('V'), st.v);                                          // 8
  lrRow('Biaya tetap', 'I', 'f', ref('F'), st.f);                                             // 9
  lrRow('Pajak final UMKM', 'J', 'tax', ref('T'), st.tax);                                    // 10
  LR.add({v: 'EBITDA (laba operasional)', s: 'b'}, ...[...YC, 'G'].map((c, i) => ({f: `${c}7-${c}8-${c}9-${c}10`, v: i < 5 ? yrs[i].ebitda : st.ebitda, s: 'nb'})));  // 11
  LR.add('Penyusutan', ...[...YC, 'G'].map(() => ({f: ref('_dep'), v: sim.dep, s: 'n'})));   // 12
  LR.add({v: 'Laba bersih', s: 'b'}, ...[...YC, 'G'].map((c, i) => ({f: `${c}11-${c}12`, v: i < 5 ? yrs[i].net : st.net, s: 'nb'})));                // 13
  LR.add('Margin laba bersih', ...[...YC, 'G'].map((c, i) => { const r_ = i < 5 ? yrs[i].r : st.r, n_ = i < 5 ? yrs[i].net : st.net; return {f: `IF(${c}7>0,${c}13/${c}7,"–")`, v: r_ > 0 ? n_ / r_ : '–', s: 'p'}; })); // 14
  LR.add();                                                                                    // 15
  lrRow('Investasi & ganti aset', 'K', 'cap', null);                                          // 16
  lrRow('Arus kas bersih (tanpa nilai sisa)', 'M', 'cash', null);                             // 17
  lrRow('Angsuran pinjaman', 'S', 'ds', `${PB(15)}*12`, f.ann * 12, 'n', 'Lembar Pembiayaan');   // 18
  LR.add('DSCR (EBITDA ÷ angsuran)', ...[...YC, 'G'].map((c, i) => { const v = i < 5 ? yrs[i].dscr : f.dscr; return {f: `IF(${c}18>0,${c}11/${c}18,"–")`, v: v == null ? '–' : v, s: 'd'}; }), {v: 'Bank umumnya mensyaratkan ≥ 1,25 (asumsi)', s: 'm'}); // 19
  LR.add('Arus kas terdiskonto (thn 5 + nilai sisa)', ...YC.map((c, i) => ({f: `SUMIFS(${RG(AK, 'P', A0, 'P', A60 - 1)},${RG(AK, 'B', A0, 'B', A60 - 1)},${i + 1})` + (i === 4 ? `+${RF(AK, 'P', A60)}` : ''), v: sim.ydcf[i], s: 'n'})), '', {v: 'Dasar Net B/C', s: 'm'}); // 20

  /* ===== Pembiayaan (baris tetap) ===== */
  const PS = new Sh(SN.pb, {cols: [46, 18, 14, 80]});
  PS.add({v: 'Pembiayaan & kemampuan bayar', s: 't'});
  PS.add({v: 'Isi porsi pinjaman, bunga, tenor & masa tenggang di lembar Asumsi (Keuangan & pembiayaan). Angsuran anuitas; selama masa tenggang hanya bunga.', s: 'm'}); PS.add();
  PS.hdr('Uraian', 'Nilai', 'Satuan', 'Cara hitung');
  const pbRow = (l, fm, v, u, s, note) => PS.add(l, {f: fm, v, s}, u, {v: note, s: 'mw'});
  pbRow('Porsi pinjaman', ref('pinj'), +p.pinj, '%', 'd', 'Dari Asumsi');                                            // 5
  pbRow('Bunga efektif', ref('bunga'), +p.bunga, '%/thn', 'd', SRC.kur.l);                                            // 6
  pbRow('Tenor', ref('tenor'), +p.tenor, 'tahun', 'd', 'Dari Asumsi (maks. 5 tahun mengikuti horizon analisis & KUR investasi)');  // 7
  pbRow('Masa tenggang', ref('tenggang'), +p.tenggang, 'bulan', 'd', 'Dari Asumsi');                                  // 8
  pbRow('Total dana dibutuhkan', ref('peak'), sim.peak, 'Rp', 'n', 'Dana puncak (lembar Perhitungan)');              // 9
  pbRow('Pokok pinjaman', 'B5/100*B9', f.P, 'Rp', 'nb', 'Porsi pinjaman × total dana dibutuhkan; dicairkan bulan 0');  // 10
  pbRow('Bunga per bulan', 'B6/100/12', f.rmL, 'desimal', 'p', 'Bunga tahunan ÷ 12');                                // 11
  pbRow('Jumlah bulan cicilan', 'ROUND(MIN(60,MAX(1,B7*12)),0)', f.N, 'bulan', 'f', 'Tenor × 12');                   // 12
  pbRow('Masa tenggang dipakai', 'MAX(0,MIN(B12-1,ROUND(B8,0)))', f.g, 'bulan', 'f', '');                            // 13
  pbRow('Bunga per bulan selama tenggang', 'B10*B11', f.P * f.rmL, 'Rp/bulan', 'n', 'Pokok × bunga per bulan');      // 14
  pbRow('Angsuran per bulan setelah tenggang', 'IF(B10=0,0,PMT(B11,B12-B13,-B10))', f.ann, 'Rp/bulan', 'nb', 'Anuitas: PMT(bunga per bulan; bulan cicilan − tenggang; pokok)');  // 15
  pbRow('Total bunga dibayar', `SUM(${RG(AK, 'S', A0, 'S', A60)})-B10`, f.interest, 'Rp', 'n', 'Jumlah angsuran − pokok');  // 16
  pbRow('Dana sendiri dibutuhkan', `MAX(0,-MIN(${RG(AK, 'U', A0, 'U', A60)}))`, f.own, 'Rp', 'nb', 'Titik terendah kas kumulatif setelah pinjaman');  // 17
  pbRow('DSCR tahun stabil', `IF(B15>0,${ref('EBITDA')}/(B15*12),"–")`, f.dscr == null ? '–' : f.dscr, '', 'd', 'EBITDA ÷ angsuran setahun; bank umumnya minta ≥ 1,25 (asumsi)');  // 18
  pbRow('DSCR terendah tahun 1–5', `IF(COUNT(${RG(SN.lr, 'B', 19, 'F', 19)})=0,"–",MIN(${RG(SN.lr, 'B', 19, 'F', 19)}))`, f.dscrMin == null ? '–' : f.dscrMin, '', 'd', 'Tahun dengan angsuran; tahun pertama sering rendah karena masa pembangunan');  // 19

  /* ===== Sensitivitas ===== */
  const SE = new Sh(SN.sen, {cols: [50, 16, 16, 16, 16, 60]});
  SE.add({v: 'Sensitivitas, skenario & nilai pengganti', s: 't'});
  SE.add({v: 'Ubah persen kuning untuk uji cepat (hanya di Excel, tidak dibaca saat unggah). 100% = sama dengan asumsi.', s: 'm'});
  SE.sec('A. Skenario');
  SE.hdr('Faktor', 'Pesimis', 'Dasar', 'Optimis', 'Kustom', 'Keterangan');
  const SCN = [[90, 100, 110, 100], [90, 100, 105, 100], [110, 100, 95, 100], [110, 100, 100, 100]], SC = ['B', 'C', 'D', 'E'];
  const sr0 = SE.rows.length + 1;
  [['Harga jual produk utama (%)', 'Harga turun/naik'], ['Volume produksi (%)', 'Hasil turun karena hama, cuaca, kematian; biaya tetap dikeluarkan'], ['Biaya variabel (%)', 'Harga pakan, bibit, pupuk naik/turun'], ['Investasi (%)', 'Biaya bangun lebih mahal/murah']]
    .forEach(([l, n], k) => { const r = SE.add(l, ...SCN[k].map(v => ({v, s: 'in'})), {v: n, s: 'm'}); SC.forEach(c => SE.valid.push({ref: c + r, min: 0, max: 1000})); });
  const mul = (c, k) => `${c}${sr0 + k}/100`;
  const scn = SC.map((c, j) => { const [ph, pq, pv, pi] = SCN.map(a => a[j] / 100), Rs = (st.Rm * ph + st.Ro) * pq, net = Rs * (1 - sim.tR) - st.v * pv - st.f - st.dep * pi, TC = st.v * pv + st.f + Rs * sim.tR + st.dep * pi;
    return {Rs, net, rc: TC > 0 ? Rs / TC : '–', npv: (sim.PV.M * ph * pq + sim.PV.O * pq) * (1 - sim.tR) - sim.PV.V * pv - sim.PV.F - (sim.PV.K - sim.PV.S) * pi}; });
  const rRs = SE.add('Penerimaan per tahun stabil', ...SC.map((c, j) => ({f: `(${ref('Rm')}*${mul(c, 0)}+${ref('Ro')})*${mul(c, 1)}`, v: scn[j].Rs, s: 'n'})), {v: '(utama × harga% + sampingan) × volume%', s: 'm'});
  SE.add('Laba bersih per tahun stabil', ...SC.map((c, j) => ({f: `${c}${rRs}*(1-${ref('tR')})-${ref('V')}*${mul(c, 2)}-${ref('F')}-${ref('_dep')}*${mul(c, 3)}`, v: scn[j].net, s: 'nb'})), {v: 'Penerimaan setelah pajak − biaya variabel − tetap − penyusutan', s: 'm'});
  SE.add('R/C', ...SC.map((c, j) => ({f: `IFERROR(${c}${rRs}/(${ref('V')}*${mul(c, 2)}+${ref('F')}+${c}${rRs}*${ref('tR')}+${ref('_dep')}*${mul(c, 3)}),"–")`, v: scn[j].rc, s: 'd'})), '');
  const rNpv = SE.add('NPV 5 tahun', ...SC.map((c, j) => ({f: `(${ref('pvM')}*${mul(c, 0)}*${mul(c, 1)}+${ref('pvO')}*${mul(c, 1)})*(1-${ref('tR')})-${ref('pvV')}*${mul(c, 2)}-${ref('pvF')}-(${ref('pvK')}-${ref('pvS')})*${mul(c, 3)}`, v: scn[j].npv, s: 'nb'})), {v: 'Dari nilai kini per komponen (lembar Perhitungan bagian F)', s: 'm'});
  const rSt = SE.add('Status NPV', ...SC.map((c, j) => ({f: `IF(${c}${rNpv}>0,"${OK}","${NO}")`, v: scn[j].npv > 0 ? OK : NO, s: 'f'})), '');
  SE.cf.push({ref: `B${rSt}:E${rSt}`, rules: [{text: '✖', dxf: 1}, {text: '✔', dxf: 0}]});
  SE.sec('B. Nilai pengganti (switching value)');
  SE.add({v: 'Seberapa jauh satu faktor boleh memburuk sebelum NPV = 0. Di bawah 10% berarti sangat rawan; validasi faktor itu dulu.', s: 'm'});
  SE.hdr('Faktor', 'Batas', '', '', '', 'Penilaian');
  const svs = [['Harga jual produk utama boleh turun maks.', `(1-${ref('tR')})*${ref('pvM')}`, sim.sv?.price], ['Volume produksi boleh turun maks.', `(1-${ref('tR')})*(${ref('pvM')}+${ref('pvO')})`, sim.sv?.vol], ['Biaya variabel boleh naik maks.', ref('pvV'), sim.sv?.varc], ['Investasi boleh naik maks.', `(${ref('pvK')}-${ref('pvS')})`, sim.sv?.inv]];
  const sv0 = SE.rows.length + 1;
  svs.forEach(([l, den, v]) => { const r = SE.rows.length + 1, val = sim.npv <= 0 ? 'NPV sudah ≤ 0' : v == null ? '–' : v;
    SE.add(l, {f: `IF(${ref('npv')}<=0,"NPV sudah ≤ 0",IF(${den}>0,${ref('npv')}/(${den}),"–"))`, v: val, s: 'p'}, '', '', '',
      {f: `IF(ISNUMBER(B${r}),IF(B${r}<0.1,"⚠ Sangat sensitif",IF(B${r}<0.25,"Sensitif","✔ Cukup tahan")),"–")`, v: fin(val) ? (val < .1 ? '⚠ Sangat sensitif' : val < .25 ? 'Sensitif' : '✔ Cukup tahan') : '–', s: 'f'}); });
  SE.cf.push({ref: `F${sv0}:F${sv0 + 3}`, rules: [{text: '⚠', dxf: 2}, {text: '✔', dxf: 0}]});
  SE.sec('C. Asumsi paling menentukan (dihitung REJEKI saat unduh, ±10% satu asumsi)');
  SE.hdr('Asumsi', 'Laba bila −10%', 'Laba bila +10%', '', '', '');
  tor.forEach(t => SE.add(t.l, {v: t.lo, s: 'gn'}, {v: t.hi, s: 'gn'}));

  /* ===== Teknis ===== */
  const TK = new Sh(SN.tek, {cols: [44, 16, 16, 46, 22, 70]});
  TK.add({v: 'Indikator teknis — ' + title, s: 't'});
  TK.add({v: 'Dihitung dari asumsi teknis. Acuan dari riset/standar (lihat sumber) atau asumsi REJEKI.', s: 'm'}); TK.add();
  TK.hdr('Indikator', 'Nilai', 'Satuan', 'Acuan', 'Status', 'Sumber');
  const tk0 = TK.rows.length + 1;
  X.kpi.forEach(k => { const r = TK.rows.length + 1;
    const okF = k.ok ? `IF(${DSL.xl(k.ok, n => n === 'v' ? 'B' + r : ref(n))},"✔ Sesuai acuan","⚠ Di bawah acuan")` : null;
    TK.add(k.l, {f: xl(k.e), v: k.v, s: k.f === 'n' ? 'n' : 'd'}, k.u || '', {v: k.bench || '', s: 'g'}, okF ? {f: okF, v: k.okv ? '✔ Sesuai acuan' : '⚠ Di bawah acuan', s: 'f'} : '', {v: k.src && SRC[k.src] ? SRC[k.src].l + ' — ' + SRC[k.src].u : '', s: 'm'}); });
  TK.cf.push({ref: `E${tk0}:E${TK.rows.length}`, rules: [{text: '⚠', dxf: 2}, {text: '✔', dxf: 0}]});
  TK.sec('Kebutuhan lahan');
  { const r = TK.add('Lahan dibutuhkan', {f: xl(sp.land), v: X.land, s: 'n'}, 'm²', {v: 'Termasuk jarak antarbangunan, jalan, gudang', s: 'g'});
    TK.add('Lahan dibutuhkan', {f: `B${r}/10000`, v: X.land / 1e4, s: 'd'}, 'ha');
    const have = ctx.kind === 'tko' ? ctx.ha : (+W.landHave || null);
    TK.add('Lahan tersedia', ctx.kind === 'tko' ? {v: ctx.ha, s: 'gd'} : {f: `IF(${ref('_lahan')}="","–",${ref('_lahan')})`, v: have ?? '–', s: 'd'}, 'ha', {v: ctx.kind === 'tko' ? 'Lahan takeover' : 'Dari Asumsi', s: 'g'},
      {f: `IF(ISNUMBER(B${r + 2}),IF(B${r + 2}>=B${r + 1},"✔ Cukup","⚠ Tidak cukup"),"–")`, v: have ? (have >= X.land / 1e4 ? '✔ Cukup' : '⚠ Tidak cukup') : '–', s: 'f'});
    TK.cf.push({ref: `E${r + 2}`, rules: [{text: '⚠', dxf: 2}, {text: '✔', dxf: 0}]}); }

  /* ===== Keputusan ===== */
  const KP = new Sh(SN.kep, {cols: [44, 34, 30, 22, 60], tab: 'FF0B5D63'});
  KP.add({v: 'Keputusan kelayakan — ' + title, s: 't'});
  KP.add({v: (ctx.P ? 'Lokasi: ' + plain(ctx.label) : 'Lokasi belum dipilih') + ' · REJEKI · ' + now, s: 'm'}); KP.add();
  const rV = KP.add({v: 'Kesimpulan', s: 'sec'}, {f: '', v: cr.verdict, s: 'v'}, {v: 'LAYAK = tiga kriteria utama (NPV, IRR, Net B/C) terpenuhi dan tidak ada kriteria lain yang gagal. LAYAK BERSYARAT = utama lolos tetapi ada catatan. TIDAK LAYAK = salah satu kriteria utama gagal.', s: 'mw'});
  KP.sec('Angka kunci');
  KP.hdr('Indikator', 'Nilai', 'Keterangan');
  const kRow = (l, fm, v, s, note) => KP.add(l, {f: fm, v, s}, {v: note, s: 'm'});
  kRow('Investasi awal (Rp)', ref('capTot'), sim.capTot, 'nb', 'Bangunan & peralatan');
  kRow('Total dana dibutuhkan (Rp)', ref('peak'), sim.peak, 'nb', 'Investasi + modal kerja sampai kas positif');
  kRow('Dana sendiri bila memakai pinjaman (Rp)', PB(17), f.own, 'n', 'Lembar Pembiayaan');
  kRow('Penerimaan per tahun stabil (Rp)', ref('Rt'), st.r, 'n', '');
  kRow('Laba bersih per tahun stabil (Rp)', ref('net'), st.net, 'nb', 'Setelah penyusutan & pajak');
  kRow('Balik modal (tahun)', `IF(ISNUMBER(${ref('pbp')}),${ref('pbp')}/12,"> 5 thn")`, sim.pbp == null ? '> 5 thn' : sim.pbp / 12, 'd', 'Termasuk masa pembangunan & modal kerja');
  kRow(`HPP per ${X.out.u.split(' ')[0]} (Rp)`, ref('hpp'), nz(st.hpp), 'n', '');
  kRow(`Harga impas per ${X.mainUnit} (Rp)`, ref('bep'), nz(st.bep), 'n', 'Bandingkan dengan harga jual');
  kRow(`Harga jual per ${X.mainUnit} (Rp)`, ref('_harga'), st.price, 'n', 'Asumsi');
  kRow(`Produksi per tahun (${X.out.u})`, ref('qYear'), sim.qYear, 'n', '');
  KP.sec('Kriteria kelayakan');
  KP.hdr('Kriteria', 'Nilai', 'Syarat', 'Hasil', 'Arti');
  const okT = o => o === true ? OK : o === false ? NO : NA, CR = Object.fromEntries(cr.rows.map(x => [x.id, x]));
  const cRow = (id, l, fm, v, s, syarat, test, arti) => { const r = KP.rows.length + 1; KP.add(l, fm == null ? {v, s} : {f: fm, v, s}, syarat, {f: test(`B${r}`), v: okT(CR[id].ok), s: 'fb'}, {v: arti, s: 'm'}); return r; };
  const num_ = (b, cond, na) => `IF(ISNUMBER(${b}),IF(${cond},"${OK}","${NO}"),"${na ? NA : NO}")`;
  const c0 = cRow('npv', `NPV @ diskonto (Rp)`, ref('npv'), sim.npv, 'nb', '> 0', b => `IF(${b}>0,"${OK}","${NO}")`, 'Nilai kini keuntungan 5 tahun di atas biaya modal');
  cRow('irr', 'IRR per tahun', ref('irr'), sim.irr == null ? 'tidak ada' : sim.irr, 'p', '> tingkat diskonto', b => num_(b, `${b}>${ref('rY')}`), 'Imbal hasil investasi melebihi biaya modal');
  const c2 = cRow('nbc', 'Net B/C (tahunan)', ref('netBC'), nz(sim.netBC), 'd', '> 1', b => num_(b, `${b}>1`), 'Manfaat bersih lebih besar dari biaya bersih');
  const c3 = cRow('gbc', 'Gross B/C', ref('grossBC'), nz(sim.grossBC), 'd', '> 1', b => num_(b, `${b}>1`), 'Nilai kini penerimaan ÷ nilai kini biaya');
  cRow('rc', 'R/C tahun stabil', ref('rc'), nz(st.rc), 'd', '> 1', b => num_(b, `${b}>1`), 'Penerimaan menutup seluruh biaya termasuk penyusutan');
  cRow('pbp', 'Balik modal (tahun)', `IF(ISNUMBER(${ref('pbp')}),${ref('pbp')}/12,"> 5 thn")`, sim.pbp == null ? '> 5 thn' : sim.pbp / 12, 'd', '≤ 5 tahun', b => `IF(ISNUMBER(${b}),"${OK}","${NO}")`, 'Modal kembali dalam horizon analisis');
  cRow('mos', 'Margin keamanan harga', ref('margin'), nz(st.margin), 'p', '≥ 10%', b => num_(b, `${b}>=0.1`), 'Harga jual masih di atas harga impas');
  cRow('dscr', 'DSCR tahun stabil', PB(18), f.dscr == null ? '–' : f.dscr, 'd', '≥ 1,25 (bila meminjam)', b => num_(b, `${b}>=1.25`, 1), 'Kemampuan membayar angsuran');
  cRow('fit', 'Kecocokan lokasi (REJEKI)', null, fitScore ?? 'belum dinilai', 'g', '≥ 50 dari 100', b => num_(b, `${b}>=50`, 1), 'Lembar Lokasi & Pasar');
  const cL = cRow('abs', 'Porsi produksi terhadap kebutuhan lokal', null, ab ? ab.share : 'belum dinilai', ab ? 'gp' : 'g', '≤ 25% (atau ada offtaker)', b => `IF(ISNUMBER(${b}),IF(${b}<=0.25,"${OK}","${NO}"),"${NA}")`, 'Pasar lokal mampu menyerap');
  KP.rows[rV - 1][1] = {f: `IF(COUNTIF(D${c0}:D${c2},"${OK}")=3,IF(COUNTIF(D${c3}:D${cL},"${NO}")=0,"LAYAK","LAYAK BERSYARAT"),"TIDAK LAYAK")`, v: cr.verdict, s: 'v'};
  KP.cf.push({ref: `B${rV}`, rules: [{text: 'TIDAK', dxf: 1}, {text: 'BERSYARAT', dxf: 2}, {text: 'LAYAK', dxf: 0}]}, {ref: `D${c0}:D${cL}`, rules: [{text: '✖', dxf: 1}, {text: '✔', dxf: 0}]});
  KP.sec('Validasi lebih dulu');
  KP.add('Harga jual boleh turun maks.', {f: `B${sv0}`.replace(/^/, `${q(SN.sen)}!`), v: sim.npv <= 0 ? 'NPV sudah ≤ 0' : nz(sim.sv?.price), s: 'p'}, {v: 'Lembar Sensitivitas', s: 'm'});
  KP.add('Biaya variabel boleh naik maks.', {f: `${q(SN.sen)}!B${sv0 + 2}`, v: sim.npv <= 0 ? 'NPV sudah ≤ 0' : nz(sim.sv?.varc), s: 'p'}, {v: 'Lembar Sensitivitas', s: 'm'});
  tor.slice(0, 3).forEach((t, i) => KP.add(i ? '' : 'Asumsi paling menentukan', {v: t.l, s: 'g'}, {v: `laba berubah ${rpTxt(Math.min(t.lo, t.hi))} s/d ${rpTxt(Math.max(t.lo, t.hi))} per ±10%`, s: 'm'}));
  const weak = fit.filter(r => r.s < .45);
  if (weak.length) KP.add('Faktor lokasi lemah', {v: weak.map(r => r.l).join(', '), s: 'gw'}, {v: 'Lembar Lokasi & Pasar', s: 'm'});
  const weakK = X.kpi.filter(k => k.okv === false);
  if (weakK.length) KP.add('Indikator teknis di bawah acuan', {v: weakK.map(k => k.l).join(', '), s: 'gw'}, {v: 'Lembar Teknis', s: 'm'});

  /* ===== Lokasi & Pasar (data tetap) ===== */
  const LK = new Sh(SN.lok, {cols: [40, 26, 12, 70]});
  LK.add({v: 'Lokasi & pasar (data REJEKI saat unduh)', s: 't'});
  LK.add({v: ctx.P ? 'Lokasi: ' + plain(ctx.label) : 'Belum ada data lokasi: pindai area atau analisis lahan di tab Takeover, lalu unduh lagi.', s: 'm'});
  LK.sec('Kecocokan lokasi' + (fitScore != null ? ` — ${fitScore}/100` : ''));
  LK.hdr('Faktor', 'Kondisi', 'Skor (0–1)', 'Catatan');
  fit.forEach(r => LK.add(r.l, {v: r.v, s: 'g'}, {v: r.s, s: 'gd'}, {v: r.note, s: 'gw'}));
  if (ab){ LK.sec('Serapan pasar di jangkauan pindai'); LK.hdr('Indikator', 'Nilai', 'Satuan', '');
    [['Produksi per tahun', ab.prod, ab.u, 'gn'], [`Kebutuhan rumah tangga ${ab.l.toLowerCase()} per tahun`, ab.dem, ab.u, 'gn'], ['Porsi produksi terhadap kebutuhan', ab.share, '', 'gp'], ['Penduduk di jangkauan', ab.P || 0, 'jiwa', 'gn'], ['Offtaker tematik', ab.off, 'tempat', 'gn'], ['Pengguna akhir tematik', ab.end, 'tempat', 'gn'], ['Produsen sejenis terpetakan', ab.nProd ?? 0, 'tempat', 'gn']]
      .forEach(([l, v, u, s]) => LK.add(l, {v, s}, u));
    if (ab.top.length) LK.add('Offtaker terkuat', {v: ab.top.map(o => o.name).join(', '), s: 'gw'}); }

  /* ===== Perizinan & Risiko ===== */
  const IZ = new Sh(SN.izn, {cols: [12, 70, 14, 40]});
  IZ.add({v: 'Perizinan, kesiapan & risiko', s: 't'});
  IZ.add({v: 'Isi Status (Belum/Proses/Selesai) dan catatan. Status ikut terbaca saat file diunggah ke REJEKI.', s: 'm'}); IZ.add();
  IZ.hdr('Kode', 'Persyaratan', 'Status', 'Catatan');
  PERMIT[m.sec].forEach((x, i) => { const k = `${m.sec}-p${i}`, r = IZ.rows.length + 1; IZ.valid.push({ref: 'C' + r, list: ['Belum', 'Proses', 'Selesai']});
    IZ.add({v: k, s: 'g'}, {v: x, s: 'gw'}, {v: (W.chk || {})[k] ? 'Selesai' : 'Belum', s: 'in'}, {v: '', s: 'inw'}); });
  IZ.add(); IZ.hdr('Risiko', 'Mitigasi', '', 'Rencana tindakan');
  RISK[m.sec].forEach(([a, b]) => IZ.add({v: a, s: 'gw'}, {v: b, s: 'gw'}, '', {v: '', s: 'inw'}));

  /* ===== Skenario tersimpan ===== */
  const saved = R.rintis._.saved;
  const SKs = saved.length ? new Sh(SN.sk, {cols: [10, 30, 12, 28, 16, 16, 16, 12, 10, 10, 16, 12, 20], freeze: 4}) : null;
  if (SKs){ SKs.add({v: 'Skenario tersimpan', s: 't'}); SKs.add({v: 'Mengunggah file ini di perangkat lain menambahkan skenario di bawah ke tabel perbandingan REJEKI. Kolom Data jangan diubah.', s: 'm'}); SKs.add();
    SKs.hdr('ID', 'Nama', 'Kode model', 'Model', 'Investasi (Rp)', 'Dana puncak (Rp)', 'Laba bersih/thn (Rp)', 'Balik modal (thn)', 'IRR', 'Lokasi', 'Kelayakan', 'Disimpan', 'Data');
    saved.forEach(x => SKs.add({v: x.id, s: 'g'}, {v: x.name, s: 'g'}, {v: x.model, s: 'g'}, {v: (R.rintis._.MM[x.model]?.l || '') + (x.crop ? ' · ' + (HCM[x.crop]?.l || x.crop) : ''), s: 'g'}, {v: x.k.cap, s: 'gn'}, {v: x.k.peak, s: 'gn'}, {v: x.k.net, s: 'gn'},
      x.k.pay != null ? {v: x.k.pay / 12, s: 'gd'} : {v: '–', s: 'g'}, x.k.irr != null ? {v: x.k.irr, s: 'gp'} : {v: '–', s: 'g'}, {v: x.k.fit ?? '–', s: 'g'}, {v: x.k.v || '', s: 'g'}, {v: new Date(x.t || 0).toLocaleDateString('id-ID'), s: 'g'}, {v: JSON.stringify(x), s: 'g'})); }

  /* ===== Sumber & Metode ===== */
  const SM = new Sh(SN.src, {cols: [120], protect: false});
  SM.add({v: 'Metode & sumber', s: 't'});
  ['Horizon analisis 5 tahun (60 bulan) + nilai sisa aset di akhir tahun ke-5. Investasi di bulan 0; produksi mulai setelah masa pembangunan.',
    'Siklus berjalan berurutan: siklus ke-k mulai pada bulan mulai + (k−1) × (lama siklus + jeda) ÷ 30,44. Biaya awal siklus dibayar saat mulai, penjualan saat panen; biaya/penerimaan bulanan (telur, pakan ikan, listrik) dihitung menurut porsi bulan yang berada dalam masa produksi.',
    'Aset diganti saat umur ekonomis habis; penyusutan garis lurus; nilai sisa = bagian umur yang belum terpakai.',
    'Kriteria investasi: NPV (diskonto bulanan setara tingkat diskonto tahunan), IRR (IRR bulanan disetahunkan), Net B/C dan Gross B/C (nilai kini), R/C tahun stabil, balik modal (kas kumulatif dan terdiskonto), harga impas (BEP harga), volume impas (BEP produksi), margin keamanan, ROI.',
    'Analisis sensitivitas: skenario harga/volume/biaya/investasi dan nilai pengganti (switching value) = penurunan atau kenaikan maksimum sebelum NPV = 0 (Gittinger, Economic Analysis of Agricultural Projects).',
    'Pembiayaan: pinjaman = porsi × total dana dibutuhkan, dicairkan bulan 0; angsuran anuitas setelah masa tenggang (hanya bunga); DSCR = EBITDA ÷ angsuran setahun.',
    'Kesimpulan: LAYAK bila NPV > 0, IRR > diskonto, Net B/C > 1 dan tidak ada kriteria lain gagal; LAYAK BERSYARAT bila kriteria utama lolos tetapi ada catatan; selain itu TIDAK LAYAK.',
    'Hasil adalah perkiraan perencanaan, bukan jaminan. Validasi angka paling menentukan (lembar Sensitivitas) dengan penawaran & harga setempat.']
    .forEach(t => SM.add({v: '• ' + t, s: 'w'}));
  SM.sec('Sumber angka acuan');
  Object.values(SRC).forEach(x => SM.add({v: x.l + ' — ' + x.u, s: 'w'}));

  /* ===== Petunjuk ===== */
  const PT = new Sh(SN.pet, {cols: [26, 100], protect: false, tab: 'FF0B5D63'});
  PT.add({v: 'REJEKI · Studi kelayakan ' + title, s: 't'});
  PT.add({v: (ctx.P ? 'Lokasi: ' + plain(ctx.label) + ' · ' : '') + 'diunduh ' + now, s: 'm'});
  PT.sec('Arti warna sel');
  PT.add({v: 'Isi manual', s: 'in'}, {v: 'KUNING — angka atau pilihan Anda. Hanya sel ini yang perlu diubah (terutama di lembar Asumsi).', s: 'w'});
  PT.add({v: 'Rumus otomatis', s: 'f'}, {v: 'PUTIH bergaris — dihitung otomatis dengan rumus. Lembar dikunci tanpa kata sandi agar rumus tidak terhapus (buka: Tinjau/Review → Buka Proteksi Lembar).', s: 'w'});
  PT.add({v: 'Data REJEKI', s: 'g'}, {v: 'ABU-ABU — data tetap dari REJEKI (analisis lokasi, pasar, umur ekonomis, nilai bawaan). Ubah di aplikasi lalu unduh lagi.', s: 'w'});
  PT.sec('Langkah');
  ['1. Buka lembar Asumsi, ganti angka kuning dengan penawaran & harga setempat (harga jual, pakan/bibit, upah, biaya kandang/kolam/greenhouse).',
    '2. Lihat lembar Keputusan: kesimpulan LAYAK / LAYAK BERSYARAT / TIDAK LAYAK beserta kriteria NPV, IRR, Net B/C, R/C, balik modal, margin keamanan, DSCR.',
    '3. Uji daya tahan di lembar Sensitivitas: ubah persen skenario dan baca nilai pengganti. Faktor di bawah 10% perlu divalidasi dulu.',
    '4. Bila memakai pinjaman (mis. KUR), isi porsi pinjaman, bunga, tenor & tenggang di Asumsi; cek lembar Pembiayaan (DSCR ≥ 1,25).',
    '5. Unggah file ini di tab Rintis REJEKI (Unggah Excel): lembar Asumsi dan status Perizinan dibaca kembali; skenario tersimpan ikut terbawa.']
    .forEach(t => PT.add('', {v: t, s: 'w'}));
  PT.sec('Isi lembar');
  [[SN.kep, 'Kesimpulan & kriteria kelayakan'], [SN.asu, 'Semua asumsi (isi di sini)'], [SN.hit, 'Variabel teknis, biaya & penerimaan per siklus, tahun stabil, kriteria investasi — dengan cara hitung'], [SN.inv, 'Investasi, umur ekonomis, penyusutan, nilai sisa'],
    ...(X.cyc ? [[SN.jad, 'Kapan tiap siklus mulai & panen']] : []), [SN.ak, 'Arus kas bulanan 60 bulan, diskonto, pinjaman'], [SN.lr, 'Laba rugi tahunan & DSCR'], [SN.pb, 'Pinjaman, angsuran, dana sendiri'], [SN.sen, 'Skenario, nilai pengganti, asumsi paling menentukan'],
    [SN.tek, 'Indikator teknis vs acuan (IP, FCR, HDP, SR, produktivitas) & kebutuhan lahan'], [SN.lok, 'Kecocokan lokasi & serapan pasar'], [SN.izn, 'Perizinan (isi status) & mitigasi risiko'], ...(SKs ? [[SN.sk, 'Skenario tersimpan']] : []), [SN.src, 'Metode & sumber angka']]
    .forEach(([a, b]) => PT.add({v: a, s: 'b'}, {v: b, s: 'w'}));
  PT.add(); PT.add({v: 'Excel, Google Sheets & LibreOffice menghitung ulang otomatis. Bila angka belum berubah, tekan F9 / aktifkan perhitungan otomatis.', s: 'm'});

  const sheets = [PT, KP, AS, PH, IV, ...(JS ? [JS] : []), KS, LR, PS, SE, TK, LK, IZ, ...(SKs ? [SKs] : []), SM];
  const blob = await X_.write(sheets);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'REJEKI-Kelayakan-' + String(W.name || title).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '.xlsx';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  status('Excel diunduh: ' + a.download);
  return blob;
}
const rpTxt = n => (n < 0 ? '−' : '+') + 'Rp ' + R.api.fmtBig(Math.abs(n));
R.rintis.exportXlsx = exportXlsx;
})();

/* REJEKI — Takeover: analisis holistik karakter & potensi lahan dari poligon (gambar di peta, tempel koordinat, unggah GeoJSON/KML).
   Data: atlas 1 km (elevasi, lereng, iklim, tanah, tutupan lahan, sawit, tambang, RWI), WorldPop, NASA POWER, hasil pindai REJEKI.
   Nilai per poligon = rata-rata sel 1 km yang beririsan, dibobot luas irisan (sampel titik merata di dalam poligon). */
(() => {
const R = window.REJEKI; if (!R?.api) return;
const A = R.api, S = R.S, CFG = R.CFG, G = window.REJEKI_GEO;
const {map, $, $$, esc, LS, hav, fmtKm, fmtN, fmtBig, fmtDec, status, activateTab, setSheet, isSheet, climateFetch, svgClimate, oldeman, texture, LAHAN, ATLAS, POP} = A;
const fmtRpB = n => n == null || !isFinite(n) ? '–' : 'Rp ' + fmtBig(n);
const fmtHa = m2 => { const ha = m2 / 1e4; return ha < 1 ? fmtN(m2) + ' m²' : (ha < 100 ? fmtDec(ha, ha < 10 ? 2 : 1) : fmtN(ha)) + ' ha'; };
const pct = v => v == null || isNaN(v) ? '–' : Math.round(v * 100) + '%';
const fr = (x, [a, b, c, d]) => { if (x == null || isNaN(x)) return .5; if (x >= b && x <= c) return 1; if (x < b) return b === a ? (x >= a ? 1 : 0) : Math.max(0, (x - a) / (b - a)); return d === c ? (x <= d ? 1 : 0) : Math.max(0, (d - x) / (d - c)); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- status ---------- */
const T = {polys: null, name: '', id: null, res: null, stale: false, drawing: false, pts: [], edit: false, price: null, notes: '', checks: {}, busy: false};
const tkL = L.layerGroup().addTo(map), drawL = L.layerGroup().addTo(map), editL = L.layerGroup();
const saved = () => LS.get('tko_list', []);
const putSaved = l => LS.set('tko_list', l);

/* ---------- gambar di peta ---------- */
const drawbar = $('#drawbar');
function startDraw(){
  T.drawing = true; T.pts = []; T.edit = false; editL.clearLayers(); map.removeLayer(editL);
  map.doubleClickZoom.disable(); map.getContainer().classList.add('drawing');
  R.drawClick = e => { T.pts.push([e.latlng.lat, e.latlng.lng]); drawPreview(); };
  drawbar.hidden = false; drawPreview(); if (isSheet()) setSheet('peek');
  status('Ketuk titik-titik sudut lahan di peta. Selesai: tombol ✓ atau ketuk titik pertama.');
}
function endDraw(ok){
  map.doubleClickZoom.enable(); map.getContainer().classList.remove('drawing'); R.drawClick = null; drawbar.hidden = true; drawL.clearLayers();
  const pts = T.pts; T.drawing = false; T.pts = [];
  if (ok){ if (pts.length < 3){ status('Minimal 3 titik untuk membentuk poligon.', true); return; }
    setPolys([{outer: pts, holes: []}], T.name || 'Lahan ' + new Date().toLocaleDateString('id-ID')); if (isSheet()) setSheet('half'); }
  render();
}
function drawPreview(){
  drawL.clearLayers(); const p = T.pts;
  if (p.length) L.polyline(p.length > 2 ? [...p, p[0]] : p, {color: '#d9a52b', weight: 3, dashArray: '6 6'}).addTo(drawL);
  if (p.length > 2) L.polygon(p, {stroke: false, fillColor: '#d9a52b', fillOpacity: .15}).addTo(drawL);
  p.forEach((q, i) => L.marker(q, {icon: L.divIcon({className: 'vtxm', html: `<i class="vtx${i === 0 ? ' first' : ''}"></i>`, iconSize: [14, 14]})})
    .on('click', ev => { L.DomEvent.stopPropagation(ev); if (i === 0 && p.length > 2) endDraw(true); }).addTo(drawL));
  const a = p.length > 2 ? G.ringArea(p) : 0;
  $('#dbinfo').textContent = p.length ? `${p.length} titik${a ? ' · ' + fmtHa(a) : ''}` : 'Ketuk sudut lahan';
}
$('#dbundo').addEventListener('click', () => { T.pts.pop(); drawPreview(); });
$('#dbok').addEventListener('click', () => endDraw(true));
$('#dbx').addEventListener('click', () => endDraw(false));
map.on('dblclick', e => { if (T.drawing){ L.DomEvent.stop(e); endDraw(true); } });
document.addEventListener('keydown', e => { if (!T.drawing) return; if (e.key === 'Escape') endDraw(false); else if (e.key === 'Enter') endDraw(true); else if (e.key === 'Backspace' && !/input|textarea/i.test(e.target.tagName)){ e.preventDefault(); T.pts.pop(); drawPreview(); } });

/* ---------- poligon aktif ---------- */
function setPolys(polys, name, opts = {}){
  T.polys = polys; T.name = name || T.name; T.res = null; T.stale = false; T.id = opts.id || null;
  T.price = opts.price ?? null; T.notes = opts.notes || ''; T.checks = opts.checks || {}; T.prep = opts.prep || null;
  drawPolys(true); render();
}
function drawPolys(fit){
  tkL.clearLayers(); if (!T.polys) return;
  const pg = L.polygon(T.polys.map(p => [p.outer, ...(p.holes||[])]), {color: '#b7791f', weight: 3, fillColor: '#d9a52b', fillOpacity: .12, dashArray: T.stale ? '6 5' : null})
    .bindTooltip(esc(T.name || 'Lahan'), {sticky: true}).addTo(tkL);
  const c = G.centroid(T.polys);
  L.marker(c, {icon: L.divIcon({className: '', html: '<i class="tko-c"></i>', iconSize: [12, 12]}), interactive: false}).addTo(tkL);
  if (fit) map.fitBounds(pg.getBounds(), {paddingTopLeft: [24, 70], paddingBottomRight: [70, (isSheet() ? $('#panel').offsetHeight : 0) + 24], maxZoom: 17});
  if (T.edit) drawHandles();
}
function drawHandles(){
  editL.clearLayers(); if (!T.polys) return; if (!map.hasLayer(editL)) editL.addTo(map);
  T.polys.forEach((p, pi) => p.outer.forEach((q, i) => {
    L.marker(q, {draggable: true, icon: L.divIcon({className: '', html: '<i class="vtx"></i>', iconSize: [14, 14]})})
      .on('drag', e => { const ll = e.target.getLatLng(); p.outer[i] = [ll.lat, ll.lng]; T.stale = !!T.res; tkL.clearLayers(); drawPolys(false); })
      .on('dragend', () => render())
      .on('contextmenu', () => { if (p.outer.length > 3){ p.outer.splice(i, 1); T.stale = !!T.res; drawPolys(false); render(); } })
      .addTo(editL);
  }));
}
function toggleEdit(on){ T.edit = on ?? !T.edit; if (T.edit){ drawHandles(); status('Geser titik sudut untuk mengubah batas. Klik kanan / tahan titik untuk menghapusnya.'); } else { editL.clearLayers(); map.removeLayer(editL); } render(); }

/* ---------- analisis ---------- */
const LCK = ['tree', 'shrub', 'grass', 'crop', 'built', 'bare', 'water', 'wetland', 'mangrove'];
const LCL = {tree: 'Hutan & pohon', shrub: 'Semak', grass: 'Rumput', crop: 'Tanaman semusim / sawah', built: 'Bangunan', bare: 'Lahan terbuka', water: 'Air', wetland: 'Lahan basah', mangrove: 'Mangrove'};
const LCC = Object.fromEntries(A.LC_DEF.map(x => [x[0], x[2]]));
const SLOPE_C = [[0, 2, 'Datar (0–2°)', '#1a9850'], [2, 5, 'Landai (2–5°)', '#91cf60'], [5, 9, 'Bergelombang (5–9°)', '#fee08b'], [9, 15, 'Agak curam (9–15°)', '#fc8d59'], [15, 90, 'Curam (>15°)', '#d73027']];

/** Profil terbobot dari sel atlas. w: Float64Array bobot per sel (jumlah = 1). */
function profile(AT, w){
  const V = AT.v, n = AT.n, idx = []; for (let i = 0; i < n; i++) if (w[i] > 0) idx.push(i);
  const mean = b => { let s = 0, t = 0; for (const i of idx){ const v = V[b][i]; if (!isNaN(v)){ s += v * w[i]; t += w[i]; } } return t ? s / t : NaN; };
  const share = f => { let s = 0; for (const i of idx) if (f(i)) s += w[i]; return s; };
  const ext = b => { const a = idx.map(i => V[b][i]).filter(v => !isNaN(v)); return a.length ? [Math.min(...a), Math.max(...a)] : [NaN, NaN]; };
  const cellOf = i => ({elev: V.elev[i], tmean: V.tmean[i], precip: V.precip[i], dry: V.dry[i], ph: V.ph[i], slope: V.slope[i], dwater: V.dwater[i], dcoast: V.dcoast[i],
    soc: V.soc[i], built: V.built[i], grass: V.grass[i], shrub: V.shrub[i], crop: V.crop[i], bare: V.bare[i], clay: V.clay[i], dtown: V.dtown[i], wetland: V.wetland[i]});
  const p = {cells: idx.length, elev: mean('elev'), elevR: ext('elev'), slope: mean('slope'), slopeR: ext('slope'), tmean: mean('tmean'), precip: mean('precip'), dry: mean('dry'), wet: mean('wet'),
    ph: mean('ph'), clay: mean('clay'), sand: mean('sand'), soc: mean('soc'), dwater: mean('dwater'), dcoast: mean('dcoast'), dtown: mean('dtown'), rwi: mean('rwi'),
    lc: Object.fromEntries(LCK.map(k => [k, mean(k)])), opInd: mean('oilpalm_ind'), opSh: mean('oilpalm_sh'), mine: mean('mine'),
    peat: share(i => LAHAN.isPeat({soc: V.soc[i], elev: V.elev[i], slope: V.slope[i]})),
    slopeC: SLOPE_C.map(([a, b]) => share(i => V.slope[i] >= a && V.slope[i] < b)),
    avail: idx.reduce((s, i) => s + LAHAN.availFrac(cellOf(i)) * w[i], 0)};
  const lcSum = LCK.reduce((s, k) => s + (p.lc[k] || 0), 0) || 1; LCK.forEach(k => p.lc[k] = (p.lc[k] || 0) / lcSum);
  p.crops = LAHAN.CROPS.map(c => { const cls = {S1: 0, S2: 0, S3: 0, N: 0}, lim = {};
    for (const i of idx){ const r = LAHAN.suit(c, cellOf(i)); const k = LAHAN.cls(r.s); cls[k] += w[i]; if (r.lim && r.s < .75) lim[r.lim] = (lim[r.lim] || 0) + w[i]; }
    return {id: c.id, l: c.l, tema: c.tema, cls, good: cls.S1 + cls.S2, lim: Object.entries(lim).sort((a, b) => b[1] - a[1])[0]?.[0] || null};
  }).sort((a, b) => (b.good - a.good) || (b.cls.S1 - a.cls.S1));
  return p;
}

async function analyze(){
  if (!T.polys || T.busy) return; T.busy = true; render(); status('Menganalisis lahan…');
  try {
    const polys = T.polys, b = G.bbox(polys), c = G.centroid(polys), m2 = G.area(polys), per = G.perimeter(polys[0].outer);
    if (m2 > 5e9) throw new Error('Poligon terlalu luas (>500.000 ha). Pecah menjadi beberapa bagian.');
    const BUF = 5, dLa = BUF / 111.32, dLo = BUF / (111.32 * Math.cos(c[0] * Math.PI / 180));
    const AT = await ATLAS.cells({s: b.s - dLa, n: b.n + dLa, w: b.w - dLo, e: b.e + dLo}, () => 1);
    if (!AT || !AT.n) throw new Error('Atlas lahan belum mencakup lokasi ini (cakupan: Jawa & Kalimantan).');
    const {lat0, lon0, res} = AT.m, key = new Map(); for (let i = 0; i < AT.n; i++) key.set(AT.row[i] * 1e5 + AT.col[i], i);
    const smp = G.sample(polys, 1200), wIn = new Float64Array(AT.n);
    smp.pts.forEach(([la, lo]) => { const i = key.get(Math.floor((lat0 - la) / res) * 1e5 + Math.floor((lo - lon0) / res)); if (i != null) wIn[i]++; });
    let tin = wIn.reduce((a, b2) => a + b2, 0); if (!tin) throw new Error('Poligon berada di laut atau di luar data atlas.');
    for (let i = 0; i < AT.n; i++) wIn[i] /= tin;
    const wBuf = new Float64Array(AT.n); let tb = 0;
    for (let i = 0; i < AT.n; i++){ if (wIn[i] > 0) continue; const d = G.distTo(AT.lat[i], AT.lng[i], polys); if (d > 0 && d <= BUF * 1000){ wBuf[i] = 1; tb++; } }
    for (let i = 0; i < AT.n; i++) wBuf[i] /= Math.max(1, tb);
    const P = profile(AT, wIn), Q = tb ? profile(AT, wBuf) : null;
    // penduduk
    let pop = null;
    try { const pd = 25 / 111.32, po = 25 / (111.32 * Math.cos(c[0] * Math.PI / 180));
      const ps = await POP.sum({s: c[0] - pd, n: c[0] + pd, w: c[1] - po, e: c[1] + po}, (la, lo) => { const d = hav(c[0], c[1], la, lo); return d <= 5 ? 'a' : d <= 10 ? 'b' : d <= 25 ? 'c' : 0; });
      const g = ps.groups; pop = {r5: g.a || 0, r10: (g.a || 0) + (g.b || 0), r25: (g.a || 0) + (g.b || 0) + (g.c || 0)}; } catch(e){}
    const sd = G.sides(polys);
    T.res = {at: Date.now(), c, m2, per, compact: 4 * Math.PI * m2 / (per * per), sides: sd, step: smp.step_m, P, Q, pop, clim: null, res};
    T.stale = false; scoreIt(); market(); render(); drawPolys(false);
    status('Analisis lahan selesai. Data iklim 30 tahun dimuat…');
    // iklim NASA POWER (jangan ganggu S.clim milik titik pindai)
    const keep = S.clim; climateFetch(c[0], c[1]).then(cl => { S.clim = keep; if (T.res && T.res.c === c){ T.res.clim = cl; render(); status('Analisis lahan lengkap.'); } }).catch(() => { S.clim = keep; status('Tren iklim NASA POWER tidak tersedia saat ini; profil iklim memakai CHELSA.'); });
  } catch(e){ status(e.message || String(e), true); }
  T.busy = false; render();
}

/** Akses pasar dari hasil pindai REJEKI (bila titik pindai cukup dekat dengan lahan). */
function market(){
  const r = T.res; if (!r) return; r.mk = null;
  if (!S.scanned || !S.center) return;
  const c = r.c, R0 = S.searchR || S.radius || 15, dC = hav(c[0], c[1], S.center.lat, S.center.lng);
  if (dC > Math.max(5, R0 * .6)) { r.mk = {far: dC}; return; }
  const d = p => hav(c[0], c[1], p.lat, p.lng), near = (arr, f) => arr.filter(f || (() => true)).map(p => ({p, d: d(p)})).sort((a, b) => a.d - b.d);
  const pas = near(S.markets, m => m.kind === 'pasar'), ind = near(S.markets, m => m.type === 'induk'), buy = near(S.offs, o => A.offRole(o) === 'buy'),
    sup = near(S.offs, o => A.offRole(o) === 'sup'), big = near(S.cons, x => A.CT[x.ct]?.big);
  const cnt = (a, km) => a.filter(x => x.d <= km).length;
  r.mk = {pas, ind, buy, sup, big, n10: {pas: cnt(pas, 10), buy: cnt(buy, 10), big: cnt(big, 10)}, n25: {pas: cnt(pas, 25), buy: cnt(buy, 25), big: cnt(big, 25)}, dC};
  scoreIt();
}

/* ---------- risiko & skor ---------- */
const LVL = ['Rendah', 'Sedang', 'Tinggi'], LVC = ['ok', 'warn', 'bad'];
function risks(P, Q){
  const L = P.lc, flat = P.slopeC[0] + P.slopeC[1], out = [];
  const add = (id, l, lv, ev, act) => out.push({id, l, lv: Math.max(0, Math.min(2, lv)), ev, act});
  { let lv = 0; if (P.elev < 10 && flat > .8) lv++; if ((L.water + L.wetland) > .08 || P.dwater < .5) lv++; if (L.mangrove > .03) lv++; if (P.elev < 25 && flat > .9 && P.dwater < 1.5) lv = Math.max(lv, 1);
    add('banjir', 'Banjir / genangan', lv, `elevasi ±${fmtN(P.elev)} m, ${pct(flat)} datar, air/rawa ${pct(L.water + L.wetland)}, ${fmtDec(P.dwater)} km ke air`, 'Cek InaRISK BNPB & tanya warga tinggi genangan tertinggi 10 tahun terakhir; rencanakan elevasi lantai kandang/kolam & drainase.'); }
  add('gambut', 'Tanah gambut', P.peat > .3 ? 2 : P.peat > .05 ? 1 : 0, `indikasi gambut ${pct(P.peat)} luas (karbon organik topsoil tinggi di dataran rendah datar)`, 'Bor uji ketebalan gambut; gambut ≥3 m wajib fungsi lindung (PP 57/2016). Cek peta KHG KLHK.');
  add('api', 'Kebakaran lahan', (P.peat > .05 && P.dry >= 3) ? 2 : (P.dry >= 4 && (L.shrub + L.grass) > .4) || P.peat > .05 ? 1 : 0, `${fmtDec(P.dry, 1)} bulan kering/tahun, semak+rumput ${pct(L.shrub + L.grass)}`, 'Sekat bakar, embung, dan jangan membuka lahan dengan api (dilarang UU 32/2009).');
  add('erosi', 'Erosi / longsor', P.slopeC[4] > .3 ? 2 : P.slopeC[4] + P.slopeC[3] > .2 ? 1 : 0, `${pct(P.slopeC[4])} lereng >15°, rata-rata ${fmtDec(P.slope)}°`, 'Terasering, tanaman penutup, hindari bangunan di lereng curam.');
  add('asin', 'Intrusi air asin / pasang', P.dcoast < 2 && P.elev < 5 ? 2 : P.dcoast < 5 && P.elev < 10 ? 1 : 0, `${fmtDec(P.dcoast)} km ke pantai, elevasi ±${fmtN(P.elev)} m`, 'Uji salinitas air tanah (DHL) sebelum memilih komoditas/kolam.');
  add('sawit', 'Tumpang tindih kebun sawit', P.opInd > .2 ? 2 : P.opInd > .03 || P.opSh > .3 ? 1 : 0, `sawit industri ${pct(P.opInd)}, sawit rakyat ${pct(P.opSh)} di dalam lahan`, 'Indikasi areal HGU/IUP-B: cek status di BHUMI ATR/BPN & dinas perkebunan; klarifikasi tanam tumbuh.');
  add('tambang', 'Tambang', P.mine > .02 ? 2 : (Q && Q.mine > .05) ? 1 : 0, `tapak tambang ${pct(P.mine)} di lahan${Q ? `, ${pct(Q.mine)} di radius 5 km` : ''}`, 'Cek WIUP di Geoportal ESDM; risiko debu, air keruh, dan tumpang tindih izin.');
  add('hutan', 'Tutupan hutan', L.tree > .5 ? 2 : L.tree > .2 ? 1 : 0, `pohon/hutan ${pct(L.tree)} luas`, 'Cek status kawasan hutan di SIGAP KLHK; pembukaan hutan butuh pelepasan kawasan/izin & bisa terkena aturan bebas deforestasi pembeli.');
  { const padi = P.crops.find(x => x.id === 'padi'); add('sawah', 'Indikasi sawah dilindungi', L.crop > .5 && (padi?.good || 0) > .5 && P.elev < 300 ? 2 : L.crop > .3 ? 1 : 0, `tanaman semusim/sawah ${pct(L.crop)}, kesesuaian padi ${pct(padi?.good)}`, 'Cek peta Lahan Sawah Dilindungi (Perpres 59/2019) & LP2B di RTRW sebelum alih fungsi.'); }
  add('mukim', 'Permukiman padat / konflik sosial', L.built > .3 ? 2 : L.built > .08 ? 1 : 0, `bangunan ${pct(L.built)} luas`, 'Usaha ternak dekat permukiman rawan keluhan bau; sosialisasi & cek RTRW/PKKPR.');
  return out;
}
function scoreIt(){
  const r = T.res; if (!r) return; const P = r.P, L = P.lc;
  r.risks = risks(P, r.Q);
  const lv = id => r.risks.find(x => x.id === id).lv;
  const tex = isNaN(P.clay) ? .7 : P.clay > 55 || P.sand > 75 ? .5 : 1;
  const fis = 100 * (.45 * (P.slopeC[0] + P.slopeC[1] + .5 * P.slopeC[2]) + .25 * fr(P.ph, [4, 5.5, 7, 8.2]) + .15 * (1 - P.peat) + .15 * tex);
  const air = 100 * (.35 * fr(P.precip, [800, 1500, 3000, 4500]) + .3 * fr(P.dry, [-1, 0, 4, 7]) + .35 * fr(P.dwater, [0, 0, 2, 8]));
  const rk = Math.max(0, 100 - r.risks.reduce((s, x) => s + [0, 8, 22][x.lv], 0));
  const sat = (x, k) => 1 - Math.exp(-x / k);
  const mk = r.mk && !r.mk.far ? r.mk : null;
  const akses = 100 * (mk ? .35 * fr(P.dtown, [0, 0, 10, 45]) + .25 * sat(r.pop?.r25 || 0, 150000) + .2 * sat(mk.n25.pas, 4) + .2 * sat(mk.n25.buy + .3 * mk.n25.big, 6)
                          : .6 * fr(P.dtown, [0, 0, 10, 45]) + .4 * sat(r.pop?.r25 || 0, 150000));
  let legal = 100; if (lv('hutan') === 2) legal -= 35; else if (lv('hutan')) legal -= 12; if (lv('sawit') === 2) legal -= 30; else if (lv('sawit')) legal -= 10;
  if (lv('tambang') === 2) legal -= 40; if (lv('gambut') === 2) legal -= 30; else if (lv('gambut')) legal -= 12; if (lv('sawah') === 2) legal -= 20; legal = Math.max(0, legal);
  r.sub = [{k: 'fis', l: 'Fisik lahan', v: Math.round(fis), t: 'lereng, pH, tekstur, gambut'}, {k: 'air', l: 'Air & iklim', v: Math.round(air), t: 'curah hujan, bulan kering, jarak ke air'},
    {k: 'rk', l: 'Risiko lingkungan', v: Math.round(rk), t: 'makin tinggi makin aman'}, {k: 'ak', l: 'Akses & pasar', v: Math.round(akses), t: mk ? 'kota, penduduk, pasar & offtaker' : 'kota & penduduk (pindai untuk pasar)'},
    {k: 'lg', l: 'Status lahan (indikasi)', v: legal, t: 'hutan, HGU sawit, tambang, gambut, sawah'}];
  r.score = Math.round(.25 * fis + .2 * air + .2 * rk + .15 * akses + .2 * legal);
  r.flags = r.risks.filter(x => x.lv === 2).map(x => x.l);
  if (lv('hutan') === 2 || lv('tambang') === 2 || lv('gambut') === 2) r.verdict = 'Risiko tinggi: selesaikan cek status lahan dulu';
  else r.verdict = r.score >= 70 ? 'Layak dilanjutkan ke due diligence' : r.score >= 50 ? 'Bisa, dengan catatan' : 'Kurang menarik untuk diambil alih';
}

/* ---------- valuasi ---------- */
const PREP0 = {tree: 30e6, shrub: 10e6, grass: 5e6, crop: 3e6, bare: 2e6, built: 0, water: 0, wetland: 15e6, mangrove: 0};
function valuation(){
  const r = T.res; if (!r) return null; const ha = r.m2 / 1e4, prep = Object.assign({}, PREP0, T.prep || {});
  const prepHa = LCK.reduce((s, k) => s + (r.P.lc[k] || 0) * (prep[k] || 0), 0);
  const price = +T.price || 0, legal = price * ((+CFG.tkoLegal || 6) / 100);
  return {ha, prep, prepHa, prepTot: prepHa * ha, price, legal, tot: price + legal + prepHa * ha, perHa: price / ha, perM2: price / r.m2};
}

/* ---------- daftar periksa due diligence ---------- */
const DD = [
  ['sert', 'Sertifikat (SHM/HGB/HGU) asli & cek lokasi bidang di BHUMI ATR/BPN', 'https://bhumi.atrbpn.go.id/'],
  ['ukur', 'Ukur ulang batas & pasang patok bersama BPN/tetangga (bandingkan dengan luas poligon ini)', null],
  ['hutan', 'Status kawasan hutan & peta indikatif (PIPPIB) di SIGAP KLHK', 'https://sigap.menlhk.go.id/'],
  ['rtrw', 'Pola ruang RTRW & kesesuaian kegiatan (PKKPR) untuk rencana usaha', 'https://gistaru.atrbpn.go.id/'],
  ['oss', 'Perizinan berusaha berbasis risiko (NIB, PKKPR, persetujuan lingkungan SPPL/UKL-UPL) di OSS', 'https://oss.go.id/'],
  ['bencana', 'Riwayat banjir, longsor, kebakaran di InaRISK BNPB + wawancara warga', 'https://inarisk.bnpb.go.id/'],
  ['tambang', 'Tumpang tindih wilayah izin tambang di Geoportal ESDM', 'https://geoportal.esdm.go.id/'],
  ['gambut', 'Bila ada indikasi gambut: survei ketebalan & cek fungsi lindung KHG', null],
  ['sawah', 'Bila sawah: cek peta Lahan Sawah Dilindungi & LP2B kabupaten', null],
  ['sengketa', 'Tidak ada sengketa / klaim adat / garapan; cek di desa & pengadilan negeri', null],
  ['akses', 'Akses jalan legal (bukan menumpang lahan orang) & daya angkut truk', null],
  ['utilitas', 'Listrik PLN (daya tersedia), sinyal, sumber air (uji debit & kualitas)', null],
  ['tanah', 'Uji tanah laboratorium (pH, C-organik, tekstur, hara) di beberapa titik', null],
  ['pbb', 'PBB lunas 5 tahun & riwayat transaksi/NJOP', null],
];

/* ---------- tampilan ---------- */
const gauge = (v, hi) => { const r = 46, c = Math.PI * r, f = Math.max(0, Math.min(100, v || 0)) / 100, col = hi ? '#c2410c' : v >= 70 ? '#1a7f37' : v >= 50 ? '#a8740c' : '#c2410c';
  return `<svg viewBox="0 0 120 70" class="gauge" role="img" aria-label="Skor ${v}"><path d="M14 62a46 46 0 0 1 92 0" fill="none" stroke="var(--soft)" stroke-width="12" stroke-linecap="round"/><path d="M14 62a46 46 0 0 1 92 0" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * f} ${c}"/><text x="60" y="60" text-anchor="middle" class="gv">${v}</text></svg>`; };
const stack = (parts, h = 16) => `<span class="stk" style="height:${h}px">${parts.filter(p => p.v > .002).map(p => `<i style="width:${p.v * 100}%;background:${p.c}" title="${esc(p.l)}: ${pct(p.v)}"></i>`).join('')}</span>`;
const legend = parts => `<span class="lgi">${parts.filter(p => p.v > .005).map(p => `<i style="background:${p.c}"></i>${esc(p.l)} ${pct(p.v)}`).join(' ')}</span>`;
const SUIT_C = {S1: LAHAN.CLS_C.S1, S2: LAHAN.CLS_C.S2, S3: LAHAN.CLS_C.S3, N: '#e5e5e5'};
const RINTIS_OF = {ayam: 'unggas', kolam: 'ikan', cabai: 'horti', bawang: 'horti', sayur_rendah: 'horti', sayur_tinggi: 'horti', pisang: 'horti'};

function render(){
  const el = $('#tkout'); if (!el) return;
  const list = saved();
  if (!T.polys){
    el.innerHTML = `<h2 class="sec">Analisis takeover lahan</h2>
      <p class="note">Masukkan batas lahan yang ditawarkan. REJEKI menilai karakter fisik, iklim, tanah, risiko, status indikatif, akses pasar, dan komoditas yang cocok — untuk keputusan ambil alih.</p>
      <div class="tko-in">
        <button class="tko-opt" data-tko="draw"><b>✏️ Gambar di peta</b><span>Ketuk sudut-sudut lahan</span></button>
        <button class="tko-opt" data-tko="paste"><b>📋 Tempel koordinat</b><span>GeoJSON, KML, WKT, atau daftar lat,lng</span></button>
        <label class="tko-opt"><b>📁 Unggah file</b><span>.geojson .json .kml .txt .csv</span><input type="file" id="tkfile" accept=".geojson,.json,.kml,.txt,.csv,application/json,application/vnd.google-earth.kml+xml" hidden></label>
      </div>
      <div id="tkpaste" hidden><textarea id="tktext" class="inp" rows="6" placeholder="-2.5350, 112.9500&#10;-2.5350, 112.9600&#10;-2.5450, 112.9600&#10;-2.5450, 112.9500"></textarea><div class="bar"><input id="tkname" class="inp" placeholder="Nama lahan (opsional)" style="flex:1"><button class="btn pri" data-tko="parse">Pakai poligon</button></div>
      <p class="note">Format yang dikenali: GeoJSON (Polygon/MultiPolygon), KML dari Google Earth, WKT, atau satu titik per baris (lat, lng — urutan lng, lat dikenali otomatis; desimal koma & derajat-menit-detik juga bisa).</p></div>
      ${list.length ? `<h3 class="dsec">Lahan tersimpan</h3>${savedHtml(list)}` : ''}`;
    return;
  }
  const r = T.res, geoHtml = `<div class="tko-hd"><div><input id="tkn" class="tko-name" value="${esc(T.name)}" aria-label="Nama lahan"><p class="note">${fmtHa(G.area(T.polys))} · keliling ${fmtKm(G.perimeter(T.polys[0].outer) / 1000)} · ${T.polys.reduce((s, p) => s + p.outer.length, 0)} titik sudut${T.polys.length > 1 ? ` · ${T.polys.length} bidang` : ''}</p></div>
      <div class="bar"><button class="btn sm" data-tko="edit" aria-pressed="${T.edit}">${T.edit ? 'Selesai ubah' : 'Ubah batas'}</button><button class="btn sm" data-tko="save">Simpan</button><button class="btn sm" data-tko="exp">Ekspor</button>${r ? '<button class="btn sm" data-tko="print">Cetak / PDF</button>' : ''}<button class="btn sm" data-tko="clear">Tutup</button></div></div>`;
  if (!r){
    el.innerHTML = geoHtml + `<div class="box"><p>${T.stale ? 'Batas lahan berubah.' : 'Poligon siap dianalisis.'} Analisis memakai atlas 1 km (elevasi, lereng, iklim, tanah, tutupan lahan, sawit, tambang), penduduk WorldPop, iklim NASA POWER, dan hasil pindai pasar di sekitarnya.</p>
      <button class="btn pri" data-tko="run" ${T.busy ? 'disabled' : ''}>${T.busy ? 'Menganalisis…' : 'Analisis lahan'}</button></div>`;
    return;
  }
  const P = r.P, Q = r.Q, L = P.lc, v = valuation(), small = r.m2 < 50 * 1e4;
  const lcParts = src => LCK.map(k => ({l: LCL[k], v: src.lc[k] || 0, c: LCC[k]}));
  const slopeParts = SLOPE_C.map(([a, b, l, c], i) => ({l, v: P.slopeC[i], c}));
  const tiles = [
    ['Elevasi', `${fmtN(P.elev)} m`, `${fmtN(P.elevR[0])}–${fmtN(P.elevR[1])} m`],
    ['Kemiringan', `${fmtDec(P.slope)}°`, `${pct(P.slopeC[0] + P.slopeC[1])} datar–landai`],
    ['Suhu rata-rata', `${fmtDec(P.tmean)}°C`, `CHELSA 1981–2010`],
    ['Curah hujan', `${fmtN(P.precip)} mm`, `${fmtDec(P.dry, 1)} bln kering · Oldeman ${oldeman(P.wet, P.dry)}`],
    ['Tanah', `pH ${fmtDec(P.ph)}`, `${texture(P.clay, P.sand)}${P.peat > .05 ? ' · indikasi gambut' : ''}`],
    ['Sumber air', `${fmtDec(P.dwater)} km`, `ke air permukaan · pantai ${fmtN(P.dcoast)} km`],
    ['Ke kota terdekat', `${fmtN(P.dtown)} km`, `garis lurus ke pusat permukiman`],
    ['Penduduk', r.pop ? fmtBig(r.pop.r10) : '–', r.pop ? `10 km · ${fmtBig(r.pop.r25)} dalam 25 km` : 'WorldPop 2025'],
  ];
  const riskHtml = r.risks.map(x => `<tr><td><b>${esc(x.l)}</b><br><span class="note">${esc(x.ev)}</span></td><td><span class="lv ${LVC[x.lv]}">${LVL[x.lv]}</span></td><td class="note">${esc(x.act)}</td></tr>`).join('');
  const crops = P.crops.slice(0, 14).map(c => `<div class="hb nb"><span class="hl" title="${esc(c.l)}">${esc(c.l.split(' (')[0])}</span><span class="ht">${stack(['S1', 'S2', 'S3', 'N'].map(k => ({l: k, v: c.cls[k], c: SUIT_C[k]})), 14)}</span><b>${pct(c.good)}</b>
      <small>${c.lim && c.good < .9 ? 'pembatas: ' + esc(LAHAN.FL[c.lim] || c.lim) : 'tanpa pembatas utama'}${RINTIS_OF[c.id] && c.good >= .25 ? ` · <button class="lnk" data-tkr="${RINTIS_OF[c.id]}" data-crop="${c.id}">rancang usaha →</button>` : ''}</small></div>`).join('');
  const mk = r.mk;
  const nearRow = (l, a) => `<tr><td>${l}</td><td>${a?.[0] ? esc(a[0].p.name) : '<span class="note">belum terpetakan</span>'}</td><td class="num">${a?.[0] ? fmtKm(a[0].d) : '–'}</td><td class="num">${a ? a.filter(x => x.d <= 10).length : '–'}</td><td class="num">${a ? a.filter(x => x.d <= 25).length : '–'}</td></tr>`;
  const mkHtml = !S.scanned || !mk || mk.far ? `<div class="box"><p>${mk?.far ? `Titik pindai saat ini ${fmtKm(mk.far)} dari lahan.` : 'Belum ada data pasar di sekitar lahan.'} Pindai 25 km dari titik pusat lahan untuk menilai pasar fisik, offtaker, dan pembeli besar.</p><button class="btn pri" data-tko="scan">Pindai pasar sekitar lahan</button></div>`
    : `<div class="scroll"><table class="t"><tr><th>Jenis</th><th>Terdekat</th><th class="num">Jarak</th><th class="num">≤10 km</th><th class="num">≤25 km</th></tr>${nearRow('Pasar fisik', mk.pas)}${nearRow('Pasar induk / grosir besar', mk.ind)}${nearRow('Offtaker (pembeli, toko, agen)', mk.buy)}${nearRow('Pemasok input', mk.sup)}${nearRow('Pembeli akhir besar', mk.big)}</table></div><p class="note">Jarak garis lurus dari titik pusat lahan. Daya beli relatif (RWI): ${isNaN(P.rwi) ? '–' : (P.rwi >= 0 ? '+' : '') + fmtDec(P.rwi, 2)}.</p>`;
  const climHtml = r.clim ? `<div class="climc">${svgClimate(r.clim)}</div><p class="note">NASA POWER ${r.clim.y0}–${r.clim.y1}: hujan ${fmtN(r.clim.pMean)} mm/thn (tren ${r.clim.pTrend >= 0 ? '+' : ''}${fmtN(r.clim.pTrend)} mm/dekade), suhu ${fmtDec(r.clim.tMean)}°C (tren ${r.clim.tTrend >= 0 ? '+' : ''}${fmtDec(r.clim.tTrend, 2)}°C/dekade). Resolusi 0,5°.</p>` : '<p class="note">Memuat tren iklim NASA POWER…</p>';
  const ddHtml = DD.map(([k, l, u]) => `<label class="dd"><input type="checkbox" data-dd="${k}" ${T.checks[k] ? 'checked' : ''}><span>${esc(l)}${u ? ` <a href="${u}" target="_blank" rel="noopener">buka ↗</a>` : ''}</span></label>`).join('');
  const done = DD.filter(([k]) => T.checks[k]).length;
  el.innerHTML = geoHtml + `
    ${T.stale ? '<div class="box warnbox">Batas lahan berubah sejak analisis terakhir. <button class="btn sm pri" data-tko="run">Analisis ulang</button></div>' : ''}
    <div class="dash-hero">${gauge(r.score, /^Risiko tinggi/.test(r.verdict))}<div class="dh"><h2>${esc(r.verdict)}</h2><p class="note">Skor kesiapan takeover 0–100 · ${fmtHa(r.m2)} · pusat ${r.c[0].toFixed(5)}, ${r.c[1].toFixed(5)}</p>
      <div class="subs">${r.sub.map(s => `<div class="ssub"><span class="sl">${esc(s.l)}</span><span class="sb"><i style="width:${s.v}%;background:${s.v >= 70 ? '#1a7f37' : s.v >= 50 ? 'var(--gold)' : 'var(--brick)'}"></i></span><b>${s.v}</b><small>${esc(s.t)}</small></div>`).join('')}</div></div></div>
    ${r.flags.length ? `<div class="flags">${r.flags.map(f => `<span class="flag">⚠ ${esc(f)}</span>`).join('')}</div>` : '<p class="note" style="margin-top:8px">Tidak ada risiko tingkat tinggi terdeteksi dari data spasial. Tetap lakukan pemeriksaan lapangan & dokumen.</p>'}
    <div class="ktiles">${tiles.map(([l, v2, s]) => `<div class="kt"><b>${v2}</b><span>${esc(l)}<br>${esc(s)}</span></div>`).join('')}</div>
    <h3 class="dsec">Tutupan lahan <small>ESA WorldCover · lahan vs radius 5 km sekitarnya</small></h3>
    <div class="bandch"><div class="br"><span class="bl">Lahan</span>${stack(lcParts(P))}<span></span></div>${Q ? `<div class="br"><span class="bl">Sekitar 5 km</span>${stack(lcParts(Q))}<span></span></div>` : ''}${legend(lcParts(P))}</div>
    <p class="note">Lahan siap pakai tanpa membuka hutan (tanaman, rumput, semak, sebagian lahan terbuka): <b>${pct(P.avail)}</b> ≈ ${fmtHa(P.avail * r.m2)}. Sawit industri ${pct(P.opInd)}, sawit rakyat ${pct(P.opSh)}, tambang ${pct(P.mine)}.</p>
    <h3 class="dsec">Kemiringan</h3><div class="bandch">${stack(slopeParts)}${legend(slopeParts)}</div>
    <p class="note">Bentuk lahan: indeks kekompakan ${fmtDec(r.compact, 2)} (1 = lingkaran; <0,3 memanjang — tata letak kandang/kolam lebih sulit). Sisi terpanjang ${fmtKm(r.sides.max / 1000)}.</p>
    <h3 class="dsec">Iklim 30 tahun</h3>${climHtml}
    <h3 class="dsec">Matriks risiko</h3><div class="scroll"><table class="t risk"><tr><th>Risiko & bukti data</th><th>Tingkat</th><th>Tindak lanjut</th></tr>${riskHtml}</table></div>
    <h3 class="dsec">Kesesuaian komoditas di lahan <small>porsi luas S1–S3 · <span class="lgi"><i style="background:${SUIT_C.S1}"></i>S1 <i style="background:${SUIT_C.S2}"></i>S2 <i style="background:${SUIT_C.S3}"></i>S3 <i style="background:${SUIT_C.N}"></i>N</span></small></h3>
    <div class="hbars">${crops}</div>
    <h3 class="dsec">Akses pasar & offtaker</h3>${mkHtml}
    <h3 class="dsec">Biaya perolehan</h3>
    <div class="fgrid"><label>Harga penawaran (Rp total)<input class="inp" type="number" min="0" step="1000000" data-tkv="price" value="${T.price ?? ''}" placeholder="mis. 1500000000"></label>
      <label>Biaya balik nama & pajak (%)<input class="inp" type="number" min="0" max="20" step=".5" data-tkv="legal" value="${CFG.tkoLegal ?? 6}"></label></div>
    <div class="scroll"><table class="t"><tr><th>Komponen</th><th class="num">Nilai</th></tr>
      <tr><td>Harga lahan${v.price ? ` <span class="note">(${fmtRpB(v.perHa)}/ha · Rp ${fmtN(v.perM2)}/m²)</span>` : ''}</td><td class="num">${v.price ? fmtRpB(v.price) : '–'}</td></tr>
      <tr><td>BPHTB, PPAT & balik nama (${CFG.tkoLegal ?? 6}%)</td><td class="num">${v.price ? fmtRpB(v.legal) : '–'}</td></tr>
      <tr><td>Penyiapan lahan (bobot tutupan) <span class="note">${fmtRpB(v.prepHa)}/ha</span></td><td class="num">${fmtRpB(v.prepTot)}</td></tr>
      <tr><th>Total biaya perolehan</th><th class="num">${fmtRpB(v.tot)}</th></tr></table></div>
    <details class="fold"><summary>Asumsi biaya penyiapan per ha</summary><div class="fgrid">${LCK.filter(k => k !== 'built' && k !== 'water' && k !== 'mangrove').map(k => `<label>${esc(LCL[k])}<input class="inp" type="number" min="0" step="500000" data-tkp="${k}" value="${v.prep[k]}"></label>`).join('')}</div><p class="note">Pembersihan, perataan ringan, dan pembuatan jalan kebun. Angka indikatif — ganti dengan penawaran kontraktor setempat.</p></details>
    <h3 class="dsec">Daftar periksa due diligence <small>${done}/${DD.length} selesai</small></h3><div class="ddl">${ddHtml}</div>
    <label class="fl" for="tknotes">Catatan lapangan</label><textarea id="tknotes" class="inp" rows="3" placeholder="Hasil kunjungan, info pemilik, harga pembanding…">${esc(T.notes)}</textarea>
    <div class="box" style="margin-top:14px"><b>Lanjut ke rencana usaha</b><p class="note">Gunakan karakter lahan ini di worksheet Rintis (lahan, iklim, air, dan risiko otomatis terbawa).</p>
      <div class="bar"><button class="btn" data-tkr="unggas">🐔 Unggas</button><button class="btn" data-tkr="ikan">🐟 Ikan air tawar</button><button class="btn" data-tkr="horti">🥬 Hortikultura</button></div></div>
    <details class="fold"><summary>Metode & keterbatasan</summary><p class="note">Nilai lahan = rata-rata sel atlas 1 km yang beririsan dengan poligon, dibobot luas irisan (${fmtN(r.P.cells)} sel, sampel tiap ±${fmtN(r.step)} m). ${small ? '<b>Lahan < 50 ha lebih kecil dari satu sel atlas:</b> angka menggambarkan kawasan sekitarnya, bukan petak ini secara tepat. ' : ''}Indikasi gambut dari karbon organik SoilGrids; sawit dari Descals et al.; tambang dari Maus et al.; tutupan lahan ESA WorldCover 2021. Status hukum (kawasan hutan, HGU, LSD, IUP) <b>tidak</b> dapat dipastikan dari citra — wajib dicek di sumber resmi pada daftar periksa. Skor adalah alat penyaring awal, bukan penilaian (appraisal) atau opini hukum.</p></details>`;
}
function savedHtml(list){
  return `<div class="scroll"><table class="t"><tr><th>Lahan</th><th class="num">Luas</th><th class="num">Skor</th><th></th></tr>${list.map(x => `<tr><td><button class="lnk" data-tkopen="${x.id}">${esc(x.name)}</button><br><span class="note">${new Date(x.t).toLocaleDateString('id-ID')}</span></td><td class="num">${fmtHa(G.area(x.polys))}</td><td class="num">${x.score ?? '–'}</td><td><button class="lnk" data-tkdel="${x.id}" aria-label="Hapus ${esc(x.name)}">hapus</button></td></tr>`).join('')}</table></div>`;
}

/* ---------- aksi ---------- */
function persist(){
  const l = saved(); const rec = {id: T.id || uid(), name: T.name || 'Lahan', polys: T.polys, price: T.price, notes: T.notes, checks: T.checks, prep: T.prep, score: T.res?.score ?? null, t: Date.now()};
  T.id = rec.id; const i = l.findIndex(x => x.id === rec.id); if (i >= 0) l[i] = rec; else l.unshift(rec); putSaved(l.slice(0, 40));
}
function exportMenu(){
  const nm = (T.name || 'lahan').replace(/[^\w\- ]+/g, '').trim() || 'lahan';
  const gj = JSON.stringify({type: 'FeatureCollection', features: [G.toGeoJSON(T.polys, {name: T.name, luas_ha: +(G.area(T.polys) / 1e4).toFixed(4), skor_takeover: T.res?.score ?? null})]}, null, 1);
  dl(nm + '.geojson', gj, 'application/geo+json');
  dl(nm + '.kml', G.toKML(T.polys, T.name), 'application/vnd.google-earth.kml+xml');
  status('GeoJSON & KML diunduh — bisa dibuka di Google Earth / QGIS.');
}
function dl(name, text, type){ const b = new Blob([text], {type}); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function printReport(){
  const w = window.open('', '_blank'); if (!w){ status('Izinkan pop-up untuk mencetak.', true); return; }
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Takeover — ${esc(T.name)}</title><link rel="stylesheet" href="${new URL('css/rejeki.css', location.href)}"><style>body{overflow:auto;padding:24px;max-width:900px;margin:auto}.bar,button,[data-tko],[data-tkr]{display:none!important}details{display:block}details>*{display:block}input,textarea{border:0;padding:0}</style></head><body><p class="note">REJEKI · Analisis takeover · ${new Date().toLocaleString('id-ID')}</p>${$('#tkout').innerHTML}</body></html>`);
  w.document.close(); w.onload = () => { w.document.querySelectorAll('details').forEach(d => d.open = true); w.print(); };
}
async function readFile(f){
  try { const txt = await f.text(); const polys = G.parse(txt); setPolys(polys, f.name.replace(/\.[^.]+$/, '')); status(`${f.name}: ${polys.length} bidang, ${fmtHa(G.area(polys))}.`); }
  catch(e){ status('File tidak terbaca: ' + e.message, true); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tko],[data-tkr],[data-tkopen],[data-tkdel]'); if (!t || !$('#p-tko')?.contains(t) && !t.closest('#tkout')) return;
  const d = t.dataset;
  if ('tkopen' in d){ const x = saved().find(y => y.id === d.tkopen); if (x){ setPolys(x.polys, x.name, x); analyze(); } return; }
  if ('tkdel' in d){ putSaved(saved().filter(y => y.id !== d.tkdel)); render(); return; }
  if ('tkr' in d){ persist(); R.rintis?.open(d.tkr, {crop: d.crop, fromTko: true}); return; }
  switch (d.tko){
    case 'draw': T.name = ''; startDraw(); break;
    case 'paste': $('#tkpaste').hidden = !$('#tkpaste').hidden; $('#tktext')?.focus(); break;
    case 'parse': try { const polys = G.parse($('#tktext').value); setPolys(polys, $('#tkname').value.trim() || 'Lahan tempel'); } catch(err){ status(err.message, true); } break;
    case 'run': analyze(); break;
    case 'edit': toggleEdit(); break;
    case 'save': persist(); status('Lahan disimpan di perangkat ini.'); render(); break;
    case 'exp': exportMenu(); break;
    case 'print': printReport(); break;
    case 'clear': if (T.edit) toggleEdit(false); T.polys = null; T.res = null; T.id = null; tkL.clearLayers(); render(); break;
    case 'scan': { const c = T.res.c; S.radius = Math.max(S.radius || 15, 25); $$('#radseg button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.r === S.radius)); R.setCenter(c[0], c[1], T.name || 'Lahan takeover', true); setTimeout(() => drawPolys(true), 600); break; }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'tkfile' && t.files[0]) readFile(t.files[0]);
  else if (t.id === 'tkn'){ T.name = t.value.trim(); drawPolys(false); }
  else if (t.dataset.dd){ T.checks[t.dataset.dd] = t.checked; if (T.id) persist(); render(); }
  else if (t.dataset.tkv === 'price'){ T.price = t.value === '' ? null : +t.value; render(); }
  else if (t.dataset.tkv === 'legal'){ CFG.tkoLegal = +t.value; A.saveCfg(); render(); }
  else if (t.dataset.tkp){ T.prep = Object.assign({}, T.prep || {}, {[t.dataset.tkp]: +t.value}); render(); }
  else if (t.id === 'tknotes'){ T.notes = t.value; if (T.id) persist(); }
});
// seret-lepas file ke panel takeover
$('#p-tko')?.addEventListener('dragover', e => e.preventDefault());
$('#p-tko')?.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) readFile(f); });

R.hooks.push(ev => { if (ev === 'scan' && T.res){ market(); render(); } });
// sembunyikan pegangan ubah saat tab lain aktif
new MutationObserver(() => { const on = !$('#p-tko').hidden; if (!on && T.edit) toggleEdit(false); }).observe($('#p-tko'), {attributes: true, attributeFilter: ['hidden']});

/** API untuk modul Rintis. */
R.tko = {
  get: () => T.res && !T.stale ? {name: T.name, m2: T.res.m2, ha: T.res.m2 / 1e4, P: T.res.P, risks: T.res.risks, score: T.res.score, c: T.res.c, pop: T.res.pop, mk: T.res.mk, clim: T.res.clim, avail: T.res.P.avail} : null,
  render, profile, risks,
};
render();
})();

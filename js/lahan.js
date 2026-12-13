/* REJEKI — kesesuaian lahan & iklim untuk komoditas + konstanta demografi pekerja.
   Metode: pendekatan faktor pembatas FAO (Framework for Land Evaluation 1976) — tiap faktor diberi nilai 0–1
   (1 = di rentang optimum, turun linear sampai 0 di batas absolut), kesesuaian sel = nilai faktor terendah.
   Kelas: S1 ≥0,75 sangat sesuai · S2 0,5–0,75 sesuai · S3 0,25–0,5 marginal · N <0,25 tidak sesuai.
   Rentang syarat tumbuh bersifat indikatif, diringkas dari FAO ECOCROP dan Petunjuk Teknis Evaluasi Lahan
   untuk Komoditas Pertanian (BBSDLP Kementan, 2011). Validasi dengan uji tanah & pengalaman petani setempat. */
(() => {
/* r = [absMin, optMin, optMax, absMax]; faktor: elev (m), t (°C), rain (mm/thn), dry (bulan <100 mm), ph, slope (°),
   dwater (km ke air tawar), dcoast (km ke laut), peat (true = toleran gambut), built (maks % terbangun), forage (min % rumput+semak+tanaman) */
const CROPS = [
  {id:'padi', l:'Padi sawah', tema:'beras', elev:[0,0,700,1500], t:[18,24,30,35], rain:[1000,1500,3000,5000], dry:[0,0,4,7], ph:[4,5.5,7,8.2], slope:[0,0,3,8], dwater:[0,0,3,10], clayMin:15, peat:false},
  {id:'jagung', l:'Jagung', tema:'beras', elev:[0,0,1000,2000], t:[16,22,30,35], rain:[500,900,2500,4000], dry:[-3,0,6,8], ph:[4.5,5.8,7.5,8.5], slope:[0,0,8,15], peat:false},
  {id:'singkong', l:'Singkong', elev:[0,0,800,1500], t:[18,22,30,35], rain:[600,1000,2500,5000], dry:[0,0,6,8], ph:[4.5,5,7,8], slope:[0,0,15,30], peat:false},
  {id:'cabai', l:'Cabai', tema:'sayur', elev:[0,0,1200,2000], t:[16,21,28,32], rain:[600,1000,2500,4000], dry:[-2,2,6,8], ph:[5,5.5,7,8], slope:[0,0,15,25], dwater:[0,0,3,10], peat:false},
  {id:'bawang', l:'Bawang merah', tema:'sayur', elev:[0,0,800,1200], t:[22,25,32,35], rain:[500,800,2000,3000], dry:[-1,3,7,9], ph:[4.5,5.6,7,8], slope:[0,0,8,15], dwater:[0,0,3,10], peat:false},
  {id:'sayur_tinggi', l:'Sayur dataran tinggi (kentang, kubis, wortel)', tema:'sayur', elev:[700,1000,2000,2500], t:[10,15,22,26], rain:[1000,1500,3000,4000], dry:[0,0,3,5], ph:[4.5,5,6.5,7.5], slope:[0,0,15,30], peat:false},
  {id:'sayur_rendah', l:'Sayur daun dataran rendah (kangkung, bayam, sawi)', tema:'sayur', elev:[0,0,800,1200], t:[20,22,32,35], rain:[800,1000,3000,4500], dry:[0,0,4,6], ph:[4,5.5,7,8], slope:[0,0,8,15], dwater:[0,0,2,6], peat:true},
  {id:'kopi_robusta', l:'Kopi robusta', tema:'kopi', elev:[100,300,900,1200], t:[19,22,28,32], rain:[1000,1500,3000,4000], dry:[-2,2,3,5], ph:[4.5,5,6.5,7.5], slope:[0,0,25,45], peat:false},
  {id:'kopi_arabika', l:'Kopi arabika', tema:'kopi', elev:[800,1000,1800,2200], t:[13,16,22,26], rain:[1000,1500,2500,3500], dry:[-2,2,4,6], ph:[4.5,5,6.5,7.5], slope:[0,0,25,45], peat:false},
  {id:'kakao', l:'Kakao', elev:[0,0,600,1000], t:[20,25,28,32], rain:[1100,1500,2500,4000], dry:[0,0,3,5], ph:[4.5,6,7,8], slope:[0,0,15,40], peat:false},
  {id:'sawit', l:'Kelapa sawit', elev:[0,0,400,700], t:[20,25,29,33], rain:[1250,2000,3000,5000], dry:[0,0,1,4], ph:[4,5,6.5,7.5], slope:[0,0,15,30], peat:true},
  {id:'karet', l:'Karet', elev:[0,0,400,700], t:[22,26,30,34], rain:[1500,2000,3000,4500], dry:[0,0,1,3], ph:[4,4.5,6.5,7.5], slope:[0,0,15,45], peat:true},
  {id:'kelapa', l:'Kelapa', elev:[0,0,400,700], t:[20,25,29,33], rain:[1000,1500,2500,4000], dry:[0,0,2,5], ph:[4.5,5.2,7.5,8.5], slope:[0,0,8,25], peat:false},
  {id:'durian', l:'Durian', tema:'buah', elev:[0,0,600,1000], t:[20,24,30,33], rain:[1000,1500,3000,4000], dry:[-1,1,3,5], ph:[4.5,5,6.5,7.5], slope:[0,0,15,30], peat:false},
  {id:'pisang', l:'Pisang', tema:'buah', elev:[0,0,1000,1500], t:[18,25,30,35], rain:[1000,1500,2500,4000], dry:[0,0,3,5], ph:[4.5,5.5,7.5,8], slope:[0,0,15,30], peat:false},
  {id:'jeruk', l:'Jeruk siam', tema:'buah', elev:[0,0,700,1200], t:[18,22,30,34], rain:[800,1000,2500,4000], dry:[-2,2,5,7], ph:[4.5,5.5,7,8], slope:[0,0,15,30], peat:false},
  {id:'nanas', l:'Nanas', tema:'buah', elev:[0,0,700,1200], t:[20,23,32,35], rain:[600,1000,3000,4500], dry:[0,0,5,7], ph:[3.5,4.5,6.5,7.5], slope:[0,0,15,30], peat:true},
  {id:'alpukat', l:'Alpukat', tema:'buah', elev:[0,200,1000,1500], t:[15,20,28,32], rain:[800,1000,2500,4000], dry:[-1,1,4,6], ph:[4.5,5.5,7,8], slope:[0,0,15,30], peat:false},
  {id:'lada', l:'Lada', elev:[0,0,500,1000], t:[20,23,32,34], rain:[1500,2000,3000,4000], dry:[0,0,2,4], ph:[4.5,5,6.5,7.5], slope:[0,0,15,30], peat:false},
  {id:'kolam', l:'Kolam ikan air tawar (lele, nila, patin)', tema:'ikan', elev:[0,0,800,1500], t:[20,25,31,34], rain:[1000,1500,4000,6000], ph:[4,5.5,8,9], slope:[0,0,5,15], dwater:[0,0,2,6], clayMin:10, peat:false},
  {id:'tambak', l:'Tambak udang / bandeng', tema:'ikan', elev:[0,0,3,10], slope:[0,0,2,5], dcoast:[0,0,3,10], peat:false},
  {id:'ayam', l:'Kandang ayam (pedaging / petelur)', tema:'petelur', tema2:'broiler', elev:[0,0,1200,2000], t:[15,18,27,32], slope:[0,0,15,30], built:[0,0,30,70], dtown:[0,0,15,40], peat:true},
  {id:'sapi', l:'Sapi & kambing potong', tema:'sapi', elev:[0,0,1200,2000], t:[15,20,30,34], rain:[600,1000,3000,4500], slope:[0,0,15,30], built:[0,0,20,50], forage:[0,30,100,100], peat:false},
];
const CR = Object.fromEntries(CROPS.map(c => [c.id, c]));
const FL = {elev:'elevasi', t:'suhu', rain:'curah hujan', dry:'bulan kering', ph:'pH tanah', slope:'kemiringan', dwater:'jarak ke sumber air',
  dcoast:'jarak ke pantai', peat:'tanah gambut', built:'kepadatan bangunan', forage:'ketersediaan pakan hijauan', dtown:'jarak ke pasar/kota', clay:'kandungan liat', salt:'risiko air asin'};

/* nilai faktor 0–1 dari rentang [absMin, optMin, optMax, absMax] */
function fr(x, r){
  if (x == null || isNaN(x)) return 1;
  const [a,b,c,d] = r;
  if (x >= b && x <= c) return 1;
  if (x < b) return b === a ? (x >= a ? 1 : 0) : Math.max(0, (x - a) / (b - a));
  return d === c ? (x <= d ? 1 : 0) : Math.max(0, (d - x) / (d - c));
}
/** Kesesuaian satu sel. c = {elev, tmean, precip, dry, ph, slope, dwater, dcoast, soc, built, grass, shrub, crop, clay, dtown, wetland} */
function suit(crop, c){
  const f = {};
  if (crop.elev) f.elev = fr(c.elev, crop.elev);
  if (crop.t) f.t = fr(c.tmean, crop.t);
  if (crop.rain) f.rain = fr(c.precip, crop.rain);
  if (crop.dry) f.dry = fr(c.dry, crop.dry);
  if (crop.ph) f.ph = fr(c.ph, crop.ph);
  if (crop.slope) f.slope = fr(c.slope, crop.slope);
  if (crop.dwater) f.dwater = fr(c.dwater, crop.dwater);
  if (crop.dcoast) f.dcoast = fr(c.dcoast, crop.dcoast);
  if (crop.built) f.built = fr((c.built||0) * 100, crop.built);
  if (crop.dtown) f.dtown = fr(c.dtown, crop.dtown);
  if (crop.forage) f.forage = fr(((c.grass||0) + (c.shrub||0) + (c.crop||0)) * 100, crop.forage);
  if (crop.clayMin && c.clay != null && !isNaN(c.clay)) f.clay = c.clay >= crop.clayMin ? 1 : Math.max(.3, c.clay / crop.clayMin);
  const peat = isPeat(c);
  if (peat) f.peat = crop.peat ? .6 : .2;
  if (crop.id !== 'tambak' && crop.id !== 'sawit' && crop.id !== 'kelapa' && c.dcoast != null && c.dcoast <= 1 && c.elev <= 2) f.salt = .4;
  let s = 1, lim = null;
  for (const k in f) if (f[k] < s) { s = f[k]; lim = k; }
  return {s, lim, f};
}
/* indikasi gambut: karbon organik topsoil SoilGrids ≥200 g/kg di dataran rendah datar (SoilGrids cenderung melebih-lebihkan SOC tropis) */
const isPeat = c => c.soc >= 2000 && (isNaN(c.elev) || c.elev <= 60) && !(c.slope > 3);
const cls = s => s >= .75 ? 'S1' : s >= .5 ? 'S2' : s >= .25 ? 'S3' : 'N';
const CLS_L = {S1:'sangat sesuai', S2:'sesuai', S3:'marginal', N:'tidak sesuai'};
const CLS_C = {S1:'#006837', S2:'#31a354', S3:'#addd8e', N:'#bdbdbd'}; // ordinal YlGn (ColorBrewer) + abu untuk N

/* tutupan lahan yang dianggap "tersedia" untuk usaha baru (tanpa membuka hutan): tanaman/sawah, rumput, semak, sebagian lahan terbuka */
const availFrac = c => Math.min(1, (c.crop||0) + (c.grass||0) + (c.shrub||0) + .3 * (c.bare||0));

/* Pekerja perusahaan (Kalimantan & sentra kebun/tambang) */
const WORK = {
  sawit_per_ha: .10,     // pekerja per ha kebun sawit industri (rasio pekerja 0,10 — kajian manajemen tenaga kerja kebun PT Supra Matra Abadi, IPB 2021)
  pks_per_mill: 158,     // pekerja per pabrik kelapa sawit kapasitas 30 t TBS/jam (Siregar 2005, dikutip dalam kajian beban kerja PKS)
  tambang_per_ha: 310181 / 802015, // TK pertambangan (ESDM, 2023: 308.107 TKI + 2.074 TKA) ÷ luas tapak tambang Indonesia 8.020 km² (Maus et al. 2022)
};
const WORK_SRC = [
  {l:'IPB — Manajemen tenaga kerja kebun sawit Aek Nabara (rasio pekerja 0,10/ha)', u:'https://repository.ipb.ac.id/jspui/handle/123456789/108219'},
  {l:'Kementerian ESDM — Sektor pertambangan serap 308 ribu tenaga kerja (2023)', u:'https://www.esdm.go.id/id/media-center/arsip-berita/sektor-pertambangan-serap-300-ribu-tenaga-kerja-di-2023'},
  {l:'Maus et al. 2022 — Global-scale mining polygons v2 (PANGAEA)', u:'https://doi.pangaea.de/10.1594/PANGAEA.942325'},
  {l:'Descals et al. 2024 — Global oil palm extent & planting year (Zenodo)', u:'https://doi.org/10.5281/zenodo.13379129'},
];

/* POI demografi: kampus, kos, perumahan, lokasi perusahaan (kebun/tambang/industri). Diklasifikasikan dari nama + kategori. */
const DEMO = [
  {id:'kampus', l:'Kampus / perguruan tinggi', re:/universitas|\buniv\b|institut|politeknik|\bpoltek|sekolah tinggi|\bstie\b|\bstikes\b|\bstmik\b|\bstkip\b|\bstai\b|\biain\b|\buin\b|akademi|university|college|kampus/i, cat:/college_university|university|amenity:(university|college)/},
  {id:'kos', l:'Kos, asrama & rusunawa', re:/\bkost?\b|kos-?kosan|kost-?an|asrama|rusunawa|rusunami|boarding house|guest ?house mahasiswa|kontrakan|kamar sewa/i, cat:/dormitory|student_housing/},
  {id:'perumahan', l:'Perumahan & kompleks', re:/perumahan|\bperum\b|griya|residence|regency|\bcluster\b|townhouse|town house|kompleks|komplek|\bbtn\b|green ?ville|permata .*(indah|asri)|villa .*(indah|asri)/i, cat:/housing_complex|residential|landuse:residential/},
  {id:'kebun', l:'Kantor kebun / estate / mess karyawan', re:/afdeling|\bafd\b|emplas[e]?men|kantor kebun|kebun (sawit|karet|inti|plasma)|mess karyawan|perumahan karyawan|plantation|perkebunan (sawit|karet|kelapa|nusantara)|palm oil|\bptpn\b|\b(sawit|palm|agro) estate\b|\bestate\b.*(sawit|palm|plantation|agro)|\bpt\.? [^,]*(sawit|plantation|perkebunan|palm)/i, cat:/plantation/},
  {id:'tambang', l:'Lokasi tambang / site / base camp', re:/tambang|mining|\bcoal\b|batu ?bara|nikel|bauksit|alumina|smelter|hauling|stockpile|\bjetty\b.*(coal|batu|tambang)|base ?camp [^,]*(tambang|mining|coal|pt)|\bsite (office|tambang|mining)|\bpt\.? [^,]*(coal|mining|resources|tambang|minerals?)\b/i, cat:/b2b_mining|mining|landuse:quarry/},
  {id:'industri', l:'Kawasan industri / pabrik besar', re:/kawasan industri|industrial (estate|park)|\bkik\b|\bkek\b|pabrik|factory|\bmill\b|refinery|\bpks\b|pabrik kelapa sawit/i, cat:/industrial_estate|landuse:industrial/},
];
const FOOD_EX = /pizza|caf[eé]|\bkopi\b|coffee|resto|warung|bakso|kedai|\bmie\b|burger|steak|bar\b|salon|laundry|cell|hotel|travel|toko\b/i;
const KAMPUS_PART = /fakultas|jurusan|program studi|\bprodi\b|laborator|\blab\b|gedung|perpustakaan|parkir|kantin|masjid|musholl?a|auditorium|rektorat|asrama|\bpos\b|gerbang/i;
function classifyDemo(name, hints){
  const n = String(name||''); if (!n) return null;
  if (DEMO[0].re.test(n) && KAMPUS_PART.test(n) && !/asrama/i.test(n)) return null;
  if (FOOD_EX.test(n)) return null;
  if (/^(sdn?|smpn?|sman?|smkn?|mi|mts|ma|man|tk|paud)\b/i.test(n.trim())) return null;
  for (const d of DEMO) if (d.re.test(n)) return d;
  for (const h of hints||[]) for (const d of DEMO) if (d.cat && h && d.cat.test(h)) return d;
  return null;
}

window.REJEKI_LAHAN = {isPeat, CROPS, CR, FL, suit, cls, CLS_L, CLS_C, availFrac, WORK, WORK_SRC, DEMO, classifyDemo};
})();

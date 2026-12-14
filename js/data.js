/* REJEKI — modul data (komoditas, jenis tempat, wilayah, konsumsi) */
window.PPDATA = (() => {
const COMM = [
  {id:'ikan',   l:'Ikan & hasil laut', re:/\bikan|perikanan|seafood|fish|udang|kepiting|cumi|kerang|\btpi\b|pelelangan|patin|nila|lele|bandeng|jelawat|haruan|toman|baung|teri|asin|frozen ?fish/i},
  {id:'sayur',  l:'Sayuran',           re:/sayur|vegetable|greengrocer|kangkung|bayam|kubis|\bkol\b|wortel|kentang|tomat|hidropon|terong|buncis|kacang panjang|selada/i},
  {id:'buah',   l:'Buah',              re:/buah|fruit|durian|pisang|jeruk|mangga|semangka|rambutan|salak|apel|nanas|cempedak|langsat|naga|melon|alpukat/i},
  {id:'beras',  l:'Beras & palawija',  re:/beras|padi|gabah|\brice\b|penggilingan|jagung|kedelai|kacang tanah|kacang hijau|tepung/i},
  {id:'daging', l:'Daging & ternak',   re:/daging|\bsapi\b|kambing|kerbau|butcher|potong hewan|\brph\b|jagal|domba|ternak|pasar hewan|meat|frozen ?food/i},
  {id:'unggas', l:'Unggas & telur',    re:/ayam|unggas|telur|bebek|itik|poultry|\begg|puyuh/i},
  {id:'bumbu',  l:'Bumbu & rempah',    re:/bawang|cabai|cabe|rempah|bumbu|\blada\b|merica|kunyit|jahe|lengkuas|kemiri|\bpala\b|cengkeh/i},
  {id:'sembako',l:'Sembako & grosir',  re:/sembako|minyak goreng|\bgula\b|terigu|grosir|wholesale|kelontong|swalayan|supermarket|hypermart|minimarket|curah|distributor/i},
  {id:'sawit',  l:'Sawit & turunan',   re:/sawit|palm|\bcpo\b|\btbs\b|brondol|kernel|\bpks\b/i},
  {id:'karet',  l:'Karet',             re:/karet|rubber|lateks|latex|bokar|crumb/i},
  {id:'kelapa', l:'Kelapa & olahan',   re:/kelapa|kopra|coconut|santan|\bvco\b|parut/i},
  {id:'singkong',l:'Singkong & umbi',  re:/singkong|\bubi\b|cassava|tapioka|tapioca|mocaf|talas/i},
  {id:'kopi',   l:'Kopi, kakao, teh, tembakau', re:/kopi|coffee|kakao|cocoa|cokelat|coklat|\bteh\b|tembakau|tobacco/i},
  {id:'hutan',  l:'Kayu, rotan & hasil hutan', re:/rotan|madu|kelulut|gaharu|\bulin\b|bambu|purun|anyaman|kerajinan|handicraft|sawmill|\bkayu\b|timber|plywood/i},
  {id:'olahan', l:'Olahan & kuliner UMKM', re:/\bkue\b|roti|keripik|kerupuk|amplang|oleh|jajan|kuliner|umkm|bakery|snack|makanan|pasar malam|night market|takjil|\btahu\b|tempe|bakso/i},
  {id:'saprotan',l:'Saprotan (pupuk, benih, pakan)', re:/pupuk|saprotan|pestisida|benih|bibit|pakan|\bnasa\b|agro ?shop|toko tani/i},
  {id:'bangunan',l:'Bahan bangunan',   re:/bahan bangunan|material|besi|semen|hardware|panglong/i},
];
const CM = Object.fromEntries(COMM.map(c=>[c.id,c]));

const TYPE_DEF = {
  induk:{l:'Pasar induk', d:['sayur','buah','bumbu','beras'], w:1.4},
  ikan:{l:'Pasar ikan / TPI', d:['ikan'], w:1.1},
  hewan:{l:'Pasar hewan / daging', d:['daging','unggas'], w:1},
  sayur:{l:'Pasar / grosir sayur', d:['sayur','bumbu'], w:1.1},
  buah:{l:'Pasar buah', d:['buah'], w:1},
  grosir:{l:'Grosir / agen', d:['sembako'], w:1.2},
  modern:{l:'Ritel modern', d:['sembako','olahan'], w:.6},
  malam:{l:'Pasar malam / kuliner', d:['olahan'], w:.6},
  tradisional:{l:'Pasar tradisional', d:['sayur','bumbu','ikan','unggas','beras','sembako'], w:1},
  kios:{l:'Kios / pedagang', d:[], w:.4},
};

const OFF_TYPES = [
  {id:'pks',l:'Pabrik kelapa sawit',re:/\bpks\b|kelapa sawit|palm oil|\bcpo\b|sawit|refinery|kernel/i, c:['sawit']},
  {id:'karet',l:'Pabrik / pengolah karet',re:/karet|rubber|crumb/i, c:['karet']},
  {id:'padi',l:'Penggilingan padi / Bulog',re:/penggilingan|rice ?mill|\brmu\b|huller|bulog|gabah/i, c:['beras']},
  {id:'tapioka',l:'Pabrik tapioka / singkong',re:/tapioka|tapioca|singkong|cassava|mocaf/i, c:['singkong']},
  {id:'ikan',l:'TPI / cold storage / perikanan',re:/cold storage|pelelangan|\btpi\b|\bfish\b|fishery|\bikan\b|perikanan|seafood|\bppi\b|\bpps\b|\bppn\b/i, c:['ikan']},
  {id:'kelapa',l:'Pengolah kelapa / kopra',re:/kopra|kelapa|coconut|\bvco\b/i, c:['kelapa']},
  {id:'kayu',l:'Sawmill / pengolah kayu',re:/sawmill|\bkayu\b|wood|timber|plywood|veneer|moulding|panglong/i, c:['hutan']},
  {id:'rph',l:'Rumah potong hewan',re:/\brph\b|rumah potong|slaughter|abattoir|potong ayam/i, c:['daging','unggas']},
  {id:'pakan',l:'Pabrik / agen pakan',re:/\bpakan\b|\bfeed\b|poultry shop/i, c:['unggas','ikan','daging']},
  {id:'es',l:'Pabrik es (pendukung perikanan)',re:/es batu|es kristal|pabrik es|\bice\b/i, c:['ikan']},
  {id:'pangan',l:'Industri pangan olahan',re:/\btahu\b|tempe|roti|bakery|kerupuk|frozen|makanan|\bfood\b|minuman|snack|keripik|bakso|\bmie\b|risol|kue|catering|katering/i, c:['beras','unggas','ikan','daging','olahan','sayur']},
  {id:'saprotan',l:'Toko saprotan / pupuk',re:/pupuk|\btani\b|saprotan|agro|pestisida|benih|bibit|\bnasa\b/i, c:['saprotan']},
  {id:'peternakan',l:'Kebun / peternakan / tambak',re:/peternakan|ternak|\bfarm\b|kandang|tambak|kolam|kebun|perkebunan|hidropon|plantation/i, c:[]},
  {id:'koperasi',l:'Koperasi / KUD / Kopdes Merah Putih',re:/koperasi|\bkud\b|cooperative|kopdes|merah putih/i, c:['sembako','beras']},
  {id:'logistik',l:'Ekspedisi / logistik',re:/ekspedisi|expedisi|express|cargo|kargo|\bjne\b|j&t|sicepat|anteraja|lion parcel|pos indonesia|logistik|logistic|\btrans\b/i, c:[]},
  {id:'gudang',l:'Gudang / distributor',re:/gudang|warehouse|distribut|\bdepo\b|depot|storage|\bud\b|\bcv\b/i, c:['sembako']},
  {id:'pelabuhan',l:'Pelabuhan / dermaga',re:/pelabuhan|dermaga|harbour|harbor|\bport\b|ferry|jetty/i, c:[]},
  {id:'tambang',l:'Tambang / smelter',re:/bauksit|alumina|smelter|tambang|mining/i, c:[]},
  {id:'industri',l:'Industri / pabrik lain',re:/./, c:[]},
];
const OT = Object.fromEntries(OFF_TYPES.map(o=>[o.id,o]));

/* Kategori Mapbox Search Box yang dipakai */
const MB_MARKET = ['market','food_wholesaler','wholesale_store','fishmonger','butcher_shop','supermarket'];
const MB_OFF = ['factory','warehouse','agricultural_supply_wholesaler','farm'];
const MB_FALLBACK_OT = {factory:'industri',warehouse:'gudang',agricultural_supply_wholesaler:'saprotan',farm:'peternakan'};

const REGIONS = [
  {k:'ketapang', match:/ketapang/i, prov:/kalimantan barat|west kalimantan/i, name:'Kabupaten Ketapang', prov_l:'Kalimantan Barat', center:[-1.853,109.975], pid:'Kalimantan Barat',
   comm:['sawit','karet','kelapa','singkong','ikan','daging','buah'],
   detail:{
    'Komoditas utama':'Kelapa sawit (perkebunan dominan), karet, kelapa dalam (produksi ke-6 terbanyak dari 14 kab/kota di Kalbar), singkong (dorongan investasi pabrik tapioka), perikanan laut pesisir, sapi potong terintegrasi kebun sawit, durian musiman.',
    'Industri':'Pengolahan sawit dan karet; pengolahan bauksit/alumina sebagai komoditas tambang utama daerah.',
    'Pasar kunci':'Pasar Rangga Sentap, Pasar Baru Sayur, Pasar Ikan Tentemak, Pasar Kayong, Pasar Melati, Pasar Tuan-Tuan, Agen Sayur Sungai Cine (grosir).',
    'Catatan':'Sebagian sayur didatangkan dari luar daerah: peluang hortikultura lokal & hidroponik. Pesisir cocok untuk olahan ikan.'}},
  {k:'kobar', match:/kotawaringin barat|west kotawaringin/i, name:'Kabupaten Kotawaringin Barat', prov_l:'Kalimantan Tengah', center:[-2.680,111.625], pid:'Kalimantan Tengah',
   comm:['sawit','karet','kopi','beras','ikan','daging','kelapa'],
   detail:{
    'Komoditas utama':'Kelapa sawit (CPO lewat Pelabuhan Kumai), karet, kopi, kakao; tanaman pangan unggulan padi, jagung, kacang tanah; perikanan budidaya (KJA danau di Kotawaringin Lama); sapi.',
    'Sektor unggulan':'Pertanian-kehutanan-perikanan, industri pengolahan, perdagangan besar dan eceran.',
    'Pasar kunci':'Pasar Indrasari (pasar tradisional utama Pangkalan Bun), Pasar Ikan, Pasar Sungai Bulin, Pasar Korindo, Pasar Malam Istana Kuning; gudang Bulog Pangkalan Bun.',
    'Catatan':'Banyak petani jagung beralih ke sawit/karet: pasokan jagung lokal tipis, peluang pakan dan pangan dari luar atau kemitraan tanam.'}},
  {k:'kotim', match:/kotawaringin timur|east kotawaringin/i, name:'Kabupaten Kotawaringin Timur', prov_l:'Kalimantan Tengah', center:[-2.535,112.950], pid:'Kalimantan Tengah',
   comm:['sawit','karet','singkong','ikan','beras','kelapa'],
   detail:{
    'Komoditas utama':'Sawit (ekspor PKE dan PKO), karet lempengan, singkong (komoditas unggulan hasil analisis LQ), padi (±41,6 ribu ton tahun 2024), kelapa (Pulau Hanaut).',
    'Produk unggulan daerah':'Beras Siam Epang, Minyak Sawit Merah, Virgin Coconut Oil (VCO), dan produk lain yang ditetapkan Bapperida 2022–2023.',
    'Perikanan':'Budidaya air tawar patin, nila, jelawat; air payau udang dan bandeng.',
    'Pasar kunci':'Pasar Rakyat Mentaya, Pasar Keramat, Pasar Subuh Sampit, grosir sayur (SayurMark).'}},
  {k:'dki', match:/jakarta/i, prov:/jakarta/i, name:'DKI Jakarta', prov_l:'Jawa', center:[-6.2,106.817], pid:'DKI Jakarta',
   comm:['sayur','buah','beras','ikan','sembako','olahan'],
   detail:{'Peran':'Pusat konsumsi dan distribusi nasional, bukan produsen.','Pasar kunci':'Pasar Induk Kramat Jati (sayur-buah), Pasar Induk Beras Cipinang, Pelabuhan Perikanan Muara Baru & Muara Angke, Pasar Tanah Abang (tekstil).','Peluang':'Pemasok ke pasar induk, horeka, katering; produk olahan berkemasan.'}},
  {k:'banten', match:/banten/i, prov:/banten/i, name:'Banten', prov_l:'Jawa', center:[-6.12,106.15], pid:'Banten',
   comm:['beras','ikan','olahan','sembako','buah'],
   detail:{'Komoditas':'Padi, perikanan pesisir, melinjo/emping (Pandeglang), durian & buah lokal.','Pasar kunci':'Pasar Induk Rau (Serang), kawasan industri Cilegon sebagai pembeli besar.','Peluang':'Pemasok kantin industri, olahan emping & ikan.'}},
  {k:'jabar', match:/jawa barat|west java/i, prov:/jawa barat|west java/i, name:'Jawa Barat', prov_l:'Jawa', center:[-6.917,107.619], pid:'Jawa Barat',
   comm:['sayur','beras','buah','ikan','unggas','daging','kopi'],
   detail:{'Komoditas':'Sayuran dataran tinggi (Lembang, Pangalengan, Garut), padi (Karawang, Indramayu, Subang), teh & kopi, ikan budidaya, domba, unggas.','Pasar kunci':'Pasar Induk Caringin & Gedebage (Bandung), Pasar Induk Cibitung, pasar-pasar kabupaten yang ramai.','Peluang':'Agregasi sayur ke Jabodetabek, pengemasan, cold chain.'}},
  {k:'jateng', match:/jawa tengah|central java/i, prov:/jawa tengah|central java/i, name:'Jawa Tengah', prov_l:'Jawa', center:[-6.967,110.417], pid:'Jawa Tengah',
   comm:['beras','bumbu','sayur','kopi','ikan','unggas','olahan'],
   detail:{'Komoditas':'Padi (lumbung nasional), bawang merah (Brebes), cabai, tembakau (Temanggung), gula tebu, ikan pesisir pantura, olahan UMKM.','Pasar kunci':'Pasar Johar (Semarang), Pasar Gede & Legi (Solo), pasar bawang Brebes, pasar pasaran di kabupaten.','Peluang':'Pengeringan & penyimpanan bawang, olahan cabai, pengemasan beras.'}},
  {k:'diy', match:/yogyakarta/i, prov:/yogyakarta/i, name:'DI Yogyakarta', prov_l:'Jawa', center:[-7.797,110.37], pid:'DI Yogyakarta',
   comm:['olahan','buah','sayur','beras','hutan'],
   detail:{'Komoditas':'Salak (Sleman), padi, olahan pangan (bakpia, gudeg), kerajinan.','Pasar kunci':'Pasar Beringharjo, Pasar Induk Buah & Sayur Gamping.','Peluang':'Oleh-oleh berkemasan, pasokan kuliner wisata.'}},
  {k:'jatim', match:/jawa timur|east java/i, prov:/jawa timur|east java/i, name:'Jawa Timur', prov_l:'Jawa', center:[-7.257,112.752], pid:'Jawa Timur',
   comm:['beras','sayur','buah','daging','ikan','kopi','unggas','bumbu'],
   detail:{'Komoditas':'Padi & jagung, tebu/gula, tembakau, kopi (Ijen, Dampit), sapi potong (Madura & tapal kuda), apel & sayur (Batu), buah naga & jeruk (Banyuwangi), perikanan (Muncar), garam (Madura).','Pasar kunci':'Puspa Agro (Sidoarjo), Pasar Keputran (Surabaya), Pasar Gadang (Malang), Pasar Induk Pare (Kediri).','Peluang':'Pakan ternak, penggemukan sapi, cold storage ikan, olahan buah.'}},
];

const SEED = [
  ['Pasar Baru Sayur Ketapang',-1.84760,109.97451,'sayur'],['Pasar Tradisional Diponegoro',-1.84764,109.97368,'tradisional'],
  ['Pasar Durian Depan Akper',-1.85223,109.97318,'buah'],['Pasar TNI',-1.84747,109.97352,'tradisional'],
  ['Pasar Melati',-1.84858,109.97152,'tradisional'],['Pasar Kayong',-1.85302,109.97004,'tradisional'],
  ['Pasar Tradisional Tantemak',-1.85227,109.98186,'tradisional'],['Pasar Ikan Tentemak',-1.85670,109.98065,'ikan'],
  ['Pasar Senggol',-1.85065,109.96414,'malam'],['Pasar Haji Sani',-1.84068,109.96925,'tradisional'],
  ['Pasar Rangga Sentap',-1.86187,109.97338,'tradisional'],['Agen Sayur Sungai Cine',-1.84112,109.98722,'sayur'],
  ['Pasar Tuan Tuan',-1.86591,109.97590,'tradisional'],['Pasar Ikan dan Sayur Kauman',-1.86152,109.96129,'ikan'],
  ['Pasar Sungai Bulin',-2.68390,111.61836,'tradisional'],['Pasar Korindo',-2.68739,111.62215,'tradisional'],
  ['Pasar Malam Istana Kuning',-2.67514,111.63176,'malam'],['Pasar Ikan Pangkalan Bun',-2.67034,111.63523,'ikan'],
  ['Pasar Indra Sari',-2.67006,111.63625,'tradisional'],['Jual Beli Beras Sultan Imanuddin',-2.69391,111.63122,'grosir'],
  ['Toko Gosyen, Minyak Goreng Curah',-2.68258,111.63079,'grosir'],['Berkah Sayur (grosir)',-2.70029,111.64716,'sayur'],
  ['Pasar Rakyat Mentaya Sampit',-2.53921,112.95944,'tradisional'],['Pasar Keramat Sampit',-2.53368,112.96222,'tradisional'],
  ['Pasar Subuh Sampit',-2.54124,112.95119,'tradisional'],['SayurMark (grosir sayur)',-2.52445,112.94798,'sayur'],
].map(([name,lat,lng,type],i)=>({id:'seed'+i,name,lat,lng,type,src:'seed',tags:{}}));

const OPP = {
  ikan:{ideas:['Pabrik es balok / cold storage kecil di dekat pasar ikan','Olahan: ikan asin, kerupuk, amplang, abon, bakso ikan','Distribusi ikan segar ke kota/katering'],buyers:'TPI, pengepul ikan, cold storage, restoran & katering, dapur SPPG (program makan bergizi) bila beroperasi di area',off:['ikan','es','pangan']},
  sawit:{ideas:['Toko saprotan & pupuk untuk petani plasma/swadaya','Jasa angkut TBS & ramp/pengepul','Olah limbah: janjang kosong jadi kompos, cangkang untuk biomassa','Integrasi sapi-sawit (pakan dari pelepah & bungkil)'],buyers:'Pabrik kelapa sawit (PKS), ramp/pengepul TBS, refinery & kernel crushing',off:['pks']},
  karet:{ideas:['Pengepul bokar bersih lewat kelompok tani','Penjualan koagulan & alat sadap'],buyers:'Pabrik crumb rubber, pedagang karet',off:['karet']},
  kelapa:{ideas:['VCO, santan, kelapa parut untuk pasar & kuliner','Arang tempurung & briket (ekspor)','Sabut kelapa (cocofiber, cocopeat)'],buyers:'Pengolah kopra/minyak, eksportir arang & cocopeat, UMKM kuliner',off:['kelapa','pangan']},
  singkong:{ideas:['Tepung mocaf / tapioka skala kecil','Keripik singkong berkemasan'],buyers:'Pabrik tapioka, industri makanan',off:['tapioka','pangan']},
  beras:{ideas:['Penggilingan (RMU) & beras kemasan premium','Pengeringan gabah (dryer)'],buyers:'Bulog, RMU, grosir beras, dapur SPPG',off:['padi','gudang']},
  sayur:{ideas:['Hub agregasi sayur & packing house','Hidroponik dekat kota untuk substitusi pasokan luar daerah','Langganan sayur ke horeka & katering'],buyers:'Pasar induk, grosir sayur, ritel modern, horeka, dapur SPPG',off:['gudang','pangan']},
  buah:{ideas:['Pengumpul & sortir buah musiman','Olahan: dodol, keripik buah, jus'],buyers:'Pasar induk, ritel modern, pedagang antarpulau',off:['gudang','pangan']},
  daging:{ideas:['Penggemukan sapi/kambing','Pakan ternak (konsentrat, silase)','Daging beku untuk katering'],buyers:'RPH, jagal, katering',off:['rph','pakan','pangan']},
  unggas:{ideas:['Peternakan ayam petelur','Distribusi telur ke warung & pasar'],buyers:'Pasar tradisional, ritel, dapur SPPG, bakery',off:['rph','pakan','pangan']},
  bumbu:{ideas:['Gudang penyimpanan bawang','Cabai kering/bubuk & bumbu instan'],buyers:'Grosir bumbu, industri makanan, rumah makan',off:['gudang','pangan']},
  sembako:{ideas:['Subdistributor sembako untuk warung desa','Grosir pemasok kios pasar'],buyers:'Kios pasar, warung, koperasi',off:['gudang','koperasi']},
  kopi:{ideas:['Pengolahan pascapanen kopi/kakao (fermentasi, sangrai)','Merek kopi lokal'],buyers:'Roaster, kafe, eksportir',off:['gudang']},
  hutan:{ideas:['Kerajinan rotan & purun','Madu kelulut berkemasan','Pemasok kayu olahan/limbah sawmill (briket, serbuk)'],buyers:'Sawmill, toko oleh-oleh, eksportir kerajinan',off:['kayu']},
  olahan:{ideas:['Produk oleh-oleh berkemasan & ber-PIRT','Dapur produksi bersama untuk UMKM'],buyers:'Toko oleh-oleh, ritel modern, marketplace',off:['pangan']},
  saprotan:{ideas:['Kios saprotan di sentra kebun','Agen pupuk organik & kompos dari limbah'],buyers:'Petani, kelompok tani, kebun plasma',off:['saprotan']},
  bangunan:{ideas:['Toko material di koridor pertumbuhan perumahan'],buyers:'Kontraktor, pengembang',off:['gudang']},
};


/* ---------- Lensa konsumen: pembeli akhir & institusi ---------- */
const FOOD=['sayur','buah','beras','unggas','ikan','daging','bumbu','sembako'];
const CONS_TYPES = [
  {id:'sppg',l:'Dapur SPPG / MBG',re:/\bsppg\b|dapur (mbg|gizi|sehat)|makan bergizi|pemenuhan gizi/i,c:FOOD,w:3,big:true},
  {id:'katering',l:'Katering / jasa boga',re:/katering|catering|caterer|jasa boga|nasi kotak/i,c:FOOD,w:2,big:true},
  {id:'pesantren',l:'Pesantren / asrama',re:/pesantren|ponpes|asrama|boarding school|islamic boarding/i,c:['beras','sayur','unggas','ikan','bumbu','sembako'],w:2,big:true},
  {id:'rs',l:'Rumah sakit',c:['sayur','buah','beras','unggas','ikan','daging'],w:2,big:true},
  {id:'militer',l:'Militer / barak / polisi',re:/yonif|kodim|koramil|batalyon|brimob|lanud|lanal|barak|asrama (tni|polri)/i,c:FOOD,w:1.5,big:true},
  {id:'hotel',l:'Hotel & penginapan',c:['sayur','buah','beras','unggas','ikan','daging','olahan'],w:1.5,big:true},
  {id:'kampus',l:'Kampus',c:['olahan','sembako'],w:1},
  {id:'foodcourt',l:'Food court / pujasera',c:FOOD,w:1.2},
  {id:'resto',l:'Restoran, kafe, warung makan',c:['sayur','unggas','ikan','daging','bumbu','beras'],w:1},
  {id:'bakery',l:'Bakery / toko kue',c:['unggas','sembako','olahan'],w:.8},
];
const CT = Object.fromEntries(CONS_TYPES.map(c=>[c.id,c]));

/* Konsumsi rumah tangga per kapita (BPS Susenas Maret 2024, per minggu) → dipakai untuk estimasi ukuran pasar.
   Sumber: BPS, "Rata-Rata Konsumsi per Kapita Seminggu Beberapa Macam Bahan Makanan Penting, 2015-2024".
   Sayur & buah: Bapanas 2024 (89,3 kg/kapita/tahun). Tidak termasuk makanan jadi yang dibeli di luar rumah. */
const CONSUMPTION = [
  {id:'beras',l:'Beras',comm:'beras',wk:1.521,u:'kg'},
  {id:'sayurbuah',l:'Sayur & buah',comm:'sayur',wk:89.3/52.143,u:'kg'},
  {id:'ikan',l:'Ikan & udang segar',comm:'ikan',wk:0.359,u:'kg'},
  {id:'ayam',l:'Daging ayam',comm:'unggas',wk:0.154,u:'kg'},
  {id:'telur',l:'Telur ayam',comm:'unggas',wk:2.193,u:'butir',kg:0.05},
  {id:'minyak',l:'Minyak goreng',comm:'sembako',wk:0.245,u:'liter'},
  {id:'gula',l:'Gula pasir',comm:'sembako',wk:0.103,u:'kg'},
  {id:'tahutempe',l:'Tahu & tempe',comm:'olahan',wk:0.284,u:'kg'},
  {id:'bawang',l:'Bawang merah & putih',comm:'bumbu',wk:0.0919,u:'kg'},
  {id:'cabai',l:'Cabai merah & rawit',comm:'bumbu',wk:0.0075,u:'kg'},
  {id:'singkong',l:'Ketela pohon',comm:'singkong',wk:0.090,u:'kg'},
  {id:'sapi',l:'Daging sapi',comm:'daging',wk:0.009,u:'kg'},
  {id:'kelapa',l:'Kelapa',comm:'kelapa',wk:0.078,u:'butir'},
];
const CONS_SRC = [
  {l:'BPS — Rata-rata konsumsi per kapita seminggu bahan makanan penting 2015–2024',u:'https://www.bps.go.id/id/statistics-table/1/MjMxNiMx/rata-rata-konsumsi-per-kapita-seminggu-beberapa-macam-bahan-makanan-penting--2015-2024.html'},
  {l:'WorldPop Global2 R2025A — kepadatan penduduk Indonesia 2025, 1 km',u:'https://hub.worldpop.org/'},
];

/* Referensi harga resmi */
const PRICE_LINKS = [
  {l:'PIHPS Bank Indonesia — harga pangan per kab/kota & jenis pasar', u:'https://www.bi.go.id/hargapangan'},
  {l:'Panel Harga Badan Pangan Nasional', u:'https://panelharga.badanpangan.go.id/'},
  {l:'SP2KP Kemendag — harga bahan pokok', u:'https://sp2kp.kemendag.go.id/'},
  {l:'Satu Data Pertanian — statistik harga komoditas', u:'https://satudata.pertanian.go.id/'},
];

return {COMM,CM,TYPE_DEF,OFF_TYPES,OT,MB_MARKET,MB_OFF,MB_FALLBACK_OT,REGIONS,SEED,OPP,PRICE_LINKS,CONS_TYPES,CT,CONSUMPTION,CONS_SRC};
})();

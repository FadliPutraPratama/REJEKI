/* REJEKI — usaha tematik & klasifikasi model toko (offtaker, pengguna akhir, pemasok input, produsen).
   Dimuat setelah data.js dan sebelum app.js. Menambah jenis offtaker/konsumen ke PPDATA (OFF_TYPES, CONS_TYPES)
   sehingga lensa Offtaker & Konsumen otomatis mengenali toko telur, agen ayam potong, lapak ikan, dsb.

   Metode klasifikasi (berurutan, aturan pertama yang cocok menang):
   0. Nama tempat (Kp. Kandang, Kedungkandang, Jl. …) dibuang dari teks agar tidak terbaca sebagai usaha.
   1. Pengecualian (ikan hias, pulsa, bengkel, kantor dinas, dll.) dan hewan hobi (burung, kucing, ayam hias/aduan).
   2. Pola PEMASOK/PEDAGANG kuat (agen, grosir, pengepul, bakul, distributor, RPA, roastery, pakan, bibit, peternakan, kolam…).
   3. Pola HIDANGAN (mie ayam, martabak telor, pecel lele, kedai kopi…) → pengguna akhir.
   4. Pola KOMODITAS saja (mis. "Telur Berkah", "Ayam Potong Pak Budi") → pedagang/toko kecil.
   5. Petunjuk kategori sumber (tag OSM, kategori Overture/Mapbox/Google).
   Leksikon nama juga dipakai sebagai saringan di scripts/build_overture.py & build_osm.py — jaga sinkron. */
(() => {
const D = window.PPDATA;

/* Kata dagang: menandai pembeli/penjual volume (offtaker). */
const TR = '(agen|agency|grosir|grosiran|distributor|distribusi|supplier|suplier|suplayer|pemasok|pengepul|tengkulak|bakul|broker|bandar|juragan|depo|depot|gudang|sentra|pusat|toko|tk|kios|lapak|los|warung|jual|penjual|jualan|dagang|pedagang|ud|cv|trading|mart|shop|store)';
const rx = s => new RegExp(s, 'i');
/* Kosakata produksi ternak. KD = kata "tempat produksi", LV_* = jenis ternak. Dipakai di beberapa model di bawah. */
const KD = '(\\bkandang(ku|e|nya)?|peternakan|\\bternak|peternak|\\bfarm|budidaya|\\bplasma|pembesaran|penggemukan)\\b';
const CH = 'clos(e|ed)? ?house|\\bkandang (ch|oh|tertutup|terbuka|panggung|postal|koloni|open ?house)\\b';
const LV_P = '(ayam|unggas|broiler|pedaging|bebek|itik|entok|entog|mentok|menthok|pitik|pitek|kalkun|pejantan|joper|kub)';
const LV_L = '(petelur|layer|telur|telor|puyuh|pullet|grower)';
const LV_R = '(sapi|kambing|domba|wedus|wedhus|kerbau|kebo|etawa|etawah|perah|pedet|bakalan|goat|cattle|sheep)';

/* themes: bobot relevansi model untuk tiap tema (0–1). w: bobot volume (pembeli besar > kecil). */
const SHOP_MODELS = [
  // ---- offtaker & pembeli volume ----
  {id:'inti_unggas', l:'Perusahaan inti / kemitraan unggas', role:'off', w:3, t:{broiler:1,petelur:.6},
   re:rx('japfa|comfeed|charoen|pokphand|\\bcpi\\b|malindo|wonokoyo|ciomas|sierad|cheil ?jedang|\\bcj feed|patriot|super unggas|belfoods|sreeya|new hope|gold coin|kemitraan (ayam|unggas|broiler)|inti plasma|mitra (peternak|ternak|unggas|ayam)')},
  {id:'rpa', l:'Rumah potong ayam (RPA/RPHU)', role:'off', w:2.5, t:{broiler:1},
   re:rx('\\brpa\\b|\\brphu\\b|rumah potong (ayam|unggas)|(potong|pemotongan|jagal) (ayam|unggas)')},
  {id:'agen_telur', l:'Agen / grosir / toko telur', role:'off', w:2, t:{petelur:1},
   re:rx(TR+'\\b[^,]{0,22}\\b(telur|telor)|\\b(telur|telor)\\b[^,]{0,18}\\b'+TR+'\\b|(telur|telor) (ayam|ras|negeri|curah|puyuh|bebek|itik|asin|omega|kampung|segar)')},
  {id:'agen_ayam', l:'Agen / pengepul / lapak ayam potong', role:'off', w:2, t:{broiler:1},
   re:rx(TR+'\\b[^,]{0,20}\\b(ayam|unggas|karkas|broiler)|ayam (potong|broiler|hidup|karkas|segar|beku|frozen|fillet|giling|negeri)|karkas|daging ayam|chicken (supplier|meat|shop)|ayam pejantan|\\bbroiler\\b')},
  {id:'blantik', l:'Pedagang ternak / pasar hewan', role:'off', w:2, t:{sapi:1},
   re:rx('blantik|belantik|(pedagang|jual|jual beli|agen|bandar|juragan) (sapi|kambing|domba|ternak|hewan)|(sapi|kambing|domba) (potong|qurban|kurban|aqiqah)|pasar (hewan|ternak|sapi|kambing)|hewan qurban')},
  {id:'toko_daging', l:'Toko / grosir daging', role:'off', w:1.5, t:{sapi:1,broiler:.5},
   re:rx(TR+'\\b[^,]{0,18}\\bdaging|daging (sapi|kambing|segar|beku|import|impor|lokal)|butcher|meat ?(shop|house|market)|\\bjagal\\b|pejagalan')},
  {id:'pemancingan', l:'Pemancingan / kolam pancing (pembeli ikan hidup)', role:'off', w:1.5, t:{ikan:1},
   re:rx('pemancingan|pancingan|\\bbalong\\b|\\bempang\\b|fishing (club|park|pond|valley)|kolam pancing|pancing (ikan|galatama|harian)|galatama|fishing pond')},
  {id:'agen_ikan', l:'Pengepul / agen / lapak ikan', role:'off', w:1.8, t:{ikan:1},
   re:rx(TR+'\\b[^,]{0,20}\\b(ikan|lele|nila|patin|gurame|gurami|bawal|belut|udang|seafood)|(ikan|lele|nila|patin|gurame|gurami|bawal) (segar|hidup|konsumsi|air tawar|beku|potong)|pasar ikan|fishmonger|fresh ?fish')},
  {id:'grosir_sayur', l:'Agen / grosir / pengepul sayur', role:'off', w:1.8, t:{sayur:1},
   re:rx(TR+'\\b[^,]{0,20}\\b(sayur|sayuran|cabai|cabe|bawang|tomat|kentang|wortel|kol|kubis|sawi|selada|brokoli|jamur)|sayur ?(segar|mayur|box|organik)|packing ?house|sayur(an)? keliling|mlijo|tukang sayur|greengrocer|vegetable')},
  {id:'grosir_buah', l:'Agen / grosir / toko buah', role:'off', w:1.6, t:{buah:1},
   re:rx(TR+'\\b[^,]{0,20}\\b(buah|durian|pisang|jeruk|mangga|semangka|melon|alpukat|apel|nanas|salak|rambutan|kelengkeng|anggur|pepaya)|buah (segar|lokal|impor|import)|fruit|fruits|buah[- ]?buahan')},
  {id:'roastery', l:'Roastery / pengepul / gudang kopi', role:'off', w:2, t:{kopi:1},
   re:rx('\\broast|roastery|sangrai|kopi bubuk|bubuk kopi|green ?bean|biji kopi|pabrik kopi|gudang kopi|pengepul kopi|koperasi kopi|eksportir kopi|coffee (trading|supply|supplier|factory|beans?)|(agen|grosir|distributor|supplier|pemasok|pengepul|gudang|bandar) kopi')},
  {id:'rmu', l:'Penggilingan padi / grosir beras', role:'off', w:2, t:{beras:1},
   re:rx('penggilingan|rice ?mill|\\brmu\\b|heller|huller|selep padi|'+TR+'\\b[^,]{0,18}\\b(beras|gabah|padi)|beras (premium|medium|lokal|organik|curah)|pengepul gabah')},
  {id:'frozen', l:'Frozen food / cold storage', role:'off', w:1.2, t:{broiler:.7,ikan:.5,sapi:.5},
   re:rx('frozen|cold ?storage|cold ?chain|beku|nugget|sosis|olahan daging')},
  {id:'horeka', l:'Pemasok horeka / dapur institusi', role:'off', w:2, t:{sayur:.8,buah:.6,broiler:.6,petelur:.6,ikan:.5,beras:.6},
   re:rx('supplier (horeka|hotel|restoran|resto|katering|catering|dapur)|pemasok (hotel|restoran|katering|dapur|mbg|sppg)|food ?supply|bahan (makanan|baku) (hotel|resto)')},
  {id:'grosir_sembako', l:'Grosir / toko sembako', role:'off', w:1, t:{petelur:.6,beras:.8,broiler:.15},
   re:rx('sembako|kelontong|grosir (sembako|beras|minyak|gula|telur|bahan|makanan|snack|kebutuhan)|toko bahan pokok|bahan pokok|toserba|swalayan|wholesale')},
  // ---- pemasok input (saprodi) ----
  {id:'poultry_shop', l:'Poultry shop / pakan & obat ternak', role:'input', w:1.5, t:{broiler:1,petelur:1,sapi:.5},
   re:rx('poultry|sapronak|(toko|agen|distributor|depo|kios) (pakan|obat hewan|obat ternak|peternakan|ternak)|pakan (ternak|ayam|unggas|sapi|kambing)|obat (hewan|ternak|unggas)|vaksin|\\bdoc\\b|day old|bibit ayam|anak ayam|\\bpullet\\b|\\bdod\\b|penetasan|hatchery|konsentrat|dedak|bekatul|jagung pakan')},
  {id:'alat_kandang', l:'Kontraktor & peralatan kandang', role:'input', w:1.2, t:{broiler:1,petelur:1,sapi:.4},
   re:rx('(alat|peralatan|perlengkapan|sarana|kontraktor|jasa|pembuatan|bikin|produsen|pabrik|supplier|suplier|distributor|toko|jual|spesialis|bengkel|instalasi|pemasangan|workshop|konstruksi|equipment)[^,]{0,22}\\b(kandang|clos(e|ed)? ?house)\\b|\\bkandang\\b[^,]{0,15}\\b(galvanis|besi|baja|stainless|knock ?down|equipment)\\b|(clos(e|ed)? ?house)[^,]{0,30}\\b(rab|pemasangan|instalasi|kontraktor|peralatan|equipment|spesialis)\\b|\\bstarcon\\b|cooling ?pad|nipple drinker|tempat (pakan|minum) (ayam|unggas)|(feeder|drinker) (ayam|unggas)')},
  {id:'pabrik_pakan', l:'Pabrik pakan', role:'input', w:2.5, t:{broiler:1,petelur:1,ikan:.6,sapi:.5},
   re:rx('pabrik pakan|feed ?mill|feedmill|\\bfeed\\b')},
  {id:'input_ikan', l:'Benih, pakan & sarana ikan', role:'input', w:1.5, t:{ikan:1},
   re:rx('(benih|bibit|pembibitan|pembenihan|pendederan|hatchery|jual)[^,]{0,12}(ikan|lele|nila|patin|gurame|gurami|bawal|udang|vaname|vanami|bandeng)|balai benih ikan|\\bbbi\\b|pakan ikan|pelet (ikan|lele|apung)|\\bpelet\\b|terpal kolam|kolam terpal|sarana perikanan|bioflok')},
  {id:'toko_tani', l:'Toko tani / saprotan / pupuk / benih', role:'input', w:1.2, t:{sayur:1,buah:.8,kopi:.6,beras:.8},
   re:rx('toko (tani|pertanian|saprotan|pupuk|benih|bibit)|kios (tani|pupuk|saprotan)|saprotan|pupuk|pestisida|agro ?(shop|mart|store|tani)|benih (sayur|padi|jagung)|bibit (tanaman|sayur|buah|kopi|durian|alpukat|unggul)|\\bbibit\\b|pembibitan|\\bbenih\\b|\\bnasa\\b|nursery|hidroponik (store|shop|supply)|alsintan')},
  {id:'keswan', l:'Puskeswan / dokter hewan ternak / IB', role:'input', w:.8, t:{sapi:1,broiler:.3,petelur:.3},
   re:rx('puskeswan|kesehatan hewan|inseminasi|\\bib\\b sapi|dokter hewan|klinik hewan|\\bdrh\\b|\\bvet\\b|veterinary|veteriner')},
  // ---- produsen (pesaing / mitra pasokan) ----
  {id:'ternak_layer', l:'Peternakan ayam petelur / puyuh', role:'prod', w:1, t:{petelur:1},
   re:rx(KD+'[^,]{0,25}\\b'+LV_L+'\\b|\\b'+LV_L+'\\b[^,]{0,12}'+KD+'|ayam (petelur|layer|negeri petelur)|\\bpuyuh\\b|egg ?farm|layer ?farm|(clos(e|ed)? ?house)[^,]{0,20}\\b(petelur|layer)\\b')},
  {id:'ternak_broiler', l:'Peternakan ayam pedaging / unggas (termasuk closed house)', role:'prod', w:1, t:{broiler:1,petelur:.25},
   re:rx(KD+'[^,]{0,25}\\b'+LV_P+'\\b|\\b('+LV_P.slice(1,-1)+'|chicken|poultry)\\b[^,]{0,12}'+KD+'|'+CH+'|poultry ?farm|broiler ?farm')},
  {id:'ternak_sapi', l:'Peternakan sapi / kambing / domba', role:'prod', w:1, t:{sapi:1},
   re:rx(KD+'[^,]{0,25}\\b'+LV_R+'|\\b'+LV_R+'\\b[^,]{0,12}'+KD+'|(sapi|kambing|domba|goat|cattle)[^,]{0,10}farm|feedlot')},
  {id:'ternak_umum', l:'Peternakan / kandang (jenis belum jelas)', role:'prod', w:.6, t:{broiler:.5,petelur:.4,sapi:.4},
   re:rx('\\bpeternakan\\b|\\bpeternak\\b|livestock|\\bpoktan ternak\\b|kelompok ternak|\\bternak\\b')},
  {id:'budidaya_ikan', l:'Kolam / budidaya ikan', role:'prod', w:1, t:{ikan:1},
   re:rx('(kolam|budidaya|tambak|keramba|\\bkja\\b|pembesaran|farm|peternakan|ternak|pokdakan)[^,]{0,20}(ikan|lele|nila|patin|gurame|gurami|mas|bawal|udang|belut)|(lele|nila|patin|gurame|gurami)[^,]{0,10}(farm|kolam)|pokdakan|fish ?farm|aquafarm')},
  {id:'kebun_kopi', l:'Kebun kopi', role:'prod', w:1, t:{kopi:1},
   re:rx('(kebun|perkebunan|petani|farm|estate)[^,]{0,15}kopi|kopi[^,]{0,10}(farm|estate|kebun)')},
  {id:'kebun_buah', l:'Kebun buah / agrowisata', role:'prod', w:1, t:{buah:1},
   re:rx('(kebun|perkebunan|agrowisata|wisata petik|petik)[^,]{0,20}(buah|durian|jeruk|mangga|melon|semangka|alpukat|anggur|strawberry|stroberi|salak|naga|kelengkeng)|orchard')},
  {id:'kebun_sayur', l:'Kebun sayur / hidroponik', role:'prod', w:1, t:{sayur:1},
   re:rx('hidropon|hydropon|greenhouse|green house|(kebun|farm|petani)[^,]{0,15}(sayur|sayuran|cabai|cabe|bawang|selada|melon)|urban farm')},
  {id:'kelompok_tani', l:'Kelompok tani / gapoktan', role:'prod', w:1.2, t:{sayur:.6,buah:.4,beras:1,kopi:.4},
   re:rx('kelompok tani|gapoktan|\\bpoktan\\b|\\bktna\\b|kelompok wanita tani|\\bkwt\\b')},
  // ---- pengguna akhir (end user) ----
  {id:'resto_ayam', l:'Warung ayam (geprek, goreng, bakar, penyet)', role:'end', w:1.2, t:{broiler:1,petelur:.2},
   re:rx('bebek (goreng|bakar|madura|penyet|songkem|betutu|sinjay|kaleyo|carok|sambal|hitam|bumbu|crispy|presto|rica|panggang)|\\bsoto\\b(?!.*\\b(padang|betawi|madura|daging|sapi|babat|kerbau|kambing|tangkar|iga|kikil|kaki)\\b)|ayam (geprek|goreng|bakar|penyet|kremes|crispy|lalapan|pop|presto|kampung|madu|taliwang|betutu|panggang|rica|sambal)|geprek|penyet|fried ?chicken|chicken|\\bkfc\\b|richeese|rocket chicken|sabana|mie ayam|bakmi|bakmie|soto ayam|bubur ayam|sate ayam|nasi kuning|lalapan|pecel ayam|chicken wings')},
  {id:'martabak', l:'Martabak / roti / kue (pengguna telur)', role:'end', w:1.2, t:{petelur:1,buah:.1},
   re:rx('martabak|terang bulan|telur gulung|(tahu|nasi|mie|kerak|ceplok|dadar) (telor|telur)|lumpia|papeda|seblak|cilok|batagor|siomay|gorengan|roti bakar|\\broti\\b|bakery|bakeri|\\bkue\\b|cake|donat|donut|pastry|bolu|brownies|lapis|pukis|serabi|cookies')},
  {id:'resto_ikan', l:'Rumah makan ikan (pecel lele, ikan bakar, seafood)', role:'end', w:1.2, t:{ikan:1},
   re:rx('pecel lele|pempek|empek|\\blele\\b|\\bnila\\b|patin|gurame|gurami|ikan (bakar|goreng|asam|kuah|pepes|patin|bumbu)|seafood|sea food|pindang|pepes|bandeng|kepiting|\\bcumi|\\bkerang|\\budang\\b|pondok ikan|lamongan')},
  {id:'resto_daging', l:'Warung sate, bakso, soto daging, aqiqah', role:'end', w:1.2, t:{sapi:1,broiler:.2},
   re:rx('(sop|sup|sate|gule|gulai|tongseng|tengkleng)[^,]{0,12}\\b(kambing|sapi|kaki|iga|buntut|daging|babat|domba)\\b|\\bsate\\b|satay|bakso|\\bbaso\\b|rawon|soto (daging|sapi|betawi|madura|babat|padang|tangkar|kikil|kaki)|\\bsoto\\b[^,]*\\b(daging|sapi|babat|kambing)\\b|sop (buntut|iga|kambing|sapi|konro)|konro|gule|gulai|tongseng|steak|iga bakar|empal|rendang|nasi padang|masakan padang|\\bpadang\\b|minang|aqiqah|akikah|tengkleng|coto')},
  {id:'kedai_kopi', l:'Kedai kopi / warkop / kafe', role:'end', w:1, t:{kopi:1},
   re:rx('\\bkopi\\b|coffee|kafe|\\bcafe\\b|warkop|warung kopi|kedai kopi|espresso|barista|ngopi|koffie|kopitiam')},
  {id:'jus_buah', l:'Jus, es buah, rujak', role:'end', w:1, t:{buah:1},
   re:rx('\\bjus\\b|juice|es buah|rujak|salad buah|smoothie|buah potong|sop buah|es campur|es teler|es krim|ice cream|gelato')},
  {id:'warung_makan', l:'Warung / rumah makan umum', role:'end', w:.5, t:{sayur:.6,beras:.6,broiler:.4,petelur:.4,ikan:.3,sapi:.2,buah:.1},
   re:rx('sayur (asem|asam|lodeh|sop|bening)|(lontong|ketupat) sayur|warung makan|rumah makan|\\brm\\b|\\bresto\\b|restoran|restaurant|kantin|warteg|warung nasi|nasi (uduk|campur|rames|goreng)|angkringan|lesehan|penyetan|\\bdapur\\b|dimsum|mie\\b|\\bmi\\b|bakmi|pecel|gado|ketoprak|nasi')},
];

/* Petunjuk kategori sumber → model (dipakai bila nama tidak cukup jelas). */
const HINT = {
  // Overture taxonomy.primary
  poultry_farm:'ternak_broiler', fish_farm:'budidaya_ikan', fish_farm_hatchery:'input_ikan', butcher_shop:'toko_daging',
  meat_wholesaler:'toko_daging', fishmonger:'agen_ikan', produce_store:'grosir_sayur', wholesale_grocer:'grosir_sembako',
  food_beverage_distributor:'grosir_sembako', wholesaler:'grosir_sembako', restaurant_wholesale:'horeka', hotel_supply_service:'horeka',
  seafood_restaurant:'resto_ikan', coffee_roastery:'roastery', coffee_shop:'kedai_kopi', cafe:'kedai_kopi', chicken_restaurant:'resto_ayam',
  bakery:'martabak', livestock_feed_and_supply_store:'poultry_shop', feed_store:'poultry_shop',
  farm_equipment_and_supply:'toko_tani', farming_equipment_store:'toko_tani', juice_bar:'jus_buah', salad_bar:'jus_buah',
  dairy_farm:'ternak_sapi', livestock_breeder:'ternak_umum', livestock_dealer:'blantik', produce_wholesaler:'grosir_sayur',
  seafood_market:'agen_ikan', rice_store:'rmu', frozen_foods_store:'frozen',
  nursery_and_gardening_store:'toko_tani', agricultural_seed_store:'toko_tani', hydroponic_gardening_store:'toko_tani',
  b2b_food_products:'horeka', food_service:'horeka',
  // OSM (kunci:nilai)
  'shop:butcher':'toko_daging', 'shop:seafood':'agen_ikan', 'shop:greengrocer':'grosir_sayur', 'shop:agrarian':'toko_tani',
  'shop:farm':'toko_tani', 'shop:coffee':'roastery', 'shop:frozen_food':'frozen', 'shop:wholesale':'grosir_sembako',
  'shop:pastry':'martabak', 'shop:bakery':'martabak', 'amenity:cafe':'kedai_kopi', 'landuse:aquaculture':'budidaya_ikan',
  'landuse:animal_keeping':'ternak_umum', 'building:cowshed':'ternak_sapi', 'building:stable':'ternak_umum', 'craft:caterer':null,
  // Mapbox / Google
  coffee_roaster:'roastery', butcher:'toko_daging', agricultural_supply_wholesaler:'toko_tani', food_wholesaler:'grosir_sembako',
};


/* Kata pengecualian: bukan sasaran (atau sudah ditangani jenis lain di data.js). */
const EXCL = /ikan hias|aquascape|aquarium|akuarium|aquatics?\b|\bkoi\b|cupang|betta|discus|guppy|channa|arwana|louhan|predator|lip ?cream|skin ?care|serum|sandal|sepatu|pakaian|\bbaju|\bkain\b|batik|plastik|mainan|\bkaos\b|pengujian|penelitian|\bbpp\b|\bbptp\b|\buptd?\b|pet ?shop|petshop|kucing|anjing|burung kicau|\bcell(ular)?\b|pulsa|\bkuota\b|bengkel|salon|laundry|bank\b|brilink|\bbri\b|\bbni\b|bank mandiri|mandiri (syariah|taspen|tunas|utama finance)|(atm|kcp|kc) mandiri|atm\b|asuransi|leasing|showroom|dealer|travel|\bbus\b|expedisi|ekspedisi|cargo|kargo|percetakan|sablon|konveksi|fashion|butik|hijab|kosmetik|apotek|optik|elektronik|komputer|properti|perumahan|\bkantor\b|dinas\b|kementerian|balai besar|sekolah|\bsdn?\b|\bsmp\b|\bsma\b|\bsmk\b|universitas|masjid|musholla|gereja|\bpt\. ?pln|pom bensin|\bspbu\b|kosan|\bkost?\b|hotel|losmen|wisma|penginapan|rumah sakit|puskesmas|klinik (gigi|kecantikan)|sppg|dapur (mbg|gizi|sehat)|makan bergizi|katering|catering|jasa boga|pesantren|ponpes|\bsman?\b|\bsmpn?\b|\bsmkn?\b|\bmtsn?\b|madrasah/i;

const MM = Object.fromEntries(SHOP_MODELS.map(m => [m.id, m]));
const ORDER_STRONG = ['inti_unggas','rpa','pabrik_pakan','poultry_shop','alat_kandang','input_ikan','toko_tani','keswan','roastery','rmu','pemancingan','blantik',
  'ternak_layer','ternak_broiler','ternak_sapi','budidaya_ikan','kebun_kopi','kebun_buah','kebun_sayur','kelompok_tani','ternak_umum','horeka','frozen'];
const DISH_GUARD = /\b(resto|restoran|restaurant|rumah makan|warung makan|rm|cafe|kafe|kedai|warteg|bakso|geprek|penyet|lesehan|angkringan|food ?court)\b/i;
const TRADE_STRONG = /\b(agen|grosir|grosiran|distributor|supplier|suplier|pemasok|pengepul|tengkulak|bakul|broker|bandar|juragan|depo|depot|gudang|sentra)\b/i;
const ORDER_TRADE = ['agen_telur','agen_ayam','toko_daging','agen_ikan','grosir_sayur','grosir_buah'];
const ORDER_DISH = ['resto_ikan','martabak','resto_ayam','resto_daging','jus_buah','kedai_kopi','warung_makan'];
const ORDER_SHOP = ['agen_telur','agen_ayam','toko_daging','agen_ikan','grosir_sayur','grosir_buah','grosir_sembako'];

function norm(s){return String(s||'').toLowerCase().replace(/[’'`]/g,'').replace(/[._/&+()\-]+/g,' ').replace(/\s+/g,' ').trim()}

/* Nama tempat yang memuat "kandang" (Kp. Kandang, Kedung Kandang, Jl. Kandang Roda…): bukan usaha ternak. */
const TOPO = /\b(kampung|kp|desa|ds|dusun|dsn|dukuh|kelurahan|kel|kecamatan|kec|jalan|jl|jln|gang|gg|perum|perumahan|pasar|lapangan|lap|sdn?|smpn?|sman?|mi|masjid|mesjid|musholl?a|lingkungan|lingk|cemoro|cemara|kedung|widoro|doro|puncak|bukit|gunung|pasir|ci|pos|rt|rw|blok)\s+kandang\b(\s+(roda|panjang|sapi|halang|haur|menjangan|kebo|lima|baru|lama|tengah|barat|timur|utara|selatan|kidul|lor|wetan|kulon))?/g;
/* Hewan hobi/peliharaan & ayam hias/aduan: bukan pesaing peternakan pangan. */
const PET = /\b(burung|merpati|kenari|lovebird|murai|kacer|perkutut|puter|cucak|jalak|beo|kakatua|parkit|kicau|manuk|bird|birdfarm|kucing|kitten|anjing|dog|kelinci|rabbit|hamster|marmut|reptil|reptile|ular|iguana|gecko|kura|sugar glider|musang|monyet|kuda|horse|jangkrik|cupang|koi|arwana|bekisar|sabung|rooster|gamefowl|serama|pelung|aduan)\b|ayam (hias|jago|cemani|brahma|birma|saigon|filipin|bangkok|kate)|pet ?(shop|care|store)|petshop|grooming/;
const NOT_FARM = /garage|garasi|\bmotor\b|vespa|racing|\bmodif|otomotif|fakultas|jurusan|\bprodi\b|\bart\b|creative|kreatif|studio|gallery|galeri|\bclub\b|komunitas|basecamp|base camp|\bband\b|\bbabi\b|\bpig\b/;
const PET_OK = /\b(puyuh|broiler|petelur|layer|poultry|pedaging|sapi|kambing|domba|pakan ternak|doc)\b|clos(e|ed)? ?house/;
const FARM_STRONG = /\b(farm|peternakan|peternak|ternak|plasma|petelur|layer|broiler|pedaging|pullet|doc|sapi|kambing|domba|puyuh)\b|clos(e|ed)? ?house/;
const FARM_HINT = /^(farm|poultry_farm|livestock_breeder|dairy_farm|agriculture|agricultural_service|urban_farm|ranch|landuse:(animal_keeping|farmyard|farmland)|amenity:animal_boarding|building:(farm|farm_auxiliary|cowshed|stable|barn|chicken[ _]coop|sty)|farm_land)$/;
const REST_HINT = /restaurant|diner|^food|cafe|coffee|bakery|caterer|fast_food|amenity:(restaurant|cafe|fast_food)|meal_|^bar$/;

/** Klasifikasikan satu tempat. hints: array kunci kategori (Overture primary, "shop:butcher", kategori Mapbox, tipe Google). */
function classify(name, hints){
  let n = norm(name); if (!n) return null;
  if (EXCL.test(n)) return null;
  n = n.replace(TOPO, ' ').replace(/\s+/g, ' ').trim(); if (!n) return null;
  hints = (hints || []).filter(Boolean);
  const hintM = () => { for (const h of hints) { const id = HINT[h]; if (id && MM[id]) return MM[id]; } return null; };
  const m = pick(n, hints, hintM);
  if (!m) return null;
  // hewan hobi: kandang burung/kucing/ayam aduan, toko pakan burung → bukan rantai pangan
  if ((m.role === 'prod' || m.id === 'alat_kandang' || m.id === 'poultry_shop') && /^(ternak|alat_kandang|poultry_shop)/.test(m.id) && ((PET.test(n) && !PET_OK.test(n)) || NOT_FARM.test(n))) return null;
  // peternakan umum → pakai jenis dari kategori sumber bila ada (mis. poultry_farm → ayam)
  if (m.id === 'ternak_umum') { const h = hintM(); if (h && h.role === 'prod' && h.id !== 'ternak_umum') return h; }
  return m;
}
function pick(n, hints, hintM){
  // restoran bernama "kandang …" (mis. "Kandang Bebek … Cabang X"): kategori sumber restoran + tanpa kata peternakan kuat
  if (/\bkandang/.test(n) && hints.some(h => REST_HINT.test(h)) && !FARM_STRONG.test(n) && /\b(cabang|bebek|ingkung|resto|outlet)\b/.test(n)) {
    for (const id of ORDER_DISH) if (MM[id].re.test(n)) return MM[id]; return hintM() || MM.warung_makan; }
  if (DISH_GUARD.test(n)) { for (const id of ORDER_DISH) if (MM[id].re.test(n)) return MM[id]; return null; }
  for (const id of ORDER_STRONG) if (MM[id].re.test(n)) return MM[id];
  if (TRADE_STRONG.test(n)) for (const id of ORDER_TRADE) if (MM[id].re.test(n)) return MM[id];
  for (const id of ORDER_DISH) if (MM[id].re.test(n)) return MM[id];
  for (const id of ORDER_SHOP) if (MM[id].re.test(n)) return MM[id];
  if (/\b(telur|telor)\b/.test(n)) return MM.agen_telur;
  if (/\b(durian|alpukat|pisang|jeruk|mangga|semangka|melon|apel|anggur|kelengkeng|rambutan|salak|buah)\b/.test(n)) return MM.grosir_buah;
  if (/\b(sayur|sayuran|cabai|cabe|bawang|tomat|kentang|wortel|kubis|sawi|selada)\b/.test(n)) return MM.grosir_sayur;
  if (/\bayam potong\b|\bdaging\b/.test(n)) return /ayam/.test(n)?MM.agen_ayam:MM.toko_daging;
  // "Kandang …" tanpa jenis ternak: dianggap peternakan hanya bila kategori sumber menyatakan peternakan/farm
  if (/\bkandang(ku|e|nya)?\b/.test(n) && hints.some(h => FARM_HINT.test(h))) return MM.ternak_umum;
  return hintM();
}
/** Saringan cepat untuk sumber data: apakah nama berpotensi relevan bagi tema. */
const QUICK = /telur|telor|ayam|unggas|broiler|puyuh|karkas|\brpa\b|daging|\bsapi\b|kambing|domba|ternak|jagal|aqiqah|blantik|ikan|\blele\b|\bnila\b|patin|gurame|gurami|kolam|tambak|benih|bibit|pakan|pelet|poultry|pemancingan|sayur|cabai|\bcabe\b|bawang|hidropon|\bbuah|durian|pisang|jeruk|mangga|fruit|kopi|coffee|roast|beras|gabah|penggilingan|grosir|\bagen\b|distribut|supplier|pemasok|pengepul|\bbakul\b|sembako|frozen|martabak|\broti\b|bakery|\bkue\b|bakso|\bsate\b|\bsoto\b|geprek|penyet|lalapan|pecel|seafood|\bjus\b|juice|rujak|rumah makan|warung makan|peternak|\bfarm\b|kebun|\btani\b|pupuk|saprotan|japfa|charoen|kelompok tani|gapoktan|\bkandang\b|clos(e|ed)? ?house|\bbebek\b|\bitik\b|\bpitik\b|entok|mentok|kalkun|wedus|\bkebo\b|kerbau|livestock|warkop|angkringan|bakmi|seblak|cilok|batagor|siomay|donat|bolu|rawon|gulai|gule|tongseng|\biga\b|\bpeken\b|toserba|nursery|pempek|soto|stockist/i;

/* ---------- Tema usaha ---------- */
/* cons: id baris konsumsi di data.js (BPS Susenas); prov: kunci data produksi provinsi; unit: kapasitas usaha standar
   (asumsi teknis, bisa diubah pengguna di tab Tematik). */
const THEMES = [
  {id:'petelur', l:'Ayam petelur', ic:'🥚', comm:['unggas'], cons:['telur'], prov:'telur', mk:'telur',
   unit:{l:'kandang layer', size:5000, su:'ekor', per:24.3, pu:'butir/ekor/bulan', u:'butir', note:'produksi ±80% hen-day (±0,8 butir per ekor per hari)', k:12},
   q:['agen telur','toko telur','grosir telur','peternakan ayam petelur','kandang ayam petelur','poultry shop'],
   ideas:['Kandang layer 2.000–5.000 ekor dekat konsumen (telur segar, ongkos angkut rendah)','Agen/sub-agen telur: ambil dari peternak, pasok warung, martabak, bakery, dapur SPPG','Telur premium/omega, telur kampung & puyuh untuk ceruk','Olahan: telur asin, pengemasan tray bermerek'],
   risks:['Harga pakan (jagung/konsentrat) ±70% biaya','Fluktuasi harga telur saat panen raya di Jawa','Penyakit (ND, AI) & biosekuriti','Afkir: siapkan pembeli ayam tua'],
   ask:['Harga beli telur per kg / per peti & ukuran yang diminta','Volume per minggu dan frekuensi ambil','Pasokan sekarang dari mana (lokal / antarpulau)?','Syarat kualitas (berat, kebersihan, retak)','Cara bayar (tunai / tempo) & siapa yang mengangkut']},
  {id:'broiler', l:'Ayam pedaging', ic:'🐔', comm:['unggas'], cons:['ayam'], prov:'broiler', mk:'ayam',
   unit:{l:'kandang broiler', size:5000, su:'ekor', per:0.8, pu:'kg karkas/ekor/bulan', u:'kg', note:'panen ±2,0 kg hidup umur ±35 hari, karkas ±72%, ±7 siklus/tahun, deplesi 5%', k:12},
   q:['agen ayam potong','ayam potong','rumah potong ayam','peternakan ayam','kandang ayam','closed house','poultry shop'],
   ideas:['Kemitraan (plasma) dengan perusahaan inti: pasar & DOC/pakan dijamin','Mandiri skala kecil + jual ke bakul/RPA lokal','Lapak/RPA kecil: potong & antar ke warung ayam geprek, katering, SPPG','Ayam kampung/pejantan untuk ceruk harga lebih tinggi'],
   risks:['Harga ayam hidup sangat fluktuatif (pasokan Jawa berlebih)','Modal kandang & listrik (closed house)','Mortalitas dan FCR menentukan untung','Ketergantungan pada satu bakul / inti'],
   ask:['Harga beli ayam hidup per kg & bobot yang diminta','Berapa ekor per hari/minggu','Asal pasokan sekarang (inti, peternak lokal, luar daerah)','Syarat: bobot, keseragaman, jam panen','Pembayaran & siapa menangkap/mengangkut']},
  {id:'ikan', l:'Ikan air tawar', ic:'🐟', comm:['ikan'], cons:['ikan_tawar','ikan_segar'], prov:'ikan', mk:'ikan',
   unit:{l:'usaha budidaya', size:2, su:'ton panen/bulan', per:1000, pu:'kg', u:'kg', note:'mis. ±20 kolam terpal/bioflok lele, panen bergilir', k:30},
   q:['pengepul ikan','agen lele','jual ikan nila','pemancingan','kolam ikan','bibit ikan','pakan ikan'],
   ideas:['Budidaya lele/nila kolam terpal atau bioflok dekat kota','Pembenihan (bibit) untuk pembudidaya sekitar','Pengepul ikan hidup ke pemancingan, pecel lele, rumah makan','Olahan: fillet patin, abon, kerupuk, ikan asap'],
   risks:['Harga pakan pelet','Kualitas air & penyakit','Harga jatuh saat panen serempak','Pasokan dari daerah sentra (mis. Kalsel untuk patin)'],
   ask:['Jenis & ukuran yang dicari (ekor/kg)','Harga beli per kg hidup','Volume harian/mingguan','Asal pasokan sekarang','Hidup atau mati, siapa mengangkut']},
  {id:'sayur', l:'Sayuran', ic:'🥬', comm:['sayur','bumbu'], cons:['sayur','cabai','bawang'], prov:null, mk:'sayur',
   unit:null,
   q:['grosir sayur','agen sayur','supplier sayur','toko tani','hidroponik'],
   ideas:['Hortikultura/hidroponik dekat kota untuk menggantikan sayur dari luar daerah','Hub agregasi & sortir untuk pasar induk, ritel modern, horeka','Langganan sayur ke katering, hotel, dapur SPPG','Cabai & bawang: gudang penyimpanan, cabai kering'],
   risks:['Mudah rusak: butuh rantai pendek atau pendingin','Harga musiman (cabai, bawang)','Hama & cuaca','Standar ritel modern (grading, kemasan)'],
   ask:['Jenis sayur yang sering kurang','Harga beli & kemasan','Volume harian','Pasokan dari mana sekarang','Syarat kualitas & pembayaran']},
  {id:'buah', l:'Buah-buahan', ic:'🍊', comm:['buah'], cons:['buah'], prov:null, mk:'buah',
   unit:null,
   q:['grosir buah','toko buah','agen buah','kebun buah'],
   ideas:['Pengumpul & sortir buah musiman (durian, jeruk, pisang)','Pasok jus/es buah, ritel modern, hotel','Olahan: keripik buah, dodol, jus kemasan','Kebun buah dengan bibit unggul / agrowisata'],
   risks:['Musiman & mudah rusak','Bersaing dengan buah dari Jawa/impor','Grading & kemasan untuk ritel'],
   ask:['Buah apa yang laku & kurang pasokan','Harga beli per kg','Volume mingguan','Asal pasokan','Syarat grade']},
  {id:'kopi', l:'Kopi', ic:'☕', comm:['kopi'], cons:['kopi'], prov:null, mk:'kopi',
   unit:null,
   q:['roastery kopi','kopi bubuk','green bean kopi','kedai kopi'],
   ideas:['Roastery kecil: pasok kedai kopi & warkop sekitar','Pascapanen (petik merah, fermentasi) untuk harga premium','Kopi bubuk merek lokal untuk oleh-oleh & ritel','Pasok green bean ke roastery kota'],
   risks:['Harga biji kopi dunia naik-turun tajam','Konsistensi mutu','Persaingan merek besar & kopi saset'],
   ask:['Biji apa yang dipakai (arabika/robusta) & asalnya','Harga beli per kg (green bean / sangrai)','Volume per bulan','Syarat mutu (kadar air, cacat)','Pembayaran']},
  {id:'sapi', l:'Sapi & kambing', ic:'🐄', comm:['daging'], cons:['sapi'], prov:'sapi', mk:'daging',
   unit:null,
   q:['jual sapi','pedagang kambing','rumah potong hewan','aqiqah','peternakan sapi','kandang sapi','kandang kambing'],
   ideas:['Penggemukan sapi/kambing (3–4 bulan) untuk RPH & musim kurban','Integrasi sapi-sawit (pakan pelepah & bungkil)','Pemasok kambing aqiqah & warung sate','Pakan: silase, konsentrat, hijauan'],
   risks:['Modal bakalan besar','Penyakit (PMK, LSD) & lalu lintas ternak','Harga tergantung musim kurban'],
   ask:['Jenis & bobot ternak yang dicari','Harga per kg hidup / per ekor','Volume per bulan & menjelang Idul Adha','Asal ternak sekarang','Syarat kesehatan (SKKH)']},
  {id:'beras', l:'Padi & beras', ic:'🌾', comm:['beras'], cons:['beras'], prov:null, mk:'beras',
   unit:null,
   q:['penggilingan padi','grosir beras','toko beras','agen beras'],
   ideas:['RMU / penggilingan modern & beras kemasan premium','Pengering gabah (dryer) & gudang','Agen beras ke warung, katering, SPPG','Beras lokal unggulan (mis. Siam) bermerek'],
   risks:['HET & kebijakan harga beras','Mutu gabah (kadar air)','Persaingan beras dari Jawa/Sulsel'],
   ask:['Jenis beras yang dicari','Harga beli per kg','Volume per minggu','Asal pasokan','Kemasan & pembayaran']},
];
const TH = Object.fromEntries(THEMES.map(t => [t.id, t]));

/* Kebutuhan per kapita per tema. key = kolom di data/konsumsi_kab.json (BPS Susenas 2024 per kab/kota);
   nat = id baris CONSUMPTION nasional (data.js) bila kab/kota tidak dikenali. */
const ITEMS = {
  telur:{l:'Telur ayam ras', u:'butir', key:['telur'], nat:'telur'},
  ayam:{l:'Daging ayam ras', u:'kg', key:['ayam'], nat:'ayam'},
  ikan_tawar:{l:'Ikan air tawar (lele, nila, mas, patin, gurame, gabus, mujair)', u:'kg', key:['ikan_tawar']},
  ikan_segar:{l:'Semua ikan & hewan air segar (termasuk laut)', u:'kg', key:['ikan_segar'], nat:'ikan'},
  sayur:{l:'Sayuran segar (tanpa bumbu)', u:'kg', key:['sayur']},
  cabai:{l:'Cabai merah, hijau & rawit', u:'kg', key:['cabai'], nat:'cabai'},
  bawang:{l:'Bawang merah, putih & bombay', u:'kg', key:['bawang'], nat:'bawang'},
  buah:{l:'Buah-buahan', u:'kg', key:['buah']},
  sapi:{l:'Daging sapi & kambing', u:'kg', key:['sapi','kambing'], nat:'sapi'},
  beras:{l:'Beras', u:'kg', nat:'beras'},
  kopi:{l:'Kopi (setara biji hijau)', u:'kg', nat:'kopi'},
};
let KAB=null;
const kabP=fetch('data/konsumsi_kab.json').then(r=>r.ok?r.json():null).then(j=>{KAB=j;return j}).catch(()=>null);
const nk=s=>String(s||'').toLowerCase().replace(/^(kabupaten|kab\.?)\s+/,'').replace(/\s+/g,' ').trim();
/** Baris konsumsi kab/kota untuk nama county dari geocoder (mis. "Kotawaringin Timur", "Kota Bogor", "Kabupaten Bogor"). */
function kabRow(county){
  if(!KAB||!county) return null; const c=nk(county); const keys=Object.keys(KAB.rows);
  const lc=new Map(keys.map(k=>[k.toLowerCase(),k])); const hit=lc.get(c)||lc.get('kota '+c.replace(/^kota\s+/,''));
  return hit?{name:hit,v:Object.fromEntries(KAB.keys.map((k,i)=>[k,KAB.rows[hit][i]]))}:null;
}
/** Kebutuhan per kapita per minggu untuk satu item: {wk, src}. */
function itemWk(id, county){
  const it=ITEMS[id]; if(!it) return null;
  const row=it.key?kabRow(county):null;
  if(row){const wk=it.key.reduce((a,k)=>a+(row.v[k]||0),0);return {wk,src:'Susenas 2024 '+(/^kota\s/i.test(row.name)?row.name:'Kab. '+row.name)}}
  if(it.nat){const c=D.CONSUMPTION.find(x=>x.id===it.nat);if(c)return {wk:c.wk,src:it.nat==='kopi'?'USDA FAS (nasional)':'Susenas 2024 (nasional)'}}
  if(KAB&&it.key){const wk=it.key.reduce((a,k)=>a+(KAB.mean[KAB.keys.indexOf(k)]||0),0);return {wk,src:'rata-rata kab/kota Susenas 2024'}}
  return null;
}

/* Konsumsi tambahan untuk tema (melengkapi CONSUMPTION di data.js). Sumber di CONS_EXTRA_SRC. */
const CONS_EXTRA = [
  {id:'kopi', l:'Kopi (setara biji hijau)', comm:'kopi', wk:4.81e6*60/284.44e6/52.143, u:'kg'},
];
const CONS_EXTRA_SRC = [{l:'USDA FAS — Indonesia Coffee Annual 2025: konsumsi domestik 4,81 juta karung 60 kg (2025/26), dibagi penduduk BPS 2025', u:'https://www.fas.usda.gov/data/indonesia-coffee-annual-8'}];

/* Produksi provinsi (ton) & penduduk 2025 (ribu jiwa) — untuk rasio pasokan relatif (LQ produksi per kapita).
   telur: telur ayam petelur 2025; broiler: daging ayam ras pedaging 2025; sapi: daging sapi 2025 (Ditjen PKH via BPS, angka sementara);
   ikan: budidaya lele+nila+patin+mas 2024 (BPS); pop: BPS proyeksi 2025. */
const PROV = {
  'DKI Jakarta':      {pop:10678.0, telur:0, broiler:0, sapi:16360.02, ikan:1683},
  'Jawa Barat':       {pop:50759.0, telur:714346.90, broiler:935839.82, sapi:80333.70, ikan:806455},
  'Jawa Tengah':      {pop:38233.9, telur:812197.86, broiler:787170.92, sapi:80520.58, ikan:316636},
  'DI Yogyakarta':    {pop:3781.5, telur:112775.76, broiler:70089.44, sapi:9619.66, ikan:81915},
  'Jawa Timur':       {pop:42089.3, telur:2028535.77, broiler:543158.29, sapi:100852.70, ikan:251073},
  'Banten':           {pop:12537.4, telur:314790.62, broiler:248695.73, sapi:14351.82, ikan:27386},
  'Kalimantan Barat': {pop:5766.0, telur:92218.09, broiler:71684.92, sapi:3419.94, ikan:55965},
  'Kalimantan Tengah':{pop:2845.0, telur:5063.44, broiler:40131.14, sapi:2343.29, ikan:96392},
  'Kalimantan Selatan':{pop:4323.3, telur:114010.26, broiler:123330.50, sapi:6749.88, ikan:87602},
  'Kalimantan Timur': {pop:4267.6, telur:34771.29, broiler:75408.80, sapi:6443.24, ikan:76698},
  'Kalimantan Utara': {pop:749.4, telur:1744.54, broiler:5838.71, sapi:576.01, ikan:551},
  'Indonesia':        {pop:284438.8, telur:6313544.84, broiler:4061174.27, sapi:499149.96, ikan:3626847},
};
const PROV_RE = [
  [/jakarta/i,'DKI Jakarta'],[/jawa barat|west java/i,'Jawa Barat'],[/jawa tengah|central java/i,'Jawa Tengah'],
  [/yogyakarta/i,'DI Yogyakarta'],[/jawa timur|east java/i,'Jawa Timur'],[/banten/i,'Banten'],
  [/kalimantan barat|west kalimantan/i,'Kalimantan Barat'],[/kalimantan tengah|central kalimantan/i,'Kalimantan Tengah'],
  [/kalimantan selatan|south kalimantan/i,'Kalimantan Selatan'],[/kalimantan timur|east kalimantan/i,'Kalimantan Timur'],
  [/kalimantan utara|north kalimantan/i,'Kalimantan Utara'],
];
const PROV_SRC = [
  {l:'BPS — Produksi telur ayam petelur menurut provinsi (2025)', u:'https://www.bps.go.id/id/statistics-table/2/NDkxIzI=/produksi-telur-ayam-petelur-menurut-provinsi--ton-.html'},
  {l:'BPS — Produksi daging ayam ras pedaging menurut provinsi (2025)', u:'https://www.bps.go.id/id/statistics-table/2/NDg4IzI=/produksi-daging-ayam-ras-pedaging-menurut-provinsi.html'},
  {l:'BPS — Produksi daging sapi menurut provinsi (2025)', u:'https://www.bps.go.id/id/statistics-table/2/NDgwIzI=/produksi-daging-sapi-menurut-provinsi.html'},
  {l:'BPS — Produksi perikanan budidaya menurut komoditas utama (2024)', u:'https://www.bps.go.id/id/statistics-table/2/MTUxMyMy/produksi-perikanan-budidaya-menurut-komoditas-utama.html'},
  {l:'BPS — Penduduk menurut provinsi (2025)', u:'https://www.bps.go.id/id/statistics-table/3/V1ZSbFRUY3lTbFpEYTNsVWNGcDZjek53YkhsNFFUMDkjMyMwMDAw/jumlah-penduduk--laju-pertumbuhan-penduduk--distribusi-persentase-penduduk--kepadatan-penduduk--rasio-jenis-kelamin-penduduk-menurut-provinsi.html?year=2025'},
];
function provOf(text){const t=String(text||'');for(const [re,k] of PROV_RE) if(re.test(t)) return k; return null}
/** Rasio produksi per kapita provinsi terhadap nasional (1 = setara rata-rata nasional; <1 = cenderung kekurangan). */
function provLQ(prov, key){
  const p=PROV[prov], n=PROV.Indonesia; if(!p||!key||p[key]==null) return null;
  return (p[key]/p.pop)/(n[key]/n.pop);
}

/* ---------- daftarkan model ke PPDATA agar lensa Offtaker & Konsumen mengenalinya ---------- */
const COMM_OF = {petelur:'unggas', broiler:'unggas', ikan:'ikan', sayur:'sayur', buah:'buah', kopi:'kopi', sapi:'daging', beras:'beras'};
const ROLE_OT = {off:'buy', input:'sup', prod:'prod'};
const iIndustri = D.OFF_TYPES.findIndex(o => o.id === 'industri');
SHOP_MODELS.forEach(m => {
  m.c = [...new Set(Object.keys(m.t).map(k => COMM_OF[k]).filter(Boolean))];
  if (m.role === 'end') {
    if (!D.CT[m.id]) { const ct = {id:m.id, l:m.l, c:m.c, w:m.w*.6, model:true}; D.CONS_TYPES.push(ct); D.CT[m.id] = ct; }
  } else if (!D.OT[m.id]) {
    const ot = {id:m.id, l:m.l, re:/$^/, c:m.c, model:true, role:ROLE_OT[m.role]};
    D.OFF_TYPES.splice(D.OFF_TYPES.findIndex(o => o.id === 'industri'), 0, ot); D.OT[m.id] = ot;
  }
});
D.CONSUMPTION.push(...CONS_EXTRA.filter(c => !D.CONSUMPTION.some(x => x.id === c.id)));
D.CONS_SRC.push(...CONS_EXTRA_SRC);

/* Bobot tema untuk jenis lama di data.js (offtaker & konsumen institusi). role: off|input|prod|end */
const LEGACY = {
  o:{rph:['off',{sapi:1,broiler:.4},2],pakan:['input',{broiler:1,petelur:1,ikan:.6,sapi:.5},1.5],ikan:['off',{ikan:.5},1.5],
     padi:['off',{beras:1},2],koperasi:['off',{beras:.6,sayur:.4,kopi:.6,petelur:.3},1],gudang:['off',{beras:.3,sayur:.3,buah:.3},.6],
     saprotan:['input',{sayur:1,buah:.8,kopi:.6,beras:.8},1.2],pangan:['off',{petelur:.5,broiler:.4,sayur:.3,ikan:.3},1],
     es:['input',{ikan:.4},.5],peternakan:['prod',{},1]},
  n:{sppg:['end',{petelur:1,broiler:1,sayur:1,buah:.8,ikan:.8,beras:1},3],katering:['end',{petelur:.8,broiler:1,sayur:1,ikan:.6,beras:1},2],
     pesantren:['end',{petelur:.8,broiler:.6,sayur:.8,ikan:.6,beras:1},2],rs:['end',{petelur:.6,broiler:.6,sayur:.8,buah:.8,ikan:.5,beras:.6},1.5],
     militer:['end',{petelur:.6,broiler:.6,sayur:.6,beras:.8},1.2],hotel:['end',{petelur:.6,broiler:.6,sayur:.8,buah:.8,kopi:.4,ikan:.4},1.2],
     kampus:['end',{kopi:.3},.5],foodcourt:['end',{broiler:.5,petelur:.3,sayur:.3,kopi:.2},1],resto:['end',{broiler:.4,sayur:.3,ikan:.3,petelur:.2,kopi:.1},.5],
     bakery:['end',{petelur:1},1.2]},
};

window.REJEKI_TEMA = {ITEMS, itemWk, kabRow, kabP, SHOP_MODELS, MM, THEMES, TH, HINT, classify, QUICK, PROV, PROV_SRC, provOf, provLQ, LEGACY, norm};
})();

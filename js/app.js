/* REJEKI — aplikasi (tiga lensa: pasar fisik, offtaker, konsumen) */
(() => {
const {COMM,CM,TYPE_DEF,OFF_TYPES,OT,MB_MARKET,MB_OFF,MB_FALLBACK_OT,REGIONS,SEED,OPP,PRICE_LINKS,CONS_TYPES,CT,CONSUMPTION,CONS_SRC} = window.PPDATA;
const POP = window.REJEKI_POP;
const TEMA = window.REJEKI_TEMA, OVT = window.REJEKI_OVT, ATLAS = window.REJEKI_ATLAS, LAHAN = window.REJEKI_LAHAN;
const {THEMES,TH,MM,LEGACY}=TEMA;

/* ---------- util ---------- */
const $ = s=>document.querySelector(s);
const $$ = s=>[...document.querySelectorAll(s)];
const esc = v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = {get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const rad = x=>x*Math.PI/180;
function hav(a,b,c,d){const dl=rad(c-a),dn=rad(d-b);const h=Math.sin(dl/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(h))}
const fmtKm = d=>d<1?Math.round(d*1000)+' m':d.toFixed(d<10?1:0)+' km';
const fmtMin = s=>s==null?'':(s<60?'<1 mnt':Math.round(s/60)+' mnt');
const fmtRp = n=>n==null||n===''?'-':'Rp '+Math.round(+n).toLocaleString('id-ID');
const fmtN = n=>n==null?'–':Math.round(n).toLocaleString('id-ID');
const fmtBig = n=>n==null?'–':n>=1e9?(n/1e9).toFixed(n>=1e10?0:1).replace('.',',')+' M':n>=1e6?(n/1e6).toFixed(n>=1e7?0:1).replace('.',',')+' jt':n>=1e4?Math.round(n/1e3)+' rb':fmtN(n);
const fmtRpBig = n=>n==null||!isFinite(n)?'–':'Rp '+fmtBig(n);
const WK2MO = 365/7/12;
const fmtVol=(v,u)=>u==='kg'&&v>=10000?'±'+fmtBig(v/1000)+' ton':'±'+fmtBig(v)+' '+u;
const norm = s=>String(s||'').toLowerCase().replace(/^(pasar|toko|kios|ud\.?|cv\.?|pt\.?)\s+/,'').replace(/[^a-z0-9]/g,'').slice(0,10);
const sleep = ms=>new Promise(r=>setTimeout(r,ms));
let stT=0;
function status(msg,err){const s=$('#status');s.textContent=msg||'';s.classList.toggle('err',!!err);clearTimeout(stT);if(msg&&!err&&!/…$|…\s/.test(msg))stT=setTimeout(()=>{if(s.textContent===msg)s.textContent=''},msg.length>120?14000:9000)}
function prog(p){$('#prog').style.width=(p==null?0:Math.min(100,p))+'%';if(p>=100)setTimeout(()=>$('#prog').style.width='0',600)}
function download(name,text,type){const b=new Blob([text],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
const csvCell = v=>{v=String(v??'');return /[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const waLink = p=>{const d=String(p||'').replace(/[^\d]/g,'').replace(/^0/,'62');return d.length>8?'https://wa.me/'+d:''};
async function pool(tasks,n,onDone){let i=0;const out=[];async function w(){while(i<tasks.length){const k=i++;try{out[k]=await tasks[k]()}catch(e){out[k]={error:e}}onDone&&onDone()}}await Promise.all(Array.from({length:Math.min(n,tasks.length)},w));return out}

const RINGS=[5,10,15,25,50], BANDS=[15,30,45,60];
const PASARAN=['Legi','Pahing','Pon','Wage','Kliwon'];
const TODAY_PAS=(()=>{const n=new Date();const d=Math.round((Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())-Date.UTC(1945,7,17))/864e5);return PASARAN[((d%5)+5)%5]})();
const HARI=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date().getDay()];

/* ---------- konfigurasi ---------- */
const CFG = Object.assign({mbToken:window.PP_MAPBOX_DEFAULT||'',useOSM:true,useOVT:true,useAtlas:true,lahanCrop:'padi',useMB:true,usePop:true,tema:'petelur',units:{},mbDepth:'standar',gkey:LS.get('gkey',''),akey:'',amodel:'claude-sonnet-5-5',cluster:true,heat:false,showCons:true,theme:'',prices:{},biz:{role:'jual',comm:'sayur',kw:'',cons:true}}, LS.get('cfg',{}));
if(!CFG.mbToken) CFG.mbToken=window.PP_MAPBOX_DEFAULT||'';
if(!CFG.prices) CFG.prices={};
const saveCfg=()=>LS.set('cfg',CFG);
const applyTheme=()=>{if(CFG.theme)document.documentElement.dataset.theme=CFG.theme;else delete document.documentElement.dataset.theme};
applyTheme();

/* ---------- state ---------- */
const S = {center:null,label:'',admin:'',region:null,mode:'radius',radius:15,minutes:30,profile:'driving',iso:null,area:0,
  markets:[],offs:[],cons:[],demand:null,pop:null,scanned:false,f:{kind:'',band:0,type:'',comm:'',q:'',sort:'d',ot:'',orole:'',ct:''},route:LS.get('route',[]),trip:null,reviews:{},gplaces:[],textHits:[],textKey:'',biz:null,tf:{role:''}};

/* ---------- peta ---------- */
// migrasi pengaturan lama
if(CFG.heat===true) CFG.heat='pasar'; else if(CFG.heat===false) CFG.heat='';
if(!CFG.show) CFG.show={pasar:true,ped:true,buy:true,sup:true,prod:true,log:true,cons:CFG.showCons!==false};
if(CFG.base==null) CFG.base='auto'; if(CFG.lyrOp==null) CFG.lyrOp=.8; if(CFG.showArea==null) CFG.showArea=true; if(CFG.showRoute==null) CFG.showRoute=true;
const map = L.map('map',{zoomControl:false,preferCanvas:false,attributionControl:true}).setView([-4.5,110.5],5);
map.attributionControl.setPrefix(false);
map.createPane('thematic').style.zIndex=350;           // raster tematik: di atas peta dasar, di bawah area & titik
const lblPane=map.createPane('labels'); lblPane.style.zIndex=460; lblPane.classList.add('leaflet-labels-pane'); // label di atas data
const ESRI=(base,ref)=>L.layerGroup([L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${base}/MapServer/tile/{z}/{y}/{x}`,{maxNativeZoom:16,maxZoom:20,attribution:'Peta dasar © Esri, HERE, Garmin, © OpenStreetMap'}),L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${ref}/MapServer/tile/{z}/{y}/{x}`,{maxNativeZoom:16,maxZoom:20,pane:'labels'})]);
const mbTiles = id=>L.tileLayer(`https://api.mapbox.com/styles/v1/mapbox/${id}/tiles/512/{z}/{x}/{y}@2x?access_token=${CFG.mbToken}`,{tileSize:512,zoomOffset:-1,maxZoom:20,attribution:'© Mapbox © OpenStreetMap'});
/** Peta dasar. Terang/gelap memakai label terpisah di atas lapisan tematik (praktik standar peta tematik). */
const BASES=[
  {id:'auto',l:'Otomatis',sw:'linear-gradient(135deg,#f2f2ef 50%,#262b2e 50%)'},
  {id:'light',l:'Terang',sw:'#e9e9e6',mk:()=>ESRI('Canvas/World_Light_Gray_Base','Canvas/World_Light_Gray_Reference')},
  {id:'dark',l:'Gelap',sw:'#2b3134',mk:()=>ESRI('Canvas/World_Dark_Gray_Base','Canvas/World_Dark_Gray_Reference')},
  {id:'street',l:'Jalan',sw:'linear-gradient(135deg,#f6f1e6 40%,#f7c77b 40% 52%,#e9e5dc 52%)',mk:()=>CFG.mbToken?mbTiles('streets-v12'):L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'})},
  {id:'sat',l:'Satelit',sw:'linear-gradient(135deg,#3d5a2a,#7a8a52 50%,#2e4a5e)',mk:()=>CFG.mbToken?mbTiles('satellite-streets-v12'):L.layerGroup([L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Citra © Esri, Maxar, Earthstar'}),L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,pane:'labels'})])},
  {id:'topo',l:'Topografi',sw:'repeating-radial-gradient(circle at 30% 60%,#d9e8c4 0 6px,#c8d9a8 6px 7px)',mk:()=>L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)'})},
];
const isDark=()=>CFG.theme?CFG.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
let baseL=null, baseOn='';
function setBase(id){
  if(id) {CFG.base=id; saveCfg()}
  const eff=CFG.base==='auto'?(isDark()?'dark':'light'):CFG.base;
  if(eff!==baseOn){ if(baseL) map.removeLayer(baseL); const B=BASES.find(b=>b.id===eff)||BASES[1]; baseL=B.mk().addTo(map); baseOn=eff; }
  $$('#basegrid button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.base===CFG.base));
}
$('#basegrid').innerHTML=BASES.map(b=>`<button type="button" data-base="${b.id}" aria-pressed="false"><i style="background:${b.sw}"></i>${esc(b.l)}</button>`).join('');
setBase();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>setBase());
const areaL=L.layerGroup(), offL=L.layerGroup().addTo(map), consL=L.layerGroup().addTo(map), routeL=L.layerGroup(), temaL=L.layerGroup().addTo(map);
if(CFG.showArea) areaL.addTo(map); if(CFG.showRoute) routeL.addTo(map);
let mkL=null, heatL=null, meM=null;
function makeMkLayer(){if(mkL)map.removeLayer(mkL);mkL=CFG.cluster&&L.markerClusterGroup?L.markerClusterGroup({maxClusterRadius:40,disableClusteringAtZoom:15,showCoverageOnHover:false}):L.layerGroup();if(!S.temaMode)mkL.addTo(map)}
makeMkLayer();
const meIcon=L.divIcon({className:'',html:'<div class="pin-me"></div>',iconSize:[20,20]});
$('#zin').addEventListener('click',()=>map.zoomIn()); $('#zout').addEventListener('click',()=>map.zoomOut());
$('#mfit').addEventListener('click',()=>{if(S.center)fitArea();else status('Pilih titik dulu.')});

function drawArea(){
  areaL.clearLayers(); if(!S.center) return;
  if(S.mode==='time'&&S.iso){
    const cols={15:'#0b5d63',30:'#11806a',45:'#a87b12',60:'#b4441f'};
    S.iso.features.slice().sort((a,b)=>b.properties.contour-a.properties.contour).forEach(f=>{
      L.geoJSON(f,{style:{color:cols[f.properties.contour]||'#0b5d63',weight:2,fillOpacity:.06},interactive:false}).addTo(areaL);
      const ring=f.geometry.coordinates[0]; const top=ring.reduce((a,b)=>b[1]>a[1]?b:a);
      L.tooltip({permanent:true,direction:'top',className:'ringlbl'}).setLatLng([top[1],top[0]]).setContent(f.properties.contour+' mnt').addTo(areaL);
    });
    return;
  }
  RINGS.filter(r=>r<=S.radius).forEach(r=>{
    L.circle([S.center.lat,S.center.lng],{radius:r*1000,color:'#0b5d63',weight:r===S.radius?2:1,dashArray:r===S.radius?null:'4 6',fill:r===S.radius,fillOpacity:.04,interactive:false}).addTo(areaL);
    L.tooltip({permanent:true,direction:'center',className:'ringlbl'}).setLatLng([S.center.lat+r/111.32,S.center.lng]).setContent(r+' km').addTo(areaL);
  });
}

/* ---------- titik pusat & wilayah ---------- */
function fitArea(){if(!S.center)return;const r=S.mode==='time'?(S.searchR||20):S.radius;const sh=isSheet()?$('#panel').offsetHeight:0;map.fitBounds(L.latLng(S.center.lat,S.center.lng).toBounds(r*2000),{paddingTopLeft:[16,56],paddingBottomRight:[isSheet()?56:66,sh+16]})}
function setCenter(lat,lng,label,autoscan){
  if(!S.center||hav(S.center.lat,S.center.lng,lat,lng)>0.5){S.textHits=[];S.textKey=''}
  S.center={lat,lng}; S.label=label||''; S.region=null; S.iso=null; S.trip=null; routeL.clearLayers();
  if(meM) meM.setLatLng([lat,lng]); else meM=L.marker([lat,lng],{icon:meIcon,zIndexOffset:1000,keyboard:false}).addTo(map);
  drawArea(); fitArea(); renderWhere(); detectRegion(lat,lng);
  if(autoscan) scan(); else status('Titik dipilih. Tekan "Pindai area".');
}
function nearestRegion(lat,lng){let best=null,bd=1e9;for(const r of REGIONS){const d=hav(lat,lng,r.center[0],r.center[1]);if(d<bd){bd=d;best=r}}return bd<350?best:null}
async function detectRegion(lat,lng){
  let reg=null,admin='';
  try{
    const j=await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&accept-language=id`)).json();
    const a=j.address||{}; const county=a.county||a.city||a.regency||a.municipality||''; const state=a.state||'';
    admin=[a.city_district||a.suburb||a.village||a.town||'',county,state].filter(Boolean).join(', '); S._county=a.county||a.city||a.regency||'';
    reg=REGIONS.find(R=>R.match.test(county))||REGIONS.find(R=>R.prov&&R.prov.test(state));
  }catch(e){
    if(CFG.mbToken){try{const j=await (await fetch(`https://api.mapbox.com/search/geocode/v6/reverse?longitude=${lng}&latitude=${lat}&language=id&access_token=${CFG.mbToken}`)).json();
      const c=j.features?.[0]?.properties?.context||{}; const county=c.place?.name||c.district?.name||''; const state=c.region?.name||'';
      admin=[c.locality?.name||'',county,state].filter(Boolean).join(', '); S._county=county;
      reg=REGIONS.find(R=>R.match.test(county))||REGIONS.find(R=>R.prov&&R.prov.test(state));}catch(e2){}}
  }
  if(!S.center||S.center.lat!==lat) return;
  S.region=reg||nearestRegion(lat,lng); S.admin=admin; S.county=S._county||'';
  if(!S.label||/^(Titik di peta|Lokasi saya|Titik terakhir)$/.test(S.label)) S.label=admin||S.label;
  renderWhere(); renderRegion(); if(S.scanned){renderKom();renderOpp();renderKpi();renderCons();renderTema()}
}
function renderWhere(){
  if(!S.center){$('#where').innerHTML='<span>Titik belum dipilih</span>';return}
  const area=S.mode==='time'?`${S.minutes} mnt ${({driving:'berkendara',cycling:'bersepeda',walking:'jalan kaki'})[S.profile]}`:`radius ${S.radius} km`;
  $('#where').innerHTML=`<span><strong>${esc(S.label||'Titik terpilih')}</strong></span><span>${S.center.lat.toFixed(4)}, ${S.center.lng.toFixed(4)} · ${esc(area)}</span>${S.region?`<span>Profil: <strong>${esc(S.region.name)}</strong></span>`:''}<span>Hari ini ${esc(HARI)} ${esc(TODAY_PAS)}</span>`;
}

/* ---------- Overpass ---------- */
const OVERPASS=['https://overpass-api.de/api/interpreter','https://overpass.private.coffee/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
let opBest=LS.get('opBest',0);
async function qhash(q){const b=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(q));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function overpass(q){
  // cache 24 jam per kueri (Cache Storage), agar pindai ulang titik yang sama instan dan hemat server publik
  let cache=null,key=null;
  try{if(window.caches&&crypto.subtle){cache=await caches.open('rejeki-osm');key='https://rejeki.cache/osm/'+await qhash(q);const hit=await cache.match(key);if(hit&&Date.now()-(+hit.headers.get('x-at')||0)<864e5)return await hit.json()}}catch(e){}
  let last; const order=[...OVERPASS.slice(opBest),...OVERPASS.slice(0,opBest)];
  for(const u of order){
    try{const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),40000);
      const r=await fetch(u,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:ctl.signal});
      clearTimeout(t); if(!r.ok) throw new Error('HTTP '+r.status);
      const txt=await r.text(); if(txt[0]!=='{') throw new Error('bukan JSON'); const j=JSON.parse(txt);
      if(j.remark&&/runtime error|timed out|out of memory/i.test(j.remark)&&!(j.elements||[]).length) throw new Error(j.remark);
      const bi=OVERPASS.indexOf(u); if(bi!==opBest){opBest=bi;LS.set('opBest',bi)}
      try{if(cache)await cache.put(key,new Response(txt,{headers:{'content-type':'application/json','x-at':String(Date.now())}}))}catch(e){}
      return j;
    }catch(e){last=e}
  }
  throw last||new Error('Overpass gagal');
}
const around=(lat,lng,km)=>`(around:${Math.round(km*1000)},${lat.toFixed(5)},${lng.toFixed(5)})`;
function qMain(lat,lng,km){const a=around(lat,lng,km);return `[out:json][timeout:90];
(
 nwr${a}["amenity"="marketplace"];
 nwr${a}["shop"~"^(wholesale|supermarket|seafood|greengrocer|butcher|farm|agrarian)$"]["name"];
 nwr${a}["name"~"^(pasar|pusat grosir|tpi |tempat pelelangan)",i];
 nwr${a}["man_made"="works"];
 nwr${a}["industrial"];
 nwr${a}["landuse"="industrial"]["name"];
 nwr${a}["building"~"^(warehouse|industrial)$"]["name"];
 nwr${a}["harbour"];
 nwr${a}["landuse"="port"];
 nwr${a}["amenity"="ferry_terminal"];
 nwr${a}["name"~"(PKS|pabrik|mill|penggilingan|gudang|bulog|koperasi|KUD|cold storage|pelelangan|tapioka|crumb|pengepul|distributor|pelabuhan|dermaga|RPH|rumah potong)",i];
 nwr${a}["shop"~"^(butcher|seafood|greengrocer|coffee|frozen_food|agrarian|farm)$"]["name"];
 nwr${a}["name"~"(telur|telor|ayam potong|agen|grosir|bakul|supplier|poultry|pakan|bibit|benih|peternakan|kolam|pemancingan|sayur|buah|roastery|kopi bubuk|beras|sembako|frozen|daging|ikan|kandang|closed? ?house|close house|bebek|puyuh|kambing|sapi)",i];
 nwr${a}["landuse"~"^(animal_keeping|farmyard|aquaculture)$"]["name"];
);
out center tags 4000;`}
/* Lensa konsumen: hitungan sinyal permintaan + daftar pembeli akhir besar (satu kueri, beberapa keluaran) */
const DEM_KEYS=['food','hotel','school','uni','health','shop','place','ibadah'];
function qCons(lat,lng,km){const a=around(lat,lng,km), a2=around(lat,lng,Math.min(km,8));return `[out:json][timeout:90];
nwr${a}["amenity"~"^(restaurant|cafe|fast_food|food_court)$"];out count;
nwr${a}["tourism"~"^(hotel|guest_house|motel|hostel|resort)$"];out count;
nwr${a}["amenity"~"^(school|kindergarten)$"];out count;
nwr${a}["amenity"~"^(college|university)$"];out count;
nwr${a}["amenity"~"^(hospital|clinic|doctors)$"];out count;
nwr${a}["shop"~"^(convenience|supermarket|general|kiosk)$"];out count;
node${a}["place"~"^(village|hamlet|suburb|neighbourhood|town|city)$"];out count;
nwr${a}["amenity"="place_of_worship"];out count;
(
 nwr${a}["tourism"~"^(hotel|resort|motel|guest_house)$"]["name"];
 nwr${a}["amenity"~"^(hospital|college|university|food_court)$"]["name"];
 nwr${a}["craft"="caterer"];
 nwr${a}["landuse"="military"]["name"];
 nwr${a}["name"~"(SPPG|dapur (MBG|gizi|sehat)|makan bergizi|pemenuhan gizi|katering|catering|jasa boga|pesantren|ponpes|asrama|yonif|kodim|batalyon|brimob)",i];
);
out center tags 1500;
nwr${a2}["amenity"~"^(restaurant|cafe|fast_food)$"]["name"];
nwr${a2}["shop"="bakery"]["name"];
out center tags 700;`}
function consType(t,name){
  const n=name||'';
  for(const c of CONS_TYPES) if(c.re&&c.re.test(n)) return c.id;
  if(t.craft==='caterer') return 'katering';
  if(t.amenity==='hospital') return 'rs';
  if(t.amenity==='college'||t.amenity==='university') return 'kampus';
  if(t.amenity==='food_court') return 'foodcourt';
  if(t.tourism) return 'hotel';
  if(t.landuse==='military'||t.military) return 'militer';
  if(t.shop==='bakery') return 'bakery';
  if(/^(restaurant|cafe|fast_food)$/.test(t.amenity||'')) return 'resto';
  return null;
}
const isMarketTag=(t,n)=>t.amenity==='marketplace'||/^(wholesale|supermarket|seafood|greengrocer|butcher|farm|agrarian)$/.test(t.shop||'')||/^(pasar|peken|pusat grosir|tpi |tempat pelelangan)/i.test(n);
function marketType(t,name){
  const n=(name||'').toLowerCase();
  if(/pasar induk/.test(n)) return 'induk';
  if(/ikan|\btpi\b|pelelangan|seafood/.test(n)||t.shop==='seafood') return 'ikan';
  if(/hewan|ternak|unggas|\bsapi\b|daging/.test(n)||t.shop==='butcher') return 'hewan';
  if(/sayur/.test(n)||t.shop==='greengrocer') return 'sayur';
  if(/buah/.test(n)) return 'buah';
  if(/grosir|agen\b|distributor/.test(n)||t.shop==='wholesale') return 'grosir';
  if(/malam|night|kuliner|senggol/.test(n)) return 'malam';
  if(t.shop==='supermarket'||/mart\b|swalayan|hypermart|supermarket|indomaret|alfamart/.test(n)) return 'modern';
  return 'tradisional';
}
function offType(txt,fallback){const o=OFF_TYPES.find(x=>x.id!=='industri'&&x.re.test(txt));return o?o.id:(fallback||'industri')}
const SUPPLY_OT=new Set(['saprotan','peternakan','pakan']);
function offRole(o){const r=OT[o.ot]?.role;if(r==='sup'||SUPPLY_OT.has(o.ot))return o.ot==='peternakan'?'prod':'sup';if(r==='prod')return 'prod';if(/^(logistik|pelabuhan)$/.test(o.ot))return 'log';return 'buy'}
const SPECIFIC_OT=new Set(['pks','karet','padi','tapioka','ikan','kelapa','kayu','rph','es','pakan']);
const GENERIC_OT=new Set(['industri','gudang','logistik']);
/* Kategori Overture/Google → jenis konsumen institusi (lihat routeOther di scan) */
const OVT_CT={caterer:'katering',catering_service:'katering',catering:'katering',hospital:'rs',childrens_hospital:'rs',hotel:'hotel',resort:'hotel',motel:'hotel',lodging:'hotel',religious_school:'pesantren',boarding_school:'pesantren',military_site:'militer',military_base:'militer',food_court:'foodcourt',cafeteria:'foodcourt'};
const RS_N=/rumah sakit|\brsu?d?\b|\brsia?\b|\brsu[a-z]*\b|\brskia\b|hospital/i;
const OTHER_EX=/dinas|\bbadan\b|balai|lembaga|yayasan|pendidikan|fraksi|\bdp[dwrc]\b|dprd|partai|universitas|fakultas|kolam renang|swimming|simpan pinjam|\bksp|\bbmt\b|kredit|plaza|\bitc\b|lapangan|parkir|villa|volley|\bkp\b|kampung|perumnas|supermarket|angkringan|burung|aquarium|akuarium|\bkoi\b|cupang|guppy/i;
const PROC_N=/pabrik|gudang|pengepul|\bagen\b|grosir|supplier|distributor|pengolah|industri|\bpt\b|\bcv\b|\bud\b|cold storage|pelelangan|\btpi\b|\bppi\b|kopra|crumb|remah|sawmill|bulog|\bpabrik\b/i;
const PKS_N=/\bpt\b|mill|pabrik|kelapa sawit|palm oil|\bpks\b.*sawit|sawit.*\bpks\b/i;
const HOTEL_N=/\bhotel\b|resort|\binn\b|penginapan|losmen|wisma|guest ?house|cottage|motel/i;
const JUNK=/bengkel|pulsa|\bcell(ular)?\b|phone|ponsel|interior|furnitur|mebel|salon|laundry|gun ?shop|senjata|\bbank\b|leasing|finance|adira|showroom|dealer|percetakan|printing|sablon|konveksi|\bpool\b|travel|rental|apotek|optik|elektronik|komputer|aluminium|\bkaca\b|bangunan|baja ringan|las\b|variasi|ban\b|oli\b|spare ?part|parfum|kosmetik|fashion|butik|hijab|sepatu|tas\b|jam\b|emas|perhiasan|studio|foto|event|wedding|dekorasi|meubel|springbed|asuransi|notaris|kantor|sekolah|masjid|gereja/i;

/* ---------- Mapbox ---------- */
function mbGrid(lat,lng,R){
  const n = CFG.mbDepth==='hemat'?1 : CFG.mbDepth==='detail'?(R<=5?2:R<=15?3:R<=30?4:5) : (R<=5?1:R<=15?2:3);
  const dLat=R/111.32, dLng=R/(111.32*Math.cos(rad(lat))); const cells=[];
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const a=lat-dLat+2*dLat*i/n, b=lat-dLat+2*dLat*(i+1)/n, c=lng-dLng+2*dLng*j/n, d=lng-dLng+2*dLng*(j+1)/n;
    const cl=(a+b)/2, cg=(c+d)/2; if(hav(lat,lng,cl,cg)>R*1.45) continue; cells.push([c,a,d,b,cg,cl]);
  }
  return cells;
}
function mbInfo(){const R=S.mode==='time'?(S.searchR||25):S.radius;const n=mbGrid(-2,112,R).length*(MB_MARKET.length+MB_OFF.length);$('#mbinfo').textContent=`Perkiraan ${n} permintaan Mapbox Search per pindaian pada jangkauan saat ini (kuota gratis Mapbox berlaku per bulan).`}
const MBC=new Map();
async function mbSearch(lat,lng,R,onP){
  S.mbLimited=false;
  const cells=mbGrid(lat,lng,R); const tasks=[];
  for(const cat of [...MB_MARKET,...MB_OFF]) for(const c of cells) tasks.push(async()=>{
    const u=`https://api.mapbox.com/search/searchbox/v1/category/${cat}?access_token=${CFG.mbToken}&language=id&limit=25&country=id&proximity=${c[4].toFixed(5)},${c[5].toFixed(5)}&bbox=${c.slice(0,4).map(v=>v.toFixed(5)).join(',')}`;
    const key=cat+'|'+c.slice(0,4).map(v=>v.toFixed(3)).join(',');
    if(MBC.has(key)) return {cat,f:MBC.get(key)};
    for(let k=0;k<4;k++){
      const r=await fetch(u); if(r.status===401||r.status===403) throw new Error('token');
      if(r.status===429){await sleep(1200*(k+1)+Math.random()*400);continue}
      if(!r.ok) return {cat,f:[]}; const j=await r.json(); const f=j.features||[]; MBC.set(key,f); return {cat,f};
    }
    return {cat,f:[],limited:true};
  });
  let done=0; const res=await pool(tasks,4,()=>onP&&onP(++done/tasks.length));
  if(res.some(x=>x?.limited)) S.mbLimited=true;
  if(res.some(x=>x?.error?.message==='token')&&!res.some(x=>x?.f?.length)) throw new Error('Token Mapbox ditolak');
  const seen=new Map();
  res.forEach(x=>{if(!x||!x.f)return;x.f.forEach(f=>{const p=f.properties||{};const id=p.mapbox_id||(p.name+f.geometry.coordinates);if(!seen.has(id))seen.set(id,{cat:x.cat,f});else seen.get(id).cats=(seen.get(id).cats||[]).concat(x.cat)})});
  return [...seen.values()];
}
/* Pencarian teks Mapbox untuk pembeli institusi yang jarang punya kategori sendiri (dapur SPPG, katering) */
async function mbText(lat,lng,R){
  const dLat=R/111.32, dLng=R/(111.32*Math.cos(rad(lat)));
  const bbox=[lng-dLng,lat-dLat,lng+dLng,lat+dLat].map(v=>v.toFixed(5)).join(',');
  const out=[];
  for(const q of ['SPPG','dapur MBG','katering','catering']){
    try{
      const r=await fetch(`https://api.mapbox.com/search/searchbox/v1/forward?q=${encodeURIComponent(q)}&access_token=${CFG.mbToken}&language=id&limit=10&country=id&types=poi&proximity=${lng.toFixed(5)},${lat.toFixed(5)}&bbox=${bbox}`);
      if(!r.ok) continue; const j=await r.json(); (j.features||[]).forEach(f=>out.push(f));
    }catch(e){}
  }
  return out;
}
function hoursToday(md){
  const p=md?.open_hours?.periods; if(!p||!p.length) return '';
  if(p.length===1&&p[0].open?.time==='0000'&&!p[0].close) return 'Buka 24 jam';
  const d=new Date().getDay(); const t=p.find(x=>x.open?.day===d); if(!t) return 'Tutup hari ini';
  const f=s=>s?s.slice(0,2)+'.'+s.slice(2):'?'; return `Buka hari ini ${f(t.open.time)}–${f(t.close?.time)}`;
}

/* ---------- komoditas ---------- */
function inferComm(m){
  const out={};
  const txt=[m.name,m.alt,m.tags?.product,m.tags?.produce,m.tags?.description,m.tags?.shop,m.cats?.join(' ')].filter(Boolean).join(' ');
  COMM.forEach(c=>{if(c.re.test(txt)) out[c.id]=2});
  if(m.cat==='fishmonger') out.ikan=2; if(m.cat==='butcher_shop') out.daging=out.daging||2;
  (TYPE_DEF[m.type]?.d||[]).forEach(id=>{if(!out[id]) out[id]=1});
  if(m.review) Object.keys(m.review.hits).forEach(id=>out[id]=3);
  m.comm=out;
}
function offComm(o){const out={};const txt=[o.name,o.alt,o.tags?.product,o.tags?.industrial].filter(Boolean).join(' ');COMM.forEach(c=>{if(c.re.test(txt))out[c.id]=2});(OT[o.ot].c||[]).forEach(id=>{if(!out[id])out[id]=1});o.comm=out}

/* ---------- area ---------- */
function inRing(pt,ring){let x=pt[0],y=pt[1],ins=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring[i][0],yi=ring[i][1],xj=ring[j][0],yj=ring[j][1];if(((yi>y)!=(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins}
function inPoly(pt,g){if(g.type==='Polygon')return inRing(pt,g.coordinates[0]);if(g.type==='MultiPolygon')return g.coordinates.some(p=>inRing(pt,p[0]));return false}
function polyAreaKm2(g){const ring=g.type==='Polygon'?g.coordinates[0]:g.coordinates[0][0];const lat0=rad(ring[0][1]);let s=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring[i][0]*111.32*Math.cos(lat0),yi=ring[i][1]*110.57,xj=ring[j][0]*111.32*Math.cos(lat0),yj=ring[j][1]*110.57;s+=xj*yi-xi*yj}return Math.abs(s/2)}
function bandOf(p){
  if(S.mode==='time'&&S.iso){const fs=S.iso.features.slice().sort((a,b)=>a.properties.contour-b.properties.contour);for(const f of fs) if(inPoly([p.lng,p.lat],f.geometry)) return f.properties.contour;return 0}
  return RINGS.find(r=>p.d<=r)||0;
}
async function fetchIso(){
  const bands=BANDS.filter(b=>b<=S.minutes);
  const u=`https://api.mapbox.com/isochrone/v1/mapbox/${S.profile}/${S.center.lng.toFixed(5)},${S.center.lat.toFixed(5)}?contours_minutes=${bands.join(',')}&polygons=true&denoise=0.5&generalize=${S.profile==='driving'?1500:200}&access_token=${CFG.mbToken}`;
  const r=await fetch(u); if(!r.ok) throw new Error('Isochrone gagal (HTTP '+r.status+')'); return r.json();
}

/* ---------- penduduk dalam jangkauan ---------- */
function areaCls(lat,lng,R){
  const dLat=R/111.32, dLng=R/(111.32*Math.cos(rad(lat)));
  const bbox={n:lat+dLat,s:lat-dLat,w:lng-dLng,e:lng+dLng};
  let cls;
  if(S.mode==='time'&&S.iso){
    const fs=S.iso.features.slice().sort((a,b)=>a.properties.contour-b.properties.contour);
    cls=(a,b)=>{for(const f of fs) if(inPoly([b,a],f.geometry)) return f.properties.contour; return 0};
  } else cls=(a,b)=>{const d=hav(lat,lng,a,b); return d<=R?RINGS.find(r=>d<=r):0};
  return {bbox,cls};
}
async function popSum(lat,lng,R){const {bbox,cls}=areaCls(lat,lng,R);return POP.sum(bbox,cls)}
async function popCells(lat,lng,R){const {bbox,cls}=areaCls(lat,lng,R);return POP.cells(bbox,cls)}
async function atlasCells(lat,lng,R){const {bbox,cls}=areaCls(lat,lng,R);return ATLAS.cells(bbox,cls)}

/* ---------- PINDAI ---------- */
let scanTok=0;
async function scan(){
  if(!S.center){status('Pilih titik dulu: "Lokasi saya", cari kota, atau klik peta.',true);return}
  const tok=++scanTok, {lat,lng}=S.center; $('#scan').disabled=true; prog(5);
  const warn=[];
  try{
    let R=S.radius;
    if(S.mode==='time'){
      if(!CFG.mbToken){status('Mode waktu tempuh butuh token Mapbox (tab Simpan & atur).',true);$('#scan').disabled=false;prog(null);return}
      status('Menghitung area waktu tempuh…');
      S.iso=await fetchIso(); if(tok!==scanTok) return;
      const big=S.iso.features.reduce((a,b)=>a.properties.contour>b.properties.contour?a:b);
      const ring=big.geometry.type==='Polygon'?big.geometry.coordinates[0]:big.geometry.coordinates[0][0];
      R=Math.min(70,Math.max(...ring.map(c=>hav(lat,lng,c[1],c[0])))+0.5); S.searchR=R; S.area=polyAreaKm2(big.geometry);
      drawArea(); fitArea();
    } else {S.searchR=R; S.area=Math.PI*R*R}
    status(`Memindai ${S.mode==='time'?S.minutes+' menit':R+' km'}: OpenStreetMap${CFG.useMB&&CFG.mbToken?' + Mapbox':''}…`); prog(12);
    const useMB=CFG.useMB&&CFG.mbToken;
    // OSM: pakai data statis REJEKI (Jawa & Kalimantan, diperbarui mingguan) bila tersedia, selain itu Overpass langsung
    const loc=CFG.useOSM?window.REJEKI_OSM.scan(lat,lng,R).catch(()=>null):Promise.resolve(null);
    loc.then(l=>{S.osmSrc=l?'lokal '+l.built:'Overpass'});
    const jobs=[
      CFG.useOSM?loc.then(l=>l?l.main:overpass(qMain(lat,lng,R))):Promise.resolve(null),
      useMB?mbSearch(lat,lng,R,p=>prog(12+p*70)):Promise.resolve(null),
      CFG.useOSM?loc.then(l=>l?l.cons:overpass(qCons(lat,lng,R))):Promise.resolve(null),
      useMB?mbText(lat,lng,R):Promise.resolve(null),
      CFG.usePop?popSum(lat,lng,R):Promise.resolve(null),
      CFG.useOVT?OVT.around(lat,lng,R):Promise.resolve(null),
      CFG.useAtlas?atlasCells(lat,lng,R):Promise.resolve(null),
      CFG.usePop?popCells(lat,lng,R):Promise.resolve(null),
    ];
    [CFG.useOSM,useMB,CFG.useOSM,useMB,CFG.usePop,CFG.useOVT,CFG.useAtlas,CFG.usePop].forEach((a,i)=>jobs[i].active=!!a);
    const NAMES=['osm','mb','dem','mbt','pop','ovt','atlas','popc'], LBL={osm:'OSM pasar & industri',mb:'Mapbox',dem:'OSM konsumen',mbt:'Mapbox SPPG/katering',pop:'penduduk',ovt:'Overture toko & usaha',atlas:'atlas lahan & iklim',popc:'sel penduduk'};
    if(CFG.useAtlas) climateFetch(lat,lng).then(()=>{if(tok===scanTok){renderLahan();renderTema()}}).catch(()=>{});
    const RS={}; let first=true;
    const build=final=>{
    const osm=RS.osm||{}, mb=RS.mb||{}, dem=RS.dem||{}, mbt=RS.mbt||{}, pop=RS.pop||{}, ovt=RS.ovt||{};
    S.atlas=RS.atlas?.value||null; S.popc=RS.popc?.value||null; S.land=null;
    const demo=[]; const addD=(base,name,d,extra)=>{if(demo.some(x=>norm(x.name)===norm(name)&&hav(x.lat,x.lng,base.lat,base.lng)<0.4))return true;demo.push({...base,...(extra||{}),name,dt:d.id});return true};
    const demoRoute=(base,name,hints,extra)=>{const d=LAHAN.classifyDemo(name,hints);return d?addD(base,name,d,extra):false};
    warn.length=0;
    if(CFG.useOSM&&osm.status==='rejected') warn.push('OpenStreetMap (pasar) tidak merespons');
    if(CFG.useOSM&&dem.status==='rejected') warn.push('OpenStreetMap (konsumen) tidak merespons');
    if(useMB&&mb.status==='rejected') warn.push('Mapbox: '+(mb.reason?.message||'gagal'));
    if(CFG.usePop&&pop.status==='rejected') warn.push('data penduduk gagal dimuat');
    if(S.mbLimited) warn.push('sebagian permintaan Mapbox dibatasi (coba pindai lagi sebentar)');
    const markets=[], offs=[], cons=[];
    const addC=c=>{const dup=cons.find(x=>norm(x.name)===norm(c.name)&&hav(x.lat,x.lng,c.lat,c.lng)<0.35);if(dup){['phone','hours','web','addr'].forEach(k=>{if(c[k]&&!dup[k])dup[k]=c[k]});dup.srcs=[...new Set([...(dup.srcs||[dup.src]),c.src])];return}cons.push(c)};
    const addM=m=>{
      const dup=markets.find(x=>hav(x.lat,x.lng,m.lat,m.lng)<0.12&&(norm(x.name)===norm(m.name)||/tanpa nama/.test(x.name)));
      if(dup){ if(/tanpa nama/.test(dup.name)) dup.name=m.name; dup.srcs=[...new Set([...(dup.srcs||[dup.src]),m.src])]; ['phone','hours','web','addr','g','alt'].forEach(k=>{if(m[k]&&!dup[k])dup[k]=m[k]}); if(m.kind==='pasar'&&dup.kind!=='pasar'){dup.kind='pasar';dup.type=m.type} return; }
      markets.push(m);
    };
    const addO=o=>{const dup=offs.find(x=>norm(x.name)===norm(o.name)&&hav(x.lat,x.lng,o.lat,o.lng)<0.35);if(dup){['phone','hours','web','addr'].forEach(k=>{if(o[k]&&!dup[k])dup[k]=o[k]});dup.srcs=[...new Set([...(dup.srcs||[dup.src]),o.src])];return}offs.push(o)};
    /* toko & usaha tematik: klasifikasi model (offtaker / input / produsen → Offtaker; pengguna akhir → Konsumen) */
    const routeModel=(base,name,hints)=>{const m=TEMA.classify(name,hints);if(!m)return false;if(m.role==='end')addC({...base,name,ct:m.id});else addO({...base,name,ot:m.id});return true};
    const osmHints=t=>['shop:'+t.shop,'amenity:'+t.amenity,'landuse:'+t.landuse,'craft:'+t.craft,'building:'+t.building];
    /* Cadangan untuk Overture & pindai dalam: konsumen institusi (SPPG, katering, pesantren, militer, RS, hotel) dan offtaker spesifik
       (PKS, RPH, penggilingan, koperasi, cold storage…) yang tidak termasuk model toko tematik. */
    const routeOther=(base,name,cats)=>{
      let ct=consType({},name);
      if(!ct) for(const c of cats){const k=OVT_CT[c];if(!k)continue;if(k==='rs'&&!RS_N.test(name))continue;if(k==='pesantren'&&!/pondok|pesantren|ponpes|boarding|tahfidz|asrama|santri/i.test(name))continue;if(k==='hotel'&&!HOTEL_N.test(name)&&c!=='resort')continue;ct=k;break}
      if(!ct&&HOTEL_N.test(name)&&!cats.some(c=>/restaurant|cafe|school|education|hospital/.test(c||''))) ct='hotel';
      if(!ct&&RS_N.test(name)&&!/apotek|apotik|klinik|praktek|gigi|\bnear\b/i.test(name)) ct='rs';
      if(ct){addC({...base,name,ct});return true}
      if(JUNK.test(name)||OTHER_EX.test(name)||cats.some(c=>/political|government|community_and_government|school|education|religious|party_and_event|credit_union|bank|financial|restaurant|diner|court|field|arts|real_estate|lodging|river|mountain|forest|lake|geographic|park/.test(c||''))) return false;
      const ot=offType(name); if(!(SPECIFIC_OT.has(ot)||ot==='koperasi'||ot==='pelabuhan')) return false;
      if(/^(ikan|kelapa|kayu|karet)$/.test(ot)&&!PROC_N.test(name)) return false;
      if(ot==='pks'&&!(PKS_N.test(name)&&!/\b(dp[dwc]|posko|bidang|kader|fraksi|partai)\b/i.test(name))) return false;
      if(ot==='rph'&&!/rumah potong|abattoir|slaughter|potong hewan|\brphu\b|perusda|\brph (kota|kab|kabupaten|pemkot|pemkab|pemerintah)/i.test(name)) return false;
      if(ot==='padi'&&!/gudang|penggilingan|\brmu\b|rice ?mill|huller|perum|perusahaan|kanwil|kantor|cabang|divre|subdivre/i.test(name)) return false;
      addO({...base,name,ot}); return true};
    const PASAR_N=/^(pasar|peken|pusat grosir|tpi |tempat pelelangan)/i;
    // OSM
    if(osm.value){const seen=new Set();for(const e of osm.value.elements||[]){
      const t=e.tags||{}, name=(t.name||t['name:id']||'').trim(), la=e.lat??e.center?.lat, lo=e.lon??e.center?.lon;
      if(la==null||seen.has(e.type+e.id)) continue; seen.add(e.type+e.id);
      const base={lat:la,lng:lo,tags:t,src:'osm',osm:`https://www.openstreetmap.org/${e.type}/${e.id}`,phone:t.phone||t['contact:phone']||'',web:t.website||'',id:'o'+e.type[0]+e.id};
      if(name&&(t.landuse==='residential'||t.landuse==='quarry'||t.amenity==='university'||t.amenity==='college'||t.landuse==='industrial')){const d=LAHAN.classifyDemo(name,['landuse:'+t.landuse,'amenity:'+t.amenity]);if(d){addD(base,name,d,{ha:+t._ha||0});if(t.landuse==='residential'||t.landuse==='quarry'||d.id!=='industri')continue}}
      else if(name&&!t.shop&&!t.amenity&&demoRoute(base,name,[],{ha:+t._ha||0})&&!/pabrik|pks|mill/i.test(name)) continue;
      if(name&&t.amenity!=='marketplace'&&!PASAR_N.test(name)&&!/^(supermarket|convenience)$/.test(t.shop||'')&&routeModel(base,name,osmHints(t))) continue;
      if(isMarketTag(t,name)){const type=marketType(t,name);addM({...base,name:name||'Pasar tanpa nama',type,kind:type==='modern'||(t.shop&&t.amenity!=='marketplace'&&type!=='induk')?'pedagang':'pasar'})}
      else{ if(!name&&!t.harbour&&t.landuse!=='port') continue;
        if(/^(restaurant|cafe|fast_food|food_court|place_of_worship|school|bank|fuel)$/.test(t.amenity||'')||(t.shop&&!/^(wholesale|farm|agrarian)$/.test(t.shop))||t.tourism) continue;
        const txt=[name,t.industrial,t.product,t.man_made,t.harbour?'harbour':'',t.landuse==='port'?'port':'',t.amenity==='ferry_terminal'?'ferry':'',t.operator].filter(Boolean).join(' ');
        const ot=offType(txt); if(ot==='industri'&&JUNK.test(name)) continue;
        addO({...base,name:name||'Pelabuhan',ot}) }
    }}
    // Mapbox
    if(mb.value){for(const {cat,f,cats} of mb.value){
      const p=f.properties||{}, md=p.metadata||{}, [lo,la]=f.geometry.coordinates, name=p.name||'Tanpa nama', alt=p.name_local?Object.values(p.name_local)[0]:'';
      const base={lat:la,lng:lo,src:'mapbox',id:'m'+(p.mapbox_id||name+la),name,alt:alt!==name?alt:'',addr:p.full_address||p.address||'',phone:md.phone||'',web:md.website||'',hours:hoursToday(md),cat,cats:[cat,...(cats||[]),...(p.poi_category_ids||[])],tags:{}};
      const txt=name+' '+alt;
      if(!/\bpasar\b|market|pajak\b/i.test(txt)&&cat!=='supermarket'&&routeModel(base,txt,[cat,...(cats||[])])) continue;
      if(MB_MARKET.includes(cat)){
        let type,kind='pedagang';
        if(/\bpasar\b|market|pajak\b/i.test(txt)){type=marketType({},txt);kind=type==='modern'?'pedagang':'pasar'}
        else if(cat==='supermarket') type='modern';
        else if(cat==='fishmonger') type='ikan';
        else if(cat==='butcher_shop') type='hewan';
        else if(cat==='food_wholesaler'||cat==='wholesale_store'){ if(cat==='wholesale_store'&&!COMM.some(c=>c.re.test(txt))&&!/grosir|agen|sembako|distribut/i.test(txt)) continue; type='grosir' }
        else type=COMM.some(c=>c.re.test(txt))?marketType({},txt):'kios';
        if(type==='tradisional'&&kind==='pedagang') type='kios';
        addM({...base,type,kind});
      } else {
        if(JUNK.test(txt)) continue;
        addO({...base,ot:offType(txt+' '+(p.poi_category||[]).join(' '),MB_FALLBACK_OT[cat])});
      }
    }}
    // Overture Maps Places (toko kecil & usaha pangan)
    S.ovtSrc=ovt.value?ovt.value.release:'';
    if(ovt.value){for(const v of ovt.value.items){
      const base={id:v.id,lat:v.lat,lng:v.lng,src:'overture',phone:v.phone||'',tags:{},cat:v.cat};
      if(/^(farmers_market|market|public_market|night_market)$/.test(v.cat)||/^(pasar|peken)\b/i.test(v.name)){const type=v.cat==='night_market'?'malam':marketType({},v.name);addM({...base,name:v.name,type,kind:type==='modern'?'pedagang':'pasar'});continue}
      if(/college_university|b2b_mining|dormitory/.test(v.cat)||LAHAN.classifyDemo(v.name,[])){if(demoRoute(base,v.name,[v.cat])&&!/pabrik|pks|mill/i.test(v.name))continue}
      if(routeModel(base,v.name,[v.cat])) continue;
      if(/^(wholesale_grocer|wholesaler)$/.test(v.cat)||/^(grosir|pusat grosir)/i.test(v.name)){addM({...base,name:v.name,type:'grosir',kind:'pedagang'});continue}
      routeOther(base,v.name,[v.cat]);
    }}
    // hasil "Pindai tema lebih dalam" (Mapbox teks & Google)
    for(const h of S.textHits){const base={id:h.id,lat:h.lat,lng:h.lng,src:h.src,phone:h.phone||'',addr:h.addr||'',hours:h.hours||'',tags:{},g:h.g};
      if(/^(pasar|peken)\b/i.test(h.name)){const type=marketType({},h.name);addM({...base,name:h.name,type,kind:'pasar'});continue}
      if(!routeModel(base,h.name,h.hints||[])) routeOther(base,h.name,h.hints||[]);}
    // data awal & Google
    for(const s of [...SEED,...S.gplaces]) addM({...s,kind:s.kind||(s.type==='modern'||s.type==='grosir'?'pedagang':'pasar'),tags:s.tags||{}});
    // filter area, jarak, komoditas
    const inside=p=>{p.d=hav(lat,lng,p.lat,p.lng);if(S.mode==='time'){p.band=bandOf(p);return p.band>0}p.band=bandOf(p);return p.d<=S.radius};
    // Konsumen (OSM)
    S.demand=null;
    if(dem.value){
      const els=dem.value.elements||[]; const counts=els.filter(e=>e.type==='count').map(e=>+(e.tags?.total||0));
      S.demand=Object.fromEntries(DEM_KEYS.map((k,i)=>[k,counts[i]||0]));
      const seen=new Set();
      for(const e of els){ if(e.type==='count') continue;
        const t=e.tags||{}, name=(t.name||'').trim(), la=e.lat??e.center?.lat, lo=e.lon??e.center?.lon;
        if(la==null||!name||seen.has(e.type+e.id)) continue; seen.add(e.type+e.id);
        if(/^(university|college)$/.test(t.amenity||'')) addD({lat:la,lng:lo,src:'osm',id:'d'+e.type[0]+e.id,phone:t.phone||''},name,LAHAN.DEMO[0]);
        const ct=consType(t,name); if(!ct) continue;
        addC({id:'k'+e.type[0]+e.id,name,lat:la,lng:lo,ct,src:'osm',osm:`https://www.openstreetmap.org/${e.type}/${e.id}`,phone:t.phone||t['contact:phone']||'',web:t.website||'',tags:t,stars:t.stars||'',beds:t.beds||t['capacity:beds']||'',rooms:t.rooms||''});
      }
    }
    // Konsumen (Mapbox teks: SPPG, katering)
    if(mbt.value){for(const f of mbt.value){
      const p=f.properties||{}, md=p.metadata||{}, [lo,la]=f.geometry.coordinates, name=p.name||'';
      const ct=consType({},name+' '+(p.poi_category||[]).join(' ')); if(!ct||!['sppg','katering'].includes(ct)) continue;
      addC({id:'mk'+(p.mapbox_id||name+la),name,lat:la,lng:lo,ct,src:'mapbox',addr:p.full_address||p.address||'',phone:md.phone||'',web:md.website||'',hours:hoursToday(md),tags:{}});
    }}
    S.markets=markets.filter(inside); S.offs=offs.filter(inside); S.cons=cons.filter(inside);
    S.markets.forEach(m=>{if(S.reviews[m.name])m.review=S.reviews[m.name];inferComm(m);m.pas=PASARAN.find(x=>new RegExp('\\b'+x+'\\b','i').test(m.name))||''});
    S.offs.forEach(offComm);
    S.cons.forEach(c=>{c.comm=Object.fromEntries((CT[c.ct].c||[]).map(id=>[id,1]))});
    S.markets.sort((a,b)=>a.d-b.d); S.offs.sort((a,b)=>a.d-b.d); S.cons.sort((a,b)=>(CT[b.ct].w-CT[a.ct].w)||a.d-b.d);
    S.pop=pop.value||null;
    S.demo=demo.filter(inside).sort((a,b)=>a.d-b.d);
    S.scanned=true; if(first){S.f={kind:'',band:0,type:'',comm:'',q:'',sort:'d',ot:'',orole:'',ct:''}; $('#fq').value=''; $('#sort').value='d'; first=false}
    renderAll();
    const nP=S.markets.filter(m=>m.kind==='pasar').length;
    const wait=NAMES.filter((n,i)=>!RS[n]&&jobs[i].active).map(n=>LBL[n]);
    const nShop=S.offs.filter(o=>OT[o.ot].model).length;
    status(`${nP} pasar, ${S.markets.length-nP} pedagang/grosir, ${S.offs.length} offtaker & mitra (${nShop} toko/agen/peternak), ${S.cons.length} konsumen & pengguna${S.pop?', ±'+fmtBig(S.pop.total)+' penduduk':''}.${wait.length?' Masih memuat: '+wait.join(', ')+'…':''}${final&&S.osmSrc?' Data OSM: '+S.osmSrc+'.':''}${final&&S.ovtSrc?' Overture: '+S.ovtSrc+'.':''}${final&&warn.length?' Peringatan: '+warn.join('; ')+'.':''}`, final&&warn.length>0&&!S.markets.length);
    };
    await new Promise(res=>{let left=jobs.length;jobs.forEach((p,i)=>p.then(v=>{RS[NAMES[i]]={status:'fulfilled',value:v}},e=>{RS[NAMES[i]]={status:'rejected',reason:e}}).finally(()=>{left--;if(tok!==scanTok){if(!left)res();return}prog(100-left*15);build(!left);if(!left)res()}))});
    if(tok!==scanTok) return;
    history.replaceState(null,'',`#${lat.toFixed(5)},${lng.toFixed(5)},${S.mode==='time'?'t'+S.minutes:S.radius}`);
    LS.set('last',{lat,lng,r:S.radius,name:S.label});
    if(CFG.mbToken) travelTimes(tok);
    if(S.biz) runBiz();
  }catch(e){ status('Pindai gagal: '+(e.message||e),true) }
  finally{ if(tok===scanTok){$('#scan').disabled=false;prog(100)} }
}

/* ---------- waktu tempuh (Matrix) ---------- */
async function travelTimes(tok){
  const prof=S.mode==='time'?S.profile:'driving';
  const byD=(a,b)=>a.d-b.d;
  const pts=[...[...S.markets.filter(m=>m.kind==='pasar'),...S.offs.filter(o=>!OT[o.ot].model),...S.cons.filter(c=>CT[c.ct].big)].sort(byD).slice(0,33),...S.offs.filter(o=>OT[o.ot].model&&offRole(o)==='buy').sort(byD).slice(0,16)];
  const chunks=[];for(let i=0;i<pts.length;i+=24)chunks.push(pts.slice(i,i+24));
  for(const ch of chunks){
    try{
      const coords=[[S.center.lng,S.center.lat],...ch.map(p=>[p.lng,p.lat])].map(c=>c[0].toFixed(5)+','+c[1].toFixed(5)).join(';');
      const j=await (await fetch(`https://api.mapbox.com/directions-matrix/v1/mapbox/${prof}/${coords}?sources=0&annotations=duration,distance&access_token=${CFG.mbToken}`)).json();
      if(tok!==scanTok) return; if(j.code!=='Ok') break;
      ch.forEach((p,i)=>{p.tt=j.durations[0][i+1];p.td=j.distances[0][i+1]});
    }catch(e){break}
    await sleep(250);
  }
  if(tok===scanTok){renderList();renderOff();renderConsList();renderTema();if(S.biz)runBiz()}
}

/* ---------- render ---------- */
function renderAll(){renderFilters();renderList();renderKom();renderLahan();renderOpp();renderOff();renderCons();renderKpi();renderRoute();renderTema();renderMarkers();drawLayer();(window.REJEKI?.hooks||[]).forEach(f=>{try{f('scan')}catch(e){console.error(e)}})}
function visibleMarkets(){
  const q=S.f.q.toLowerCase(); let l=S.markets.filter(m=>(!S.f.kind||m.kind===S.f.kind)&&(!S.f.band||m.band===S.f.band)&&(!S.f.type||m.type===S.f.type)&&(!S.f.comm||m.comm[S.f.comm])&&(!q||(m.name+' '+(m.alt||'')).toLowerCase().includes(q)));
  const s=S.f.sort; if(s==='tt') l=l.slice().sort((a,b)=>(a.tt??1e9)-(b.tt??1e9)); else if(s==='c') l=l.slice().sort((a,b)=>Object.keys(b.comm).length-Object.keys(a.comm).length); else if(s==='r') l=l.slice().sort((a,b)=>(b.g?.rating||0)-(a.g?.rating||0));
  return l;
}
const commNames=(m,min)=>Object.entries(m.comm||{}).filter(([,t])=>t>=min).map(([id])=>CM[id].l);
/* ---------- titik di peta: satu palet untuk tiga lensa (warna + bentuk) ---------- */
const PT=[
  {id:'pasar',l:'Pasar fisik',sh:'Pasar',s:'c',v:'--c-pasar'},{id:'ped',l:'Pedagang & grosir',sh:'Pedagang',s:'r',v:'--c-ped'},
  {id:'buy',l:'Offtaker: pembeli, toko, agen',sh:'Offtaker',s:'d',v:'--c-buy'},{id:'sup',l:'Pemasok input',sh:'Pemasok',s:'d',v:'--c-sup'},
  {id:'prod',l:'Produsen (peternak, kolam, kebun)',sh:'Produsen',s:'d',v:'--c-prod'},{id:'log',l:'Logistik & pelabuhan',sh:'Logistik',s:'d',v:'--c-log'},
  {id:'cons',l:'Konsumen besar & pengguna',sh:'Konsumen',s:'s',v:'--c-cons'}];
const symHtml=(s,v)=>`<i class="sym ${s}" style="--c:var(${v});background:var(${v})"></i>`;
const ptOf=p=>p._k==='m'?(p.kind==='pasar'?'pasar':'ped'):p._k==='o'?offRole(p):'cons';
const HEAT_G={.25:'#ffffb2',.45:'#fecc5c',.65:'#fd8d3c',.85:'#f03b20',1:'#bd0026'};
function renderMarkers(){
  makeMkLayer(); offL.clearLayers(); consL.clearLayers(); if(heatL){map.removeLayer(heatL);heatL=null}
  const sh=CFG.show, cnt={pasar:0,ped:0,buy:0,sup:0,prod:0,log:0,cons:0};
  const vis=visibleMarkets();
  vis.forEach(m=>{
    const k=m.kind==='pasar'?'pasar':'ped'; cnt[k]++; if(!sh[k]) return;
    const cls=`pm ${m.type==='induk'?'big':''} ${k==='ped'?'kios':''}`;
    L.marker([m.lat,m.lng],{icon:L.divIcon({className:'',html:`<i class="${cls}"></i>`,iconSize:[14,14]}),title:m.name})
     .bindPopup(`<b>${esc(m.name)}</b><br>${esc(TYPE_DEF[m.type].l)} · ${fmtKm(m.d)}${m.tt!=null?' · '+fmtMin(m.tt):''}<br>${commNames(m,2).map(esc).join(', ')||'<i>komoditas belum terdeteksi</i>'}<br><span class="note">Sumber: ${esc((m.srcs||[m.src]).map(s=>SRC_L[s]||s).join(' + '))}</span>`)
     .on('click',()=>focusCard('c-'+m.id)).addTo(mkL);
  });
  const offV=S.offs.filter(o=>!S.f.ot||o.ot===S.f.ot);
  offV.forEach(o=>{
    const r=offRole(o); cnt[r]++; if(!sh[r]) return;
    L.marker([o.lat,o.lng],{icon:L.divIcon({className:'',html:`<i class="po ${({sup:'sup',prod:'prd',log:'lg2'})[r]||''}"></i>`,iconSize:[12,12]}),title:o.name})
     .bindPopup(`<b>${esc(o.name)}</b><br>${esc(OT[o.ot].l)} · ${fmtKm(o.d)}${o.phone?'<br>'+esc(o.phone):''}`).on('click',()=>focusCard('o-'+o.id)).addTo(offL);
  });
  const consV=S.cons.filter(c=>CT[c.ct].big||c.d<=3).filter(c=>!S.f.ct||c.ct===S.f.ct).slice(0,600);
  cnt.cons=consV.length;
  if(sh.cons) consV.forEach(c=>{
    L.marker([c.lat,c.lng],{icon:L.divIcon({className:'',html:`<i class="pc ${CT[c.ct].big?'big':''}"></i>`,iconSize:[14,14]}),title:c.name})
     .bindPopup(`<b>${esc(c.name)}</b><br>${esc(CT[c.ct].l)} · ${fmtKm(c.d)}${c.phone?'<br>'+esc(c.phone):''}`).on('click',()=>focusCard('n-'+c.id)).addTo(consL);
  });
  S.ptCount=cnt;
  if(CFG.heat&&L.heatLayer&&!S.temaMode){
    const H=CFG.heat, pts=[];
    if(H==='pasar'||H==='all') vis.forEach(m=>pts.push([m.lat,m.lng,m.kind==='pasar'?1:.4]));
    if(H==='off'||H==='all') offV.forEach(o=>pts.push([o.lat,o.lng,offRole(o)==='buy'?1:.5]));
    if(H==='cons'||H==='all') S.cons.forEach(c=>pts.push([c.lat,c.lng,CT[c.ct].big?1:.35]));
    if(pts.length) heatL=L.heatLayer(pts,{radius:26,blur:20,minOpacity:.2,gradient:HEAT_G,pane:'overlayPane'}).addTo(map);
  }
  applyPointVis(); renderPtList(); renderLegend();
}
/** Mode tema: titik umum disembunyikan agar peran rantai nilai terbaca jelas. */
function applyPointVis(){
  const on=!S.temaMode;
  [mkL,offL,consL].forEach(l=>{if(!l)return;if(on&&!map.hasLayer(l))l.addTo(map);if(!on&&map.hasLayer(l))map.removeLayer(l)});
}
function renderPtList(){
  const c=S.ptCount||{};
  $('#ptlist').innerHTML=PT.map(p=>`<label class="pt">${symHtml(p.s,p.v)}<span>${esc(p.l)}</span><span class="n">${S.scanned?fmtN(c[p.id]||0):''}</span><input type="checkbox" data-pt="${p.id}" ${CFG.show[p.id]?'checked':''}></label>`).join('')+(S.temaMode?'<p class="note">Tab Usaha aktif: peta menampilkan peran rantai nilai tema terpilih.</p>':'');
}
function bandLabel(b,i,arr){return S.mode==='time'?`${i?arr[i-1]:0}–${b} mnt`:`${i?arr[i-1]:0}–${b} km`}
function renderFilters(){
  const nP=S.markets.filter(m=>m.kind==='pasar').length;
  $('#kindf').innerHTML=[['', 'Semua ('+S.markets.length+')'],['pasar','Pasar ('+nP+')'],['pedagang','Pedagang & grosir ('+(S.markets.length-nP)+')']].map(([k,l])=>`<button class="fchip" data-kind="${k}" aria-pressed="${S.f.kind===k}">${l}</button>`).join('');
  const bands=S.mode==='time'?BANDS.filter(b=>b<=S.minutes):RINGS.filter(r=>r<=S.radius); const bc={}; S.markets.forEach(m=>bc[m.band]=(bc[m.band]||0)+1);
  $('#ringf').innerHTML=`<button class="fchip" data-band="0" aria-pressed="${!S.f.band}">Semua jarak</button>`+bands.map((b,i,a)=>`<button class="fchip" data-band="${b}" aria-pressed="${S.f.band===b}">${bandLabel(b,i,a)} (${bc[b]||0})</button>`).join('');
  const tc={}; S.markets.forEach(m=>tc[m.type]=(tc[m.type]||0)+1);
  $('#typef').innerHTML=`<button class="fchip" data-type="" aria-pressed="${!S.f.type}">Semua jenis</button>`+Object.entries(tc).sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<button class="fchip" data-type="${t}" aria-pressed="${S.f.type===t}">${esc(TYPE_DEF[t].l)} (${n})</button>`).join('')+(S.f.comm?`<button class="fchip" data-comm="" aria-pressed="true">${esc(CM[S.f.comm].l)} ✕</button>`:'');
}
const gmSearch=p=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name+' '+p.lat.toFixed(5)+','+p.lng.toFixed(5))}`;
const gmDir=p=>`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
function contactHtml(p){
  const a=[]; if(p.phone){a.push(`<a href="tel:${esc(p.phone.replace(/\s/g,''))}">${esc(p.phone)}</a>`);const w=waLink(p.phone);if(w)a.push(`<a href="${w}" target="_blank" rel="noopener">WhatsApp</a>`)}
  if(p.hours)a.push(`<span class="note">${esc(p.hours)}</span>`); if(p.web)a.push(`<a href="${esc(/^https?:/.test(p.web)?p.web:'https://'+p.web)}" target="_blank" rel="noopener">Situs</a>`);
  return a.length?`<div class="contact">${a.join('')}</div>`:'';
}
const inRoute=id=>S.route.some(r=>r.id===id);
function actsHtml(p,kind){
  return `<div class="acts"><a href="${gmSearch(p)}" target="_blank" rel="noopener">Google Maps</a><a href="${gmDir(p)}" target="_blank" rel="noopener">Arah</a>${p.osm?`<a href="${esc(p.osm)}" target="_blank" rel="noopener">OSM</a>`:''}
   <button class="btn sm" type="button" data-addr="${esc(kind)}:${esc(p.id)}">${inRoute(p.id)?'✓ Di rute':'+ Rute'}</button>
   <button class="btn sm" type="button" data-survey="${esc(kind)}:${esc(p.id)}">Catat survei</button>
   ${kind==='m'&&CFG.gkey?`<button class="btn sm" type="button" data-rv="${esc(p.id)}">Baca ulasan Google</button>`:''}</div>`;
}
const SRC_L={osm:'OpenStreetMap',seed:'Data awal',google:'Google',mapbox:'Mapbox',overture:'Overture'};
function renderList(){
  if(!S.scanned) return; const list=visibleMarkets();
  if(!list.length){$('#list').innerHTML='<p class="empty">Tidak ada yang cocok dengan saringan ini.</p>';return}
  const surv=LS.get('survey',[]);
  $('#list').innerHTML=list.slice(0,300).map(m=>{
    const chips=Object.entries(m.comm).sort((a,b)=>b[1]-a[1]).map(([id,t])=>`<span class="chip t${t}" title="${t===3?'dari ulasan Google':t===2?'dari nama/tag/kategori':'perkiraan dari jenis pasar'}">${esc(CM[id].l)}</span>`).join('');
    const hot=m.pas?(m.pas===TODAY_PAS?`<span class="chip hot">Ramai hari ini (${esc(m.pas)})</span>`:`<span class="chip">Pasaran ${esc(m.pas)}</span>`):'';
    const tt=m.tt!=null?`<span class="chip tt">${fmtMin(m.tt)} · ${fmtKm(m.td/1000)} via jalan</span>`:'';
    const src=(m.srcs||[m.src]).map(s=>SRC_L[s]).join(' + ');
    const g=m.g?` · ★ ${esc(m.g.rating??'-')} (${esc(m.g.count??0)})`:'';
    const ns=surv.filter(s=>s.pid===m.id).length;
    const rv=m.review?`<div class="rv">Dari ${m.review.n} ulasan Google: ${Object.entries(m.review.hits).sort((a,b)=>b[1]-a[1]).map(([id,n])=>esc(CM[id].l)+' ('+n+'×)').join(', ')||'tidak ada kata kunci komoditas'}</div>`:'';
    return `<article class="mk" id="c-${esc(m.id)}"><h3>${esc(m.name)}</h3>
      <div class="meta">${esc(TYPE_DEF[m.type].l)} · ${fmtKm(m.d)} · ${esc(src)}${g}${m.alt?' · '+esc(m.alt):''}${ns?` · ${ns} catatan survei`:''}</div>
      ${m.addr?`<div class="note">${esc(m.addr)}</div>`:''}
      <div class="chips" style="margin-top:4px">${tt}${hot}${chips}</div>${rv}${contactHtml(m)}${actsHtml(m,'m')}</article>`}).join('')+(list.length>300?`<p class="note">Menampilkan 300 dari ${list.length}. Persempit saringan.</p>`:'');
}
function focusCard(id){
  const tab=id.startsWith('o-')?'off':id.startsWith('n-')?'kon':'pasar'; if(S.temaMode) return; activateTab(tab);
  const el=document.getElementById(id); if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.style.background='var(--soft)';setTimeout(()=>el.style.background='',1600)}
}
function commStats(){
  const st={}; COMM.forEach(c=>st[c.id]={det:0,est:0,off:0});
  S.markets.forEach(m=>Object.entries(m.comm).forEach(([id,t])=>{const w=m.kind==='pasar'?1:1;if(t>=2)st[id].det+=w;else st[id].est+=w}));
  S.offs.forEach(o=>Object.keys(o.comm||{}).forEach(id=>st[id].off++));
  return st;
}
function renderKom(){
  if(!S.scanned) return;
  const st=commStats(); const rows=COMM.map(c=>({...c,...st[c.id],tot:st[c.id].det+st[c.id].est})).filter(r=>r.tot||r.off).sort((a,b)=>b.det-a.det||b.tot-a.tot);
  const max=Math.max(1,...rows.map(r=>r.tot));
  $('#komrows').innerHTML=rows.length?rows.map(r=>`<div class="row"><button data-comm="${r.id}">${esc(r.l)}</button><div class="track"><i class="est" style="width:${r.tot/max*100}%"></i><i style="width:${r.det/max*100}%"></i></div><span class="num" title="${r.det} terdeteksi, ${r.est} perkiraan, ${r.off} offtaker/mitra">${r.det}<span class="note">/${r.tot}</span></span></div>`).join('')+'<p class="note">Angka: titik terdeteksi / total termasuk perkiraan.</p>':'<p class="empty">Belum ada komoditas.</p>';
  $('#komreg').innerHTML=S.region?S.region.comm.map(id=>`<span class="chip">${esc(CM[id].l)}</span>`).join('')+`<p class="note" style="width:100%">Sumber: profil ${esc(S.region.name)}.</p>`:'<p class="note">Wilayah belum dikenali.</p>';
  renderPrice();
}
function renderPrice(){
  const sv=LS.get('survey',[]); const near=S.center?sv.filter(s=>hav(S.center.lat,S.center.lng,s.lat,s.lng)<=(S.searchR||S.radius)&&s.price):[];
  const g={}; near.forEach(s=>{const k=s.comm+'|'+s.product.toLowerCase().trim()+'|'+s.unit;const k2=Object.keys(g).find(x=>x.split('|').slice(1).join('|')===k.split('|').slice(1).join('|'))||k;(g[k2]=g[k2]||[]).push(s)});
  const tbl=Object.entries(g).map(([k,a])=>{const p=a.map(x=>+x.price);const [c,prod,u]=k.split('|');return `<tr><td>${esc(prod)}<br><span class="note">${esc(CM[c]?.l||c)}</span></td><td>${fmtRp(Math.min(...p))}</td><td>${fmtRp(p.reduce((x,y)=>x+y,0)/p.length)}</td><td>${fmtRp(Math.max(...p))}</td><td>/${esc(u)}</td><td>${a.length}</td></tr>`}).join('');
  $('#komprice').innerHTML=(tbl?`<p class="note">Dari catatan survei Anda di area ini:</p><div class="scroll"><table class="t"><tr><th>Produk</th><th>Min</th><th>Rata-rata</th><th>Maks</th><th>Satuan</th><th>n</th></tr>${tbl}</table></div>`:'<p class="note">Belum ada catatan harga di area ini. Gunakan "Catat survei" saat mengunjungi pasar.</p>')+
   `<p class="note" style="margin-top:10px">Referensi harga resmi${S.region?' (pilih provinsi '+esc(S.region.pid)+')':''}:</p><ul class="note" style="padding-left:18px;margin:4px 0">${PRICE_LINKS.map(p=>`<li><a href="${p.u}" target="_blank" rel="noopener">${esc(p.l)}</a></li>`).join('')}</ul>`;
}
/* ---------- Skor REJEKI: tiga lensa ---------- */
const sat=(x,k)=>1-Math.exp(-x/k);
function oppIndex(){
  const st=commStats(), A=Math.max(1,S.area)/100;
  const nP=S.markets.filter(m=>m.kind==='pasar').length, nK=S.markets.length-nP;
  const dens=(nP+0.3*nK)/A;
  const nCom=Object.values(st).filter(s=>s.det>0).length;
  // 1. Pasar fisik
  const pasar=Math.round(100*(0.7*sat(dens,14)+0.3*sat(nCom,6)));
  // 2. Offtaker
  const nW=S.offs.reduce((s,o)=>s+(OT[o.ot].model?(OT[o.ot].role==='buy'?.15*MM[o.ot].w:.05):SPECIFIC_OT.has(o.ot)?1:GENERIC_OT.has(o.ot)?.25:.5),0);
  const regC=S.region?.comm.length||0;
  const offt=Math.round(100*(0.8*sat(nW,40)+0.2*Math.min(1,regC/7)));
  // 3. Konsumen
  const d=S.demand, P=S.pop?.total;
  const bigW=S.cons.reduce((s,c)=>s+(CT[c.ct].big?CT[c.ct].w:0),0);
  const dv=d?(d.food+3*d.hotel+0.5*d.school+2*d.health)/A:0;
  const parts=[]; let konsumen=null;
  if(P!=null||d){
    const a=P!=null?sat(P,350000):null, b=sat(bigW,30), c=d?sat(dv,25):null;
    const ws=[[a,.5],[b,.3],[c,.2]].filter(x=>x[0]!=null); const wsum=ws.reduce((s,x)=>s+x[1],0);
    konsumen=Math.round(100*ws.reduce((s,x)=>s+x[0]*x[1],0)/wsum);
  }
  const lenses=[['Pasar fisik',pasar,.35],['Offtaker',offt,.3]]; if(konsumen!=null) lenses.push(['Konsumen',konsumen,.35]);
  const tw=lenses.reduce((s,l)=>s+l[2],0); const total=Math.round(lenses.reduce((s,l)=>s+l[1]*l[2],0)/tw);
  return {total,pasar,offt,konsumen,dens,nP,nK,nCom,nW,bigW,P,parts};
}
function verdictOf(x){return x>=70?'sangat kuat':x>=45?'cukup kuat':x>=25?'berkembang':'tipis'}
function consMarket(){
  if(!S.pop) return null; const P=S.pop.total;
  return CONSUMPTION.map(c=>{const mo=c.wk*WK2MO*P; const price=+CFG.prices[c.id]||avgSurveyPrice(c)||0; const kg=c.kg?mo*c.kg:null; return {...c,mo,price,val:price?mo*price:null,kg}});
}
function avgSurveyPrice(c){
  if(!S.center) return 0; const sv=LS.get('survey',[]).filter(s=>s.price&&s.comm===c.comm&&s.unit===c.u&&hav(S.center.lat,S.center.lng,s.lat,s.lng)<=(S.searchR||S.radius));
  return sv.length?sv.reduce((a,b)=>a+ +b.price,0)/sv.length:0;
}
function insights(ix){
  const out=[], st=commStats(), offBy={}; S.offs.forEach(o=>offBy[o.ot]=(offBy[o.ot]||0)+1);
  const regC=S.region?.comm||[];
  if(S.pop){const nPas=Math.max(1,ix.nP); out.push(`±${fmtBig(S.pop.total)} penduduk dalam jangkauan (${Math.round(S.pop.dense/Math.max(1,S.pop.total)*100)}% di permukiman padat) — rata-rata ${fmtBig(S.pop.total/nPas)} orang per pasar fisik${S.pop.total/nPas>40000?': pasar relatif sedikit untuk jumlah penduduknya, celah untuk pasar/kios baru atau layanan antar':''}.`)}
  {const G=serviceGap();if(G&&G.farPct>.1)out.push(`±${fmtBig(G.far)} penduduk (${Math.round(G.farPct*100)}%) tinggal ≥5 km dari pasar fisik terdekat: kantong layanan untuk kios, pasar desa, atau penjualan keliling (lapisan peta "Celah layanan pasar").`)}
  const big=S.cons.filter(c=>CT[c.ct].big); const sppg=big.filter(c=>c.ct==='sppg').length;
  if(big.length) out.push(`${big.length} pembeli akhir besar tercatat${sppg?`, termasuk ${sppg} dapur SPPG/MBG`:''}: pasar B2B untuk sayur, beras, telur, ayam, dan ikan dengan pembelian rutin.`);
  else if(S.demand?.school) out.push(`${fmtN(S.demand.school)} sekolah di area ini adalah sasaran program Makan Bergizi Gratis; dapur SPPG di sekitarnya (sering belum terpetakan) membeli bahan pangan harian. Cari "SPPG" di Google Maps sekitar titik ini.`);
  regC.forEach(id=>{const o=OPP[id]; if(!o) return; const nOff=o.off.reduce((s,t)=>s+(offBy[t]||0),0); if(['sawit','karet','singkong'].includes(id)&&!nOff) out.push(`${CM[id].l} adalah komoditas unggulan wilayah, tetapi belum ada pabrik/pengolah terkait yang terpetakan di jangkauan ini: celah offtaker.`)});
  const top=Object.entries(st).filter(([,s])=>s.det>0).sort((a,b)=>b[1].det-a[1].det).slice(0,3).map(([id])=>CM[id].l.toLowerCase());
  if(top.length) out.push(`Komoditas paling banyak diperdagangkan: ${top.join(', ')}.`);
  const LA=landAnalyze(); if(LA){const g=LA.crops.filter(c=>c.good>=.3).slice(0,4).map(c=>c.l.split(' (')[0].toLowerCase());if(g.length)out.push(`Lahan & iklim paling sesuai untuk: ${g.join(', ')} (lihat tab Lahan & iklim).`)}
  const D=S.demoA||(S.popc?demoAnalyze():null); if(D){if(D.wk.total>300)out.push(`±${fmtN(D.wk.total)} pekerja perusahaan (kebun sawit, PKS, tambang) di jangkauan: pasar B2B lewat koperasi karyawan, kantin, dan mess.`);else if(D.kampus.length)out.push(`${D.kampus.length} kampus dan ${D.kos.length} kos/asrama: kantong konsumen muda untuk kuliner cepat saji, kopi, laundry, dan katering harian.`)}
  return out.slice(0,7);
}
function renderOpp(){
  if(!S.scanned) return;
  const ix=oppIndex(), st=commStats(), offBy={}; S.offs.forEach(o=>offBy[o.ot]=(offBy[o.ot]||0)+1);
  const regC=S.region?.comm||[]; const topDet=Object.entries(st).filter(([,s])=>s.det>0).sort((a,b)=>b[1].det-a[1].det).slice(0,6).map(([id])=>id);
  const PLANT=['sawit','karet','singkong','kopi','hutan'];
  const mk=consMarket(); const volBy={}; (mk||[]).forEach(r=>{volBy[r.comm]=(volBy[r.comm]||[]).concat(r)});
  const cards=[...new Set([...regC,...topDet])].map(id=>{
    const o=OPP[id]; if(!o) return ''; const inReg=regC.includes(id), det=st[id]?.det||0, nOff=o.off.reduce((s,t)=>s+(offBy[t]||0),0);
    let tag,why;
    if(PLANT.includes(id)){ if(!nOff){tag='<span class="tag gap">Celah offtaker</span>';why=`${CM[id].l} adalah komoditas kebun/industri. Belum ada pabrik atau pengolah terkait yang tercatat di area ini: petani kemungkinan menjual jauh. Peluang: pengepul/ramp, pengolahan awal, atau jasa angkut.`}else{tag='<span class="tag">Offtaker tersedia</span>';why=`${nOff} pabrik/pengolah terkait tercatat. Peluang: memasok bahan baku lewat kemitraan, atau usaha pendukung.`} }
    else if(inReg&&det<=1){tag='<span class="tag gap">Celah hilir</span>';why=`Wilayah ini kuat memproduksi ${CM[id].l.toLowerCase()}, tetapi hanya ${det} titik yang jelas memperdagangkannya. Peluang: agregator, pengolahan, atau saluran ke kota.`}
    else if(inReg){tag='<span class="tag">Pasokan + pasar ada</span>';why=`Pasokan lokal kuat dan ${det} titik memperdagangkannya. Masuk sebagai pemasok rutin atau tambah nilai (sortir, kemasan, olahan).`}
    else{tag='<span class="tag">Permintaan pasar</span>';why=`${det} titik memperdagangkannya, tetapi bukan komoditas unggulan wilayah: kemungkinan didatangkan dari luar. Peluang: substitusi pasokan lokal atau distributor.`}
    const vol=(volBy[id]||[]).map(r=>`${esc(r.l)} ±${fmtBig(r.mo)} ${esc(r.u)}/bulan`).join(' · ');
    return `<div class="opp"><h3>${esc(CM[id].l)} ${tag}</h3><p style="margin:6px 0">${esc(why)}</p>${vol?`<p class="note" style="margin:0 0 4px">Konsumsi rumah tangga di jangkauan: ${vol}</p>`:''}<ul>${o.ideas.map(i=>`<li>${esc(i)}</li>`).join('')}</ul><p class="note" style="margin-top:6px">Calon pembeli: ${esc(o.buyers)}.${o.off.length?` ${nOff} offtaker terkait di area.`:''} <button class="lnk" data-bizc="${id}">Cari pembeli ${esc(CM[id].l.toLowerCase())} →</button></p></div>`}).join('');
  const L3=ix.konsumen;
  const nOffB=S.offs.filter(o=>offRole(o)==='buy').length, nSup=S.offs.length-nOffB, nBig=S.cons.filter(c=>CT[c.ct].big).length;
  // --- gauge skor
  const gauge=v=>{const r=46,c=Math.PI*r,f=Math.max(0,Math.min(100,v||0))/100;const col=v>=70?'#1a7f37':v>=45?'#a8740c':v>=25?'#c2410c':'#9ca3af';
    return `<svg viewBox="0 0 120 70" class="gauge" role="img" aria-label="Skor ${v} dari 100"><path d="M14 62a46 46 0 0 1 92 0" fill="none" stroke="var(--soft)" stroke-width="12" stroke-linecap="round"/><path d="M14 62a46 46 0 0 1 92 0" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c*f} ${c}"/>${[25,45,70].map(t=>{const a=Math.PI*(1-t/100);return `<line x1="${60+40*Math.cos(a)}" y1="${62-40*Math.sin(a)}" x2="${60+52*Math.cos(a)}" y2="${62-52*Math.sin(a)}" stroke="var(--bg)" stroke-width="2"/>`}).join('')}<text x="60" y="60" text-anchor="middle" class="gv">${v}</text></svg>`};
  const sub=(t,v,col,goto,txt)=>`<button class="ssub" data-goto="${goto}"><span class="sl">${t}</span><span class="sb"><i style="width:${v??0}%;background:${col}"></i></span><b>${v??'–'}</b><small>${txt}</small></button>`;
  // --- sebaran per pita jarak/waktu
  const bands=S.mode==='time'?BANDS.filter(b=>b<=S.minutes):RINGS.filter(r=>r<=S.radius);
  const bOf=p=>p.band||RINGS.find(r=>p.d<=r)||0;
  const rowsB=bands.map((b,i)=>{const m=S.markets.filter(x=>bOf(x)===b), o=S.offs.filter(x=>bOf(x)===b), c=S.cons.filter(x=>bOf(x)===b&&CT[x.ct].big);
    return {l:bandLabel(b,i,bands),p:m.filter(x=>x.kind==='pasar').length,k:m.filter(x=>x.kind!=='pasar').length,o:o.length,c:c.length,pop:S.pop?.groups?.[b]||0}});
  const mxT=Math.max(1,...rowsB.map(r=>r.p+r.k+r.o+r.c)), mxP=Math.max(1,...rowsB.map(r=>r.pop));
  const seg=(n,col,lbl)=>n?`<i style="width:${n/mxT*100}%;background:${col}" title="${lbl}: ${n}"></i>`:'';
  const bandHtml=`<div class="bandch"><div class="bh"><span></span><span>Titik per pita <span class="lgi"><i style="background:var(--c-pasar)"></i>pasar <i style="background:var(--c-ped)"></i>pedagang <i style="background:var(--c-buy)"></i>offtaker <i style="background:var(--c-cons)"></i>pembeli besar</span></span><span>Penduduk</span></div>
    ${rowsB.map(r=>`<div class="br"><span class="bl">${r.l}</span><span class="stk">${seg(r.p,'var(--c-pasar)','Pasar')}${seg(r.k,'var(--c-ped)','Pedagang')}${seg(r.o,'var(--c-buy)','Offtaker & mitra')}${seg(r.c,'var(--c-cons)','Pembeli besar')}<em>${r.p+r.k+r.o+r.c}</em></span><span class="pp"><i style="width:${r.pop/mxP*100}%"></i><em>${r.pop?fmtBig(r.pop):'–'}</em></span></div>`).join('')}</div>`;
  // --- metrik kunci
  const G=serviceGap(), LA=landAnalyze(), D=S.popc?demoAnalyze():null, bestCrop=LA?.crops[0];
  const tiles=[
    S.pop?[fmtBig(S.pop.total/Math.max(1,ix.nP)),'penduduk per pasar fisik',S.pop.total/Math.max(1,ix.nP)>40000?'hot':'']:null,
    G?[Math.round(G.farPct*100)+'%','penduduk ≥5 km dari pasar fisik',G.farPct>.25?'hot':'', 'gap']:null,
    [fmtN(nBig),'pembeli akhir besar (SPPG, hotel, RS…)',''],
    D&&D.wk.total>100?[fmtBig(D.wk.total),'perkiraan pekerja kebun/PKS/tambang','']:null,
    bestCrop?[Math.round(bestCrop.good*100)+'%',`lahan sesuai: ${bestCrop.l.split(' (')[0].toLowerCase()}`,'', 'suit:'+bestCrop.id]:null,
    S.region?[S.region.comm.length,'komoditas unggulan wilayah','']:null,
  ].filter(Boolean);
  const tileHtml=`<div class="ktiles">${tiles.map(([v,l,h,lyr])=>`<${lyr?'button':'div'} class="kt ${h}" ${lyr?`data-${lyr.startsWith('suit:')?'lcrop':'lyr'}="${lyr.replace('suit:','')}" title="Tampilkan di peta"`:''}><b>${v}</b><span>${esc(l)}</span>${lyr?'<small>lihat di peta →</small>':''}</${lyr?'button':'div'}>`).join('')}</div>`;
  // --- peringkat usaha tematik
  const ranked=THEMES.map(themeEval).sort((a,b)=>b.score-a.score);
  const temaHtml=`<div class="hbars">${ranked.map(t=>`<button class="hb" data-tema="${t.th.id}" data-goto="tema"><span class="hl">${t.th.ic} ${esc(t.th.l)}</span><span class="ht"><i style="width:${t.score}%;background:${t.score>=70?'#1a7f37':t.score>=45?'var(--gold)':'#c9b48a'}"></i></span><b>${t.score}</b><small>${t.by.off.length} offtaker · ${t.by.end.length} pengguna${t.lq!=null?' · pasokan prov. '+Math.round(t.lq*100)+'%':''}</small></button>`).join('')}</div>`;
  // --- komoditas teratas
  const kr=COMM.map(c=>({...c,...st[c.id],tot:st[c.id].det+st[c.id].est})).filter(r=>r.det).sort((a,b)=>b.det-a.det).slice(0,8), km=Math.max(1,...kr.map(r=>r.tot));
  const komHtml=kr.length?`<div class="hbars">${kr.map(r=>`<button class="hb" data-comm="${r.id}"><span class="hl">${esc(r.l)}</span><span class="ht"><i style="width:${r.tot/km*100}%;background:var(--c-pasar);opacity:.28"></i><i style="width:${r.det/km*100}%;background:var(--c-pasar)"></i></span><b>${r.det}</b></button>`).join('')}</div><p class="note">Batang tua = titik yang terdeteksi menjual; pucat = termasuk perkiraan dari jenis pasar.</p>`:'<p class="note">Belum ada komoditas terdeteksi dari nama/ulasan.</p>';
  // --- peluang per komoditas (tabel ringkas)
  const ids=[...new Set([...regC,...topDet])].filter(id=>OPP[id]);
  const oppRows=ids.map(id=>{const o=OPP[id], inReg=regC.includes(id), det=st[id]?.det||0, nOff=o.off.reduce((s,t)=>s+(offBy[t]||0),0);
    const gap=PLANT.includes(id)?!nOff:inReg&&det<=1; const tag=PLANT.includes(id)?(nOff?'Offtaker ada':'Celah offtaker'):inReg&&det<=1?'Celah hilir':inReg?'Pasokan + pasar':'Permintaan';
    const vol=(volBy[id]||[]).reduce((s,r)=>s+(r.u==='kg'?r.mo:0),0);
    return `<tr><td><b>${esc(CM[id].l)}</b>${inReg?' <span class="chip">unggulan</span>':''}</td><td><span class="tag ${gap?'gap':''}">${tag}</span></td><td class="num">${det}</td><td class="num">${o.off.length?nOff:'–'}</td><td class="num">${vol?fmtVol(vol,'kg'):'–'}</td><td><button class="lnk" data-bizc="${id}">pembeli →</button></td></tr>`}).join('');
  $('#ringkas').innerHTML=`<div class="dash-hero">${gauge(ix.total)}<div class="dh"><h2>Potensi ${verdictOf(ix.total)}</h2><p class="note">Skor REJEKI 0–100 · ${S.mode==='time'?S.minutes+' mnt tempuh':S.radius+' km'} · ±${fmtN(S.area)} km²</p>
      <div class="subs">${sub('Pasar fisik',ix.pasar,'var(--c-pasar)','pasar',`${ix.nP} pasar · ${ix.nK} pedagang · ${ix.nCom} komoditas`)}${sub('Offtaker',ix.offt,'var(--c-buy)','off',`${nOffB} pembeli · ${nSup} pemasok/produsen`)}${sub('Konsumen',L3,'var(--c-cons)','kon',`${S.pop?'±'+fmtBig(S.pop.total)+' jiwa · ':''}${nBig} pembeli besar`)}</div></div></div>
    <div class="dacts"><button class="btn sm" data-act="save">Simpan titik</button><button class="btn sm" data-act="copy">Salin ringkasan</button><button class="btn sm" data-act="print">PDF</button><button class="btn sm" data-act="ai">Analisis AI</button></div>
    ${tileHtml}
    <h3 class="dsec">Peluang usaha tematik <small>skor 0–100 · ketuk untuk rantai nilai</small></h3>${temaHtml}
    <h3 class="dsec">Sebaran per ${S.mode==='time'?'waktu tempuh':'jarak'}</h3>${bandHtml}
    <h3 class="dsec">Komoditas yang diperdagangkan</h3>${komHtml}
    ${oppRows?`<h3 class="dsec">Peluang per komoditas</h3><div class="scroll"><table class="t opt"><tr><th>Komoditas</th><th>Status</th><th class="num" title="titik yang menjual">Dagang</th><th class="num" title="offtaker terkait">Offt.</th><th class="num">Konsumsi RT/bln</th><th></th></tr>${oppRows}</table></div>`:''}
    <details class="fold"><summary>Temuan tertulis (${insights(ix).length})</summary>${insights(ix).map(t=>`<div class="insight">${esc(t)}</div>`).join('')}</details>
    ${cards?`<details class="fold"><summary>Ide usaha & calon pembeli per komoditas</summary>${cards}</details>`:''}
    <p class="note" style="margin-top:12px">Skor adalah heuristik pembanding antar titik, bukan studi kelayakan. Validasi harga, volume, dan pesaing di lapangan.</p>`;
}
function renderOff(){
  if(!S.scanned) return;
  const roleOf=offRole;
  const rc={buy:0,sup:0,prod:0,log:0}; S.offs.forEach(o=>rc[roleOf(o)]++);
  $('#offrole').innerHTML=[['','Semua ('+S.offs.length+')'],['buy','Pembeli, toko & agen ('+rc.buy+')'],['sup','Pemasok input ('+rc.sup+')'],['prod','Produsen: peternak, kolam, kebun ('+rc.prod+')'],['log','Logistik & pelabuhan ('+rc.log+')']].map(([k,l])=>`<button class="fchip" data-orole="${k}" aria-pressed="${S.f.orole===k}">${l}</button>`).join('');
  const pool0=S.offs.filter(o=>!S.f.orole||roleOf(o)===S.f.orole);
  const c={}; pool0.forEach(o=>c[o.ot]=(c[o.ot]||0)+1);
  $('#offf').innerHTML=`<button class="fchip" data-ot="" aria-pressed="${!S.f.ot}">Semua jenis</button>`+OFF_TYPES.filter(o=>c[o.id]).map(o=>`<button class="fchip" data-ot="${o.id}" aria-pressed="${S.f.ot===o.id}">${esc(o.l)} (${c[o.id]})</button>`).join('');
  const list=pool0.filter(o=>!S.f.ot||o.ot===S.f.ot);
  const gq=[...new Set((S.region?.comm||[]).flatMap(id=>OPP[id]?.off||[]))].map(id=>OT[id].l).slice(0,5);
  const gLinks=S.center?`<p class="note">Cari juga di Google Maps sekitar titik ini: ${[...gq,'Pengepul','Gudang'].map(q=>`<a href="https://www.google.com/maps/search/${encodeURIComponent(q)}/@${S.center.lat},${S.center.lng},12z" target="_blank" rel="noopener">${esc(q)}</a>`).join(' · ')}</p>`:'';
  $('#offlist').innerHTML=gLinks+(list.length?list.slice(0,300).map(o=>`<article class="mk" id="o-${esc(o.id)}"><h3>${esc(o.name)}</h3>
    <div class="meta">${esc(OT[o.ot].l)} · ${fmtKm(o.d)}${o.tt!=null?' · '+fmtMin(o.tt):''} · ${(o.srcs||[o.src]).map(s=>SRC_L[s]).join(' + ')}${o.tags?.operator?' · '+esc(o.tags.operator):''}${o.tags?.product?' · produk: '+esc(o.tags.product):''}</div>
    ${o.addr?`<div class="note">${esc(o.addr)}</div>`:''}<div class="chips" style="margin-top:4px">${commNames(o,1).map(n=>`<span class="chip">${esc(n)}</span>`).join('')}</div>${contactHtml(o)}${actsHtml(o,'o')}</article>`).join(''):'<p class="empty">Tidak ada offtaker/mitra tercatat di area ini.</p>');
}
/* ---------- Lensa konsumen ---------- */
function renderCons(){
  if(!S.scanned) return;
  const P=S.pop, d=S.demand, A=Math.max(1,S.area);
  let popHtml='';
  if(P){
    const keys=Object.keys(P.groups).map(Number).sort((a,b)=>a-b); let cum=0;
    const unit=S.mode==='time'?'mnt':'km';
    const rows=keys.map((k,i)=>{cum+=P.groups[k];return `<tr><td>${i?keys[i-1]:0}–${k} ${unit}</td><td class="num">${fmtN(P.groups[k])}</td><td class="num">${fmtN(cum)}</td></tr>`}).join('');
    popHtml=`<div class="dem"><div><b>${fmtBig(P.total)}</b><span>penduduk dalam jangkauan (2025)</span></div><div><b>${fmtN(P.total/A)}</b><span>jiwa per km²</span></div><div><b>${Math.round(P.dense/Math.max(1,P.total)*100)}%</b><span>tinggal di permukiman padat (≥1.500/km²)</span></div><div><b>${fmtBig(P.total/Math.max(1,S.markets.filter(m=>m.kind==='pasar').length))}</b><span>penduduk per pasar fisik</span></div></div>
      <details class="fold"><summary>Penduduk per pita ${S.mode==='time'?'waktu tempuh':'jarak'}</summary><div class="scroll"><table class="t"><tr><th>Pita</th><th class="num">Penduduk</th><th class="num">Kumulatif</th></tr>${rows}</table></div></details>`;
  } else popHtml=`<p class="note">${CFG.usePop?'Data penduduk tidak tersedia untuk titik ini.':'Estimasi penduduk dimatikan di tab Atur.'}</p>`;
  const mk=consMarket();
  let mkHtml='';
  if(mk){
    const tot=mk.reduce((s,r)=>s+(r.val||0),0);
    mkHtml=`<h2 class="sec">Ukuran pasar konsumen rumah tangga</h2>
      <p class="note">Penduduk × konsumsi per kapita (BPS Susenas 2024). Isi harga per satuan untuk menghitung nilai pasar; harga survei Anda di area ini dipakai otomatis bila ada.</p>
      <div class="scroll"><table class="t" id="mktbl"><tr><th>Komoditas</th><th class="num">Volume / bulan</th><th class="num">Harga (Rp/satuan)</th><th class="num">Nilai / bulan</th></tr>
      ${mk.map(r=>`<tr><td>${esc(r.l)}<br><span class="note">${(r.wk*WK2MO).toLocaleString('id-ID',{maximumFractionDigits:2})} ${esc(r.u)}/kapita/bulan</span></td><td class="num">${fmtBig(r.mo)} ${esc(r.u)}${r.kg?`<br><span class="note">±${fmtBig(r.kg/1000)} ton</span>`:r.u==='kg'?`<br><span class="note">±${fmtBig(r.mo/1000)} ton</span>`:''}</td><td class="num"><input type="number" inputmode="numeric" min="0" step="100" data-price="${r.id}" value="${r.price?Math.round(r.price):''}" placeholder="isi" aria-label="Harga ${esc(r.l)} per ${esc(r.u)}"></td><td class="num">${r.val?fmtRpBig(r.val):'–'}</td></tr>`).join('')}
      <tr><th>Total yang berharga</th><th></th><th></th><th class="num">${tot?fmtRpBig(tot):'–'}</th></tr></table></div>
      <p class="note">Merebut 1% pasar ini = ${tot?fmtRpBig(tot*0.01)+' per bulan':'isi harga dulu'}. Belum termasuk makan di luar rumah (restoran, katering, MBG) dan pembeli dari luar jangkauan. Sumber: ${CONS_SRC.map(s=>`<a href="${s.u}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join('; ')}.</p>`;
  }
  const demHtml=d?`<h2 class="sec">Sinyal permintaan (OpenStreetMap)</h2><div class="dem">
    <div><b>${fmtN(d.food)}</b><span>restoran, kafe, warung makan</span></div><div><b>${fmtN(d.hotel)}</b><span>hotel & penginapan</span></div>
    <div><b>${fmtN(d.school)}</b><span>sekolah (sasaran MBG)</span></div><div><b>${fmtN(d.uni)}</b><span>kampus</span></div>
    <div><b>${fmtN(d.health)}</b><span>RS, klinik, praktik</span></div><div><b>${fmtN(d.shop)}</b><span>minimarket, toko, kios</span></div>
    <div><b>${fmtN(d.ibadah)}</b><span>tempat ibadah (proksi permukiman)</span></div><div><b>${fmtN(d.place)}</b><span>desa / kelurahan / dusun</span></div></div>
    <p class="note">Data OSM sering di bawah angka sebenarnya, terutama di luar kota besar.</p>`:'';
  const gq=['SPPG','Katering','Hotel','Rumah makan','Pesantren','Rumah sakit'];
  const gLinks=S.center?`<p class="note">Lengkapi lewat Google Maps sekitar titik ini: ${gq.map(q=>`<a href="https://www.google.com/maps/search/${encodeURIComponent(q)}/@${S.center.lat},${S.center.lng},13z" target="_blank" rel="noopener">${esc(q)}</a>`).join(' · ')}</p>`:'';
  $('#konout').innerHTML=`<h2 class="sec">Penduduk dalam jangkauan</h2>${popHtml}<div id="demoout"></div>${mkHtml}${demHtml}
    <h2 class="sec">Pembeli akhir & institusi</h2><p class="note">Konsumen yang membeli bahan pangan rutin dalam jumlah besar. Restoran dan bakery hanya dicantumkan dalam ${Math.min(S.searchR||S.radius,8)} km pertama.</p>${gLinks}
    <div class="filters" id="ctf"></div><div id="conslist"></div>`;
  renderConsList(); renderDemo();
}
function renderConsList(){
  const el=$('#conslist'); if(!el||!S.scanned) return;
  const c={}; S.cons.forEach(x=>c[x.ct]=(c[x.ct]||0)+1);
  $('#ctf').innerHTML=`<button class="fchip" data-ct="" aria-pressed="${!S.f.ct}">Semua (${S.cons.length})</button>`+CONS_TYPES.filter(t=>c[t.id]).map(t=>`<button class="fchip" data-ct="${t.id}" aria-pressed="${S.f.ct===t.id}">${esc(t.l)} (${c[t.id]})</button>`).join('');
  const list=S.cons.filter(x=>!S.f.ct||x.ct===S.f.ct);
  el.innerHTML=list.length?list.slice(0,250).map(x=>{const t=x.tags||{};const extra=[t.stars?`★${esc(t.stars)}`:'',x.beds?esc(x.beds)+' tempat tidur':'',x.rooms?esc(x.rooms)+' kamar':'',t.cuisine?esc(t.cuisine.replace(/;/g,', ')):'',t.operator?esc(t.operator):''].filter(Boolean).join(' · ');
    return `<article class="mk" id="n-${esc(x.id)}"><h3>${esc(x.name)}</h3><div class="meta">${esc(CT[x.ct].l)} · ${fmtKm(x.d)}${x.tt!=null?' · '+fmtMin(x.tt):''} · ${(x.srcs||[x.src]).map(s=>SRC_L[s]).join(' + ')}${extra?' · '+extra:''}</div>${x.addr?`<div class="note">${esc(x.addr)}</div>`:''}<div class="chips" style="margin-top:4px">${CT[x.ct].big?'<span class="chip gold">Pembeli besar</span>':''}${(CT[x.ct].c||[]).slice(0,6).map(id=>`<span class="chip t1">${esc(CM[id].l)}</span>`).join('')}</div>${contactHtml(x)}${actsHtml(x,'n')}</article>`}).join('')+(list.length>250?`<p class="note">Menampilkan 250 dari ${list.length}.</p>`:''):'<p class="empty">Belum ada pembeli akhir besar terpetakan. Gunakan tautan Google Maps di atas untuk melengkapi.</p>';
}
function renderKpi(){
  const nP=S.markets.filter(m=>m.kind==='pasar').length;
  $('#k0').textContent=S.scanned?oppIndex().total:'–'; $('#k1').textContent=S.markets.length; $('#k3').textContent=S.offs.length; $('#k4').textContent=S.pop?fmtBig(S.pop.total):'–';
}
function renderRegion(){
  $('#reglist').innerHTML=REGIONS.map(r=>`<div class="reg ${S.region===r?'on':''}"><h3>${esc(r.name)}</h3><span class="note">${esc(r.prov_l)}${S.region===r?' · sedang diamati':''}</span>
    <div class="chips" style="margin-top:6px">${r.comm.map(id=>`<span class="chip">${esc(CM[id].l)}</span>`).join('')}</div>
    <dl>${Object.entries(r.detail).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <div class="acts"><button class="btn sm" type="button" data-go="${r.center.join(',')}">Amati wilayah ini</button></div></div>`).join('')+
    `<p class="note" style="margin-top:14px">Sumber: Bappeda Kotawaringin Barat (Kajian Produk Unggulan 2023), Bapperida Kotawaringin Timur (2024), BPS Kotim (2024), Perda Kalbar No. 1/2017, kajian komoditas kelapa Ketapang. Profil Jawa indikatif.</p>`;
}

/* ---------- LAHAN & IKLIM ---------- */
const CLIM={};
/* NASA POWER (data reanalisis/satelit harian → bulanan, 0,5°, domain publik, CORS terbuka) */
async function climateFetch(lat,lng){
  const k=lat.toFixed(1)+','+lng.toFixed(1); if(CLIM[k]) return (S.clim=CLIM[k]);
  const y1=new Date().getFullYear()-1;
  const u=`https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=PRECTOTCORR,T2M,T2M_MAX,RH2M&community=AG&longitude=${lng.toFixed(3)}&latitude=${lat.toFixed(3)}&start=1991&end=${y1}&format=JSON`;
  const j=await (await fetch(u)).json(); const P=j.properties?.parameter; if(!P) throw new Error('POWER');
  const yrs={}, mon=Array.from({length:12},()=>({p:[],t:[],tx:[]}));
  for(const [ym,v] of Object.entries(P.PRECTOTCORR)){const y=+ym.slice(0,4),m=+ym.slice(4);if(m<1||m>12||v<0)continue;const days=new Date(y,m,0).getDate();const mm=v*days;
    (yrs[y]=yrs[y]||{p:0,n:0,t:[]});yrs[y].p+=mm;yrs[y].n++;const t=P.T2M[ym];if(t>-90)yrs[y].t.push(t);mon[m-1].p.push(mm);if(t>-90)mon[m-1].t.push(t);const tx=P.T2M_MAX[ym];if(tx>-90)mon[m-1].tx.push(tx)}
  const Y=Object.entries(yrs).filter(([,o])=>o.n===12).map(([y,o])=>({y:+y,p:o.p,t:o.t.reduce((a,b)=>a+b,0)/o.t.length}));
  const avg=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
  const lin=(xs,ys)=>{const mx=avg(xs),my=avg(ys);let a=0,b=0;xs.forEach((x,i)=>{a+=(x-mx)*(ys[i]-my);b+=(x-mx)**2});return b?a/b:0};
  const c={src:'NASA POWER (MERRA-2/IMERG), 0,5°', years:Y, y0:Y[0]?.y, y1:Y.at(-1)?.y,
    pMean:avg(Y.map(r=>r.p)), tMean:avg(Y.map(r=>r.t)),
    pTrend:lin(Y.map(r=>r.y),Y.map(r=>r.p))*10, tTrend:lin(Y.map(r=>r.y),Y.map(r=>r.t))*10,
    mon:mon.map(o=>({p:avg(o.p),t:avg(o.t),tx:avg(o.tx)})), recent:avg(Y.slice(-5).map(r=>r.p))};
  CLIM[k]=c; S.clim=c; return c;
}
const CELL_HA=lat=>Math.pow(111.32*ATLAS_RES(),2)*Math.cos(rad(lat))*100;
let _ares=1/120; const ATLAS_RES=()=>_ares;
/** Analisis atlas: profil alam + kesesuaian per komoditas (dihitung sekali per pindaian). */
function landAnalyze(){
  if(S.land) return S.land; const A=S.atlas; if(!A||!A.n) return null;
  _ares=A.m.res; const V=A.v, n=A.n;
  const cellAt=i=>({elev:V.elev[i],tmean:V.tmean[i],precip:V.precip[i],dry:V.dry[i],ph:V.ph[i],slope:V.slope[i],dwater:V.dwater[i],dcoast:V.dcoast[i],
    soc:V.soc[i],built:V.built[i],grass:V.grass[i],shrub:V.shrub[i],crop:V.crop[i],bare:V.bare[i],clay:V.clay[i],dtown:V.dtown[i],wetland:V.wetland[i]});
  const ha=Array.from({length:n},(_,i)=>CELL_HA(A.lat[i]));
  const tot=ha.reduce((a,b)=>a+b,0);
  const wmean=b=>{let s=0,w=0;for(let i=0;i<n;i++){const v=V[b][i];if(!isNaN(v)){s+=v*ha[i];w+=ha[i]}}return w?s/w:NaN};
  const pct=(fn)=>{let s=0;for(let i=0;i<n;i++)if(fn(i))s+=ha[i];return s/tot};
  const sumHa=b=>{let s=0;for(let i=0;i<n;i++){const v=V[b][i];if(!isNaN(v))s+=v*ha[i]}return s};
  const q=(b,p)=>{const a=Array.from(V[b]).filter(x=>!isNaN(x)).sort((x,y)=>x-y);return a.length?a[Math.min(a.length-1,Math.floor(p*a.length))]:NaN};
  const prof={ha:tot, elev:wmean('elev'), elevMin:q('elev',.02), elevMax:q('elev',.98), flat:pct(i=>V.slope[i]<8), steep:pct(i=>V.slope[i]>=15),
    tmean:wmean('tmean'), precip:wmean('precip'), dry:wmean('dry'), wet:wmean('wet'), ph:wmean('ph'), clay:wmean('clay'), sand:wmean('sand'),
    peat:pct(i=>LAHAN.isPeat({soc:V.soc[i],elev:V.elev[i],slope:V.slope[i]})), dwater:wmean('dwater'), coastNear:pct(i=>V.dcoast[i]<=5),
    lc:Object.fromEntries(['tree','shrub','grass','crop','built','bare','water','wetland','mangrove'].map(b=>[b,sumHa(b)])),
    opInd:sumHa('oilpalm_ind'), opSh:sumHa('oilpalm_sh'), mine:sumHa('mine'), rwi:wmean('rwi'),
    avail:Array.from({length:n},(_,i)=>LAHAN.availFrac(cellAt(i))*ha[i]).reduce((a,b)=>a+b,0)};
  // kesesuaian
  const crops=LAHAN.CROPS.map(c=>{
    let haS={S1:0,S2:0,S3:0,N:0}, avS=0, limC={}, sc=new Float32Array(n);
    for(let i=0;i<n;i++){const cc=cellAt(i);const r=LAHAN.suit(c,cc);sc[i]=r.s;const k=LAHAN.cls(r.s);haS[k]+=ha[i];
      if(r.s>=.5) avS+=(c.id==='ayam'||c.id==='tambak'?Math.min(1,LAHAN.availFrac(cc)+.2):LAHAN.availFrac(cc))*ha[i];
      if(r.lim&&r.s<.75) limC[r.lim]=(limC[r.lim]||0)+ha[i];}
    const lim=Object.entries(limC).sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
    return {...c, haS, good:(haS.S1+haS.S2)/tot, avail:avS, lim, sc};
  }).sort((a,b)=>(b.good-a.good)||(b.avail-a.avail));
  S.land={prof,crops,ha,tot};
  return S.land;
}
function oldeman(wet,dry){wet=Math.round(wet);dry=Math.round(dry);const z=wet>9?'A':wet>=7?'B':wet>=5?'C':wet>=3?'D':'E';const s=dry<2?1:dry<=3?2:dry<=6?3:4;return z+(z==='A'?'':s)}
const texture=(clay,sand)=>isNaN(clay)?'–':clay>=40?'liat (berat)':sand>=60?'berpasir':clay>=27?'lempung berliat':sand>=45?'lempung berpasir':'lempung';
function svgClimate(c){
  if(!c||!c.years.length) return '';
  const W=560,H=150,pad=28, Y=c.years, maxP=Math.max(...Y.map(r=>r.p)), bw=(W-pad*2)/Y.length;
  const x=i=>pad+i*bw, yP=v=>H-18-(v/maxP)*(H-40);
  const bars=Y.map((r,i)=>`<rect x="${x(i)+1}" y="${yP(r.p)}" width="${Math.max(1,bw-2)}" height="${H-18-yP(r.p)}" fill="${r.p<c.pMean*.85?'#d9a52b':r.p>c.pMean*1.15?'#2f5fb3':'#7aa6c2'}"><title>${r.y}: ${fmtN(r.p)} mm, ${r.t.toFixed(1)}°C</title></rect>`).join('');
  const m=c.mon, W2=560, maxM=Math.max(...m.map(o=>o.p)), bw2=(W2-pad*2)/12, tmin=Math.min(...m.map(o=>o.t))-1, tmax=Math.max(...m.map(o=>o.tx))+1;
  const yM=v=>H-18-(v/maxM)*(H-40), yT=v=>H-18-((v-tmin)/(tmax-tmin))*(H-40);
  const mb=m.map((o,i)=>`<rect x="${pad+i*bw2+3}" y="${yM(o.p)}" width="${bw2-6}" height="${H-18-yM(o.p)}" fill="${o.p<100?'#d9a52b':o.p>200?'#2f5fb3':'#7aa6c2'}"><title>${['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][i]}: ${fmtN(o.p)} mm, ${o.t.toFixed(1)}°C</title></rect><text x="${pad+i*bw2+bw2/2}" y="${H-5}" font-size="10" text-anchor="middle" fill="currentColor">${'JFMAMJJASOND'[i]}</text>`).join('');
  const tl=m.map((o,i)=>`${pad+i*bw2+bw2/2},${yT(o.t)}`).join(' ');
  return `<div class="grid2"><figure class="chart"><figcaption>Curah hujan tahunan ${c.y0}–${c.y1} (biru = basah, kuning = kering)</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Curah hujan tahunan">${bars}<line x1="${pad}" x2="${W-pad}" y1="${yP(c.pMean)}" y2="${yP(c.pMean)}" stroke="currentColor" stroke-dasharray="3 3" opacity=".5"/><text x="${pad}" y="12" font-size="11" fill="currentColor">rata-rata ${fmtN(c.pMean)} mm</text><text x="${pad}" y="${H-4}" font-size="10" fill="currentColor">${c.y0}</text><text x="${W-pad}" y="${H-4}" font-size="10" text-anchor="end" fill="currentColor">${c.y1}</text></svg></figure>
    <figure class="chart"><figcaption>Pola bulanan: hujan (batang) & suhu (garis)</figcaption><svg viewBox="0 0 ${W2} ${H}" role="img" aria-label="Pola hujan dan suhu bulanan">${mb}<polyline points="${tl}" fill="none" stroke="#b4441f" stroke-width="2"/></svg></figure></div>`;
}
function landForTheme(th){
  const LA=landAnalyze(); if(!LA) return null;
  const ids=LAHAN.CROPS.filter(c=>c.tema===th.id||c.tema2===th.id).map(c=>c.id); if(!ids.length) return null;
  const best=LA.crops.filter(c=>ids.includes(c.id)).sort((a,b)=>b.good-a.good)[0];
  return best;
}
function renderLahan(){
  const el=$('#lahanout'); if(!el) return;
  if(!S.scanned){el.innerHTML='<p class="empty">Pindai area untuk melihat potensi lahan & iklim.</p>';return}
  const LA=landAnalyze();
  if(!LA){el.innerHTML=`<p class="note">${CFG.useAtlas?'Atlas lahan belum tersedia untuk titik ini (cakupan: Jawa & Kalimantan).':'Atlas lahan dimatikan di tab Atur.'}</p>`;return}
  const P=LA.prof, c=S.clim, haF=h=>h>=1e4?fmtBig(h/100)+' km²':fmtN(h)+' ha';
  const lcL={tree:'Hutan & pohon (termasuk kebun)',shrub:'Semak',grass:'Rumput / padang',crop:'Tanaman semusim & sawah',built:'Permukiman & bangunan',bare:'Lahan terbuka',water:'Air',wetland:'Lahan basah',mangrove:'Mangrove'};
  const lcC=Object.fromEntries(LC_DEF.map(x=>[x[0],x[2]]));
  const lcBar=Object.entries(P.lc).filter(([,v])=>v>P.ha*.003).sort((a,b)=>b[1]-a[1]);
  const pct=x=>Math.round(x*100)+'%';
  const ins=[];
  ins.push(`Elevasi rata-rata ±${fmtN(P.elev)} m (rentang ${fmtN(P.elevMin)}–${fmtN(P.elevMax)} m); ${pct(P.flat)} wilayah datar–landai (<8°)${P.steep>.15?`, ${pct(P.steep)} curam (≥15°)`:''}.`);
  ins.push(`Iklim: suhu rata-rata ${P.tmean.toFixed(1).replace('.',',')}°C, curah hujan ±${fmtN(P.precip)} mm/tahun, ±${P.wet.toFixed(0)} bulan basah (>200 mm) & ±${P.dry.toFixed(0)} bulan kering (<100 mm) — perkiraan zona Oldeman ${oldeman(P.wet,P.dry)}.`);
  if(c) ins.push(`Tren 1991–${c.y1} (NASA POWER): hujan ${c.pTrend>=0?'naik':'turun'} ±${fmtN(Math.abs(c.pTrend))} mm per dekade, suhu ${c.tTrend>=0?'naik':'turun'} ±${Math.abs(c.tTrend).toFixed(2).replace('.',',')}°C per dekade; rata-rata 5 tahun terakhir ${fmtN(c.recent)} mm (${c.recent>=c.pMean?'+':''}${Math.round((c.recent/c.pMean-1)*100)}% dari normal).`);
  ins.push(`Tanah: pH ±${P.ph.toFixed(1).replace('.',',')} (${P.ph<5?'masam, perlu kapur':P.ph<6?'agak masam':'netral'}), tekstur ${texture(P.clay,P.sand)}${P.peat>.05?`; ±${pct(P.peat)} indikasi tanah gambut/organik (cocok sawit, nanas, sayur dengan pengelolaan; hindari kolam tanah & tanaman pangan tanpa drainase)`:''}.`);
  ins.push(`Air: ${haF(P.lc.water)} perairan; rata-rata ±${P.dwater.toFixed(1).replace('.',',')} km ke sungai/danau${P.coastNear>.05?`; ${pct(P.coastNear)} wilayah ≤5 km dari pantai (peluang tambak & olahan ikan laut)`:''}.`);
  if(P.opInd+P.opSh>P.ha*.02) ins.push(`Kebun sawit: ±${haF(P.opInd)} industri & ±${haF(P.opSh)} rakyat (peta Descals et al. 2021).`);
  if(P.mine>50) ins.push(`Area tambang: ±${haF(P.mine)} (Maus et al. 2022).`);
  ins.push(`Lahan non-hutan yang relatif tersedia untuk usaha baru (sawah/tanaman, rumput, semak): ±${haF(P.avail)} dari ${haF(P.ha)}.`);
  const top=LA.crops;
  const opts=LAHAN.CROPS.map(c=>`<option value="${c.id}">${esc(c.l)}</option>`).join('');
  el.innerHTML=`<div class="dem">
      <div><b>${fmtN(P.elev)} m</b><span>elevasi rata-rata</span></div><div><b>${P.tmean.toFixed(1).replace('.',',')}°C</b><span>suhu rata-rata</span></div>
      <div><b>${fmtN(P.precip)}</b><span>mm hujan/tahun</span></div><div><b>${oldeman(P.wet,P.dry)}</b><span>zona agroklimat Oldeman (perkiraan)</span></div>
      <div><b>${P.ph.toFixed(1).replace('.',',')}</b><span>pH tanah 15–30 cm</span></div><div><b>${pct(P.flat)}</b><span>wilayah datar–landai</span></div>
      <div><b>${pct(P.peat)}</b><span>indikasi gambut</span></div><div><b>${haF(P.avail)}</b><span>lahan non-hutan tersedia</span></div></div>
    <details class="fold"><summary>Temuan tertulis (${ins.length})</summary>${ins.map(t=>`<div class="insight">${esc(t)}</div>`).join('')}</details>
    <h2 class="sec">Tren cuaca</h2>${c?svgClimate(c):'<p class="note">Memuat data iklim NASA POWER…</p>'}
    <h2 class="sec">Tutupan lahan</h2><div class="lcbar">${lcBar.map(([k,v])=>`<i style="width:${v/P.ha*100}%;background:${lcC[k]}" title="${esc(lcL[k])}: ${haF(v)}"></i>`).join('')}</div>
    <div class="chips" style="margin-top:6px">${lcBar.map(([k,v])=>`<span class="chip"><i class="rdot" style="background:${lcC[k]}"></i>${esc(lcL[k])} ${pct(v/P.ha)}</span>`).join('')}</div>
    <h2 class="sec">Kesesuaian lahan & iklim per komoditas</h2>
    <p class="note">Persen luas jangkauan yang sesuai (S1+S2) dan luas lahan non-hutan yang sesuai. Faktor pembatas = syarat yang paling sering tidak terpenuhi.</p>
    <div class="scroll"><table class="t"><tr><th>Komoditas / usaha</th><th>Sesuai</th><th class="num">S1</th><th class="num">S2</th><th class="num">S3</th><th class="num">Lahan tersedia & sesuai</th><th>Faktor pembatas</th></tr>
    ${top.map(c=>`<tr><td><button class="lnk" data-lcrop="${c.id}">${esc(c.l)}</button>${c.tema?` <button class="lnk note" data-tema="${c.tema}" data-goto="tema">→ tema</button>`:''}</td><td><div class="suitbar">${['S1','S2','S3','N'].map(k=>`<i style="width:${c.haS[k]/LA.tot*100}%;background:${LAHAN.CLS_C[k]}"></i>`).join('')}</div></td><td class="num">${pct(c.haS.S1/LA.tot)}</td><td class="num">${pct(c.haS.S2/LA.tot)}</td><td class="num">${pct(c.haS.S3/LA.tot)}</td><td class="num">${haF(c.avail)}</td><td>${c.lim?esc(LAHAN.FL[c.lim]):'–'}</td></tr>`).join('')}</table></div>
    <p class="note">Sumber: Copernicus DEM GLO-90, ESA WorldCover 2021, CHELSA V2.1 (1981–2010), ISRIC SoilGrids 2.0, Descals et al. (sawit 2021), Maus et al. (tambang), NASA POWER (tren 1991–${c?.y1||'kini'}). Syarat tumbuh indikatif dari FAO ECOCROP & BBSDLP Kementan (2011), metode faktor pembatas FAO. Resolusi 1 km: cocok untuk penyaringan awal, bukan pengganti survei tanah.</p>`;
  if(LG&&LG.def.grid==='atlas') drawLayer();
}
/* ---------- lapisan tematik (raster 1 km) ----------
   Standar: kelas tetap (bisa dibandingkan antar lokasi), palet ColorBrewer / WorldCover resmi yang aman buta warna,
   legenda dengan satuan + % luas/penduduk per kelas, opasitas bisa diatur, label peta di atas data, ketuk untuk membaca nilai. */
const fmtDec=(v,d=1)=>v.toFixed(d).replace('.',',');
const cellKm2=lat=>Math.pow(111.32*(S.popc?.res||1/120),2)*Math.cos(rad(lat));
const classIdx=(v,br)=>{let k=0;while(k<br.length&&v>=br[k])k++;return k};
const LC_DEF=[['tree','Hutan & pohon','#006400'],['shrub','Semak','#ffbb22'],['grass','Rumput','#ffff4c'],['crop','Tanaman semusim & sawah','#f096ff'],['built','Permukiman','#fa0000'],['bare','Lahan terbuka','#b4b4b4'],['water','Air','#0064c8'],['wetland','Lahan basah','#0096a0'],['mangrove','Mangrove','#00cf75']];
/** Jarak tiap sel penduduk ke pasar fisik terdekat (km). Dihitung sekali per hasil pindaian. */
function serviceGap(){
  const PC=S.popc; if(!PC||!PC.v.length) return null;
  const mk=S.markets.filter(m=>m.kind==='pasar');
  const key=PC.v.length+':'+mk.length+':'+(mk[0]?.id||''); if(S.gap&&S.gap.key===key) return S.gap;
  const n=PC.v.length, d=new Float32Array(n), BR=[2,5,10], by=[0,0,0,0];
  for(let i=0;i<n;i++){const la=PC.lat[i],lo=PC.lng[i],cl=Math.cos(rad(la));let best=Infinity;
    for(const m of mk){const dx=(m.lng-lo)*cl,dy=m.lat-la;const q=dx*dx+dy*dy;if(q<best)best=q}
    d[i]=mk.length?Math.sqrt(best)*111.32:99; by[classIdx(d[i],BR)]+=PC.v[i]}
  const tot=by.reduce((a,b)=>a+b,0);
  return S.gap={key,d,by,tot,far:by[2]+by[3],farPct:tot?(by[2]+by[3])/tot:0};
}
function lyrDefs(){
  const LA=landAnalyze(), crop=LA?.crops.find(c=>c.id===($('#lyrc').value||CFG.lahanCrop));
  return {
    pop:{t:'Kepadatan penduduk',u:'jiwa/km²',src:'WorldPop 2025, sel 1 km',grid:'pop',wl:'penduduk',
      br:[100,500,1000,2500,5000],col:['#ffffb2','#fed976','#feb24c','#fd8d3c','#f03b20','#bd0026'],
      lab:['< 100','100–500','500–1.000','1.000–2.500','2.500–5.000','≥ 5.000'],
      val:(i,P)=>P.v[i]/cellKm2(P.lat[i]),skip:v=>v<10,txt:v=>fmtN(v)+' jiwa/km²'},
    gap:{t:'Celah layanan pasar',u:'jarak penduduk ke pasar fisik terdekat',src:'WorldPop 2025 + pasar hasil pindaian (garis lurus)',grid:'pop',wl:'penduduk',
      br:[2,5,10],col:['#d9d9d9','#fbb4b9','#f768a1','#ae017e'],lab:['< 2 km (terlayani)','2–5 km','5–10 km','≥ 10 km (celah)'],alpha:[70,220,235,245],
      val:(i,P)=>serviceGap()?.d[i],skip:(v,i,P)=>v==null||P.v[i]/cellKm2(P.lat[i])<10,txt:(v,i,P)=>fmtKm(v)+' ke pasar · '+fmtN(P.v[i])+' jiwa di sel ini'},
    rwi:{t:'Daya beli relatif',u:'Relative Wealth Index (−1 rendah … +1 tinggi)',src:'Meta Relative Wealth Index',grid:'atlas',
      br:[-.6,-.2,.4,1],col:['#d7191c','#fdae61','#ffffbf','#abd9e9','#2c7bb6'],lab:['rendah','menengah-bawah','menengah','menengah-atas','tinggi'],
      val:(i,A)=>A.v.rwi[i],skip:v=>isNaN(v),txt:v=>(v>=0?'+':'')+fmtDec(v,2)},
    suit:{t:'Kesesuaian: '+(crop?crop.l:'–'),u:'kelas FAO (faktor pembatas)',src:'Atlas 1 km REJEKI · metode FAO',grid:'atlas',cat:true,
      col:['S1','S2','S3','N'].map(k=>LAHAN.CLS_C[k]),lab:['S1 sangat sesuai','S2 sesuai','S3 marginal','N tidak sesuai'],alpha:[235,225,215,110],
      cls:i=>crop?['S1','S2','S3','N'].indexOf(LAHAN.cls(crop.sc[i])):-1,txt:i=>crop?LAHAN.CLS_L[LAHAN.cls(crop.sc[i])]+' (skor '+Math.round(crop.sc[i]*100)+')':''},
    lc:{t:'Tutupan lahan',u:'kelas dominan per sel',src:'ESA WorldCover 2021 (palet resmi)',grid:'atlas',cat:true,
      col:LC_DEF.map(x=>x[2]),lab:LC_DEF.map(x=>x[1]),
      cls:(i,A)=>{let best=-1,bv=-1;LC_DEF.forEach(([b],k)=>{const v=A.v[b][i];if(v>bv){bv=v;best=k}});return bv>0?best:-1},
      txt:(i,A)=>LC_DEF.map(([b,l])=>[l,A.v[b][i]]).filter(x=>x[1]>.05).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]+' '+Math.round(x[1]*100)+'%').join(', ')},
    elev:{t:'Elevasi',u:'m di atas permukaan laut',src:'Copernicus DEM GLO-90',grid:'atlas',
      br:[25,100,250,500,1000,1500],col:['#1a9850','#66bd63','#a6d96a','#fee08b','#fdae61','#d6604d','#8c510a'],
      lab:['< 25','25–100','100–250','250–500','500–1.000','1.000–1.500','≥ 1.500'],val:(i,A)=>A.v.elev[i],skip:v=>isNaN(v),txt:(v,i,A)=>fmtN(v)+' m · lereng '+fmtDec(A.v.slope[i]||0)+'°'},
    precip:{t:'Curah hujan tahunan',u:'mm/tahun',src:'CHELSA V2.1 (1981–2010)',grid:'atlas',
      br:[1500,2000,2500,3000,3500],col:['#ffffcc','#c7e9b4','#7fcdbb','#41b6c4','#2c7fb8','#253494'],
      lab:['< 1.500','1.500–2.000','2.000–2.500','2.500–3.000','3.000–3.500','≥ 3.500'],val:(i,A)=>A.v.precip[i],skip:v=>isNaN(v),txt:(v,i,A)=>fmtN(v)+' mm · '+fmtDec(A.v.dry[i]||0,0)+' bln kering'},
    oilpalm:{t:'Kebun sawit & tambang',u:'kelas dominan (≥5% sel)',src:'Descals et al. 2021 · Maus et al. 2022',grid:'atlas',cat:true,
      col:['#d95f02','#fdb863','#5e3c99'],lab:['Sawit industri','Sawit rakyat','Tambang'],
      cls:(i,A)=>{const a=A.v.oilpalm_ind[i]||0,b=A.v.oilpalm_sh[i]||0,m=A.v.mine[i]||0;if(Math.max(a,b,m)<.05)return -1;return m>=Math.max(a,b)?2:a>=b?0:1},
      txt:(i,A)=>`sawit industri ${Math.round((A.v.oilpalm_ind[i]||0)*100)}% · rakyat ${Math.round((A.v.oilpalm_sh[i]||0)*100)}% · tambang ${Math.round((A.v.mine[i]||0)*100)}%`},
  };
}
let lyrO=null, LG=null; // LG: {def, W,H,w0,s0,res, idx:Int32Array, src, stats}
function drawLayer(){
  if(lyrO){map.removeLayer(lyrO);lyrO=null} LG=null;
  const k=$('#lyr').value; $('#lyrc').hidden=k!=='suit';
  const hint=$('#lyrhint');
  if(!k){hint.textContent='Pilih lapisan untuk melihat pola ruang di jangkauan. Ketuk peta untuk membaca nilai sel.';renderLegend();return}
  if(!S.scanned){hint.textContent='Pindai area dulu untuk menampilkan lapisan ini.';renderLegend();return}
  const def=lyrDefs()[k], A=S.atlas, PC=S.popc;
  const src=def.grid==='pop'?PC:A, n=def.grid==='pop'?(PC?.v.length||0):(A?.n||0);
  if(!src||!n){hint.textContent=def.grid==='pop'?'Data penduduk belum tersedia di titik ini.':'Atlas lahan belum tersedia di titik ini (cakupan Jawa & Kalimantan).';renderLegend();return}
  if(k==='gap'&&!S.markets.some(m=>m.kind==='pasar')){hint.textContent='Belum ada pasar fisik terpetakan untuk menghitung celah layanan.';renderLegend();return}
  hint.textContent='Ketuk peta untuk membaca nilai sel. Angka di legenda = porsi '+(def.wl||'luas')+' jangkauan per kelas.';
  const res=def.grid==='pop'?PC.res:A.m.res; let n0=Infinity,s0=-Infinity,w0=Infinity,e0=-Infinity;
  for(let i=0;i<n;i++){const la=src.lat[i],lo=src.lng[i];if(la<n0)n0=la;if(la>s0)s0=la;if(lo<w0)w0=lo;if(lo>e0)e0=lo}
  const W=Math.round((e0-w0)/res)+1, H=Math.round((s0-n0)/res)+1; if(W>2500||H>2500) return;
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d'); const img=g.createImageData(W,H);
  const idx=new Int32Array(W*H).fill(-1), cls=new Int8Array(n).fill(-1), wsum=new Float64Array(def.col.length);
  const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)], RGB=def.col.map(hex);
  for(let i=0;i<n;i++){
    let c;
    if(def.cat) c=def.cls(i,src); else {const v=def.val(i,src); if(v==null||def.skip&&def.skip(v,i,src)) continue; c=classIdx(v,def.br)}
    if(c<0) continue; cls[i]=c;
    const x=Math.round((src.lng[i]-w0)/res), y=Math.round((s0-src.lat[i])/res), o=y*W+x; idx[o]=i;
    const p=o*4; img.data[p]=RGB[c][0];img.data[p+1]=RGB[c][1];img.data[p+2]=RGB[c][2];img.data[p+3]=def.alpha?.[c]??230;
    wsum[c]+=def.wl==='penduduk'?(PC.v[i]||0):1;
  }
  g.putImageData(img,0,0);
  const tot=wsum.reduce((a,b)=>a+b,0)||1;
  LG={k,def,W,H,w0,s0,res,idx,src,cls,share:Array.from(wsum,v=>v/tot)};
  lyrO=L.imageOverlay(cv.toDataURL(),[[n0-res/2,w0-res/2],[s0+res/2,e0+res/2]],{opacity:CFG.lyrOp,interactive:false,className:'pix',pane:'thematic'}).addTo(map);
  renderLegend();
}
/** Nilai lapisan di satu titik (untuk popup ketuk peta). */
function lyrAt(lat,lng){
  if(!LG) return null; const x=Math.round((lng-LG.w0)/LG.res), y=Math.round((LG.s0-lat)/LG.res);
  if(x<0||y<0||x>=LG.W||y>=LG.H) return null; const i=LG.idx[y*LG.W+x]; if(i<0) return null;
  const d=LG.def, c=LG.cls[i]; const txt=d.cat?d.txt(i,LG.src):d.txt(d.val(i,LG.src),i,LG.src);
  return {col:d.col[c],lab:d.lab[c],txt,t:d.t};
}
/* ---------- legenda dinamis ---------- */
function renderLegend(){
  const el=$('#lgbody'); if(!el) return; const out=[];
  if(S.temaMode&&S.temaE){
    const e=S.temaE, th=e.th;
    out.push(`<div class="lgsec"><h5>${esc(th.ic+' '+th.l)} <small>· peran rantai nilai</small></h5>${['off','end','input','prod','mkt'].filter(r=>!S.tf.role||r===S.tf.role).map(r=>`<div class="lgr"><i class="sym c" style="background:${ROLE_C[r]}"></i><span>${esc(ROLE_L[r])}</span><span class="n">${fmtN(e.by[r].length)}</span></div>`).join('')}</div>`);
  } else {
    const c=S.ptCount||{}; const rows=PT.filter(p=>CFG.show[p.id]&&(!S.scanned||c[p.id]));
    if(rows.length) out.push(`<div class="lgsec pts"><h5>Titik</h5>${rows.map(p=>`<div class="lgr">${symHtml(p.s,p.v)}<span><span class="lf">${esc(p.l)}</span><span class="ls">${esc(p.sh)}</span></span><span class="n">${S.scanned?fmtN(c[p.id]):''}</span></div>`).join('')}</div>`);
    if(CFG.heat) out.push(`<div class="lgsec"><h5>Peta panas <small>· ${esc($('#cheat').selectedOptions[0]?.textContent||'')}</small></h5><div class="lgramp" style="background:linear-gradient(90deg,${Object.values(HEAT_G).join(',')})"></div><div class="lgax"><span>jarang</span><span>padat</span></div></div>`);
  }
  if(LG){const d=LG.def;
    out.push(`<div class="lgsec"><h5>${esc(d.t)}<br><small>${esc(d.u)}</small></h5>${d.lab.map((l,k)=>({l,k,s:LG.share[k]})).filter(r=>!d.cat||r.s>0).map(({l,k,s})=>`<div class="lgc"><i class="sw" style="background:${d.col[k]};opacity:${(d.alpha?.[k]??230)/255}"></i><span>${esc(l)}</span><span class="pb" title="${Math.round(s*100)}% ${esc(d.wl||'luas')}"><b style="width:${Math.round(s*100)}%"></b><span>${s>0&&s<.005?'<1':Math.round(s*100)}%</span></span></div>`).join('')}<div class="lgsrc">% = porsi ${esc(d.wl||'luas')} jangkauan · ${esc(d.src)}</div></div>`);
  }
  el.innerHTML=out.join('')||'<p class="note" style="margin:4px 0">Pindai area untuk menampilkan titik dan lapisan.</p>';
}
$('#lyr').addEventListener('change',()=>{CFG.lyr=$('#lyr').value;saveCfg();drawLayer();if(CFG.lyr&&$('#legend').hidden)toggleLegend(true)});
$('#lyrc').addEventListener('change',e=>{CFG.lahanCrop=e.target.value;saveCfg();drawLayer()});
$('#lyro').value=Math.round(CFG.lyrOp*100); $('#lyrov').textContent=$('#lyro').value+'%';
$('#lyro').addEventListener('input',e=>{CFG.lyrOp=+e.target.value/100;$('#lyrov').textContent=e.target.value+'%';if(lyrO)lyrO.setOpacity(CFG.lyrOp);saveCfg()});
$('#lyrc').innerHTML=LAHAN.CROPS.map(c=>`<option value="${c.id}">${esc(c.l)}</option>`).join(''); $('#lyrc').value=CFG.lahanCrop||'padi';
if(CFG.lyr) $('#lyr').value=CFG.lyr;

/* ---------- KANTONG KONSUMEN (demografi) ---------- */
function demoAnalyze(){
  const PC=S.popc, out={hot:[],kampus:[],kos:[],perumahan:[],kebun:[],tambang:[],industri:[]};
  const seenK=new Map();
  (S.demo||[]).forEach(d=>{if(d.dt==='kampus'){const k=String(d.name).toLowerCase().replace(/[^a-z0-9 ]/g,'').split(/\s+/).slice(0,3).join(' ');const p=seenK.get(k);if(p&&hav(p.lat,p.lng,d.lat,d.lng)<3)return;seenK.set(k,d)}(out[d.dt]||(out[d.dt]=[])).push(d)});
  if(PC&&PC.v.length){
    // kantong penduduk: puncak lokal kepadatan (jumlah 3×3 sel ≈ radius ±1,5 km)
    const key=(r,c)=>r*100000+c, map=new Map(); PC.v.forEach((v,i)=>map.set(key(PC.r[i],PC.c[i]),i));
    const sm=PC.v.map((v,i)=>{let s=0;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const j=map.get(key(PC.r[i]+dr,PC.c[i]+dc));if(j!=null)s+=PC.v[j]}return s});
    const cand=sm.map((s,i)=>[s,i]).filter(([s,i])=>{for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){if(!dr&&!dc)continue;const j=map.get(key(PC.r[i]+dr,PC.c[i]+dc));if(j!=null&&sm[j]>s)return false}return s>=4000}).sort((a,b)=>b[0]-a[0]).slice(0,10);
    out.hot=cand.map(([s,i])=>({lat:PC.lat[i],lng:PC.lng[i],pop:s,d:hav(S.center.lat,S.center.lng,PC.lat[i],PC.lng[i])}));
    out.hot.forEach(h=>{h.kampus=out.kampus.filter(k=>hav(k.lat,k.lng,h.lat,h.lng)<=2).length;h.kos=out.kos.filter(k=>hav(k.lat,k.lng,h.lat,h.lng)<=2).length;h.per=out.perumahan.filter(k=>hav(k.lat,k.lng,h.lat,h.lng)<=2).length;
      h.name=(S.markets.filter(m=>m.kind==='pasar').map(m=>[m,hav(m.lat,m.lng,h.lat,h.lng)]).sort((a,b)=>a[1]-b[1])[0]||[])[0]?.name||''});
  }
  const LA=landAnalyze(), W=LAHAN.WORK;
  const MILL=/\bpks\b|pabrik kelapa sawit|palm oil mill|\bpom\b|crude palm/i; const ml=[];
  [...S.offs.filter(o=>o.ot==='pks'),...(S.demo||[]).filter(d=>MILL.test(d.name))].forEach(p=>{if(!ml.some(q=>hav(q.lat,q.lng,p.lat,p.lng)<1.5))ml.push(p)});
  const mills=ml.length;
  const wk={sawit:LA?LA.prof.opInd*W.sawit_per_ha:0, pks:mills*W.pks_per_mill, tambang:LA?LA.prof.mine*W.tambang_per_ha:0, mills, opSh:LA?.prof.opSh||0, opInd:LA?.prof.opInd||0, mineHa:LA?.prof.mine||0};
  wk.total=wk.sawit+wk.pks+wk.tambang;
  out.wk=wk; out.rwi=LA?.prof.rwi;
  // kampus: penduduk 2 km & kos sekitar
  out.kampus.forEach(k=>{k.kos=out.kos.filter(x=>hav(x.lat,x.lng,k.lat,k.lng)<=2).length;k.pop2=PC?PC.v.reduce((a,v,i)=>a+(hav(PC.lat[i],PC.lng[i],k.lat,k.lng)<=2?v:0),0):null});
  return out;
}
function rwiLabel(v){return isNaN(v)||v==null?'–':v>=1?'tinggi':v>=.4?'menengah-atas':v>=-.2?'menengah':v>=-.6?'menengah-bawah':'rendah'}
function renderDemo(){
  const el=$('#demoout'); if(!el) return;
  const D=demoAnalyze(); S.demoA=D;
  const list=(a,f,max=12)=>a.length?a.slice(0,max).map(f).join(''):'<p class="note">Belum terpetakan di jangkauan ini.</p>';
  const card=(x,meta)=>`<article class="mk"><h3>${esc(x.name)}</h3><div class="meta">${meta} · ${fmtKm(x.d)} · ${(x.srcs||[x.src]).map(s=>SRC_L[s]||s).join(' + ')}</div>${contactHtml(x)}<div class="acts"><a href="${gmSearch(x)}" target="_blank" rel="noopener">Google Maps</a><a href="${gmDir(x)}" target="_blank" rel="noopener">Arah</a></div></article>`;
  const wk=D.wk, kal=/kalimantan/i.test(S.admin||'')||(S.center&&S.center.lng>108.5&&S.center.lat>-4.5);
  const wkHtml=(wk.total>50||kal)?`<h3 class="sub">Konsumen karyawan perusahaan (perkebunan, PKS, tambang)</h3>
    <div class="dem"><div><b>${fmtN(wk.sawit)}</b><span>pekerja kebun sawit industri (±${fmtN(wk.opInd)} ha × ${LAHAN.WORK.sawit_per_ha}/ha)</span></div>
    <div><b>${fmtN(wk.pks)}</b><span>pekerja ${wk.mills} pabrik kelapa sawit (±${LAHAN.WORK.pks_per_mill}/PKS)</span></div>
    <div><b>${fmtN(wk.tambang)}</b><span>pekerja tambang (±${fmtN(wk.mineHa)} ha tapak × ${LAHAN.WORK.tambang_per_ha.toFixed(2).replace('.',',')}/ha)</span></div>
    <div><b>${fmtN(wk.total)}</b><span>total perkiraan pekerja perusahaan</span></div></div>
    <p class="note">Pekerja kebun/tambang biasa tinggal di emplasemen, mess, atau desa sekitar dan belanja lewat koperasi karyawan, kantin, dan pedagang keliling: saluran B2B untuk beras, telur, ayam, ikan, sayur. Kebutuhan bulanan kasar (setara per kapita nasional): beras ±${fmtBig(wk.total*1.521*WK2MO)} kg, telur ±${fmtBig(wk.total*2.193*WK2MO)} butir, ayam ±${fmtBig(wk.total*.154*WK2MO)} kg. Sebagian pekerja sudah terhitung di data penduduk WorldPop. Angka kasar: rasio dari ${LAHAN.WORK_SRC.slice(0,2).map(s=>`<a href="${s.u}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join('; ')}.</p>
    ${list([...D.kebun,...D.tambang,...D.industri].sort((a,b)=>a.d-b.d),x=>card(x,LAHAN.DEMO.find(d=>d.id===x.dt).l),15)}`:'';
  el.innerHTML=`<h2 class="sec">Kantong konsumen</h2>
    <p class="note">Pusat kepadatan penduduk (puncak lokal grid WorldPop 1 km, jumlah ±1,5 km sekitar), kampus & kos (mahasiswa/pekerja muda), perumahan, dan lokasi perusahaan. Daya beli relatif: Meta Relative Wealth Index.</p>
    <div class="dem"><div><b>${D.hot.length}</b><span>kantong penduduk ≥4 rb jiwa</span></div><div><b>${D.kampus.length}</b><span>kampus</span></div><div><b>${D.kos.length}</b><span>kos / asrama / rusunawa</span></div><div><b>${D.perumahan.length}</b><span>perumahan / kompleks</span></div>
    <div><b>${rwiLabel(D.rwi)}</b><span>daya beli relatif (RWI ${isNaN(D.rwi)||D.rwi==null?'–':D.rwi.toFixed(2).replace('.',',')})</span></div></div>
    <h3 class="sub">Kantong penduduk terpadat</h3>
    ${D.hot.length?`<div class="scroll"><table class="t"><tr><th>#</th><th>Dekat</th><th class="num">Penduduk ±1,5 km</th><th class="num">Jarak</th><th class="num">Kampus</th><th class="num">Kos</th><th class="num">Perumahan</th><th></th></tr>${D.hot.map((h,i)=>`<tr><td>${i+1}</td><td>${esc(h.name||'–')}</td><td class="num">${fmtN(h.pop)}</td><td class="num">${fmtKm(h.d)}</td><td class="num">${h.kampus}</td><td class="num">${h.kos}</td><td class="num">${h.per}</td><td><a href="https://www.google.com/maps/@${h.lat},${h.lng},15z" target="_blank" rel="noopener">Lihat</a></td></tr>`).join('')}</table></div>`:'<p class="note">Data penduduk belum tersedia.</p>'}
    <h3 class="sub">Area kampus</h3>${list(D.kampus,x=>card(x,`Kampus${x.kos?` · ${x.kos} kos ≤2 km`:''}${x.pop2?` · ±${fmtBig(x.pop2)} penduduk ≤2 km`:''}`))}
    <details class="fold"><summary>Kos, asrama & rusunawa (${D.kos.length})</summary>${list(D.kos,x=>card(x,'Kos / asrama'),30)}</details>
    <details class="fold"><summary>Perumahan & kompleks (${D.perumahan.length})</summary>${list(D.perumahan,x=>card(x,`Perumahan${x.ha?` · ±${fmtN(x.ha)} ha`:''}`),30)}</details>
    ${wkHtml}`;
}
/* ---------- USAHA TEMATIK ---------- */
/* Peran tiap tempat untuk satu tema: {role:'off'|'end'|'input'|'prod'|'mkt', w}. */
function themeRole(kind,p,th){
  if(kind==='o'){
    const m=MM[p.ot]; if(m){const tw=m.t[th.id];return tw?{role:m.role,w:m.w*tw}:null}
    if(p.ot==='peternakan'){const n=(p.name||'').toLowerCase();const hit={petelur:/telur|petelur|layer|puyuh/,broiler:/ayam|unggas|broiler|bebek|itik|pitik|clos(e|ed)? ?house/,ikan:/ikan|lele|nila|patin|kolam|tambak|gurame/,sapi:/sapi|kambing|domba/,kopi:/kopi/,sayur:/sayur|hidropon/,buah:/buah|durian|jeruk/}[th.id];return hit&&hit.test(n)?{role:'prod',w:1}:null}
    const L=LEGACY.o[p.ot]; if(L&&L[1][th.id]) return {role:L[0],w:L[2]*L[1][th.id]}; return null;
  }
  if(kind==='n'){
    const m=MM[p.ct]; if(m){const tw=m.t[th.id];return tw?{role:'end',w:m.w*tw}:null}
    const L=LEGACY.n[p.ct]; if(L&&L[1][th.id]) return {role:'end',w:L[2]*L[1][th.id]}; return null;
  }
  if(kind==='m'){
    const c=th.comm.map(id=>p.comm?.[id]||0).reduce((a,b)=>Math.max(a,b),0); if(!c) return null;
    if(p.kind==='pasar') return {role:'mkt',w:TYPE_DEF[p.type].w*(c>=2?1:.5)};
    return {role:'off',w:c>=2?.6:.25};
  }
  return null;
}
const ROLE_L={off:'Offtaker & pembeli',end:'Pengguna akhir',input:'Pemasok input',prod:'Produsen / pesaing',mkt:'Pasar fisik'};
const ROLE_C={off:'#c2410c',end:'#2f5fb3',input:'#b7791f',prod:'#6b4fa0',mkt:'#0b5d63'};
function themeUnit(th){if(!th.unit)return null;const size=+CFG.units?.[th.id]||th.unit.size;return {...th.unit,size,out:size*th.unit.per}}
function themeEval(th){
  const R=S.searchR||S.radius, kdec=Math.max(2,R*0.6);
  const dec=p=>p.tt!=null?Math.exp(-(p.tt/60)/Math.max(10,(S.mode==='time'?S.minutes:R*2)*0.6)):Math.exp(-p.d/kdec);
  const by={off:[],end:[],input:[],prod:[],mkt:[]};
  const push=(kind,p)=>{const r=themeRole(kind,p,th);if(!r)return;by[r.role].push({p,k:kind,w:r.w,s:r.w*dec(p)})};
  S.offs.forEach(p=>push('o',p)); S.cons.forEach(p=>push('n',p)); S.markets.forEach(p=>push('m',p));
  const FOOD_T={petelur:1,broiler:1,beras:1,sayur:.8,ikan:.8,buah:.4,sapi:.3,kopi:.3};
  if(FOOD_T[th.id]) (S.demo||[]).forEach(p=>{if(p.dt==='kebun'||p.dt==='tambang'){by.end.push({p,k:'d',w:2*FOOD_T[th.id],s:2*FOOD_T[th.id]*dec(p)})}});
  Object.values(by).forEach(a=>a.sort((x,y)=>y.s-x.s));
  const sum=r=>by[r].reduce((a,b)=>a+b.s,0);
  // permintaan rumah tangga
  const P=S.pop?.total??null;
  const dem=P!=null?(th.cons||[]).map(id=>{const it=TEMA.ITEMS[id],w=TEMA.itemWk(id,S.county);if(!it||!w)return null;const c={id,l:it.l,u:it.u,wk:w.wk,src:w.src,comm:th.comm[0]};return {...c,mo:c.wk*WK2MO*P,price:+CFG.prices[id]||avgSurveyPrice(c)||0}}).filter(Boolean):[];
  const unit=themeUnit(th); const main=dem[0];
  const units=unit&&main?main.mo/unit.out:null;
  // pasokan provinsi
  const provName=TEMA.provOf(S.admin)||TEMA.provOf(S.region?.pid)||null;
  const lq=th.prov&&provName?TEMA.provLQ(provName,th.prov):null;
  const sat2=(x,k)=>1-Math.exp(-x/k);
  /* Skor = akses pasar (permintaan, offtaker, pengguna akhir, input) × faktor pasokan provinsi × faktor persaingan */
  const comp=[];
  comp.push({k:'D',l:'Permintaan di jangkauan',v:units!=null?sat2(units,unit.k||12):P!=null?sat2(P,350000):null,w:.3});
  comp.push({k:'O',l:'Offtaker & pembeli',v:sat2(sum('off')+.5*sum('mkt'),8),w:.3});
  comp.push({k:'E',l:'Pengguna akhir (B2B)',v:sat2(sum('end'),40),w:.25});
  comp.push({k:'I',l:'Pemasok input',v:sat2(sum('input'),4),w:.15});
  const av=comp.filter(c=>c.v!=null), tw=av.reduce((a,c)=>a+c.w,0);
  const base=av.reduce((a,c)=>a+c.v*c.w,0)/Math.max(.01,tw);
  const G=lq!=null?Math.max(0,Math.min(1,.5-.25*Math.log2(Math.max(.02,lq)))):null;
  const fG=G!=null?.6+.6*G:1;
  const nProd=by.prod.length, cap=Math.max(2,(units??(P!=null?P/60000:3))*.6);
  const fK=1-.35*sat2(nProd,cap*1.5);
  const lb=landForTheme(th); const fL=lb?.75+.45*Math.min(1,lb.good/.4):1;
  if(lb) comp.push({k:'L',l:'Kesesuaian lahan & iklim ('+lb.l.split(' (')[0].toLowerCase()+')',v:Math.min(1,lb.good/.4),w:0,f:fL});
  comp.push({k:'G',l:'Kekurangan pasokan provinsi',v:G,w:0,f:fG});
  comp.push({k:'K',l:'Ruang persaingan',v:1-sat2(nProd,cap*1.5),w:0,f:fK});
  const score=Math.max(0,Math.min(100,Math.round(100*base*fG*fK*fL)));
  return {th,by,sum,P,dem,unit,units,provName,lq,comp,score,nProd,lb};
}
function themeInsights(e){
  const {th,by,P,dem,unit,units,provName,lq}=e, out=[];
  const main=dem[0];
  if(main){out.push(`Kebutuhan rumah tangga ${fmtVol(main.mo,main.u)}/bulan untuk ±${fmtBig(P)} penduduk dalam jangkauan${unit&&units!=null?` — setara ±${units<10?units.toFixed(1).replace('.',','):fmtN(units)} ${unit.l} ${fmtN(unit.size)} ${unit.su}`:''}. Belum termasuk warung, katering, dan dapur SPPG.`)}
  if(lq!=null){const pct=Math.round(lq*100);out.push(lq<.6?`${provName} hanya memproduksi ±${pct}% dari rata-rata nasional per kapita untuk ${th.l.toLowerCase()}: sebagian besar pasokan kemungkinan didatangkan dari luar provinsi. Celah untuk produksi lokal (lebih segar, ongkos angkut lebih rendah).`:lq<1.2?`${provName} memproduksi ±${pct}% dari rata-rata nasional per kapita: pasokan seimbang, bersaing lewat mutu, harga, dan kedekatan ke pembeli.`:`${provName} adalah daerah surplus (±${pct}% dari rata-rata nasional per kapita): harga cenderung ditekan pasokan; peluang lebih di hilir (olahan, distribusi antar daerah) daripada produksi.`)}
  if(e.lb){const g=Math.round(e.lb.good*100);out.push(g>=40?`Lahan & iklim mendukung: ${g}% jangkauan sesuai untuk ${e.lb.l.toLowerCase()} (±${fmtN(e.lb.avail)} ha non-hutan yang sesuai).`:g>=10?`Lahan & iklim terbatas: hanya ${g}% jangkauan sesuai untuk ${e.lb.l.toLowerCase()}${e.lb.lim?`, pembatas utama ${LAHAN.FL[e.lb.lim]}`:''}.`:`Lahan & iklim kurang mendukung ${e.lb.l.toLowerCase()} (${g}% sesuai${e.lb.lim?`, pembatas ${LAHAN.FL[e.lb.lim]}`:''}): pertimbangkan peran dagang/olahan, bukan produksi.`)}
  const o=by.off.slice(0,3).map(x=>x.p.name); if(o.length) out.push(`Offtaker terkuat (bobot × kedekatan): ${o.join(', ')}.`); else out.push('Belum ada offtaker tematik yang terpetakan. Gunakan "Pindai tema lebih dalam" atau cari langsung di Google Maps.');
  if(by.end.length) out.push(`${by.end.length} pengguna akhir terdeteksi (warung, rumah makan, kedai, dapur institusi) — pembeli rutin skala kecil-menengah.`);
  out.push(by.input.length?`Pemasok input terdekat: ${by.input.slice().sort((a,b)=>a.p.d-b.p.d)[0].p.name} (${fmtKm(by.input.slice().sort((a,b)=>a.p.d-b.p.d)[0].p.d)}).`:'Belum ada pemasok input (pakan/bibit/saprotan) terpetakan di jangkauan: hitung ongkos kirim input dari kota terdekat.');
  if(e.nProd) out.push(`${e.nProd} produsen sejenis sudah ada di jangkauan: cek kapasitas dan ke mana mereka menjual.`);
  const dens=S.pop&&S.area?S.pop.total/S.area:0; if(dens>2500&&['petelur','broiler','sapi','ikan'].includes(th.id)) out.push(`Area padat (±${fmtN(dens)} jiwa/km²): kandang/kolam sulit dari sisi lahan, izin, dan bau. Lebih cocok mengambil peran agen/distributor di sini dan menaruh lokasi produksi di pinggiran.`);
  return out;
}
function renderTema(){
  const tf=$('#temaf'); if(!tf) return;
  const cur=TH[CFG.tema]||THEMES[0];
  const evals=S.scanned?THEMES.map(themeEval):null;
  S.temaEvals=evals;
  tf.innerHTML=THEMES.map((t,i)=>`<button class="fchip" data-tema="${t.id}" aria-pressed="${t.id===cur.id}">${t.ic} ${esc(t.l)}${evals?` <b>${evals[i].score}</b>`:''}</button>`).join('');
  if(!S.scanned){$('#temaout').innerHTML='<p class="empty">Pindai area dulu, lalu pilih tema usaha.</p>';drawTemaLayer(null);return}
  const e=evals[THEMES.indexOf(cur)], {by}=e;
  const rank=evals.slice().sort((a,b)=>b.score-a.score);
  const chain=['input','prod','off','end'].map(r=>{const a=by[r];const near=a.slice().sort((x,y)=>x.p.d-y.p.d)[0];
    return `<button class="vc" data-trole="${r}" style="--c:${ROLE_C[r]}"><span>${esc(ROLE_L[r])}</span><b>${a.length}</b><p>${near?'terdekat '+fmtKm(near.p.d):'belum terpetakan'}</p></button>`}).join('<i class="vca" aria-hidden="true">→</i>');
  const bars=e.comp.map(c=>`<div class="row"><span style="min-width:150px">${esc(c.l)}</span><div class="track"><i style="width:${c.v==null?0:Math.round(c.v*100)}%"></i></div><span class="num">${c.v==null?'–':c.f!=null?'×'+c.f.toFixed(2).replace('.',','):Math.round(c.v*100)}</span></div>`).join('');
  const roleF=S.tf.role||'';
  const counts=Object.fromEntries(Object.entries(by).map(([k,v])=>[k,v.length]));
  const list=(roleF?by[roleF]:['off','end','input','prod','mkt'].flatMap(r=>by[r].map(x=>({...x,r})))).map(x=>({...x,r:x.r||roleF})).sort((a,b)=>b.s-a.s);
  const mx=list[0]?.s||1;
  const unit=e.unit;
  const demHtml=e.dem.length?`<div class="scroll"><table class="t"><tr><th>Kebutuhan rumah tangga</th><th class="num">Per kapita / minggu</th><th class="num">Volume / bulan</th><th class="num">Harga (Rp/satuan)</th><th class="num">Nilai / bulan</th></tr>${e.dem.map(r=>`<tr><td>${esc(r.l)}<br><span class="note">${esc(r.src)}</span></td><td class="num">${r.wk.toLocaleString('id-ID',{maximumFractionDigits:3})} ${esc(r.u)}</td><td class="num">${fmtBig(r.mo)} ${esc(r.u)}</td><td class="num"><input type="number" inputmode="numeric" min="0" step="100" data-price="${r.id}" value="${r.price?Math.round(r.price):''}" placeholder="isi" aria-label="Harga ${esc(r.l)}"></td><td class="num">${r.price?fmtRpBig(r.mo*r.price):'–'}</td></tr>`).join('')}</table></div>`:'<p class="note">Data penduduk belum tersedia untuk titik ini.</p>';
  const unitHtml=unit?`<div class="bar" style="margin:8px 0;align-items:center"><label class="note" for="tunit">Ukuran usaha standar:</label><input id="tunit" class="inp" type="number" min="1" step="100" style="width:110px;height:36px" value="${unit.size}" data-unit="${cur.id}"><span class="note">${esc(unit.su)} (${esc(unit.l)}) ≈ ${fmtBig(unit.out)} ${esc(unit.u)}/bulan · ${esc(unit.note)}</span></div>${e.units!=null?`<p style="margin:4px 0"><b>Kebutuhan rumah tangga di jangkauan setara ±${e.units<10?e.units.toFixed(1).replace('.',','):fmtN(e.units)} usaha ukuran ini.</b> <span class="note">Dikurangi ${e.nProd} produsen sejenis yang sudah terpetakan (kapasitas belum diketahui).</span></p>`:''}`:'';
  const provHtml=e.lq!=null?`<p class="note">Rasio produksi ${esc(e.provName)} per kapita terhadap nasional: <b>${Math.round(e.lq*100)}%</b> (100% = rata-rata nasional). Sumber: ${TEMA.PROV_SRC.filter((x,i)=>i===({telur:0,broiler:1,sapi:2,ikan:3})[cur.prov]||i===4).map(x=>`<a href="${x.u}" target="_blank" rel="noopener">${esc(x.l)}</a>`).join('; ')}.</p>`:(cur.prov?'<p class="note">Rasio pasokan provinsi tersedia untuk provinsi di Jawa & Kalimantan.</p>':'');
  const gq=S.center?cur.q.map(q=>`<a href="https://www.google.com/maps/search/${encodeURIComponent(q)}/@${S.center.lat},${S.center.lng},12z" target="_blank" rel="noopener">${esc(q)}</a>`).join(' · '):'';
  const nReq=deepReqCount(cur);
  $('#temaout').innerHTML=`
    <div class="hero"><div class="big">${e.score}</div><div><h2 style="font-size:24px">${cur.ic} ${esc(cur.l)}: potensi ${verdictOf(e.score)}</h2><p class="note" style="margin:4px 0 0">Skor tematik 0–100 · ${S.mode==='time'?S.minutes+' mnt tempuh':S.radius+' km'}${e.provName?' · '+esc(e.provName):''}</p></div></div>
    <div class="vchain">${chain}</div>
    <h2 class="sec">Temuan</h2>${themeInsights(e).map(t=>`<div class="insight">${esc(t)}</div>`).join('')}
    <details class="fold" open><summary>Komponen skor</summary><div class="tbars">${bars}</div><p class="note">Skor = rata-rata berbobot akses pasar (permintaan 30%, offtaker 30%, pengguna akhir 25%, input 15%) × faktor pasokan provinsi (×0,6 bila surplus besar s.d. ×1,2 bila sangat kekurangan) × faktor persaingan (×0,65–1). Permintaan = penduduk × konsumsi per kapita (BPS Susenas 2024 kab/kota) dibanding kapasitas usaha standar; offtaker, pengguna akhir, dan input = jumlah berbobot volume × kedekatan.</p></details>
    <h2 class="sec">Ukuran pasar</h2>${unitHtml}${demHtml}${provHtml}
    <h2 class="sec">Prospek & kontak</h2>
    <div class="bar" style="margin-bottom:8px"><button id="tdeep" class="btn pri" type="button">Pindai tema lebih dalam</button><button id="troute" class="btn" type="button">10 offtaker teratas ke rute</button></div>
    <p class="note" id="tdeepst">Mencari "${esc(cur.q.join('", "'))}" lewat ${CFG.mbToken?'Mapbox':''}${CFG.mbToken&&CFG.gkey?' + ':''}${CFG.gkey?'Google Places':''}${!CFG.mbToken&&!CFG.gkey?'(butuh token Mapbox atau kunci Google di tab Atur)':''} · ±${nReq} permintaan API.${S.textKey?' Hasil pindai dalam sudah digabung.':''}</p>
    <div class="filters">${[['','Semua ('+list.length+')'],...['off','end','input','prod','mkt'].map(r=>[r,ROLE_L[r]+' ('+counts[r]+')'])].map(([k,l])=>`<button class="fchip" data-trole="${k}" aria-pressed="${roleF===k}">${esc(l)}</button>`).join('')}</div>
    ${gq?`<p class="note">Lengkapi di Google Maps: ${gq}</p>`:''}
    <div id="tlist">${list.length?list.slice(0,150).map(x=>{const p=x.p, k=x.k;const lab=k==='o'?OT[p.ot].l:k==='n'?CT[p.ct].l:k==='d'?LAHAN.DEMO.find(d=>d.id===p.dt).l:TYPE_DEF[p.type].l;
      return `<article class="mk"><h3><i class="rdot" style="background:${ROLE_C[x.r]}"></i>${esc(p.name)}</h3><div class="meta">${esc(ROLE_L[x.r])} · ${esc(lab)} · ${fmtKm(p.d)}${p.tt!=null?' · '+fmtMin(p.tt):''} · ${(p.srcs||[p.src]).map(s=>SRC_L[s]||s).join(' + ')}</div>${p.addr?`<div class="note">${esc(p.addr)}</div>`:''}<div class="sbar"><i style="width:${Math.round(x.s/mx*100)}%;background:${ROLE_C[x.r]}"></i></div>${contactHtml(p)}${k==='d'?`<div class="acts"><a href="${gmSearch(p)}" target="_blank" rel="noopener">Google Maps</a></div>`:actsHtml(p,k)}</article>`}).join('')+(list.length>150?`<p class="note">Menampilkan 150 dari ${list.length}. Saring per peran.</p>`:''):'<p class="empty">Belum ada tempat terkait tema ini di jangkauan. Coba "Pindai tema lebih dalam" atau perbesar jangkauan.</p>'}</div>
    <div class="grid2" style="margin-top:14px">
      <div class="box" style="margin:0"><h3>Ide usaha</h3><ul>${cur.ideas.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>
      <div class="box" style="margin:0"><h3>Risiko utama</h3><ul>${cur.risks.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>
    </div>
    <div class="box"><h3>Tanyakan ke offtaker saat validasi</h3><ol>${cur.ask.map(i=>`<li>${esc(i)}</li>`).join('')}</ol></div>
    <h2 class="sec">Peringkat semua tema di titik ini</h2>
    <div class="scroll"><table class="t"><tr><th>Tema</th><th class="num">Skor</th><th class="num">Offtaker</th><th class="num">Pengguna akhir</th><th class="num">Input</th><th class="num">Produsen</th><th class="num">Pasokan prov.</th></tr>${rank.map(r=>`<tr><td><button class="lnk" data-tema="${r.th.id}">${r.th.ic} ${esc(r.th.l)}</button></td><td class="num"><b>${r.score}</b></td><td class="num">${r.by.off.length}</td><td class="num">${r.by.end.length}</td><td class="num">${r.by.input.length}</td><td class="num">${r.nProd}</td><td class="num">${r.lq!=null?Math.round(r.lq*100)+'%':'–'}</td></tr>`).join('')}</table></div>
    <p class="note" style="margin-top:10px">Klasifikasi toko memakai leksikon nama Bahasa Indonesia (agen, grosir, pengepul, bakul, RPA, poultry shop, pecel lele, martabak, warkop, dll.) dan kategori sumber. Sebagian nama bisa salah kelompok; cek di lapangan. Skor adalah heuristik pembanding, bukan studi kelayakan.</p>`;
  S.temaE=e; drawTemaLayer(e);
}
function drawTemaLayer(e){
  temaL.clearLayers(); S.temaMode=!!e&&!$('#p-tema').hidden; applyPointVis(); renderPtList(); renderLegend(); if(!S.temaMode) return;
  const roleF=S.tf.role;
  ['mkt','prod','input','end','off'].filter(r=>!roleF||r===roleF).forEach(r=>e.by[r].slice(0,r==='end'?400:300).forEach(x=>{
    L.circleMarker([x.p.lat,x.p.lng],{radius:r==='end'?4:6,color:'#fff',weight:1,fillColor:ROLE_C[r],fillOpacity:.9})
     .bindPopup(`<b>${esc(x.p.name)}</b><br>${esc(ROLE_L[r])} · ${fmtKm(x.p.d)}${x.p.phone?'<br>'+esc(x.p.phone):''}`).addTo(temaL)}));
  renderLegend();
}
function deepReqCount(th){const R=S.searchR||S.radius;const cells=mbGrid(S.center?.lat||-2,S.center?.lng||112,R).length;return th.q.length*cells*((CFG.mbToken?1:0)+(CFG.gkey?1:0))}
async function deepTema(){
  const th=TH[CFG.tema]||THEMES[0]; if(!S.center||!S.scanned){status('Pindai area dulu.',true);return}
  if(!CFG.mbToken&&!CFG.gkey){$('#tdeepst').textContent='Butuh token Mapbox atau kunci Google di tab Atur.';return}
  const btn=$('#tdeep'); btn.disabled=true; btn.textContent='Mencari…';
  const R=S.searchR||S.radius, {lat,lng}=S.center, cells=mbGrid(lat,lng,R), hits=new Map(); let done=0, total=deepReqCount(th);
  const add=h=>{if(hav(lat,lng,h.lat,h.lng)>R*1.02)return;const k=norm(h.name)+'|'+h.lat.toFixed(3)+h.lng.toFixed(3);if(!hits.has(k))hits.set(k,h)};
  const tick=()=>{$('#tdeepst').textContent=`Mencari… ${++done}/${total}`};
  const tasks=[];
  if(CFG.mbToken) for(const q of th.q) for(const c of cells) tasks.push(async()=>{
    try{const r=await fetch(`https://api.mapbox.com/search/searchbox/v1/forward?q=${encodeURIComponent(q)}&access_token=${CFG.mbToken}&language=id&limit=10&country=id&types=poi&proximity=${c[4].toFixed(5)},${c[5].toFixed(5)}&bbox=${c.slice(0,4).map(v=>v.toFixed(5)).join(',')}`);
      if(r.ok){const j=await r.json();(j.features||[]).forEach(f=>{const p=f.properties||{},md=p.metadata||{},[lo,la]=f.geometry.coordinates;add({id:'mq'+(p.mapbox_id||p.name+la),name:p.name||'',lat:la,lng:lo,phone:md.phone||'',addr:p.full_address||p.address||'',hours:hoursToday(md),src:'mapbox',hints:p.poi_category_ids||[]})})}}catch(e){}
    tick()});
  let gErr='';
  if(CFG.gkey){ try{ await loadGoogle(); const {Place}=await google.maps.importLibrary('places');
    for(const q of th.q) for(const c of cells) tasks.push(async()=>{
      try{const {places}=await Place.searchByText({textQuery:q,fields:['id','displayName','location','rating','userRatingCount','primaryType','types','nationalPhoneNumber','formattedAddress'],locationRestriction:{west:c[0],south:c[1],east:c[2],north:c[3]},maxResultCount:20,language:'id',region:'id'});
        (places||[]).forEach(p=>add({id:'g'+p.id,name:p.displayName||'',lat:p.location.lat(),lng:p.location.lng(),phone:p.nationalPhoneNumber||'',addr:p.formattedAddress||'',src:'google',hints:[p.primaryType,...(p.types||[])].filter(Boolean),g:{rating:p.rating,count:p.userRatingCount}}))}catch(e){gErr=e.message||String(e)}
      tick()});
  }catch(e){gErr=e.message||String(e)} }
  await pool(tasks,4);
  const prev=new Set(S.textHits.map(h=>h.id)); const neu=[...hits.values()].filter(h=>h.name&&!prev.has(h.id));
  S.textHits.push(...neu); S.textKey=th.id;
  btn.disabled=false; btn.textContent='Pindai tema lebih dalam';
  status(`Pindai tema ${th.l}: ${neu.length} tempat baru dari ${CFG.mbToken?'Mapbox':''}${CFG.mbToken&&CFG.gkey?' + ':''}${CFG.gkey?'Google':''}${gErr?' (Google: '+gErr+')':''}. Menggabungkan…`);
  await scan(); activateTab('tema');
}

/* ---------- cocokkan bisnis ---------- */
function bizTargets(role,comm,kw){
  const kre=kw?new RegExp(kw.trim().split(/\s*,\s*|\s+/).filter(Boolean).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'i'):null;
  const R=S.searchR||S.radius; const out=[];
  const fit=(p)=>{let f=p.comm?.[comm]>=2?1:p.comm?.[comm]===1?.45:0;if(kre&&kre.test(p.name+' '+(p.alt||'')))f=Math.max(f,1.1);return f};
  const decay=p=>p.tt!=null?Math.exp(-p.tt/(S.mode==='time'?S.minutes*60:Math.max(900,R*120))):Math.exp(-p.d/(R*0.7));
  S.markets.forEach(m=>{const f=fit(m);if(!f)return;let w=TYPE_DEF[m.type].w;if(role==='beli'&&(m.type==='grosir'||m.type==='induk'))w*=1.25;if(role==='jual'&&m.kind!=='pasar'&&m.type!=='grosir')w*=.7;out.push({p:m,k:'m',s:f*w*decay(m),why:role==='jual'?`${TYPE_DEF[m.type].l} yang memperdagangkan ${CM[comm].l.toLowerCase()}`:`Sumber pasokan: ${TYPE_DEF[m.type].l}`})});
  S.offs.forEach(o=>{let f=o.comm?.[comm]>=2?1:0;if(kre&&kre.test(o.name+' '+(o.alt||'')))f=1.1;const rel=(OPP[comm]?.off||[]).includes(o.ot);
    const orl=offRole(o); if(OT[o.ot].model&&o.comm?.[comm])f=Math.max(f,orl==='buy'?Math.min(1,.45*MM[o.ot].w):.6);
    if(GENERIC_OT.has(o.ot)&&!f) return;
    if(role==='jual'){if((orl==='sup'||orl==='prod')&&comm!=='saprotan')return;if(rel&&SPECIFIC_OT.has(o.ot))f=Math.max(f,1);else if(rel)f=Math.max(f,.35)}
    else if(role==='beli'){if(orl==='prod'&&o.comm?.[comm])f=Math.max(f,1);if(SUPPLY_OT.has(o.ot)||o.ot==='koperasi'||o.ot==='gudang')f=Math.max(f*1.1,f?1:0);if(o.ot==='peternakan'&&/ternak|ayam|sapi|kambing|ikan|tambak|kolam/i.test(o.name)&&['unggas','daging','ikan'].includes(comm))f=Math.max(f,1)}
    if(!f)return; out.push({p:o,k:'o',s:f*1.1*decay(o),why:`${OT[o.ot].l}${rel?' — pembeli/pengolah alami komoditas ini':''}`})});
  if(role==='jual'&&$('#bcons')?.checked!==false) S.cons.forEach(c=>{const t=CT[c.ct];let f=(t.c||[]).includes(comm)?(t.big?1:.5):0;if(kre&&kre.test(c.name))f=Math.max(f,1.1);if(!f)return;
    out.push({p:c,k:'n',s:f*t.w*.75*decay(c),why:`${t.l} — pembeli akhir${t.big?' volume besar':''}`})});
  out.sort((a,b)=>b.s-a.s); const mx=out[0]?.s||1; out.forEach(x=>x.score=Math.round(x.s/mx*100));
  return out;
}
function runBiz(){
  const role=$('#brole').value, comm=$('#bcomm').value, kw=$('#bkw').value;
  CFG.biz={role,comm,kw,cons:$('#bcons').checked}; saveCfg(); S.biz=CFG.biz;
  if(!S.scanned){$('#bizout').innerHTML='<p class="empty">Pindai area dulu.</p>';return}
  if(role==='buka'){renderBuka(comm);return}
  const t=bizTargets(role,comm,kw); S.bizList=t;
  $('#bizout').innerHTML=`<h2 class="sec">${t.length} prospek ${role==='jual'?'pembeli':'pemasok'} untuk ${esc(CM[comm].l.toLowerCase())}</h2><p class="note">Skor = kecocokan komoditas × bobot jenis tempat × kedekatan${t.some(x=>x.p.tt!=null)?' (waktu tempuh nyata)':''}. Hubungi yang berskor tinggi lebih dulu.</p>`+
   (t.length?t.slice(0,60).map((x,i)=>`<article class="mk"><h3>${i+1}. ${esc(x.p.name)}</h3><div class="meta">${esc(x.why)} · ${fmtKm(x.p.d)}${x.p.tt!=null?' · '+fmtMin(x.p.tt):''}</div><div class="sbar"><i style="width:${x.score}%"></i></div><span class="note">Skor ${x.score}</span>${contactHtml(x.p)}${actsHtml(x.p,x.k)}</article>`).join(''):'<p class="empty">Belum ada prospek terdeteksi. Perbesar jangkauan atau ganti kata kunci.</p>');
}
function renderBuka(comm){
  const st=commStats()[comm]; const regSup=(S.region?.comm||[]).includes(comm); const relOff=S.offs.filter(o=>(OPP[comm]?.off||[]).includes(o.ot)).length;
  const sup=S.offs.filter(o=>SUPPLY_OT.has(o.ot)&&o.comm?.[comm]).length+(regSup?3:0);
  const comp=S.markets.filter(m=>m.kind!=='pasar'&&m.comm[comm]>=2).length+S.offs.filter(o=>offRole(o)==='prod'&&o.comm?.[comm]).length;
  const d=S.demand; const bigC=S.cons.filter(c=>(CT[c.ct].c||[]).includes(comm)).reduce((s,c)=>s+CT[c.ct].w,0);
  const popF=S.pop?sat(S.pop.total,300000)*40:0;
  const demand=st.det+st.est*.4+bigC*.6+popF/8+(d&&['sayur','ikan','daging','unggas','bumbu','beras','olahan'].includes(comm)?(d.food+d.school*.5)/10:0);
  const rows=[['Permintaan (titik jual, penduduk, konsumen besar)',Math.min(100,demand*8)],['Pasokan bahan (wilayah + pemasok)',Math.min(100,sup*15)],['Offtaker / pembeli besar',Math.min(100,relOff*20)],['Tekanan pesaing (makin rendah makin baik)',Math.min(100,comp*12)]];
  const fitScore=Math.round(rows[0][1]*.35+rows[1][1]*.25+rows[2][1]*.25+(100-rows[3][1])*.15);
  $('#bizout').innerHTML=`<h2 class="sec">Kecocokan lokasi untuk usaha ${esc(CM[comm].l.toLowerCase())}: ${fitScore}/100</h2>
   ${rows.map(([l,v])=>`<div class="row"><span>${esc(l)}</span><div class="track"><i style="width:${v}%"></i></div><span class="num">${Math.round(v)}</span></div>`).join('')}
   <ul class="note" style="padding-left:18px">${(OPP[comm]?.ideas||[]).map(i=>`<li>${esc(i)}</li>`).join('')}</ul>
   <p class="note">Bandingkan beberapa titik: simpan titik ini di tab Simpan &amp; atur, lalu pindai titik lain.</p>`;
}

/* ---------- rute ---------- */
function findPlace(kind,id){return (kind==='o'?S.offs:kind==='n'?S.cons:S.markets).find(p=>p.id===id)||S.route.find(r=>r.id===id)}
function toggleRoute(kind,id){
  const i=S.route.findIndex(r=>r.id===id);
  if(i>=0) S.route.splice(i,1); else { if(S.route.length>=11){status('Rute maksimal 11 titik.',true);return} const p=findPlace(kind,id); if(!p)return; S.route.push({id:p.id,name:p.name,lat:p.lat,lng:p.lng,phone:p.phone||''}) }
  S.trip=null; routeL.clearLayers(); LS.set('route',S.route); renderRoute(); renderList(); renderOff(); renderConsList(); if(S.bizList)runBiz();
}
function renderRoute(){
  $('#rcnt').textContent=S.route.length||'';
  const order=S.trip?S.trip.order:S.route.map((_,i)=>i);
  $('#stops').innerHTML=S.route.length?order.map((idx,n)=>{const r=S.route[idx];return `<div class="stop"><span class="pr" style="display:grid">${n+1}</span><span><strong>${esc(r.name)}</strong>${S.trip?`<br><span class="note">${fmtMin(S.trip.legs[n]?.duration)} · ${fmtKm((S.trip.legs[n]?.distance||0)/1000)} dari titik sebelumnya</span>`:''}</span><button class="btn sm" data-rdel="${esc(r.id)}" type="button">Hapus</button></div>`}).join(''):'<p class="empty">Belum ada titik di rute.</p>';
}
async function optimizeRoute(){
  if(!S.center){status('Pilih titik pusat dulu.',true);return} if(!S.route.length){status('Tambahkan titik ke rute dulu.',true);return}
  if(!CFG.mbToken){status('Optimasi rute butuh token Mapbox.',true);return}
  const rt=$('#rt').checked; const coords=[[S.center.lng,S.center.lat],...S.route.map(r=>[r.lng,r.lat])].map(c=>c[0].toFixed(5)+','+c[1].toFixed(5)).join(';');
  $('#rout').innerHTML='<p class="note">Mengoptimalkan…</p>';
  try{
    const j=await (await fetch(`https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${coords}?source=first&roundtrip=${rt}${rt?'':'&destination=last'}&geometries=geojson&overview=full&access_token=${CFG.mbToken}`)).json();
    if(j.code!=='Ok') throw new Error(j.message||j.code);
    const wp=j.waypoints.map((w,i)=>({i,pos:w.waypoint_index})).filter(w=>w.i>0).sort((a,b)=>a.pos-b.pos).map(w=>w.i-1);
    const trip=j.trips[0]; S.trip={order:wp,legs:trip.legs,dur:trip.duration,dist:trip.distance};
    routeL.clearLayers(); L.geoJSON(trip.geometry,{style:{color:'#14161a',weight:4,opacity:.8}}).addTo(routeL);
    wp.forEach((idx,n)=>{const r=S.route[idx];L.marker([r.lat,r.lng],{icon:L.divIcon({className:'',html:`<span class="pr">${n+1}</span>`,iconSize:[22,22]})}).bindTooltip(r.name).addTo(routeL)});
    try{map.fitBounds(L.featureGroup(routeL.getLayers()).getBounds(),{padding:[30,30]})}catch(e){}
    const ord=wp.map(i=>S.route[i]); const gm=`https://www.google.com/maps/dir/?api=1&origin=${S.center.lat},${S.center.lng}&destination=${rt?S.center.lat+','+S.center.lng:ord[ord.length-1].lat+','+ord[ord.length-1].lng}&waypoints=${(rt?ord:ord.slice(0,-1)).slice(0,9).map(r=>r.lat+','+r.lng).join('|')}&travelmode=driving`;
    $('#rout').innerHTML=`<div class="dem"><div><b>${Math.round(trip.duration/60)} mnt</b><span>total waktu berkendara</span></div><div><b>${(trip.distance/1000).toFixed(1)} km</b><span>total jarak</span></div><div><b>${S.route.length}</b><span>titik kunjungan</span></div></div><div class="bar"><a class="btn" href="${gm}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Buka navigasi di Google Maps</a></div><p class="note">Belum termasuk waktu berhenti di tiap pasar. Google Maps menerima maksimal 9 titik antara.</p>`;
    renderRoute();
  }catch(e){$('#rout').innerHTML=`<p class="note" style="color:var(--brick)">Gagal mengoptimalkan: ${esc(e.message||e)}</p>`}
}

/* ---------- survei ---------- */
let surveyTarget=null;
function openSurvey(kind,id){
  const p=kind==='c'?{id:'pt'+Date.now(),name:S.label||'Titik',lat:S.center.lat,lng:S.center.lng}:findPlace(kind,id); if(!p) return;
  surveyTarget=p; $('#splace').textContent=p.name+' · '+p.lat.toFixed(4)+', '+p.lng.toFixed(4);
  const pc=Object.entries(p.comm||{}).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const lastC=LS.get('lastSurveyComm','');$('#sc').value=lastC||pc||'sayur'; ['sp','sh','sk','sn'].forEach(i=>$('#'+i).value=''); $('#sdlg').showModal(); setTimeout(()=>$('#sp').focus(),50);
}
function saveSurvey(){
  const p=surveyTarget; if(!p) return;
  const rec={id:'s'+Date.now(),pid:p.id,place:p.name,lat:p.lat,lng:p.lng,at:new Date().toISOString(),date:new Date().toLocaleDateString('id-ID'),comm:$('#sc').value,product:$('#sp').value.trim(),price:$('#sh').value?+$('#sh').value:'',unit:$('#su').value,avail:$('#sa').value,contact:$('#sk').value.trim(),note:$('#sn').value.trim()};
  LS.set('lastSurveyComm',rec.comm); const a=LS.get('survey',[]); a.unshift(rec); LS.set('survey',a); renderSurvey(); renderList(); renderPrice(); status('Catatan survei disimpan.');
}
function renderSurvey(){
  const a=LS.get('survey',[]); $('#scnt').textContent=a.length;
  const g={}; a.filter(s=>s.price).forEach(s=>{const k=s.comm+'|'+s.product.toLowerCase().trim()+'|'+s.unit;const k2=Object.keys(g).find(x=>x.split('|').slice(1).join('|')===k.split('|').slice(1).join('|'))||k;(g[k2]=g[k2]||[]).push(s)});
  $('#sstats').innerHTML=Object.keys(g).length?`<div class="scroll"><table class="t"><tr><th>Produk</th><th>Termurah</th><th>Rata-rata</th><th>Termahal</th><th>Selisih</th></tr>${Object.entries(g).map(([k,arr])=>{const [c,prod,u]=k.split('|');const s=arr.slice().sort((x,y)=>x.price-y.price);const lo=s[0],hi=s[s.length-1];const avg=s.reduce((x,y)=>x+ +y.price,0)/s.length;return `<tr><td>${esc(prod)} /${esc(u)}<br><span class="note">${esc(CM[c]?.l||c)} · ${s.length} catatan</span></td><td>${fmtRp(lo.price)}<br><span class="note">${esc(lo.place)}</span></td><td>${fmtRp(avg)}</td><td>${fmtRp(hi.price)}<br><span class="note">${esc(hi.place)}</span></td><td>${s.length>1?Math.round((hi.price-lo.price)/lo.price*100)+'%':'-'}</td></tr>`}).join('')}</table></div><p class="note">Selisih harga besar antar pasar = peluang arbitrase/distribusi.</p>`:'<p class="note">Belum ada harga tercatat.</p>';
  $('#slist').innerHTML=a.length?`<div class="scroll"><table class="t"><tr><th>Tanggal</th><th>Tempat</th><th>Produk</th><th>Harga</th><th>Stok</th><th>Catatan</th><th></th></tr>${a.map(s=>`<tr><td>${esc(s.date)}</td><td>${esc(s.place)}</td><td>${esc(s.product)}<br><span class="note">${esc(CM[s.comm]?.l||s.comm)}</span></td><td>${fmtRp(s.price)}/${esc(s.unit)}</td><td>${esc(s.avail)}</td><td>${esc(s.note)}${s.contact?'<br><span class="note">'+esc(s.contact)+'</span>':''}</td><td><button class="btn sm" data-sdel="${esc(s.id)}" type="button">Hapus</button></td></tr>`).join('')}</table></div>`:'<p class="empty">Belum ada catatan.</p>';
}

/* ---------- Google Places ---------- */
let gReady=null;
function loadGoogle(){
  if(gReady) return gReady; if(!CFG.gkey) return Promise.reject(new Error('Kunci API Google belum diisi.'));
  gReady=new Promise((res,rej)=>{ if(window.google?.maps?.importLibrary) return res(); window.__gmInit=()=>res();
    const s=document.createElement('script'); s.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(CFG.gkey)}&v=weekly&loading=async&language=id&region=ID&callback=__gmInit`;
    s.onerror=()=>{gReady=null;rej(new Error('Gagal memuat Google Maps JS.'))}; document.head.appendChild(s) });
  return gReady;
}
const analyze=texts=>{const h={};texts.forEach(t=>COMM.forEach(c=>{const m=t.match(new RegExp(c.re.source,'gi'));if(m)h[c.id]=(h[c.id]||0)+m.length}));return h};
async function readReviews(id,btn){
  const m=S.markets.find(x=>x.id===id); if(!m) return; btn.disabled=true; btn.textContent='Membaca…';
  try{ await loadGoogle(); const {Place}=await google.maps.importLibrary('places');
    const {places}=await Place.searchByText({textQuery:m.name,fields:['displayName','rating','userRatingCount','reviews','location','googleMapsURI','primaryTypeDisplayName','nationalPhoneNumber'],locationBias:{center:{lat:m.lat,lng:m.lng},radius:800},maxResultCount:1,language:'id'});
    const p=places?.[0]; if(!p) throw new Error('Tempat tidak ditemukan di Google.');
    const texts=(p.reviews||[]).map(r=>typeof r.text==='string'?r.text:(r.text?.text||'')).filter(Boolean); texts.push(p.displayName||'',p.primaryTypeDisplayName||'');
    const rv={n:(p.reviews||[]).length,hits:analyze(texts)}; S.reviews[m.name]=rv; m.review=rv; m.g={rating:p.rating,count:p.userRatingCount}; if(!m.phone&&p.nationalPhoneNumber)m.phone=p.nationalPhoneNumber;
    inferComm(m); renderList(); renderKom(); renderOpp(); renderKpi(); focusCard('c-'+m.id);
  }catch(e){btn.disabled=false;btn.textContent='Baca ulasan Google';status('Google: '+(e.message||e),true)}
}
async function googleScan(){
  if(!S.center){$('#gstat').textContent='Pilih titik dulu.';return} $('#gstat').textContent='Memindai Google Places…';
  try{ await loadGoogle(); const {Place}=await google.maps.importLibrary('places'); const radius=Math.min(50000,(S.searchR||S.radius)*1000); const found=[];
    for(const types of [['market'],['supermarket','grocery_store'],['wholesaler']]){ try{const {places}=await Place.searchNearby({fields:['id','displayName','location','rating','userRatingCount','primaryType','nationalPhoneNumber'],locationRestriction:{center:S.center,radius},includedTypes:types,maxResultCount:20,language:'id'});(places||[]).forEach(p=>found.push(p))}catch(e){} }
    S.gplaces=found.map(p=>{const name=p.displayName||'Tempat',pt=p.primaryType||'';const type=pt==='wholesaler'?'grosir':/supermarket|grocery/.test(pt)&&!/pasar/i.test(name)?'modern':marketType({},name);return {id:'g'+p.id,name,lat:p.location.lat(),lng:p.location.lng(),type,kind:type==='modern'||type==='grosir'?'pedagang':'pasar',src:'google',tags:{},phone:p.nationalPhoneNumber||'',g:{rating:p.rating,count:p.userRatingCount}}});
    $('#gstat').textContent=`${S.gplaces.length} tempat dari Google digabungkan.`; scan();
  }catch(e){$('#gstat').textContent='Google: '+(e.message||e)}
}

/* ---------- AI ---------- */
function scanSummary(){
  const st=commStats(), ix=oppIndex();
  return {lokasi:{nama:S.label,admin:S.admin,lat:+S.center.lat.toFixed(5),lng:+S.center.lng.toFixed(5),wilayah:S.region?.name,komoditas_unggulan_wilayah:S.region?.comm.map(id=>CM[id].l),catatan_wilayah:S.region?.detail},
    jangkauan:S.mode==='time'?`${S.minutes} menit ${S.profile}`:`${S.radius} km`, luas_km2:Math.round(S.area), hari:`${HARI} ${TODAY_PAS}`,
    skor_rejeki:{total:ix.total,pasar_fisik:ix.pasar,offtaker:ix.offt,konsumen:ix.konsumen},
    jumlah:{pasar:ix.nP,pedagang_grosir:ix.nK,offtaker_mitra:S.offs.length,konsumen_besar:S.cons.filter(c=>CT[c.ct].big).length}, sinyal_permintaan:S.demand,
    penduduk:S.pop?{total:Math.round(S.pop.total),persen_padat:Math.round(S.pop.dense/Math.max(1,S.pop.total)*100),per_pita:Object.fromEntries(Object.entries(S.pop.groups).map(([k,v])=>[k,Math.round(v)])),sumber:S.pop.src}:null,
    pasar_konsumen_bulanan:(consMarket()||[]).map(r=>({komoditas:r.l,volume:Math.round(r.mo),satuan:r.u,harga_input:r.price||undefined,nilai_rp:r.val?Math.round(r.val):undefined})),
    konsumen_besar:S.cons.filter(c=>CT[c.ct].big).slice(0,40).map(c=>({nama:c.name,jenis:CT[c.ct].l,jarak_km:+c.d.toFixed(1),telepon:c.phone?'ada':undefined})),
    komoditas:Object.fromEntries(Object.entries(st).filter(([,s])=>s.det||s.est||s.off).map(([id,s])=>[CM[id].l,{terdeteksi:s.det,perkiraan:s.est,offtaker_terkait:s.off}])),
    pasar:S.markets.slice(0,45).map(m=>({nama:m.name,jenis:TYPE_DEF[m.type].l,jarak_km:+m.d.toFixed(1),tempuh_mnt:m.tt!=null?Math.round(m.tt/60):undefined,komoditas:commNames(m,2)})),
    offtaker:S.offs.slice(0,45).map(o=>({nama:o.name,jenis:OT[o.ot].l,jarak_km:+o.d.toFixed(1),telepon:o.phone?'ada':undefined})),
    survei_harga:LS.get('survey',[]).filter(s=>hav(S.center.lat,S.center.lng,s.lat,s.lng)<=(S.searchR||S.radius)).slice(0,40).map(s=>({tempat:s.place,produk:s.product,harga:s.price,satuan:s.unit,stok:s.avail,catatan:s.note})),
    lahan_iklim:(()=>{const LA=landAnalyze();if(!LA)return undefined;const P=LA.prof;return {elevasi_m:Math.round(P.elev),suhu_c:+P.tmean.toFixed(1),hujan_mm:Math.round(P.precip),bulan_kering:+P.dry.toFixed(1),bulan_basah:+P.wet.toFixed(1),ph:+P.ph.toFixed(1),persen_gambut:Math.round(P.peat*100),persen_datar:Math.round(P.flat*100),tren_hujan_mm_per_dekade:S.clim?Math.round(S.clim.pTrend):undefined,tren_suhu_c_per_dekade:S.clim?+S.clim.tTrend.toFixed(2):undefined,sawit_industri_ha:Math.round(P.opInd),sawit_rakyat_ha:Math.round(P.opSh),tambang_ha:Math.round(P.mine),lahan_tersedia_ha:Math.round(P.avail),kesesuaian:LA.crops.slice(0,12).map(c=>({komoditas:c.l,persen_sesuai:Math.round(c.good*100),lahan_sesuai_ha:Math.round(c.avail),pembatas:c.lim?LAHAN.FL[c.lim]:undefined}))}})(),
    kantong_konsumen:(()=>{const D=S.popc?demoAnalyze():null;if(!D)return undefined;return {kantong_penduduk:D.hot.slice(0,6).map(h=>({dekat:h.name,penduduk_1_5km:Math.round(h.pop),jarak_km:+h.d.toFixed(1)})),kampus:D.kampus.length,kos:D.kos.length,perumahan:D.perumahan.length,daya_beli_rwi:D.rwi!=null&&!isNaN(D.rwi)?+D.rwi.toFixed(2):undefined,pekerja_perusahaan:{kebun_sawit:Math.round(D.wk.sawit),pks:Math.round(D.wk.pks),tambang:Math.round(D.wk.tambang)}}})(),
    usaha_tematik:THEMES.map(themeEval).sort((a,b)=>b.score-a.score).map(t=>({tema:t.th.l,skor:t.score,rasio_produksi_provinsi_vs_nasional:t.lq!=null?+t.lq.toFixed(2):undefined,kebutuhan_rumah_tangga_bulanan:t.dem[0]?Math.round(t.dem[0].mo)+' '+t.dem[0].u:undefined,setara_usaha_standar:t.units!=null?+t.units.toFixed(1):undefined,offtaker:t.by.off.slice(0,6).map(x=>({nama:x.p.name,jenis:x.k==='o'?OT[x.p.ot].l:x.k==='n'?CT[x.p.ct].l:TYPE_DEF[x.p.type].l,jarak_km:+x.p.d.toFixed(1)})),pengguna_akhir:t.by.end.length,pemasok_input:t.by.input.length,produsen_sejenis:t.nProd})),
    profil_usaha:CFG.biz?{tujuan:{jual:'menjual komoditas',beli:'mencari pasokan',buka:'membuka usaha'}[CFG.biz.role],komoditas:CM[CFG.biz.comm]?.l,kata_kunci:CFG.biz.kw}:null};
}
async function runAI(){
  if(!S.scanned){status('Pindai area dulu.',true);return} if(!CFG.akey){$('#aiout').innerHTML='<p class="note" style="color:var(--brick)">Isi kunci API Anthropic di tab Simpan &amp; atur.</p>';return}
  const btn=$('#aibtn'); btn.disabled=true; btn.textContent='Menganalisis…'; $('#aiout').innerHTML='<p class="note">Claude sedang membaca data area ini…</p>';
  const prompt=`Anda analis pengembangan pasar dan komoditas untuk wirausaha di Indonesia. Berikut data observasi REJEKI di sekitar satu titik dalam tiga lensa: (1) pasar fisik, (2) offtaker/pembeli volume besar dan mitra pemasok, (3) pasar konsumen (penduduk WorldPop 2025, estimasi konsumsi rumah tangga BPS Susenas 2024, dan pembeli akhir besar seperti dapur SPPG, katering, hotel, RS). Sumber: OpenStreetMap/Mapbox, profil wilayah, survei lapangan pengguna. Data peta bisa tidak lengkap; sebutkan bila sebuah kesimpulan lemah.

DATA (JSON):
${JSON.stringify(scanSummary())}

${$('#aiq').value.trim()?'PERTANYAAN PENGGUNA: '+$('#aiq').value.trim()+'\n\n':''}Data juga berisi skor usaha tematik (ayam petelur, pedaging, ikan air tawar, sayur, buah, kopi, sapi/kambing, beras) dengan offtaker toko/agen, pengguna akhir, pemasok input, produsen sejenis, dan rasio produksi provinsi per kapita terhadap nasional (<1 berarti provinsi cenderung kekurangan pasokan).

Tulis dalam Bahasa Indonesia, ringkas dan praktis, dengan bagian:
1. Gambaran area per lensa: pasar fisik, offtaker, konsumen (3-5 kalimat total, sebut tempat kunci dan ukuran pasar konsumen).
2. Tiga sampai lima peluang usaha paling menjanjikan, masing-masing: alasan berbasis data, calon pembeli/offtaker konkret dari daftar, kisaran skala modal (kecil/menengah/besar), dan risiko utama.
3. Rantai pasok: dari mana pasokan, ke mana dijual, celah yang terlihat.
4. Rencana validasi lapangan 7 hari (siapa dihubungi, apa ditanyakan, harga apa dicatat).
5. Data yang perlu dilengkapi.
Jangan mengarang angka harga; bila tidak ada data harga, sarankan cara mendapatkannya.`;
  try{
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':CFG.akey,'anthropic-version':'2023-06-01','content-type':'application/json','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:CFG.amodel,max_tokens:4000,messages:[{role:'user',content:prompt}]})});
    const j=await r.json(); if(!r.ok) throw new Error(j.error?.message||('HTTP '+r.status));
    const txt=(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n');
    S.aiText=txt; $('#aiout').innerHTML=window.marked&&window.DOMPurify?DOMPurify.sanitize(marked.parse(txt)):`<pre style="white-space:pre-wrap">${esc(txt)}</pre>`;
  }catch(e){$('#aiout').innerHTML=`<p class="note" style="color:var(--brick)">Gagal: ${esc(e.message||e)}</p>`}
  finally{btn.disabled=false;btn.textContent='Analisis dengan AI'}
}

/* ---------- laporan cetak ---------- */
function printReport(){
  if(!S.scanned){status('Pindai area dulu.',true);return}
  const ix=oppIndex(), st=commStats();
  const top=Object.entries(st).filter(([,s])=>s.det).sort((a,b)=>b[1].det-a[1].det).slice(0,10);
  $('#report').innerHTML=`<h1 style="font-size:28px">REJEKI — Laporan observasi pasar</h1><p>${esc(S.label)} · ${S.center.lat.toFixed(5)}, ${S.center.lng.toFixed(5)} · ${S.mode==='time'?S.minutes+' menit tempuh':S.radius+' km'} · ${new Date().toLocaleDateString('id-ID',{dateStyle:'long'})}</p>
   <p><b>Skor REJEKI ${ix.total}/100</b> (pasar fisik ${ix.pasar} · offtaker ${ix.offt} · konsumen ${ix.konsumen??'–'}) · ${ix.nP} pasar · ${ix.nK} pedagang/grosir · ${S.offs.length} offtaker & mitra · ${S.cons.length} konsumen besar${S.pop?' · ±'+fmtN(S.pop.total)+' penduduk':''}${S.region?' · profil '+esc(S.region.name):''}</p>
   ${S.demand?`<p>Sinyal permintaan: ${S.demand.food} restoran/kafe, ${S.demand.hotel} hotel, ${S.demand.school} sekolah, ${S.demand.health} fasilitas kesehatan, ${S.demand.place} desa/permukiman.</p>`:''}
   <h2>Usaha tematik</h2><table class="t"><tr><th>Tema</th><th>Skor</th><th>Offtaker</th><th>Pengguna akhir</th><th>Input</th><th>Produsen</th><th>Pasokan prov.</th></tr>${THEMES.map(themeEval).sort((a,b)=>b.score-a.score).map(t=>`<tr><td>${esc(t.th.l)}</td><td>${t.score}</td><td>${t.by.off.length}</td><td>${t.by.end.length}</td><td>${t.by.input.length}</td><td>${t.nProd}</td><td>${t.lq!=null?Math.round(t.lq*100)+'%':'-'}</td></tr>`).join('')}</table>
   <h2>Komoditas terdeteksi</h2><p>${top.map(([id,s])=>esc(CM[id].l)+' ('+s.det+')').join(', ')||'-'}</p>
   ${S.aiText?`<h2>Analisis AI</h2><div>${window.DOMPurify?DOMPurify.sanitize(marked.parse(S.aiText)):esc(S.aiText)}</div>`:''}
   <h2>Pasar (${S.markets.length})</h2><table class="t"><tr><th>Nama</th><th>Jenis</th><th>Jarak</th><th>Komoditas</th><th>Kontak</th></tr>${S.markets.slice(0,80).map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(TYPE_DEF[m.type].l)}</td><td>${fmtKm(m.d)}${m.tt!=null?' / '+fmtMin(m.tt):''}</td><td>${commNames(m,2).map(esc).join(', ')}</td><td>${esc(m.phone||'')}</td></tr>`).join('')}</table>
   ${consMarket()?`<h2>Pasar konsumen rumah tangga per bulan</h2><table class="t"><tr><th>Komoditas</th><th>Volume</th><th>Nilai</th></tr>${consMarket().map(r=>`<tr><td>${esc(r.l)}</td><td>${fmtN(r.mo)} ${esc(r.u)}</td><td>${r.val?fmtRpBig(r.val):'-'}</td></tr>`).join('')}</table>`:''}
   <h2>Konsumen besar (${S.cons.filter(c=>CT[c.ct].big).length})</h2><table class="t"><tr><th>Nama</th><th>Jenis</th><th>Jarak</th><th>Kontak</th></tr>${S.cons.filter(c=>CT[c.ct].big).slice(0,60).map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(CT[c.ct].l)}</td><td>${fmtKm(c.d)}</td><td>${esc(c.phone||'')}</td></tr>`).join('')}</table>
   <h2>Offtaker & mitra (${S.offs.length})</h2><table class="t"><tr><th>Nama</th><th>Jenis</th><th>Jarak</th><th>Kontak</th></tr>${S.offs.slice(0,80).map(o=>`<tr><td>${esc(o.name)}</td><td>${esc(OT[o.ot].l)}</td><td>${fmtKm(o.d)}</td><td>${esc(o.phone||'')}</td></tr>`).join('')}</table>
   <p class="note">Sumber: OpenStreetMap, Mapbox, WorldPop 2025, BPS Susenas 2024, profil wilayah (Bappeda/BPS). Heuristik; validasi di lapangan.</p>`;
  window.print();
}

/* ---------- simpan, ekspor, cadangan ---------- */
function renderSaved(){
  const a=LS.get('saved',[]);
  $('#svlist').innerHTML=a.length?`<table class="t"><tr><th>Titik</th><th>Jangkauan</th><th>Pasar</th><th>Mitra</th><th>Indeks</th><th></th></tr>${a.map((s,i)=>`<tr><td><strong>${esc(s.name)}</strong><br><span class="note">${s.lat.toFixed(4)}, ${s.lng.toFixed(4)} · ${esc(s.at||'')}</span></td><td>${s.mode==='time'?s.min+' mnt':s.r+' km'}</td><td>${s.nP??'-'}</td><td>${s.nO??'-'}</td><td><b>${s.idx??'-'}</b></td><td><div class="bar"><button class="btn sm" data-sv="${i}" type="button">Buka</button><button class="btn sm" data-del="${i}" type="button">Hapus</button></div></td></tr>`).join('')}</table>`:'<p class="note">Belum ada lokasi tersimpan. Simpan beberapa titik untuk membandingkan indeksnya.</p>';
}
function saveSpot(){
  if(!S.center){status('Pilih titik dulu.',true);return}
  const ix=S.scanned?oppIndex():null; const a=LS.get('saved',[]);
  a.unshift({name:$('#svname').value.trim()||S.label||'Titik',lat:S.center.lat,lng:S.center.lng,r:S.radius,mode:S.mode,min:S.minutes,idx:ix?.total,nP:ix?.nP,nO:S.scanned?S.offs.length:null,at:new Date().toLocaleDateString('id-ID')});
  LS.set('saved',a.slice(0,60)); $('#svname').value=''; renderSaved();
}
function exportCSV(){
  if(!S.scanned){status('Pindai area dulu.',true);return}
  const rows=[['kategori','nama','jenis','jarak_km','tempuh_mnt','lat','lng','komoditas_terdeteksi','komoditas_perkiraan','telepon','alamat','sumber']];
  S.markets.forEach(m=>rows.push([m.kind,m.name,TYPE_DEF[m.type].l,m.d.toFixed(2),m.tt!=null?Math.round(m.tt/60):'',m.lat,m.lng,commNames(m,2).join('; '),Object.entries(m.comm).filter(([,t])=>t===1).map(([id])=>CM[id].l).join('; '),m.phone||'',m.addr||'',(m.srcs||[m.src]).join('+')]));
  S.offs.forEach(o=>rows.push([{buy:'offtaker/pembeli',sup:'pemasok input',prod:'produsen',log:'logistik'}[offRole(o)],o.name,OT[o.ot].l,o.d.toFixed(2),o.tt!=null?Math.round(o.tt/60):'',o.lat,o.lng,commNames(o,2).join('; '),'',o.phone||'',o.addr||'',(o.srcs||[o.src]).join('+')]));
  S.cons.forEach(c=>rows.push(['konsumen',c.name,CT[c.ct].l,c.d.toFixed(2),c.tt!=null?Math.round(c.tt/60):'',c.lat,c.lng,'',(CT[c.ct].c||[]).map(id=>CM[id].l).join('; '),c.phone||'',c.addr||'',(c.srcs||[c.src]).join('+')]));
  download(`rejeki_${(S.label||'titik').replace(/[^\w]+/g,'_').slice(0,30)}.csv`,'﻿'+rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv;charset=utf-8');
}

/* ---------- tab & event ---------- */
function activateTab(t){
  const sub=t==='biz'?'biz-sec':null; if(t==='biz') t='lap';
  $$('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===t));$$('.pane').forEach(p=>p.hidden=p.id!=='p-'+t);
  drawTemaLayer(t==='tema'?S.temaE:null);
  {const tb=$(`.tabs button[data-t="${t}"]`),nav=$('.tabs');if(tb&&isSheet()){const l=tb.offsetLeft-nav.offsetLeft;if(l<nav.scrollLeft||l+tb.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=l-12}}
  if(isSheet()&&(sheetState()==='peek'||t==='rin')) setSheet(t==='rin'?'full':'half');
  const pane=$('#p-'+t); if(sub) $('#'+sub)?.scrollIntoView({block:'start'}); else if(pane) pane.scrollTop=0;
}
$('.tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(b)activateTab(b.dataset.t)});
function setMode(m){
  S.mode=m; $$('#modeseg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m));
  $('#radseg').hidden=m!=='radius'; $('#timeseg').hidden=m!=='time'; $('#prof').hidden=m!=='time';
  if(m==='time'&&!CFG.mbToken) status('Mode waktu tempuh butuh token Mapbox.',true);
  S.iso=null; drawArea(); renderWhere(); mbInfo();
}
$('#modeseg').addEventListener('click',e=>{const b=e.target.closest('button[data-mode]');if(b)setMode(b.dataset.mode)});
$('#radseg').addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(!b)return;S.radius=+b.dataset.r;$$('#radseg button').forEach(x=>x.setAttribute('aria-pressed',x===b));drawArea();fitArea();renderWhere();mbInfo()});
$('#timeseg').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b)return;S.minutes=+b.dataset.m;$$('#timeseg button').forEach(x=>x.setAttribute('aria-pressed',x===b));S.iso=null;drawArea();renderWhere()});
$('#prof').addEventListener('change',e=>{S.profile=e.target.value;S.iso=null;drawArea();renderWhere()});
$('#scan').addEventListener('click',scan);
$('#loc').addEventListener('click',()=>{
  if(!navigator.geolocation){status('Browser tidak mendukung lokasi.',true);return}
  status('Meminta izin lokasi…');
  navigator.geolocation.getCurrentPosition(p=>setCenter(p.coords.latitude,p.coords.longitude,'Lokasi saya',true),
    err=>status(err.code===1?'Izin lokasi ditolak. Izinkan lokasi di browser, atau cari kota manual.':'Lokasi tidak didapat (halaman harus dibuka lewat https). Cari kota manual.',true),{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
});
$('#jump').addEventListener('change',e=>{const v=e.target.value;if(!v)return;const [a,b]=v.split(',').map(Number);setCenter(a,b,e.target.selectedOptions[0].textContent,true);e.target.value=''});
$('#sf').addEventListener('submit',async e=>{
  e.preventDefault(); const q=$('#q').value.trim(); if(!q) return;
  const co=q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/); if(co){setCenter(+co[1],+co[2],'Koordinat',true);return}
  status('Mencari "'+q+'"…');
  try{const j=await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&accept-language=id&q=${encodeURIComponent(q)}`)).json();
    if(j.length){setCenter(+j[0].lat,+j[0].lon,j[0].display_name.split(',').slice(0,2).join(','),true);return}
  }catch(err){}
  if(CFG.mbToken){try{const j=await (await fetch(`https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(q)}&country=id&language=id&limit=1&access_token=${CFG.mbToken}`)).json();const f=j.features?.[0];if(f){setCenter(f.geometry.coordinates[1],f.geometry.coordinates[0],f.properties.name||q,true);return}}catch(err){}}
  status('Lokasi tidak ditemukan. Coba nama kota/kecamatan atau koordinat "-2.53, 112.95".',true);
});
$('#fq').addEventListener('input',e=>{S.f.q=e.target.value;renderList();renderMarkers()});
$('#sort').addEventListener('change',e=>{S.f.sort=e.target.value;renderList()});
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-lyr],[data-here],[data-base],[data-close],[data-act],[data-lcrop],[data-tema],[data-trole],[data-kind],[data-band],[data-type],[data-comm],[data-ot],[data-orole],[data-ct],[data-goto],[data-go],[data-rv],[data-sv],[data-del],[data-addr],[data-survey],[data-rdel],[data-sdel],[data-bizc]'); if(!t) return;
  const d=t.dataset;
  if('lyr' in d){setLyr(d.lyr)}
  else if('here' in d){const [a,b,s]=d.here.split(',');map.closePopup();setCenter(+a,+b,'Titik di peta',s==='1')}
  else if('base' in d){setBase(d.base)}
  else if('close' in d){if(d.close==='mpanel')toggleMpanel(false);else toggleLegend(false)}
  else if('act' in d){if(d.act==='print')printReport();else if(d.act==='save'){activateTab('set');$('#svname').focus()}else if(d.act==='copy')$('#copy').click();else if(d.act==='ai'){$('#aibox').open=true;$('#aibox').scrollIntoView({block:'start'})}}
  else if('lcrop' in d){CFG.lahanCrop=d.lcrop;$('#lyrc').value=d.lcrop;setLyr('suit')}
  else if('tema' in d){CFG.tema=d.tema;saveCfg();S.tf.role='';if(d.goto)activateTab(d.goto);renderTema()}
  else if('trole' in d){S.tf.role=S.tf.role===d.trole?'':d.trole;renderTema()}
  else if('goto' in d){activateTab(d.goto)}
  else if('orole' in d){S.f.orole=d.orole;S.f.ot='';renderOff()}
  else if('ct' in d){S.f.ct=d.ct;renderConsList();renderMarkers()}
  else if('kind' in d){S.f.kind=d.kind;renderFilters();renderList();renderMarkers()}
  else if('band' in d){S.f.band=+d.band;renderFilters();renderList();renderMarkers()}
  else if('type' in d){S.f.type=d.type;renderFilters();renderList();renderMarkers()}
  else if('comm' in d){S.f.comm=d.comm;activateTab('pasar');renderFilters();renderList();renderMarkers()}
  else if('ot' in d){S.f.ot=d.ot;renderOff();renderMarkers()}
  else if('go' in d){const [a,b]=d.go.split(',').map(Number);setCenter(a,b,'',true)}
  else if('rv' in d) readReviews(d.rv,t);
  else if('sv' in d){const it=LS.get('saved',[])[+d.sv];if(!it)return;S.radius=it.r||15;$$('#radseg button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.r===S.radius));if(it.mode==='time'&&CFG.mbToken){S.minutes=it.min||30;$$('#timeseg button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.m===S.minutes));setMode('time')}else setMode('radius');setCenter(it.lat,it.lng,it.name,true)}
  else if('del' in d){const a=LS.get('saved',[]);a.splice(+d.del,1);LS.set('saved',a);renderSaved()}
  else if('addr' in d){const [k,...id]=d.addr.split(':');toggleRoute(k,id.join(':'))}
  else if('survey' in d){const [k,...id]=d.survey.split(':');openSurvey(k,id.join(':'))}
  else if('rdel' in d){toggleRoute('m',d.rdel)}
  else if('sdel' in d){LS.set('survey',LS.get('survey',[]).filter(s=>s.id!==d.sdel));renderSurvey();renderPrice()}
  else if('bizc' in d){$('#brole').value='jual';$('#bcomm').value=d.bizc;activateTab('biz');runBiz()}
});
$('#bgo').addEventListener('click',runBiz);
document.addEventListener('change',e=>{const i=e.target.closest('input[data-price]');if(!i)return;const v=+i.value;if(v>0)CFG.prices[i.dataset.price]=v;else delete CFG.prices[i.dataset.price];saveCfg();renderCons();renderOpp();renderTema()});
document.addEventListener('change',e=>{const i=e.target.closest('input[data-unit]');if(!i)return;const v=+i.value;if(v>0)CFG.units[i.dataset.unit]=v;else delete CFG.units[i.dataset.unit];saveCfg();renderTema()});
document.addEventListener('click',e=>{if(e.target.closest('#tdeep'))deepTema();else if(e.target.closest('#troute')){const ev=S.temaE;if(!ev)return;ev.by.off.slice(0,10).forEach(x=>{if(!inRoute(x.p.id)&&S.route.length<11)S.route.push({id:x.p.id,name:x.p.name,lat:x.p.lat,lng:x.p.lng,phone:x.p.phone||''})});LS.set('route',S.route);S.trip=null;renderRoute();activateTab('lap')}});
$('#broute').addEventListener('click',()=>{if(!S.bizList){runBiz()}(S.bizList||[]).slice(0,10).forEach(x=>{if(!inRoute(x.p.id)&&S.route.length<11)S.route.push({id:x.p.id,name:x.p.name,lat:x.p.lat,lng:x.p.lng,phone:x.p.phone||''})});LS.set('route',S.route);S.trip=null;renderRoute();activateTab('lap')});
$('#ropt').addEventListener('click',optimizeRoute);
$('#rclr').addEventListener('click',()=>{S.route=[];S.trip=null;routeL.clearLayers();LS.set('route',[]);renderRoute();$('#rout').innerHTML='';if(S.scanned){renderList();renderOff();renderConsList()}});
$('#snew').addEventListener('click',()=>{if(!S.center){status('Pilih titik dulu.',true);return}openSurvey('c')});
$('#sform').addEventListener('submit',e=>{e.preventDefault();saveSurvey();$('#sdlg').close()});
$('#scancel').addEventListener('click',()=>$('#sdlg').close());
$('#scsv').addEventListener('click',()=>{const a=LS.get('survey',[]);const rows=[['tanggal','tempat','lat','lng','komoditas','produk','harga','satuan','ketersediaan','kontak','catatan'],...a.map(s=>[s.date,s.place,s.lat,s.lng,CM[s.comm]?.l||s.comm,s.product,s.price,s.unit,s.avail,s.contact,s.note])];download('survei_harga.csv','﻿'+rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv;charset=utf-8')});
$('#sjson').addEventListener('click',()=>download('survei_harga.json',JSON.stringify(LS.get('survey',[]),null,1),'application/json'));
$('#simp').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const arr=JSON.parse(await f.text());if(!Array.isArray(arr))throw 0;const cur=LS.get('survey',[]);const ids=new Set(cur.map(s=>s.id));LS.set('survey',[...arr.filter(s=>s&&s.id&&!ids.has(s.id)),...cur]);renderSurvey();renderPrice();status('Survei diimpor.')}catch(err){status('File tidak valid.',true)}e.target.value=''});
$('#svbtn').addEventListener('click',saveSpot);
$('#csv').addEventListener('click',exportCSV);
$('#copy').addEventListener('click',async()=>{
  if(!S.scanned){status('Pindai area dulu.',true);return}
  const st=commStats(),ix=oppIndex(); const top=Object.entries(st).filter(([,s])=>s.det).sort((a,b)=>b[1].det-a[1].det).slice(0,6).map(([id,s])=>`${CM[id].l} (${s.det})`).join(', ');
  const txt=`REJEKI — observasi: ${S.label} (${S.center.lat.toFixed(4)}, ${S.center.lng.toFixed(4)}), ${S.mode==='time'?S.minutes+' menit tempuh':S.radius+' km'}\n- Pasar: ${ix.nP} · pedagang/grosir: ${ix.nK}\n- Offtaker & mitra: ${S.offs.length}\n- Komoditas: ${top||'-'}\n- Konsumen: ${S.pop?'±'+fmtN(S.pop.total)+' penduduk, ':''}${S.cons.filter(c=>CT[c.ct].big).length} pembeli besar\n- Skor REJEKI: ${ix.total}/100 (pasar ${ix.pasar} · offtaker ${ix.offt} · konsumen ${ix.konsumen??'–'})\n- Profil wilayah: ${S.region?S.region.name:'-'}\n${location.href}`;
  try{await navigator.clipboard.writeText(txt);status('Ringkasan disalin.')}catch(e){status('Gagal menyalin.',true)}
});
$('#share').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);status('Tautan disalin.')}catch(e){status(location.href)}});
$('#aibtn').addEventListener('click',runAI);
$('#print').addEventListener('click',printReport);
$('#gscan').addEventListener('click',googleScan);
$('#bexp').addEventListener('click',()=>{const c={...CFG,akey:'',gkey:''};download('rejeki_cadangan.json',JSON.stringify({v:3,cfg:c,saved:LS.get('saved',[]),survey:LS.get('survey',[]),route:S.route}),'application/json')});
$('#bimp').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text());if(j.saved)LS.set('saved',j.saved);if(j.survey)LS.set('survey',j.survey);if(j.route){S.route=j.route;LS.set('route',j.route)}if(j.cfg){Object.assign(CFG,j.cfg,{akey:CFG.akey,gkey:CFG.gkey});saveCfg()}renderSaved();renderSurvey();renderRoute();status('Cadangan dipulihkan.')}catch(err){status('File cadangan tidak valid.',true)}e.target.value=''});

/* ---------- panel peta, legenda, ketuk peta ---------- */
function toggleMpanel(on){const p=$('#mpanel');on=on??p.hidden;p.hidden=!on;$('#mlyr').setAttribute('aria-expanded',on);if(on){renderPtList();if(isSheet()){toggleLegend(false);setSheet('peek')}}}
function toggleLegend(on){const p=$('#legend');on=on??p.hidden;p.hidden=!on;$('#mleg').setAttribute('aria-expanded',on);CFG.legend=on;saveCfg();if(on&&isSheet())$('#mpanel').hidden||toggleMpanel(false)}
function setLyr(k){$('#lyr').value=k;CFG.lyr=k;saveCfg();drawLayer();toggleLegend(true);if(isSheet())setSheet('peek')}
$('#mlyr').addEventListener('click',()=>toggleMpanel());
$('#mleg').addEventListener('click',()=>toggleLegend());
$('#mloc').addEventListener('click',()=>$('#loc').click());
$('#status').addEventListener('click',e=>{e.currentTarget.textContent=''});
document.addEventListener('change',e=>{const i=e.target.closest('input[data-pt]');if(!i)return;CFG.show[i.dataset.pt]=i.checked;saveCfg();renderMarkers()});
map.on('click',e=>{
  if(window.REJEKI?.drawClick){window.REJEKI.drawClick(e);return}
  if(isSheet()&&!$('#mpanel').hidden){toggleMpanel(false);return}
  const {lat,lng}=e.latlng, v=lyrAt(lat,lng);
  const html=`<div class="pop">${v?`<b>${esc(v.t)}</b><div class="v"><i style="background:${v.col}"></i><span><b>${esc(v.lab)}</b><br><span class="note">${esc(v.txt)}</span></span></div>`:''}
    <span class="note">${lat.toFixed(4)}, ${lng.toFixed(4)}</span><div class="bar"><button class="btn pri" type="button" data-here="${lat},${lng},1">Pindai di sini</button><button class="btn" type="button" data-here="${lat},${lng},0">Jadikan titik</button></div></div>`;
  L.popup({maxWidth:300,minWidth:230,autoPanPaddingBottomRight:[20,isSheet()?$('#panel').offsetHeight+20:20]}).setLatLng(e.latlng).setContent(html).openOn(map);
});
/* ---------- tata letak: peta penuh (desktop) & bottom sheet (HP) ---------- */
const MQ=matchMedia('(max-width:900px)');
const isSheet=()=>MQ.matches;
let sheetSt='half';
const sheetState=()=>sheetSt;
function sheetH(st){
  const P=$('#panel'), peek=['#grab','.kpis','.where','.tabs'].reduce((s,q)=>s+($(q)?.offsetHeight||0),0)+2;
  const max=innerHeight-$('header').offsetHeight-6;
  return st==='peek'?peek:st==='full'?max:Math.max(peek,Math.min(max,Math.round(innerHeight*.5)));
}
function setSheet(st,h){
  const P=$('#panel'); if(!isSheet()){P.style.height='';document.documentElement.style.setProperty('--sheet','0px');return}
  if(st) sheetSt=st; const H=h??sheetH(sheetSt); P.style.height=H+'px';
  document.documentElement.style.setProperty('--sheet',Math.min(H,innerHeight*.62)+'px');
  $('#mfull').setAttribute('aria-pressed',sheetSt==='peek');
}
(()=>{ // seret pegangan sheet
  const g=$('#grab'), P=$('#panel'); let y0=0,h0=0,t0=0,moved=false;
  g.addEventListener('pointerdown',e=>{if(!isSheet())return;y0=e.clientY;h0=P.offsetHeight;t0=performance.now();moved=false;P.classList.add('drag');g.setPointerCapture(e.pointerId)});
  g.addEventListener('pointermove',e=>{if(!P.classList.contains('drag'))return;const dy=y0-e.clientY;if(Math.abs(dy)>4)moved=true;P.style.height=Math.max(sheetH('peek'),Math.min(sheetH('full'),h0+dy))+'px'});
  const end=e=>{if(!P.classList.contains('drag'))return;P.classList.remove('drag');
    if(!moved){setSheet(sheetSt==='peek'?'half':sheetSt==='half'?'full':'peek');return}
    const h=P.offsetHeight, v=(y0-e.clientY)/Math.max(1,performance.now()-t0);
    const opts=['peek','half','full'].map(s=>[s,sheetH(s)]);
    let st=opts.reduce((a,b)=>Math.abs(b[1]-h)<Math.abs(a[1]-h)?b:a)[0];
    if(v>.6) st=h<sheetH('half')?'half':'full'; else if(v<-.6) st=h>sheetH('half')?'half':'peek';
    setSheet(st)};
  g.addEventListener('pointerup',end); g.addEventListener('pointercancel',end);
  g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSheet(sheetSt==='peek'?'half':sheetSt==='half'?'full':'peek')}});
})();
$('#mfull').addEventListener('click',()=>{
  if(isSheet()){setSheet(sheetSt==='peek'?'half':'peek');setTimeout(fitArea,320);return}
  const on=!$('#main').classList.contains('full'); $('#main').classList.toggle('full',on); $('#mfull').setAttribute('aria-pressed',on);
  setTimeout(()=>map.invalidateSize(),300);
});
MQ.addEventListener?.('change',()=>{setSheet();setTimeout(()=>map.invalidateSize(),50)});
addEventListener('resize',()=>{if(isSheet())setSheet()});

/* ---------- pengaturan ---------- */
function bindCfg(){
  const set=(id,key,ev='change',xf=v=>v)=>{const el=$(id);if(el.type==='checkbox')el.checked=!!CFG[key];else el.value=CFG[key]??'';el.addEventListener(ev,()=>{CFG[key]=el.type==='checkbox'?el.checked:xf(el.value);saveCfg();onCfg(key)})};
  set('#cosm','useOSM');set('#catl','useAtlas');set('#covt','useOVT');set('#cmb','useMB');set('#cpop','usePop');set('#carea','showArea');set('#croute','showRoute');set('#ctheme','theme');set('#cdepth','mbDepth');set('#cmbt','mbToken','change',v=>v.trim());set('#gkey','gkey','change',v=>v.trim());set('#akey','akey','change',v=>v.trim());set('#amodel','amodel');set('#ccl','cluster');set('#cheat','heat');
}
function onCfg(k){if(k==='cluster'||k==='heat')renderMarkers();if(k==='showArea'){if(CFG.showArea)areaL.addTo(map);else map.removeLayer(areaL)}if(k==='showRoute'){if(CFG.showRoute)routeL.addTo(map);else map.removeLayer(routeL)}if(k==='theme'){applyTheme();setBase()}if(k==='gkey'){gReady=null;LS.set('gkey',CFG.gkey);renderList()}if(k==='mbDepth')mbInfo();if(k==='mbToken')status('Token disimpan. Muat ulang halaman agar peta Mapbox memakai token baru.')}
function fillComm(){const o=COMM.map(c=>`<option value="${c.id}">${esc(c.l)}</option>`).join('');$('#bcomm').innerHTML=o;$('#sc').innerHTML=o;$('#brole').value=CFG.biz?.role||'jual';$('#bcomm').value=CFG.biz?.comm||'sayur';$('#bkw').value=CFG.biz?.kw||'';$('#bcons').checked=CFG.biz?.cons!==false}

TEMA.kabP.then(()=>{if(S.scanned)renderTema()});
/* ---------- init ---------- */
bindCfg(); fillComm(); renderRegion(); renderSaved(); renderSurvey(); renderRoute(); mbInfo();
setSheet('half'); map.invalidateSize(); toggleLegend(CFG.legend??!isSheet()); renderPtList(); drawLayer();
if('serviceWorker' in navigator&&location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
{const b=window.REJEKI_BUILD||{};$('#ver').textContent=`REJEKI · versi ${/^__/.test(b.sha||'')?'lokal':String(b.sha).slice(0,7)}${b.date&&!/^__/.test(b.date)?' · '+b.date:''}`}
const h=location.hash.match(/^#(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(t?)(\d+))?/);
const last=LS.get('last',null);
if(h){ if(h[3]==='t'&&CFG.mbToken){S.minutes=+h[4]||30;$$('#timeseg button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.m===S.minutes));setMode('time')} else if(h[4]){S.radius=+h[4];$$('#radseg button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.r===S.radius))} setCenter(+h[1],+h[2],'Titik dibagikan',true) }
else if(last){S.radius=last.r||15;$$('#radseg button').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.r===S.radius));setCenter(last.lat,last.lng,last.name||'Titik terakhir',false)}
window.REJEKI=Object.assign(window.REJEKI||{},{S,CFG,scan,setCenter,hooks:window.REJEKI?.hooks||[],
  api:{map,$,$$,esc,LS,hav,rad,fmtKm,fmtRp,fmtN,fmtBig,fmtDec,status,saveCfg,activateTab,setSheet,isSheet,fitArea,landAnalyze,climateFetch,svgClimate,oldeman,texture,
    themeEval,themeUnit,demoAnalyze,offRole,serviceGap,LC_DEF,WK2MO,TEMA,LAHAN,ATLAS,POP,CT,OT,TYPE_DEF,CM,THEMES,TH,ROLE_L,ROLE_C}});
(window.REJEKI.hooks||[]).forEach(f=>{try{f('ready')}catch(e){console.error(e)}});
})();

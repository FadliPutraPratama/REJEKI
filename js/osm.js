/* REJEKI — data OSM statis (data/osm, dibangun mingguan oleh GitHub Actions dari Geofabrik).
   Mengembalikan elemen berformat Overpass agar app.js memprosesnya dengan kode yang sama.
   Bila titik di luar cakupan (Jawa & Kalimantan) atau data belum ada, mengembalikan null → app memakai Overpass. */
window.REJEKI_OSM = (() => {
  let idxP = null; const tiles = new Map();
  const index = () => idxP || (idxP = fetch('data/osm/index.json').then(r => r.ok ? r.json() : null).catch(() => null));
  function inRing(x, y, ring) { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1]; if (((yi > y) != (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) ins = !ins; } return ins; }
  function tile(k) {
    if (!tiles.has(k)) tiles.set(k, fetch('data/osm/' + k + '.json.gz')
      .then(r => { if (!r.ok) throw new Error('tile ' + k); return r.arrayBuffer(); })
      .then(b => window.REJEKI_POP.gunzip(b))
      .then(u => JSON.parse(new TextDecoder().decode(u)).e)
      .catch(e => { tiles.delete(k); throw e; }));
    return tiles.get(k);
  }
  const rad = x => x * Math.PI / 180;
  const hav = (a, b, c, d) => { const dl = rad(c - a), dn = rad(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

  /** Semua elemen dalam radius R km, atau null bila tidak tercakup. */
  async function around(lat, lng, R) {
    const m = await index(); if (!m || !m.tiles) return null;
    if (!m.tiles[Math.floor(lat) + '_' + Math.floor(lng)]) return null;
    if (m.poly && m.poly.length && !m.poly.some(r => inRing(lng, lat, r))) return null;
    const dLat = R / 111.32, dLng = R / (111.32 * Math.cos(rad(lat)));
    const keys = [];
    for (let a = Math.floor(lat - dLat); a <= Math.floor(lat + dLat); a++)
      for (let b = Math.floor(lng - dLng); b <= Math.floor(lng + dLng); b++) if (m.tiles[a + '_' + b]) keys.push(a + '_' + b);
    const arrs = await Promise.all(keys.map(tile));
    const out = [];
    for (const arr of arrs) for (const [id, la, lo, t] of arr) {
      if (Math.abs(la - lat) > dLat || Math.abs(lo - lng) > dLng) continue;
      const d = hav(lat, lng, la, lo); if (d > R) continue;
      out.push({ type: id[0] === 'w' ? 'way' : 'node', id: +id.slice(1), lat: la, lon: lo, tags: t, _d: d });
    }
    return { elements: out, built: m.built };
  }

  const SHOP_M = /^(wholesale|supermarket|seafood|greengrocer|butcher|farm|agrarian)$/;
  const NAME_M = /^(pasar|peken|pusat grosir|tpi |tempat pelelangan)/i;
  const NAME_O = /(PKS|pabrik|mill|penggilingan|gudang|bulog|koperasi|KUD|cold storage|pelelangan|tapioka|crumb|pengepul|distributor|pelabuhan|dermaga|RPH|rumah potong)/i;
  const NAME_C = /(SPPG|dapur (MBG|gizi|sehat)|makan bergizi|pemenuhan gizi|katering|catering|jasa boga|pesantren|ponpes|asrama|yonif|kodim|batalyon|brimob)/i;
  const TQ = () => window.REJEKI_TEMA && window.REJEKI_TEMA.QUICK;
  const DEMO_RE = /universitas|institut|politeknik|sekolah tinggi|akademi|\bkost?\b|asrama|rusunawa|perumahan|\bperum\b|griya|residence|regency|\bestate\b|afdeling|emplas|\bmess\b|base ?camp|tambang|mining|batu ?bara|\bcoal\b|hauling|\bjetty\b|kawasan industri/i;
  const SHOP_T = /^(butcher|seafood|greengrocer|coffee|frozen_food|pastry|deli|agrarian|farm|wholesale)$/;
  function isMain(t) {
    const n = t.name || '';
    if (n && (SHOP_T.test(t.shop || '') || /^(aquaculture|animal_keeping|farmyard|residential|quarry)$/.test(t.landuse || '') || (TQ() && TQ().test(n)) || DEMO_RE.test(n))) return true;
    return t.amenity === 'marketplace' || (SHOP_M.test(t.shop || '') && n) || NAME_M.test(n) || t.man_made === 'works' || 'industrial' in t ||
      (t.landuse === 'industrial' && n) || (/^(warehouse|industrial)$/.test(t.building || '') && n) || 'harbour' in t || t.landuse === 'port' ||
      t.amenity === 'ferry_terminal' || NAME_O.test(n);
  }
  const COUNTS = [
    t => /^(restaurant|cafe|fast_food|food_court)$/.test(t.amenity || ''),
    t => /^(hotel|guest_house|motel|hostel|resort)$/.test(t.tourism || ''),
    t => /^(school|kindergarten)$/.test(t.amenity || ''),
    t => /^(college|university)$/.test(t.amenity || ''),
    t => /^(hospital|clinic|doctors)$/.test(t.amenity || ''),
    t => /^(convenience|supermarket|general|kiosk)$/.test(t.shop || ''),
    t => /^(village|hamlet|suburb|neighbourhood|town|city)$/.test(t.place || ''),
    t => t.amenity === 'place_of_worship',
  ];
  function isConsList(t, d, Rnear) {
    const n = t.name || ''; if (!n) return false;
    if (/^(hotel|resort|motel|guest_house)$/.test(t.tourism || '')) return true;
    if (/^(hospital|college|university|food_court)$/.test(t.amenity || '')) return true;
    if (t.craft === 'caterer' || (t.landuse === 'military') || NAME_C.test(n)) return true;
    if (d <= Rnear && (/^(restaurant|cafe|fast_food)$/.test(t.amenity || '') || t.shop === 'bakery')) return true;
    return false;
  }

  /** {main, cons} berformat Overpass, atau null. */
  async function scan(lat, lng, R) {
    const a = await around(lat, lng, R); if (!a) return null;
    const els = a.elements, Rnear = Math.min(R, 8);
    const main = els.filter(e => isMain(e.tags));
    const counts = COUNTS.map((f, i) => ({ type: 'count', id: i, tags: { total: String(els.filter(e => f(e.tags)).length) } }));
    const list = els.filter(e => isConsList(e.tags, e._d, Rnear));
    return { main: { elements: main }, cons: { elements: [...counts, ...list] }, built: a.built };
  }
  return { scan, index };
})();

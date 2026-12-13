/* REJEKI — data Overture Maps Places statis (data/ovt, tile 0,25°, dibangun bulanan oleh GitHub Actions).
   Sumber utama toko kecil & usaha pangan (toko telur, agen ayam, lapak ikan, kedai kopi…) di Jawa & Kalimantan.
   around(lat,lng,R) → {items:[{lat,lng,name,cat,phone,conf,d,id}], release} atau null bila data tidak tersedia. */
window.REJEKI_OVT = (() => {
  let idxP = null; const tiles = new Map();
  const index = () => idxP || (idxP = fetch('data/ovt/index.json').then(r => r.ok ? r.json() : null).catch(() => null));
  function tile(k) {
    if (!tiles.has(k)) tiles.set(k, fetch('data/ovt/' + k + '.json.gz')
      .then(r => { if (!r.ok) throw new Error('tile ' + k); return r.arrayBuffer(); })
      .then(b => window.REJEKI_POP.gunzip(b))
      .then(u => JSON.parse(new TextDecoder().decode(u)).e)
      .catch(e => { tiles.delete(k); throw e; }));
    return tiles.get(k);
  }
  const rad = x => x * Math.PI / 180;
  const hav = (a, b, c, d) => { const dl = rad(c - a), dn = rad(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  async function around(lat, lng, R) {
    const m = await index(); if (!m || !m.tiles) return null;
    const inBox = Object.values(m.boxes || {}).some(([x0, y0, x1, y1]) => lng >= x0 - .5 && lng <= x1 + .5 && lat >= y0 - .5 && lat <= y1 + .5);
    if (!inBox) return null;
    const dLat = R / 111.32, dLng = R / (111.32 * Math.cos(rad(lat)));
    const keys = [];
    for (let a = Math.floor((lat - dLat) * 4); a <= Math.floor((lat + dLat) * 4); a++)
      for (let b = Math.floor((lng - dLng) * 4); b <= Math.floor((lng + dLng) * 4); b++) if (m.tiles[a + '_' + b]) keys.push(a + '_' + b);
    const arrs = await Promise.all(keys.map(k => tile(k).then(a => [k, a]).catch(() => [k, []])));
    const items = [];
    for (const [k, arr] of arrs) arr.forEach((r, i) => {
      const [la, lo, name, ci, phone, conf] = r;
      if (Math.abs(la - lat) > dLat || Math.abs(lo - lng) > dLng) return;
      const d = hav(lat, lng, la, lo); if (d > R) return;
      items.push({ id: 'v' + k + '_' + i, lat: la, lng: lo, name, cat: m.cats[ci] || '', phone: phone || '', conf: conf ?? null, d });
    });
    return { items, release: m.release, built: m.built };
  }
  return { around, index };
})();

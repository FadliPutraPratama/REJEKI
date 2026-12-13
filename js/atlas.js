/* REJEKI — atlas lahan & iklim (data/atlas, grid 1 km sejajar data/pop; dibangun oleh scripts/build_atlas.py).
   cells(bbox, classify) → {n, idx:{lat,lng,g,...}, v:{band:Float32Array}} untuk sel di dalam area (classify ≠ 0). */
window.REJEKI_ATLAS = (() => {
  let idxP = null; const tiles = new Map();
  const index = () => idxP || (idxP = fetch('data/atlas/index.json').then(r => r.ok ? r.json() : null).catch(() => null));
  function tile(k, m) {
    if (!tiles.has(k)) tiles.set(k, fetch('data/atlas/' + k + '.bin.gz')
      .then(r => { if (!r.ok) throw new Error('atlas ' + k); return r.arrayBuffer(); })
      .then(b => window.REJEKI_POP.gunzip(b))
      .then(u => { const b = new ArrayBuffer(u.byteLength); new Uint8Array(b).set(u); const n = m.tile * m.tile, ni = m.i16.length;
        return { i16: new Int16Array(b, 0, ni * n), u8: new Uint8Array(b, ni * n * 2) }; })
      .catch(e => { tiles.delete(k); throw e; }));
    return tiles.get(k);
  }
  async function cells(bbox, classify) {
    const m = await index(); if (!m) return null;
    const { lon0, lat0, res, tile: T } = m, n = T * T;
    const r0 = Math.floor((lat0 - bbox.n) / res), r1 = Math.floor((lat0 - bbox.s) / res);
    const c0 = Math.floor((bbox.w - lon0) / res), c1 = Math.floor((bbox.e - lon0) / res);
    const need = [];
    for (let ti = Math.floor(r0 / T); ti <= Math.floor(r1 / T); ti++)
      for (let tj = Math.floor(c0 / T); tj <= Math.floor(c1 / T); tj++) { const k = ti + '_' + tj; if (m.tiles[k]) need.push([ti, tj, k]); }
    if (!need.length) return { n: 0, m, lat: [], lng: [], g: [], v: {} };
    const data = await Promise.all(need.map(([, , k]) => tile(k, m).catch(() => null)));
    const bands = [...m.i16, ...m.u8], cols = {}; bands.forEach(b => cols[b] = []);
    const lat = [], lng = [], g = [], row = [], col = [];
    need.forEach(([ti, tj], q) => {
      const d = data[q]; if (!d) return;
      const rs = Math.max(r0, ti * T), re = Math.min(r1, ti * T + T - 1), cs = Math.max(c0, tj * T), ce = Math.min(c1, tj * T + T - 1);
      for (let r = rs; r <= re; r++) {
        const la = lat0 - (r + .5) * res;
        for (let c = cs; c <= ce; c++) {
          const lo = lon0 + (c + .5) * res, gg = classify(la, lo); if (!gg) continue;
          const o = (r - ti * T) * T + (c - tj * T);
          if (d.i16[o] === -32768 && d.u8[m.u8.indexOf('tree') * n + o] === 255) continue; // laut / di luar data
          lat.push(la); lng.push(lo); g.push(gg); row.push(r); col.push(c);
          m.i16.forEach((b, i) => { const v = d.i16[i * n + o]; cols[b].push(v === -32768 ? NaN : v * (m.scale[b] || 1)); });
          m.u8.forEach((b, i) => { const v = d.u8[i * n + o]; cols[b].push(v === 255 ? NaN : (v + ((m.offset || {})[b] || 0)) * (m.scale[b] || 1)); });
        }
      }
    });
    const v = {}; bands.forEach(b => v[b] = Float32Array.from(cols[b]));
    return { n: lat.length, m, lat, lng, g, row, col, v };
  }
  return { index, cells };
})();

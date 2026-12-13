/* REJEKI — estimasi penduduk dari grid WorldPop 1 km (data/pop/*.bin.gz, Uint16 per sel, tile 120×120 sel) */
window.REJEKI_POP = (() => {
  let idxP = null;
  const tiles = new Map();
  const base = 'data/pop/';

  function index() {
    if (!idxP) idxP = fetch(base + 'index.json').then(r => { if (!r.ok) throw new Error('index penduduk HTTP ' + r.status); return r.json(); });
    return idxP;
  }

  let fflateP = null;
  async function gunzip(buf) {
    const u = new Uint8Array(buf);
    if (!(u[0] === 0x1f && u[1] === 0x8b)) return u; // server sudah mendekompresi
    if ('DecompressionStream' in window) {
      const s = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    }
    if (!fflateP) fflateP = new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/umd/index.js';
      sc.onload = () => res(window.fflate); sc.onerror = () => rej(new Error('gagal memuat dekompresor'));
      document.head.appendChild(sc);
    });
    return (await fflateP).gunzipSync(u);
  }

  function tile(k) {
    if (!tiles.has(k)) tiles.set(k, fetch(base + k + '.bin.gz')
      .then(r => { if (!r.ok) throw new Error('tile ' + k); return r.arrayBuffer(); })
      .then(gunzip)
      .then(u => { const b = new ArrayBuffer(u.byteLength); new Uint8Array(b).set(u); return new Uint16Array(b); })
      .catch(e => { tiles.delete(k); throw e; }));
    return tiles.get(k);
  }

  /**
   * Jumlahkan penduduk di dalam bbox, dengan classify(lat,lng) -> kunci kelompok (mis. pita jarak) atau 0/null bila di luar area.
   * Hasil: {total, groups:{key:jumlah}, cells, dense, year, src}
   */
  async function sum(bbox, classify) {
    const m = await index();
    const { lon0, lat0, res, tile: T } = m;
    const r0 = Math.max(0, Math.floor((lat0 - bbox.n) / res)), r1 = Math.min(m.rows - 1, Math.floor((lat0 - bbox.s) / res));
    const c0 = Math.max(0, Math.floor((bbox.w - lon0) / res)), c1 = Math.min(m.cols - 1, Math.floor((bbox.e - lon0) / res));
    const out = { total: 0, groups: {}, cells: 0, dense: 0, src: m.src };
    if (r1 < r0 || c1 < c0) return out;
    const need = [];
    for (let ti = Math.floor(r0 / T); ti <= Math.floor(r1 / T); ti++)
      for (let tj = Math.floor(c0 / T); tj <= Math.floor(c1 / T); tj++) {
        const k = ti + '_' + tj; if (m.tiles[k]) need.push([ti, tj, k]);
      }
    const data = await Promise.all(need.map(([, , k]) => tile(k)));
    need.forEach(([ti, tj], n) => {
      const a = data[n];
      const rs = Math.max(r0, ti * T), re = Math.min(r1, ti * T + T - 1), cs = Math.max(c0, tj * T), ce = Math.min(c1, tj * T + T - 1);
      for (let r = rs; r <= re; r++) {
        const lat = lat0 - (r + 0.5) * res, row = (r - ti * T) * T - tj * T;
        for (let c = cs; c <= ce; c++) {
          const v = a[row + c]; if (!v) continue;
          const g = classify(lat, lon0 + (c + 0.5) * res); if (!g) continue;
          out.total += v; out.groups[g] = (out.groups[g] || 0) + v; out.cells++; if (v >= 1500) out.dense += v;
        }
      }
    });
    return out;
  }

  /** Sel penduduk di dalam area: {lat:[], lng:[], v:[], res}. Untuk peta panas & kantong penduduk. */
  async function cells(bbox, classify) {
    const m = await index();
    const { lon0, lat0, res, tile: T } = m;
    const r0 = Math.max(0, Math.floor((lat0 - bbox.n) / res)), r1 = Math.min(m.rows - 1, Math.floor((lat0 - bbox.s) / res));
    const c0 = Math.max(0, Math.floor((bbox.w - lon0) / res)), c1 = Math.min(m.cols - 1, Math.floor((bbox.e - lon0) / res));
    const out = { lat: [], lng: [], v: [], r: [], c: [], res };
    const need = [];
    for (let ti = Math.floor(r0 / T); ti <= Math.floor(r1 / T); ti++)
      for (let tj = Math.floor(c0 / T); tj <= Math.floor(c1 / T); tj++) { const k = ti + '_' + tj; if (m.tiles[k]) need.push([ti, tj, k]); }
    const data = await Promise.all(need.map(([, , k]) => tile(k)));
    need.forEach(([ti, tj], n) => {
      const a = data[n];
      const rs = Math.max(r0, ti * T), re = Math.min(r1, ti * T + T - 1), cs = Math.max(c0, tj * T), ce = Math.min(c1, tj * T + T - 1);
      for (let r = rs; r <= re; r++) { const lat = lat0 - (r + 0.5) * res, row = (r - ti * T) * T - tj * T;
        for (let c = cs; c <= ce; c++) { const v = a[row + c]; if (!v) continue; const lng = lon0 + (c + 0.5) * res; if (!classify(lat, lng)) continue;
          out.lat.push(lat); out.lng.push(lng); out.v.push(v); out.r.push(r); out.c.push(c); } }
    });
    return out;
  }

  return { sum, cells, index, gunzip };
})();

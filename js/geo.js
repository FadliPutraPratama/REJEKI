/* REJEKI — geometri poligon lahan: parsing (GeoJSON, KML, WKT, daftar koordinat), luas geodesik, keliling,
   titik-dalam-poligon, sampel titik merata, ekspor GeoJSON/KML. Koordinat internal: [lat, lng]. */
window.REJEKI_GEO = (() => {
const R = 6378137, rad = x => x * Math.PI / 180;

/** Luas cincin (m²) pada bola — rumus Chamberlain & Duquette (dipakai Leaflet.draw/turf). */
function ringArea(ring){
  let a = 0; const n = ring.length; if (n < 3) return 0;
  for (let i = 0; i < n; i++){ const [la1, lo1] = ring[i], [la2, lo2] = ring[(i + 1) % n];
    a += rad(lo2 - lo1) * (2 + Math.sin(rad(la1)) + Math.sin(rad(la2))); }
  return Math.abs(a * R * R / 2);
}
const hav = (a, b) => { const dl = rad(b[0] - a[0]), dn = rad(b[1] - a[1]); const h = Math.sin(dl/2)**2 + Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dn/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
function perimeter(ring){ let p = 0; for (let i = 0; i < ring.length; i++) p += hav(ring[i], ring[(i+1) % ring.length]); return p; }
/** Luas poligon majemuk: {outer:[[lat,lng]], holes:[...]}[] */
const area = polys => polys.reduce((s, p) => s + ringArea(p.outer) - (p.holes||[]).reduce((h, r) => h + ringArea(r), 0), 0);
function bbox(polys){ let s=90,n=-90,w=180,e=-180; polys.forEach(p=>p.outer.forEach(([la,lo])=>{if(la<s)s=la;if(la>n)n=la;if(lo<w)w=lo;if(lo>e)e=lo})); return {s,n,w,e}; }
function inRing(lat, lng, ring){
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++){
    const [yi, xi] = ring[i], [yj, xj] = ring[j];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) ins = !ins;
  }
  return ins;
}
const inside = (lat, lng, polys) => polys.some(p => inRing(lat, lng, p.outer) && !(p.holes||[]).some(h => inRing(lat, lng, h)));
/** Titik pusat berbobot luas (proyeksi lokal ekuirektangular — cukup untuk poligon < 100 km). */
function centroid(polys){
  let A = 0, X = 0, Y = 0; const b = bbox(polys), cl = Math.cos(rad((b.s + b.n) / 2));
  polys.forEach(p => { const r = p.outer; for (let i = 0; i < r.length; i++){ const [y1, x1] = r[i], [y2, x2] = r[(i+1) % r.length];
    const a = x1*cl*y2 - x2*cl*y1; A += a; X += (x1*cl + x2*cl) * a; Y += (y1 + y2) * a; } });
  if (!A) return [(b.s + b.n) / 2, (b.w + b.e) / 2];
  return [Y / (3 * A), X / (3 * A) / cl];
}
/** Sampel titik grid merata di dalam poligon, target ±n titik. Mengembalikan {pts:[[lat,lng]], step_m}. */
function sample(polys, n = 900){
  const b = bbox(polys), A = Math.max(1, area(polys)), step = Math.sqrt(A / n); // meter
  const dLat = step / 111320, cl = Math.cos(rad((b.s + b.n) / 2)), dLng = step / (111320 * cl);
  const pts = [];
  for (let la = b.s + dLat / 2; la < b.n; la += dLat) for (let lo = b.w + dLng / 2; lo < b.e; lo += dLng) if (inside(la, lo, polys)) pts.push([la, lo]);
  if (!pts.length) pts.push(centroid(polys));
  return {pts, step_m: step};
}
/** Jarak minimum (m) dari titik ke tepi poligon (0 bila di dalam). */
function distTo(lat, lng, polys){
  if (inside(lat, lng, polys)) return 0;
  const cl = Math.cos(rad(lat)); let best = Infinity;
  polys.forEach(p => { const r = p.outer; for (let i = 0; i < r.length; i++){ const [ay, ax] = r[i], [by, bx] = r[(i+1) % r.length];
    const px = (lng - ax) * cl, py = lat - ay, vx = (bx - ax) * cl, vy = by - ay, L2 = vx*vx + vy*vy;
    const t = L2 ? Math.max(0, Math.min(1, (px*vx + py*vy) / L2)) : 0; const dx = px - t*vx, dy = py - t*vy;
    best = Math.min(best, Math.sqrt(dx*dx + dy*dy) * 111320); } });
  return best;
}
/** Sisi terpanjang & terpendek (m) cincin luar pertama. */
function sides(polys){ const r = polys[0].outer, s = r.map((p, i) => hav(p, r[(i+1) % r.length])); return {max: Math.max(...s), min: Math.min(...s), n: s.length}; }

/* ---------- parsing ---------- */
const close = r => { if (r.length > 2) { const a = r[0], b = r[r.length - 1]; if (a[0] === b[0] && a[1] === b[1]) r = r.slice(0, -1); } return r; };
/** Pasangan angka → [lat,lng]. Indonesia: |lat| ≤ 11, lng 94–142, jadi urutan bisa ditebak. */
function pair(a, b, lngFirst){
  if (lngFirst === true) return [b, a]; if (lngFirst === false) return [a, b];
  if (Math.abs(a) > 20 && Math.abs(b) <= 20) return [b, a];
  return [a, b];
}
function fromGeoJSON(g){
  const out = [];
  const poly = c => out.push({outer: close(c[0].map(([x, y]) => [y, x])), holes: c.slice(1).map(h => close(h.map(([x, y]) => [y, x])))});
  const geom = x => { if (!x) return;
    if (x.type === 'FeatureCollection') x.features.forEach(f => geom(f.geometry));
    else if (x.type === 'Feature') geom(x.geometry);
    else if (x.type === 'Polygon') poly(x.coordinates);
    else if (x.type === 'MultiPolygon') x.coordinates.forEach(poly);
    else if (x.type === 'GeometryCollection') x.geometries.forEach(geom); };
  geom(g); return out;
}
function fromKML(text){
  const doc = new DOMParser().parseFromString(text, 'application/xml'), out = [];
  const nums = s => s.trim().split(/\s+/).map(t => t.split(',').map(Number)).filter(a => a.length >= 2 && !isNaN(a[0]) && !isNaN(a[1])).map(([x, y]) => [y, x]);
  doc.querySelectorAll('Polygon').forEach(p => {
    const o = p.querySelector('outerBoundaryIs coordinates') || p.querySelector('coordinates'); if (!o) return;
    out.push({outer: close(nums(o.textContent)), holes: [...p.querySelectorAll('innerBoundaryIs coordinates')].map(c => close(nums(c.textContent)))});
  });
  if (!out.length) doc.querySelectorAll('LineString coordinates, LinearRing coordinates').forEach(c => out.push({outer: close(nums(c.textContent)), holes: []}));
  return out;
}
function fromWKT(t){
  const out = [], body = t.replace(/^\s*(MULTI)?POLYGON\s*/i, '');
  const polys = body.match(/\(\s*\([^()]*\)(\s*,\s*\([^()]*\))*\s*\)/g) || [];
  polys.forEach(p => { const rings = p.match(/\([^()]*\)/g).map(r => close(r.replace(/[()]/g, '').split(',').map(s => s.trim().split(/\s+/).map(Number)).map(([x, y]) => [y, x])));
    out.push({outer: rings[0], holes: rings.slice(1)}); });
  return out;
}
/** Derajat-menit-detik → desimal (mis. 2°32'10"S). */
function dms(s){
  const m = s.match(/(-?\d+(?:[.,]\d+)?)\s*[°d]\s*(\d+(?:[.,]\d+)?)?\s*['′m]?\s*(\d+(?:[.,]\d+)?)?\s*["″s]?\s*([NSEWUTB])?/i); if (!m) return NaN;
  let v = +m[1].replace(',', '.') + (+(m[2]||0).toString().replace(',', '.'))/60 + (+(m[3]||0).toString().replace(',', '.'))/3600;
  if (/[SWB]/i.test(m[4]||'') || m[1].startsWith('-')) v = -Math.abs(v); return v;
}
function fromList(t){
  let lines = t.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 1 && lines[0].includes(';')) lines = lines[0].split(';').map(s => s.trim()).filter(Boolean);
  const ring = [];
  for (const ln of lines){
    let a, b;
    if (/°/.test(ln)){ const parts = ln.split(/[,;\t]|\s{2,}/).filter(Boolean); if (parts.length >= 2){ a = dms(parts[0]); b = dms(parts[1]); } }
    else if (/[;\t]/.test(ln)){ const p = ln.split(/[;\t]+/).map(s => +s.trim().replace(',', '.')); [a, b] = p; }
    else if (/^-?\d+,\d+\s+-?\d+,\d+/.test(ln)){ const p = ln.split(/\s+/).map(s => +s.replace(',', '.')); [a, b] = p; }
    else { const n = ln.match(/-?\d+(?:\.\d+)?/g); if (n && n.length >= 2){ a = +n[0]; b = +n[1]; } }
    if (a != null && b != null && !isNaN(a) && !isNaN(b)) ring.push(pair(a, b));
  }
  return ring.length >= 3 ? [{outer: close(ring), holes: []}] : [];
}
/** Teks apa pun → poligon. Melempar Error dengan pesan Bahasa Indonesia bila gagal. */
function parse(text){
  const t = String(text||'').trim(); if (!t) throw new Error('Teks kosong.');
  let polys = [];
  if (/^[\[{]/.test(t)) { let j; try { j = JSON.parse(t); } catch(e){ throw new Error('JSON tidak valid: ' + e.message); }
    if (Array.isArray(j)) { const flat = Array.isArray(j[0]?.[0]) ? j[0] : j; polys = [{outer: close(flat.map(([a, b]) => pair(a, b, Math.abs(a) > 20))), holes: []}]; }
    else polys = fromGeoJSON(j); }
  else if (/<kml|<Placemark|<coordinates/i.test(t)) polys = fromKML(t);
  else if (/^\s*(MULTI)?POLYGON/i.test(t)) polys = fromWKT(t);
  else polys = fromList(t);
  polys = polys.filter(p => p.outer && p.outer.length >= 3);
  if (!polys.length) throw new Error('Tidak menemukan poligon (minimal 3 titik koordinat).');
  const bad = polys.some(p => p.outer.some(([la, lo]) => isNaN(la) || isNaN(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180));
  if (bad) throw new Error('Ada koordinat di luar rentang lintang/bujur.');
  return polys;
}
const toGeoJSON = (polys, props = {}) => ({type: 'Feature', properties: props, geometry: polys.length === 1
  ? {type: 'Polygon', coordinates: [polys[0].outer, ...(polys[0].holes||[])].map(r => [...r, r[0]].map(([la, lo]) => [+lo.toFixed(7), +la.toFixed(7)]))}
  : {type: 'MultiPolygon', coordinates: polys.map(p => [p.outer, ...(p.holes||[])].map(r => [...r, r[0]].map(([la, lo]) => [+lo.toFixed(7), +la.toFixed(7)])))}});
const toKML = (polys, name = 'Lahan') => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>${String(name).replace(/[<&>]/g, '')}</name><MultiGeometry>${polys.map(p => `<Polygon><outerBoundaryIs><LinearRing><coordinates>${[...p.outer, p.outer[0]].map(([la, lo]) => lo.toFixed(7) + ',' + la.toFixed(7) + ',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs>${(p.holes||[]).map(h => `<innerBoundaryIs><LinearRing><coordinates>${[...h, h[0]].map(([la, lo]) => lo.toFixed(7) + ',' + la.toFixed(7) + ',0').join(' ')}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`).join('')}</MultiGeometry></Placemark></Document></kml>`;

return {ringArea, area, perimeter, bbox, inside, centroid, sample, distTo, sides, parse, toGeoJSON, toKML, hav};
})();

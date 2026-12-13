/* REJEKI — baca/tulis Excel (.xlsx) tanpa library luar.
   Zip ditulis/dibaca sendiri; kompresi memakai CompressionStream/DecompressionStream bawaan browser.
   API: REJEKI_XLSX.write(sheets) → Promise<Blob>, REJEKI_XLSX.read(file|ArrayBuffer) → Promise<{names, sheets:{nama: baris[][]}}>.
   Lembar: {name, rows:[[sel]], cols:[lebar], freeze:nBaris, valid:[{ref, list:[..]}]}.
   Lembar juga: protect (kunci sel non-isian), cf (format bersyarat teks), valid ({ref, list} atau {ref, min, max}), tab (warna).
   Sel: angka | teks | null | {v, s, f}. Gaya s: lihat SDEF (in* = isian kuning tidak terkunci, f/n/p/d = rumus putih, g* = data abu). */
(() => {
const enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- CRC32 & zip ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function pipe(u, stream){ const b = await new Response(new Blob([u]).stream().pipeThrough(stream)).arrayBuffer(); return new Uint8Array(b); }
const canZip = typeof CompressionStream !== 'undefined';
const canUnzip = typeof DecompressionStream !== 'undefined';

async function zip(files){
  const parts = [], cen = []; let off = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files){
    const name = enc.encode(f.name), raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(raw);
    let body = raw, method = 0;
    if (canZip){ try { body = await pipe(raw, new CompressionStream('deflate-raw')); method = 8; } catch (e){ body = raw; method = 0; } }
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true);
    h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, body.length, true); h.setUint32(22, raw.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, body);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true);
    c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, body.length, true); c.setUint32(24, raw.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + body.length;
  }
  const cenLen = cen.reduce((a, u) => a + u.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cenLen, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

async function unzip(buf){
  const u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.byteLength), out = {};
  let eo = -1; for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50){ eo = i; break; }
  if (eo < 0) throw new Error('Bukan file Excel (.xlsx) yang valid.');
  const n = v.getUint16(eo + 10, true); let p = v.getUint32(eo + 16, true);
  for (let k = 0; k < n; k++){
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = dec.decode(u.subarray(p + 46, p + 46 + nl));
    const ds = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), body = u.subarray(ds, ds + cs);
    out[name] = {method, body};
    p += 46 + nl + xl + cl;
  }
  return async name => { const f = out[name]; if (!f) return null;
    if (f.method === 0) return dec.decode(f.body);
    if (f.method !== 8) throw new Error('Kompresi file tidak didukung.');
    if (!canUnzip) throw new Error('Browser ini belum bisa membaca .xlsx; perbarui browser atau unggah CSV.');
    return dec.decode(await pipe(f.body, new DecompressionStream('deflate-raw'))); };
}

/* ---------- tulis ---------- */
const xe = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colL = i => { let s = ''; i++; while (i > 0){ const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
/* Gaya sel. Kuning = isian (tidak terkunci), putih bergaris = rumus (terkunci), abu = data tetap dari REJEKI. */
const NF = {n: 164, p: 165, d: 166, d1: 167};
const NFX = `<numFmts count="4"><numFmt numFmtId="164" formatCode="#,##0;[Red]-#,##0"/><numFmt numFmtId="165" formatCode="0.0%;[Red]-0.0%"/><numFmt numFmtId="166" formatCode="#,##0.00;[Red]-#,##0.00"/><numFmt numFmtId="167" formatCode="0.0"/></numFmts>`;
// font: 0 biasa, 1 tebal, 2 judul, 3 catatan, 4 putusan, 5 bagian
const FONTS = `<fonts count="6"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF0B5D63"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5F6B7A"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FF0B5D63"/><name val="Calibri"/></font></fonts>`;
// fill: 2 kuning isian, 3 judul kolom, 4 abu data REJEKI
const FILLS = `<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF1B8"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEDEE"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEFF2"/><bgColor indexed="64"/></patternFill></fill></fills>`;
const bd = c => `<left style="thin"><color rgb="${c}"/></left><right style="thin"><color rgb="${c}"/></right><top style="thin"><color rgb="${c}"/></top><bottom style="thin"><color rgb="${c}"/></bottom><diagonal/>`;
const BORDERS = `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>${bd('FFD4B106')}</border><border>${bd('FFD0D5DD')}</border></borders>`;
const SDEF = {
  '': {}, t: {font: 2}, sec: {font: 5}, m: {font: 3}, mw: {font: 3, wrap: 1}, h: {font: 1, fill: 3, border: 2, wrap: 1}, b: {font: 1}, w: {wrap: 1},
  f: {border: 2}, fb: {border: 2, font: 1}, fw: {border: 2, wrap: 1}, n: {num: 'n', border: 2}, nb: {num: 'n', border: 2, font: 1}, p: {num: 'p', border: 2}, pb: {num: 'p', border: 2, font: 1},
  d: {num: 'd', border: 2}, db: {num: 'd', border: 2, font: 1}, d1: {num: 'd1', border: 2},
  in: {fill: 2, border: 1, font: 1, open: 1}, inn: {num: 'n', fill: 2, border: 1, font: 1, open: 1}, inw: {fill: 2, border: 1, open: 1, wrap: 1},
  g: {fill: 4, border: 2}, gn: {num: 'n', fill: 4, border: 2}, gp: {num: 'p', fill: 4, border: 2}, gd: {num: 'd', fill: 4, border: 2}, gw: {fill: 4, border: 2, wrap: 1},
  v: {font: 4, border: 2, center: 1},
};
const SKEYS = Object.keys(SDEF), ST = Object.fromEntries(SKEYS.map((k, i) => [k, i]));
const XF = k => { const o = SDEF[k], nf = o.num ? NF[o.num] : 0, al = o.wrap || o.center ? `<alignment${o.wrap ? ' wrapText="1" vertical="top"' : ''}${o.center ? ' horizontal="center" vertical="center"' : ''}/>` : '';
  return `<xf numFmtId="${nf}" fontId="${o.font || 0}" fillId="${o.fill || 0}" borderId="${o.border || 0}" xfId="0"${nf ? ' applyNumberFormat="1"' : ''}${o.font ? ' applyFont="1"' : ''}${o.fill ? ' applyFill="1"' : ''}${o.border ? ' applyBorder="1"' : ''}${al ? ' applyAlignment="1"' : ''}${o.open ? ' applyProtection="1"' : ''}>${al}${o.open ? '<protection locked="0"/>' : ''}</xf>`; };
// format bersyarat: 0 hijau, 1 merah, 2 kuning
const DXF = `<dxfs count="3"><dxf><font><b/><color rgb="FF166534"/></font><fill><patternFill><bgColor rgb="FFE3F4E8"/></patternFill></fill></dxf><dxf><font><b/><color rgb="FF9A3412"/></font><fill><patternFill><bgColor rgb="FFFDE3DC"/></patternFill></fill></dxf><dxf><font><b/><color rgb="FF8A5A00"/></font><fill><patternFill><bgColor rgb="FFFDF1D6"/></patternFill></fill></dxf></dxfs>`;
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${NFX}${FONTS}${FILLS}${BORDERS}
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${SKEYS.length}">${SKEYS.map(XF).join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>${DXF}
</styleSheet>`;

function sheetXml(sh){
  const rows = sh.rows.map((r, ri) => {
    const cells = (r || []).map((c, ci) => {
      if (c == null || c === '') return '';
      const o = typeof c === 'object' ? c : {v: c}, ref = colL(ci) + (ri + 1), s = ST[o.s || ''] || 0, sa = s ? ` s="${s}"` : '';
      if (o.f) return typeof o.v === 'string' ? `<c r="${ref}"${sa} t="str"><f>${xe(o.f)}</f><v>${xe(o.v)}</v></c>` : `<c r="${ref}"${sa}><f>${xe(o.f)}</f>${typeof o.v === 'number' && isFinite(o.v) ? `<v>${o.v}</v>` : ''}</c>`;
      if (typeof o.v === 'number') return isFinite(o.v) ? `<c r="${ref}"${sa}><v>${o.v}</v></c>` : '';
      if (typeof o.v === 'boolean') return `<c r="${ref}"${sa} t="b"><v>${o.v ? 1 : 0}</v></c>`;
      if (o.v == null || o.v === '') return s ? `<c r="${ref}"${sa}/>` : '';
      return `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`;
    }).join('');
    return `<row r="${ri + 1}">${cells}</row>`;
  }).join('');
  const fz = sh.freeze ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : '';
  const cols = sh.cols ? `<cols>${sh.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  const dvx = d => d.list ? `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${d.ref}"><formula1>"${xe(d.list.join(','))}"</formula1></dataValidation>`
    : `<dataValidation type="decimal" ${d.max != null ? 'operator="between"' : 'operator="greaterThanOrEqual"'} allowBlank="1" showErrorMessage="1" errorTitle="Angka tidak valid" error="${xe(d.msg || 'Isi angka' + (d.max != null ? ` ${d.min ?? 0}–${d.max}` : ` ≥ ${d.min ?? 0}`))}" sqref="${d.ref}"><formula1>${d.min ?? 0}</formula1>${d.max != null ? `<formula2>${d.max}</formula2>` : ''}</dataValidation>`;
  const dv = sh.valid?.length ? `<dataValidations count="${sh.valid.length}">${sh.valid.map(dvx).join('')}</dataValidations>` : '';
  let pri = 1; const cf = (sh.cf || []).map(c => `<conditionalFormatting sqref="${c.ref}">${c.rules.map(r => `<cfRule type="containsText" dxfId="${r.dxf}" priority="${pri++}" operator="containsText" text="${xe(r.text)}"><formula>NOT(ISERROR(SEARCH("${xe(r.text)}",${c.ref.split(':')[0].replace(/\$/g, '')})))</formula></cfRule>`).join('')}</conditionalFormatting>`).join('');
  const prot = sh.protect ? '<sheetProtection sheet="1" objects="1" scenarios="1" formatCells="0" formatColumns="0" formatRows="0" selectLockedCells="0" selectUnlockedCells="0"/>' : '';
  const tab = sh.tab ? `<sheetPr><tabColor rgb="${sh.tab}"/></sheetPr>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${tab}${fz}${cols}<sheetData>${rows}</sheetData>${prot}${cf}${dv}</worksheet>`;
}

async function write(sheets){
  const names = sheets.map((s, i) => (String(s.name || 'Lembar' + (i + 1)).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31)));
  const files = [
    {name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${names.map((n, i) => `<sheet name="${xe(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`},
    {name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name: 'xl/styles.xml', data: STYLES},
    ...sheets.map((s, i) => ({name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s)})),
  ];
  return zip(files);
}

/* ---------- baca ---------- */
const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const tags = (n, t) => Array.from(n.getElementsByTagNameNS('*', t));
const txt = n => tags(n, 't').filter(t => !t.parentNode || t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
const colIdx = r => { const m = /^([A-Z]+)/.exec(r || ''); if (!m) return -1; let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

async function read(src){
  const buf = src instanceof ArrayBuffer ? src : await src.arrayBuffer();
  const get = await unzip(buf);
  const wbS = await get('xl/workbook.xml'); if (!wbS) throw new Error('File tidak berisi workbook Excel.');
  const wb = xml(wbS), rels = xml(await get('xl/_rels/workbook.xml.rels') || '<Relationships/>');
  const tgt = {}; tags(rels, 'Relationship').forEach(r => { tgt[r.getAttribute('Id')] = r.getAttribute('Target'); });
  const ssS = await get('xl/sharedStrings.xml'), ss = ssS ? tags(xml(ssS), 'si').map(txt) : [];
  const names = [], sheets = {};
  for (const s of tags(wb, 'sheet')){
    const name = s.getAttribute('name'), rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id');
    let t = tgt[rid]; if (!t) continue;
    t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    const sx = await get(t); if (!sx) continue;
    const rows = [];
    tags(xml(sx), 'row').forEach((r, k) => {
      const ri = (+r.getAttribute('r') || k + 1) - 1, row = rows[ri] = rows[ri] || [];
      let ci = -1;
      tags(r, 'c').forEach(c => {
        const ix = colIdx(c.getAttribute('r')); ci = ix >= 0 ? ix : ci + 1;
        const ty = c.getAttribute('t'), vn = tags(c, 'v')[0], v = vn ? vn.textContent : null;
        let val = null;
        if (ty === 's') val = v != null ? ss[+v] ?? null : null;
        else if (ty === 'inlineStr') val = txt(c);
        else if (ty === 'str') val = v;
        else if (ty === 'b') val = v === '1';
        else if (ty === 'e') val = null;
        else if (v != null && v !== '') val = +v;
        row[ci] = val;
      });
    });
    for (let i = 0; i < rows.length; i++) rows[i] = rows[i] || [];
    names.push(name); sheets[name] = rows;
  }
  return {names, sheets};
}

/** CSV/TSV sederhana → baris (pemisah dideteksi: koma, titik koma, tab). */
function readCsv(text){
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '', sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++){
    const ch = text[i];
    if (q){ if (ch === '"'){ if (text[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep){ row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r'){ if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length){ row.push(cur); rows.push(row); }
  return rows;
}

window.REJEKI_XLSX = {write, read, readCsv, colL, supported: {write: true, compress: canZip, read: canUnzip}};
})();

/* Shared by the client area and the practice desk: moving files in and out of the database, and the signature page. */
window.AREA = (() => {
  const PART = 900000, MAX = 15 * 1024 * 1024, NOW = () => firebase.firestore.FieldValue.serverTimestamp(), nn = k => String(k).padStart(2, '0');
  const BASE = document.currentScript.src.replace(/area\.js.*$/, ''), loads = {};
  const script = f => loads[f] = loads[f] || new Promise((y, n) => { const s = document.createElement('script'); s.src = BASE + 'lib/' + f; s.onload = y; s.onerror = () => { delete loads[f]; n(new Error('load')); }; document.head.append(s); });
  const hash = async u => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(b => b.toString(16).padStart(2, '0')).join('');
  const size = n => n < 1024 ? n + ' bytes' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  const when = t => t && t.toDate ? t.toDate() : t instanceof Date ? t : t ? new Date(t) : null;
  const longDate = t => { const d = when(t); return d ? d.toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric', timeZone:'Europe/London'}) : ''; };
  const fullTime = t => { const d = when(t); return d ? longDate(d) + ' at ' + d.toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit', second:'2-digit', timeZone:'Europe/London', timeZoneName:'short'}).replace(/GMT\+0?0$/, 'GMT').replace(/GMT\+0?1$/, 'BST') : ''; };
  const fail = c => Object.assign(new Error(c), {code:c});
  async function put(db, pid, file, meta, step = () => {}) {
    if (file.size > MAX) throw fail('big'); const u = new Uint8Array(await file.arrayBuffer()); if (!u.length) throw fail('empty');
    const r = db.collection(`portal/${pid}/files`).doc(), n = Math.ceil(u.length / PART);
    await r.set({name:String(file.name || 'Document').slice(-200), size:u.length, type:String(file.type || '').slice(0, 100), ready:false, parts:n, at:NOW(), ...meta});
    for (let k = 0; k < n; k++) { await r.collection('parts').doc(nn(k)).set({b:firebase.firestore.Blob.fromUint8Array(u.subarray(k * PART, (k + 1) * PART))}); step((k + 1) / n); }
    await r.update({ready:true}); return {id:r.id, bytes:u};
  }
  async function get(db, pid, f) {
    const u = new Uint8Array(f.size); let at = 0;
    for (let k = 0; k < f.parts; k++) { const d = await db.doc(`portal/${pid}/files/${f.id}/parts/${nn(k)}`).get(); if (!d.exists) throw fail('gone'); const b = d.data().b.toUint8Array(); if (at + b.length > u.length) throw fail('damaged'); u.set(b, at); at += b.length; }
    if (at !== u.length) throw fail('damaged'); return u;
  }
  const clear = async (db, pid, f) => { for (let k = 0; k < f.parts; k++) await db.doc(`portal/${pid}/files/${f.id}/parts/${nn(k)}`).delete(); };
  function save(u, name) { const a = document.createElement('a'), l = URL.createObjectURL(new Blob([u], {type:'application/octet-stream'})); a.href = l; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(l), 5000); }
  /* The signed copy: the document exactly as the client saw it, with a page at the end showing who signed and when */
  async function signed(u, s) {
    if (await hash(u) !== s.hash || s.sig.hash !== s.hash) throw fail('damaged');
    await script('pdf-lib.js'); const {PDFDocument, StandardFonts, rgb} = PDFLib, doc = await PDFDocument.load(u, {ignoreEncryption:true}), F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold), I = await doc.embedFont(StandardFonts.TimesRomanItalic);
    const ok = (t, f) => [...String(t).normalize('NFC')].map(c => { try { f.encodeText(c); return c; } catch { const p = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); try { f.encodeText(p); return p; } catch { return '?'; } } }).join('');
    const p = doc.addPage([595.28, 841.89]), navy = rgb(.063, .141, .227), ink = rgb(.09, .13, .17), soft = rgb(.3, .35, .4); let y = 770;
    const wrap = (t, f, z, w) => { const o = []; let l = ''; for (let x of ok(t, f).split(/\s+/)) { while (f.widthOfTextAtSize(x, z) > w) { let k = x.length; while (f.widthOfTextAtSize(x.slice(0, k), z) > w) k--; if (l) { o.push(l); l = ''; } o.push(x.slice(0, k)); x = x.slice(k); } const n = l ? l + ' ' + x : x; if (f.widthOfTextAtSize(n, z) > w) { o.push(l); l = x; } else l = n; } return l ? [...o, l] : o; };
    const line = (t, x, f, z, c, w = 595.28 - x - 56, g = 1.4) => { for (const l of wrap(t, f, z, w)) { p.drawText(l, {x, y, size:z, font:f, color:c}); y -= z * g; } };
    p.drawRectangle({x:0, y:812, width:595.28, height:30, color:navy}); p.drawText('Chariot Financial Services Limited', {x:56, y:822, size:10, font:B, color:rgb(1, 1, 1)});
    line('Record of electronic signature', 56, B, 21, navy); y -= 10; line(s.title, 56, F, 13, ink); y -= 16;
    const row = (a, b, f = F, z = 11) => { const t = y; p.drawText(a, {x:56, y, size:11, font:B, color:navy}); line(b, 200, f, z, ink); y = Math.min(y, t - 15.4) - 9; p.drawLine({start:{x:56, y:y + 14}, end:{x:539, y:y + 14}, thickness:.5, color:rgb(.81, .79, .73)}); y -= 6; };
    row('Signed by', s.sig.name, I, 20); row('Signed on', fullTime(s.sig.at)); row('Client account', s.sig.email); row('They confirmed', s.say || ''); row('Signed on device', s.sig.device || 'Not recorded'); row('Document check', s.hash, F, 9); y -= 8;
    line('The client signed in to their private Chariot client area with their own password, opened this document there and signed it by typing their name. The time was recorded by the server, not by the client\'s device. The document check is a fingerprint (SHA-256) of the pages before this one. If even one character of them were changed, it would no longer match.', 56, F, 9.5, soft, 483, 1.5);
    doc.setTitle(ok(s.title, F) + ' (signed)'); return doc.save();
  }
  return {MAX, NOW, put, get, clear, save, signed, hash, size, when, longDate, fullTime, script, BASE};
})();

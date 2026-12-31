/* Reads HMRC's Income Record Viewer pages, pasted or from a screenshot, using the page's own fixed labels.
   Everything happens on this computer. Figures it can't place are left out, never guessed. */
window.IRV = (() => {
  const D = '\\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December) \\d{4}', M = '(?:-\\s?)?£\\s?[\\d,]+(?:\\.\\d{1,2})?';
  const num = s => { const n = Number(String(s).replace(/[£,\s]/g, '')); return Number.isFinite(n) ? n : null; };
  const same = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const row = new RegExp(`^(.*?)\\s*(?:(${D})\\s*)?(?:(${D})\\s*)?(?:(Current|Ceased|Unknown)\\s+)?(${M}|No data available|No record)\\s+(${M}|No data available|No record)(?:\\s+.*)?$`, 'i');
  function parse(text) {
    const L = String(text).replace(/\u00a0/g, ' ').split(/\r?\n/).map(x => x.replace(/[\t|]+/g, ' ').replace(/ {2,}/g, ' ').trim()).filter(Boolean);
    const o = {taxYear:'', taxCode:'', items:[]}, by = {};
    /* The same employer can appear twice, for two separate jobs, so a different start date means a new row */
    const item = (type, name, start) => { let k = type + same(name); if (start && by[k] && by[k].start && by[k].start !== start) k += start; if (!by[k]) { by[k] = {type, name, ref:null, start:null, end:null, pay:null, tax:null, studentLoan:null, benefits:null}; o.items.push(by[k]); } return by[k]; };
    let part = '', one = null, held = '';
    const after = (i, re) => { const m = L[i].match(re); if (!m) return null; return (m[1] || L[i + 1] || '').trim(); };
    for (let i = 0; i < L.length; i++) {
      const s = L[i]; let m, v;
      if ((m = s.match(/Tax year 6 April (\d{4}) to 5 April (\d{4})/i))) { o.taxYear = m[1] + '-' + m[2].slice(2); continue; }
      if ((m = s.match(/^(Employment at|Pension from) (.+)$/i))) { one = item(/^E/i.test(m[1]) ? 'job' : 'pension', m[2].trim()); part = 'one'; held = ''; continue; }
      if (/^Jobseeker.?s Allowance$/i.test(s) && part !== 'jobs') { one = item('benefit', "Jobseeker's Allowance"); part = 'one'; continue; }
      if (/^Income record$/i.test(s)) { part = ''; one = null; continue; }
      if (/^Employment records$/i.test(s)) { part = 'jobs'; one = null; held = ''; continue; }
      if (/^(Pensions|Private and occupational pensions)$/i.test(s)) { part = 'pens'; one = null; held = ''; continue; }
      if ((m = s.match(new RegExp(`State Pension this tax year was (${M})`, 'i')))) { item('state', 'State Pension').pay = num(m[1]); continue; }
      if ((m = s.match(new RegExp(`state pension income up to .+? is (${M})`, 'i')))) { item('state', 'State Pension').pay = num(m[1]); continue; }
      if (part === 'one' && /^Company Benefits$/i.test(s)) { part = 'bens'; continue; }
      if (/^(Tax code breakdown|Latest tax code issued|Last tax code issued)/i.test(s)) { if (one) part = 'code'; }
      if ((v = after(i, /^(?:Latest|Last) tax code issued\s*(.*)$/i)) !== null) { m = v.match(/^[A-Z]{0,2}\d{0,5}[A-Z]{0,2}\d?(?:\s?(?:M1|W1|X|Month 1|Week 1))?/i); if (m && m[0] && !o.taxCode) o.taxCode = m[0].trim().toUpperCase(); continue; }
      if (/^(Allowances|Underpaid tax and debts)$/i.test(s) && part !== 'code') { if (part !== 'jobs' && part !== 'pens' || L[i + 1] && /tax relief/i.test(L[i + 1])) part = 'skip'; continue; }
      if (part === 'one' || part === 'bens' || part === 'code') {
        const amt = re => { const x = after(i, re); if (x === null) return undefined; const y = x.match(new RegExp(M)); return y ? num(y[0]) : null; };
        if ((v = amt(/^Taxable income\s*(.*)$/i)) !== undefined) { one.pay = v ?? one.pay; continue; }
        if ((v = amt(/^Income Tax paid\s*(.*)$/i)) !== undefined) { one.tax = v ?? one.tax; continue; }
        if ((v = amt(/^Student loan repaid\s*(.*)$/i)) !== undefined) { one.studentLoan = v ?? one.studentLoan; continue; }
        if ((v = after(i, /^PAYE reference\s*(.*)$/i)) !== null) { m = v.match(/\d{3}\s?\/\s?[A-Z0-9]+/i); if (m) one.ref = m[0].replace(/\s/g, ''); continue; }
        if ((v = after(i, /^Start date\s*(.*)$/i)) !== null) { m = v.match(new RegExp(D, 'i')); if (m) one.start = m[0]; continue; }
        if ((v = after(i, /^End date\s*(.*)$/i)) !== null) { m = v.match(new RegExp(D, 'i')); if (m) one.end = m[0]; continue; }
        if (part === 'bens' && (m = s.match(new RegExp(`^.+?\\s(?:P11D|Forecast)\\s+(${M})$`, 'i')))) { one.benefits = (one.benefits || 0) + num(m[1]); }
        continue;
      }
      if (part === 'jobs' || part === 'pens') {
        if (/^(Employer|Provider|Pension provider)\b.*\b(Income|Tax)\b/i.test(s) || /^(Total|State Pension)\b/i.test(s) || /^HMRC has no/i.test(s)) { held = ''; continue; }
        if ((m = s.match(row))) { const name = (held + ' ' + m[1]).trim(); held = ''; if (!name || /^total$/i.test(name)) continue;
          const x = item(/^Jobseeker/i.test(name) ? 'benefit' : part === 'jobs' ? 'job' : 'pension', name, m[2]); x.start = m[2] || x.start; x.end = m[3] || x.end; const p = num(m[5]), t = num(m[6]); if (p !== null) x.pay = p; if (t !== null) x.tax = t; }
        else held = /^(View|None)\b/i.test(s) || s.length > 70 ? '' : s;
      }
    }
    return o;
  }
  let W = null;
  async function picture(file) {
    if (!window.Tesseract) await new Promise((y, n) => { const s = document.createElement('script'); s.src = 'app/read/tesseract.min.js'; s.onload = y; s.onerror = n; document.head.append(s); });
    const at = n => new URL('app/read/' + n, document.baseURI).href;
    W = W || await Tesseract.createWorker('eng', 1, {workerPath:at('worker.min.js'), corePath:at('tesseract-core-simd-lstm.wasm.js'), langPath:at('').replace(/\/$/, ''), workerBlobURL:false, cacheMethod:'none'});
    await W.setParameters({preserve_interword_spaces:'1', tessedit_pageseg_mode:'6'});
    /* Small text reads better enlarged */
    const b = await createImageBitmap(file), k = Math.min(3, Math.max(1, 2400 / b.width)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height);
    return (await W.recognize(c)).data.text;
  }
  return {parse, picture};
})();

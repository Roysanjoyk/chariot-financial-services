/* Client area. A client joins with the one-time link in their invitation, then signs in with their email and password.
   The project's access rules decide what each person may open. This file only draws it. */
(() => {
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LONG = 12, IDLE = 30 * 60e3, NOTICE = 'https://formsubmit.co/ajax/info@chariotfinancialservices.com', {longDate, fullTime, size} = AREA;
const box = (s, k, v) => { try { if (v === undefined) return s.getItem(k); v === null ? s.removeItem(k) : s.setItem(k, v); } catch {} return null; }, store = (k, v) => box(localStorage, k, v), tab = (k, v) => box(sessionStorage, k, v);
let auth, db, me = null, off = [], idle, busy = false, P = null, pid = '', files = [], signs = [], ans = [], view = '', cur = null, up = {}, note1 = '', pick = null;
/* The invitation is taken out of the address straight away, so it isn't left in the browser's history or shared by mistake */
const inv = /^#join=([\w-]+)\.([\w-]{20,80})$/.exec(location.hash); if (inv) { tab('cl.join', inv[1] + '.' + inv[2]); history.replaceState(null, '', location.pathname); }
const joining = () => { const v = tab('cl.join'); return v ? v.split('.') : null; };
const note = m => m ? `<p class="note" role="alert">${m}</p>` : '', er = '<p class="err" id="err" role="alert"></p>', btn = (g, t, c = 'link') => `<button type="button" class="${c}" data-g="${g}">${t}</button>`;
const gate = h => { document.body.classList.add('gated'); $('#page').innerHTML = `<div class="gate"><div class="gatebox">${h}</div></div>`; const x = $('#page h1'); x.tabIndex = -1; x.focus({preventScroll:true}); scrollTo(0, 0); };
const help = '<p class="small">Need help? Call Sanjoy on <a href="tel:+447497528077">07497 528077</a>.</p>', email = () => esc(store('cl.email') || '');
const keep = `<label class="keep"><input type="checkbox" id="keep" ${store('cl.keep') ? 'checked' : ''}><span>Remember me on this device</span></label><p class="small keepnote">Only tick this on your own device.</p>`;
const S = {
  signin:m => gate(`<h1>Client sign-in</h1>${note(m)}<form id="signin"><label>Email<input type="email" name="email" autocomplete="username" required value="${email()}"></label><label>Password<input type="password" name="pass" autocomplete="current-password" required></label>${keep}${er}<button type="submit" class="btn wide">Sign in</button></form>${btn('forgot', 'Forgotten your password?')}<p class="join">New here? Use the link in the invitation Sanjoy emailed you.</p>${help}`),
  join:m => gate(`<h1>Welcome to your client area</h1><p>Choose a password. You'll use it to see, send and sign your documents.</p>${note(m)}<form id="join"><label>Email<input type="email" name="email" autocomplete="username" required aria-describedby="eh"></label><p class="small" id="eh">Use the address your invitation was sent to.</p><label>Password<input type="password" name="pass" autocomplete="new-password" minlength="${LONG}" required aria-describedby="ph"></label><p class="small" id="ph">At least ${LONG} characters. Three or four random words work well.</p>${er}<button type="submit" class="btn wide">Open my client area</button></form>${btn('have', 'I already have a password')}${help}`),
  forgot:() => gate(`<h1>Reset your password</h1><form id="forgot"><label>Email<input type="email" name="email" autocomplete="username" required value="${email()}"></label>${er}<button type="submit" class="btn wide">Email me a reset link</button></form>${btn('signin', 'Back to sign in')}`),
  wait:() => gate('<h1>Client area</h1><p>One moment</p>'),
  none:m => gate(`<h1>We can't find your client area</h1><p>${m || `You're signed in as <b>${esc(me.email)}</b>, but there's no client area for that address. Open the link in your invitation again, or ask Sanjoy for a new one.`}</p>${help}${btn('out', 'Use a different email')}`),
  trouble:() => gate(`<h1>Something went wrong</h1><p>Your client area couldn't be opened. Check your connection and try again.</p>${btn('retry', 'Try again', 'btn wide')}${btn('out', 'Sign out')}`)
};
const WHY = {'auth/invalid-credential':'That email or password isn\'t right.','auth/wrong-password':'That email or password isn\'t right.','auth/user-not-found':'That email or password isn\'t right.','auth/invalid-email':'Check the email address.','auth/weak-password':`Choose a longer password, at least ${LONG} characters.`,'auth/password-does-not-meet-requirements':`Choose a stronger password, at least ${LONG} characters.`,'auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.','auth/network-request-failed':'Check your connection and try again.'};
const why = e => WHY[e && e.code] || 'That didn\'t work. Please try again.', denied = e => e && e.code === 'permission-denied';
/* Tells the office something has arrived. No names or details go through the email service. */
const tell = t => fetch(NOTICE, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify({_subject:t, _template:'table', message:'Open the practice desk to see who and what: https://chariotfinancialservices.com/desk/'})}).catch(() => {});
const stop = () => { off.forEach(f => f()); off = []; };
async function leave(m) { busy = true; stop(); tab('cl.msg', m || null); tab('cl.join', null); try { await auth.signOut(); } catch {} location.reload(); }

async function check() {
  stop(); S.wait(); const j = joining();
  if (j) { try { await db.doc('portal/' + j[0]).update({uid:me.uid, joined:AREA.NOW(), key:j[1]}); tab('cl.join', null); }
    catch (e) { if (!denied(e)) return S.trouble(); tab('cl.join', null); const q = await find().catch(() => null); if (!q || !q.length) return S.none(`This invitation can't be used with <b>${esc(me.email)}</b>. It may have run out, been used already, or been sent to a different address. Ask Sanjoy for a new one.`); } }
  let q; try { q = await find(); } catch { return S.trouble(); }
  if (!q.length) return S.none(); pid = q.find(d => d.id === (j || [])[0]) ? j[0] : tab('cl.pid') && q.some(d => d.id === tab('cl.pid')) ? tab('cl.pid') : q[0].id; P = q.find(d => d.id === pid).data(); P.others = q.map(d => [d.id, d.data().name]); enter();
}
const find = () => db.collection('portal').where('uid', '==', me.uid).where('open', '==', true).get({source:'server'}).then(q => q.docs);
function enter() {
  store('cl.email', store('cl.keep') ? me.email : null); document.body.classList.remove('gated'); view = 'home'; let n = 0; const got = () => { n++; if (n < 4) return; if (view === 'sign') { const s = signs.find(x => x.id === cur.id); if (s && s.status === cur.st) return; if (s) cur.st = s.status; } draw(); }, gone = () => leave('Your client area has been closed. Call Sanjoy if you think that\'s a mistake.');
  const others = P.others; off.push(db.doc('portal/' + pid).onSnapshot(d => { if (!d.exists) return gone(); P = {...d.data({serverTimestamps:'estimate'}), others}; got(); }, gone));
  const on = (c, f) => off.push(db.collection(`portal/${pid}/${c}`).onSnapshot(s => { f(s.docs.map(d => ({...d.data({serverTimestamps:'estimate'}), id:d.id}))); got(); }, () => {}));
  on('files', l => { files = l.filter(f => f.ready); }); on('sign', l => { signs = l; }); on('answers', l => { ans = l; });
  db.doc('portal/' + pid).update({seen:AREA.NOW()}).catch(() => {});
  const wake = () => { clearTimeout(idle); if (store('cl.keep')) return; idle = setTimeout(() => leave('You were signed out after 30 minutes without activity.'), IDLE); }; ['pointerdown', 'keydown', 'scroll'].forEach(k => addEventListener(k, wake, {passive:true, capture:true})); wake();
  const t = tab('cl.answers'); if (t) sendAnswers(t);
}
async function sendAnswers(t) { let v; try { v = JSON.parse(t); } catch { tab('cl.answers', null); return; }
  try { await db.collection(`portal/${pid}/answers`).add({text:String(v.text).slice(0, 60000), year:String(v.year || '').slice(0, 40), at:AREA.NOW()}); tab('cl.answers', null); store('chariot-return-v1', null); note1 = 'Your answers have been sent to Sanjoy. Thank you.'; tell('A client has sent their tax return answers'); } catch { note1 = 'Your answers didn\'t send. Check your connection, then open the questions and press Send again.'; } if (view === 'home') draw(); }

const at = f => { const d = AREA.when(f.at); return d ? +d : Date.now(); }, byNew = (a, b) => at(b) - at(a), waiting = () => signs.filter(s => s.status === 'waiting').sort((a, b) => at(a) - at(b));
const sentFor = n => files.filter(f => f.by === 'client' && f.job === n.job && f.title === n.n);
const quiz = () => P.quiz && !ans.some(a => a.year === P.quiz && !(P.quizAt && at(a) < P.quizAt)) ? P.quiz : '';
const upl = (id, label, meta) => { const u = up[id]; return u && u.busy ? `<span class="prog" role="status">Sending ${esc(u.name)}, ${Math.round(u.p * 100)}%</span>` : `<label class="btn ghost file"><input type="file" multiple data-up="${esc(id)}" data-meta="${esc(JSON.stringify(meta))}" accept=".pdf,.jpg,.jpeg,.png,.heic,.heif,.webp,.gif,.tif,.tiff,.doc,.docx,.xls,.xlsx,.csv,.txt,.rtf,.odt,.ods,.ppt,.pptx,.zip,.msg,.eml"><span>${label}</span></label>${u && u.err ? `<span class="err">${esc(u.err)}</span>` : ''}`; };
const CATS = [['other', 'Choose what it is'], ['id', 'ID or proof of address'], ['job', 'P60, P45, payslip or P11D'], ['bank', 'Bank statement or interest'], ['locum', 'Invoices or other income'], ['cost', 'Receipts or business costs'], ['subs', 'Professional subscription'], ['pension', 'Pension'], ['home', 'Rent, mortgage or property'], ['share', 'Shares, dividends or investments'], ['hmrc', 'Letter from HMRC'], ['prev', 'Earlier tax return'], ['other', 'Something else']];
function home() {
  tab('cl.who', JSON.stringify({name:P.name, email:me.email, year:P.quiz || ''}));
  const w = waiting(), n = P.need || [], left = n.filter(x => !sentFor(x).length), q = quiz(), todo = w.length + left.length + (q ? 1 : 0), jobs = [...new Set(n.map(x => x.t))], from = files.filter(f => f.by === 'desk' && !signs.some(s => s.file === f.id)).sort(byNew), mine = files.filter(f => f.by === 'client').sort(byNew), done = signs.filter(s => s.status === 'signed').sort((a, b) => +AREA.when(b.sig.at) - +AREA.when(a.sig.at));
  const bits = [w.length && `${w.length} document${w.length > 1 ? 's' : ''} to sign`, left.length && `${left.length} thing${left.length > 1 ? 's' : ''} to send`, q && 'some questions to answer'].filter(Boolean);
  return `<div class="hi"><h1 tabindex="-1">Hello ${esc(P.hello || P.name)}</h1><p>${todo ? `You have ${bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0]}.` : 'There\'s nothing you need to do right now.'}</p>${P.others.length > 1 ? `<label class="which">Showing<select id="which">${P.others.map(([i, t]) => `<option value="${esc(i)}" ${i === pid ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''}</div>
  ${note1 ? `<p class="done1" role="status">${esc(note1)}</p>` : ''}
  ${w.length ? `<section class="sign"><h2>To sign</h2><ul>${w.map(s => `<li><div><b>${esc(s.title)}</b><span>Added ${longDate(s.at)}</span></div><button type="button" class="btn gold" data-sign="${s.id}">Read and sign</button></li>`).join('')}</ul></section>` : ''}
  <div class="two"><div class="col">
  ${q ? `<section><h2>Questions about your tax year</h2><p>Tell Sanjoy about your income for ${esc(q)}. Rough figures are fine, and it takes about 10 minutes.</p><a class="btn" href="questions.html">Answer the questions</a></section>` : ''}
  ${n.length ? `<section><h2>Documents we need</h2>${jobs.map(t => `<h3>${esc(t)}</h3><ul class="need">${n.filter(x => x.t === t).map(x => { const s = sentFor(x), id = 'n' + n.indexOf(x); return `<li class="${s.length ? 'got' : ''}"><div><b>${esc(x.n)}</b>${s.map(f => `<span>Sent: ${esc(f.name)}</span>`).join('')}</div>${upl(id, s.length ? 'Send another' : 'Choose file', {title:x.n, job:x.job})}</li>`; }).join('')}</ul>`).join('')}</section>` : ''}
  <section><h2>Send something else</h2><div class="else"><label>What it is<select id="cat">${CATS.map(([k, t]) => `<option value="${k}" ${pick === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${upl('else', 'Choose file', {})}</div><p class="small">PDFs, photos, Word and Excel files, up to 15 MB each.</p></section>
  </div><div class="col">
  <section><h2>Where things are</h2>${(P.work || []).map(j => `<article class="job"><h3>${esc(j.t)}</h3><ol class="track" aria-label="Progress">${j.steps.map((s, i) => `<li class="${i < j.at ? 'past' : i === j.at ? 'now' : ''}" ${i === j.at ? 'aria-current="step"' : ''}><span>${esc(s)}</span></li>`).join('')}</ol><p>${esc(j.say)}</p>${j.link && /^https:\/\/www\.gov\.uk\//.test(j.link.u) ? `<p><a href="${esc(j.link.u)}" target="_blank" rel="noopener">${esc(j.link.t)}</a></p>` : ''}${(j.pay || []).map(x => `<p class="pay"><b>${esc(x.a)}</b> ${esc(x.t)}${/^https:\/\/www\.gov\.uk\//.test(x.u || '') ? `<br><a href="${esc(x.u)}" target="_blank" rel="noopener">How to pay on GOV.UK</a>` : ''}</p>`).join('')}</article>`).join('') || '<p>Your work will show here once it starts.</p>'}</section>
  <section><h2>Your documents</h2>${from.length ? `<h3>From Chariot</h3><ul class="docs">${from.map(f => `<li><div><b>${esc(f.title || f.name)}</b><span>${longDate(f.at)}, ${size(f.size)}</span></div><button type="button" class="link" data-get="${f.id}">Download</button></li>`).join('')}</ul>` : ''}${done.length ? `<h3>Signed</h3><ul class="docs">${done.map(s => `<li><div><b>${esc(s.title)}</b><span>You signed this on ${longDate(s.sig.at)}</span></div><button type="button" class="link" data-signed="${s.id}">Download signed copy</button></li>`).join('')}</ul>` : ''}${mine.length ? `<h3>Sent by you</h3><ul class="docs">${mine.map(f => `<li><div><b>${esc(f.title || f.name)}</b><span>${f.title ? esc(f.name) + ', ' : ''}${longDate(f.at)}</span></div><i>Received</i></li>`).join('')}</ul>` : ''}${from.length + done.length + mine.length ? '' : '<p>Nothing here yet.</p>'}<p class="err" id="derr" role="alert"></p></section>
  <section class="who"><h2>Questions?</h2><p>Sanjoy Kumar Roy, FCCA<br><a href="tel:+447497528077">07497 528077</a><br><a href="mailto:info@chariotfinancialservices.com">info@chariotfinancialservices.com</a></p></section></div></div>`;
}
const signPage = () => { const s = signs.find(x => x.id === cur.id); if (!s) return '<p>This document is no longer here.</p>'; const done = s.status === 'signed';
  return `<button type="button" class="link" data-g="home">Back</button><h1 tabindex="-1">${esc(s.title)}</h1>${done ? `<div class="signedbox"><h2>Signed</h2><p>Signed by ${esc(s.sig.name)} on ${fullTime(s.sig.at)}. Sanjoy has been told.</p><div class="acts"><button type="button" class="btn gold" data-signed="${s.id}">Download signed copy</button><button type="button" class="btn ghost" data-g="home">Back to your client area</button></div><p class="err" id="derr" role="alert"></p></div>` : `<p>Read all ${cur.n ? `${cur.n} page${cur.n > 1 ? 's' : ''}` : 'of it'}, then sign at the end. If anything is wrong, don't sign. Call Sanjoy on <a href="tel:+447497528077">07497 528077</a>.</p>`}
  <div class="pages" id="pages">${cur.err ? `<p class="err">${esc(cur.err)}</p>` : cur.n ? '' : '<p class="load">Opening the document</p>'}</div>
  ${done || cur.err ? '' : `<form id="signit" class="signform"><h2>Sign</h2><p id="say">${esc(s.say)}</p><label>Your full name<input type="text" name="name" autocomplete="name" maxlength="100" minlength="2" required value="${esc(P.name || '')}" aria-describedby="say"></label><p class="sig" aria-hidden="true">${esc(P.name || '')}</p><p class="small">Typing your name and pressing Sign has the same effect as signing on paper. We record your name, email address, device and the time.</p>${er}<div class="acts"><button type="submit" class="btn gold" ${cur.n ? '' : 'disabled'}>Sign</button><button type="button" class="link" data-get="${s.file}">Download it first</button></div></form>`}`; };
function draw(focus) {
  const a = document.activeElement, id = a && a.id; $('#page').innerHTML = `<main class="wrap ${view}">${view === 'sign' ? signPage() : home()}</main>`;
  if (view === 'sign' && cur.canv) cur.canv.forEach(c => $('#pages').append(c)); if (focus) { $('#page h1').focus({preventScroll:true}); scrollTo(0, 0); } else if (id) { const e = document.getElementById(id); e && e.focus({preventScroll:true}); }
}
async function openSign(id) {
  const s = signs.find(x => x.id === id); cur = {id, st:s.status}; view = 'sign'; draw(true); const mineNow = cur;
  try { const f = files.find(x => x.id === s.file); if (!f) throw Error('gone'); const u = await AREA.get(db, pid, f); if (await AREA.hash(u) !== s.hash) throw Error('damaged');
    const L = await import(AREA.BASE + 'lib/pdf.js'); L.GlobalWorkerOptions.workerSrc = AREA.BASE + 'lib/pdf.worker.js'; const d = await L.getDocument({data:u.slice(), isEvalSupported:false, enableXfa:false, standardFontDataUrl:AREA.BASE + 'lib/fonts/'}).promise, canv = [], w = Math.min(860, $('#pages').clientWidth || 340), z = Math.min(2, window.devicePixelRatio || 1);
    for (let k = 1; k <= Math.min(d.numPages, 80); k++) { const p = await d.getPage(k), v0 = p.getViewport({scale:1}), v = p.getViewport({scale:w / v0.width * z}), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.setAttribute('role', 'img'); const t = (await p.getTextContent()).items.map(i => i.str).join(' ').trim(); c.setAttribute('aria-label', `Page ${k} of ${d.numPages}. ${t}`.slice(0, 6000)); await p.render({canvasContext:c.getContext('2d'), viewport:v}).promise; canv.push(c); if (cur !== mineNow) return; }
    if (d.numPages > 80) throw Error('long'); cur.canv = canv; cur.n = d.numPages;
  } catch (e) { cur.err = 'This document couldn\'t be opened. Please call Sanjoy on 07497 528077.'; } if (view === 'sign' && cur === mineNow) draw();
}
async function upload(t) {
  const id = t.dataset.up, meta = JSON.parse(t.dataset.meta), L = [...t.files]; if (!L.length) return; if (id === 'else') { const c = $('#cat'); pick = c.selectedOptions[0].textContent; if (c.selectedIndex === 0) { up[id] = {err:'Choose what it is first.'}; return draw(); } meta.kind = c.value; if (c.value !== 'other') meta.title = pick; }
  note1 = ''; let n = 0; for (const f of L) { up[id] = {busy:1, name:f.name, p:0}; draw(); try { if (!/\.(pdf|jpe?g|png|heic|heif|webp|gif|tiff?|docx?|xlsx?|csv|txt|rtf|odt|ods|pptx?|zip|msg|eml)$/i.test(f.name)) throw {code:'type'}; await AREA.put(db, pid, f, {by:'client', ...meta}, p => { up[id].p = p; const e = document.querySelector('.prog'); if (e) e.textContent = `Sending ${f.name}, ${Math.round(p * 100)}%`; }); n++; } catch (e) { up[id] = {err:e.code === 'big' ? `${f.name} is over 15 MB. Send a smaller version, or call Sanjoy.` : e.code === 'empty' ? `${f.name} is empty.` : e.code === 'type' ? `${f.name} isn't a type we can take. Send a PDF, photo, Word or Excel file.` : `${f.name} didn't send. Check your connection and try again.`}; draw(); if (n) tell('A client has sent documents'); return; } }
  delete up[id]; if (id === 'else') pick = null; note1 = `${n === 1 ? L[0].name + ' has' : n + ' files have'} been sent to Sanjoy. Thank you.`; draw(); tell('A client has sent documents');
}
const cat = f => { const m = $('#derr'); if (m) m.textContent = f; };
const safeName = t => t.replace(/[^\w \-().&']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Document';

document.addEventListener('submit', async e => {
  const f = e.target; if (!['signin', 'join', 'forgot', 'signit'].includes(f.id)) return; e.preventDefault(); const v = k => f.elements[k].value.trim(), b = f.querySelector('[type=submit]'), x = $('#err'); b.disabled = true; x.textContent = '';
  try {
    if (f.id === 'forgot') { try { await auth.sendPasswordResetEmail(v('email')); } catch (z) { if (z.code !== 'auth/user-not-found') throw z; } return S.signin('If that email has a client area, a reset link is on its way. Look in Junk too.'); }
    if (f.id === 'signit') { const s = signs.find(y => y.id === cur.id), n = v('name'); if (n.length < 2 || !/\s/.test(n)) { b.disabled = false; x.textContent = 'Type your first name and surname.'; return; }
      await db.doc(`portal/${pid}/sign/${s.id}`).update({status:'signed', sig:{name:n, email:me.email, uid:me.uid, at:AREA.NOW(), hash:s.hash, device:navigator.userAgent.slice(0, 400)}}); tell('A client has signed a document'); const z = signs.find(y => y.id === cur.id); if (z.status !== 'signed') { z.status = 'signed'; z.sig = {name:n, at:new Date(), hash:s.hash, email:me.email}; } cur.st = 'signed'; draw(true); return; }
    const k = !!($('#keep') && $('#keep').checked); store('cl.keep', k ? '1' : null); await auth.setPersistence(firebase.auth.Auth.Persistence[k ? 'LOCAL' : 'SESSION']);
    if (f.id === 'signin') return void await auth.signInWithEmailAndPassword(v('email'), f.elements.pass.value);
    if (f.elements.pass.value.length < LONG) throw {code:'auth/weak-password'};
    try { await auth.createUserWithEmailAndPassword(v('email'), f.elements.pass.value); }
    catch (z) { if (z.code !== 'auth/email-already-in-use') throw z; store('cl.email', v('email')); S.signin('That email already has a password. Sign in with it, or reset it, and your client area will open.'); }
  } catch (z) { b.disabled = false; x.textContent = f.id === 'signit' ? 'Your signature didn\'t save. Check your connection and try again.' : why(z); }
});
document.addEventListener('input', e => { if (e.target.name === 'name' && e.target.closest('#signit')) $('.sig').textContent = e.target.value; });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'cat') { pick = t.selectedOptions[0].textContent; if (up.else && up.else.err) { delete up.else; draw(); } } else if (t.id === 'which') { tab('cl.pid', t.value); check(); } });
document.addEventListener('click', async e => {
  const fi = e.target; if (fi.dataset && fi.dataset.up) { fi.onchange = () => upload(fi); return; }
  const t = e.target.closest('button'); if (!t) return; const s = t.dataset;
  if (t.id === 'signout' || s.g === 'out') return leave();
  if (s.g === 'home') { view = 'home'; cur = null; return draw(true); } if (s.g === 'retry') return check(); if (s.g === 'forgot') return S.forgot(); if (s.g === 'signin') return S.signin(); if (s.g === 'have') return S.signin('Sign in, and your new client area will open.');
  if (s.sign) return openSign(s.sign);
  const get = s.get || s.signed; if (get) { const l = t.textContent; t.disabled = true; t.textContent = 'Getting it'; try { if (s.get) { const f = files.find(x => x.id === s.get); AREA.save(await AREA.get(db, pid, f), f.name); } else { const g = signs.find(x => x.id === s.signed), f = files.find(x => x.id === g.file); AREA.save(await AREA.signed(await AREA.get(db, pid, f), g), safeName(g.title) + ' (signed).pdf'); } cat(''); } catch { cat('That didn\'t download. Check your connection and try again.'); } t.disabled = false; t.textContent = l; }
});
if (!window.DESK_CONFIG) return gate('<h1>Client area</h1><p>The client area isn\'t open yet.</p>');
const app = firebase.initializeApp(window.DESK_CONFIG.google, 'client'); auth = app.auth(); db = app.firestore(); /* its own name keeps it apart from a staff sign-in in the same browser */ const msg = tab('cl.msg') || ''; tab('cl.msg', null);
auth.onAuthStateChanged(u => { if (busy) return; me = u; if (u) check(); else { stop(); joining() ? S.join(msg) : S.signin(esc(msg)); } });
addEventListener('hashchange', () => { if (/^#join=/.test(location.hash)) location.reload(); });
})();

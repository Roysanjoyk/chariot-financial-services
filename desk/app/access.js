/* Who gets in. Sign-in is by Google. The project's access rules decide what each account may read;
   this file only shows the right screen. No client record is requested until an account is allowed. */
(() => {
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS = ['people','returns','cos','utrs','calls','prefs'], IDLE = 30 * 60e3, OFFICE = 'info@chariotfinancialservices.com', NOTICE = 'https://formsubmit.co/ajax/' + OFFICE, HERE = 'https://chariotfinancialservices.com/desk/open.html';
let open, auth, db, me = null, off = [], idle, inside = false;
const allowed = new Promise(r => { open = r; });
const show = h => { $('#gatein').innerHTML = h; const f = $('#gatein h1'); if (f) { f.tabIndex = -1; f.focus({preventScroll:true}); } };
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} return null; };
const remember = () => `<label class="keep"><input type="checkbox" id="keep" ${store('desk.keep') ? 'checked' : ''}><span>Remember me on this computer</span></label><p class="small keepnote">Only tick this on your own computer.</p>`;
const button = t => `<button type="button" class="btn gate-g" data-g="in">${t}</button>`;
const other = '<button type="button" class="link" data-g="out">Use a different Google account</button>';
const wantsIn = () => location.hash === '#register';

const S = {
  setup: () => show('<h1>Practice desk</h1><p>The desk isn\'t switched on yet.</p>'),
  start: m => show(wantsIn()
    ? `<h1>Register for access</h1><p>Start with your Google account. You'll then tell us who you are. You can sign in once your request is approved.</p>${m ? `<p class="note" role="alert">${m}</p>` : ''}${button('Register with Google')}<p class="small">Clients don't need to register. Please call 07497 528077.</p><p class="small"><a href="#" data-g="signin">I already have access</a></p>`
    : `<h1>Sign in</h1><p>Use the Google account you registered with.</p>${m ? `<p class="note" role="alert">${m}</p>` : ''}${button('Sign in with Google')}${remember()}<p class="small"><a href="#register" data-g="reg">Register for access</a></p>`),
  checking: () => show('<h1>Practice desk</h1><p>Checking your access</p>'),
  form: () => show(`<h1>Register for access</h1><p><b>${esc(me.email)}</b> isn't registered yet. Fill this in, and you can sign in once it's approved.</p><form id="ask">
    <label>Your name<input type="text" name="name" maxlength="100" required value="${esc(me.displayName || '')}"></label>
    <label>Phone<input type="tel" name="phone" maxlength="30" required></label>
    <label>How do you work with Chariot?<input type="text" name="role" maxlength="120" required placeholder="For example, bookkeeper"></label>
    <label>Why do you need access? (optional)<textarea name="reason" maxlength="500" rows="3"></textarea></label>
    <p class="err" id="askerr" role="alert"></p><button type="submit" class="btn gate-g">Send request</button></form>
    <p class="small">Clients don't need to register. Please call 07497 528077. We use these details only to decide on your request. See our <a href="/privacy-policy/">Privacy Policy</a>.</p>${other}`),
  waiting: () => show(`<h1>Your request has been sent</h1><p>It has gone to ${OFFICE} for approval. Once it's approved, sign in as <b>${esc(me.email)}</b>.</p>${other}`),
  refused: () => show(`<h1>This desk is private</h1><p>Your request wasn't approved. If you think that's a mistake, please call 07497 528077.</p>${other}`),
  link: () => show(`<h1>Approve the first request</h1><p>Checking the link from your email</p>`),
  approver: list => show(`<h1>Approve the owner</h1><p>The first person you approve becomes the owner of the desk. Only approve yourself.</p>${list.map(x => `<div class="askbox"><b>${esc(x.name)}</b><span>${esc(x.email)}</span><span>${esc(x.phone)}, ${esc(x.role)}</span><button type="button" class="btn gate-g" data-g="own" data-id="${esc(x.id)}">This is me. Approve</button></div>`).join('') || '<p><b>There are no requests waiting.</b> Register first, then open the link in the new email.</p>'}<p class="err" id="askerr" role="alert"></p>`),
  approved: () => show('<h1>Approved</h1><p>You\'re the owner of this desk. Now sign in with the Google account you registered.</p><button type="button" class="btn gate-g" data-g="out">Go to sign in</button>'),
  trouble: () => show(`<h1>Something went wrong</h1><p>Your access couldn't be checked. Check your connection and try again.</p><button type="button" class="btn gate-g" data-g="retry">Try again</button>${other}`)
};
const stop = () => { off.forEach(f => f()); off = []; };
const denied = e => e && e.code === 'permission-denied';

function enter(owner) {
  if (inside) return; inside = true;
  const name = me.displayName || me.email;
  open({db, owner, name, email: me.email});
  document.body.classList.remove('gated'); $('#gate').remove();
  const wake = () => { clearTimeout(idle); if (store('desk.keep')) return; idle = setTimeout(() => leave('You were signed out after 30 minutes without activity.'), IDLE); };
  ['pointerdown','keydown','scroll'].forEach(k => addEventListener(k, wake, {passive:true, capture:true})); wake();
}
/* Leaving always reloads, so nothing already on screen stays in the page */
async function leave(m) { stop(); if (m) history.replaceState(null, '', location.pathname); try { m ? sessionStorage.setItem('desk.msg', m) : sessionStorage.removeItem('desk.msg'); } catch {} try { await auth.signOut(); } catch {} location.reload(); }

async function check() {
  S.checking(); stop();
  /* Watch this person's own entry, so approval lets them in and removal shuts them out at once */
  let waited = false;
  off.push(db.doc('members/' + me.uid).onSnapshot(d => {
    if (d.exists) return waited ? leave('You\'ve been approved. Sign in to open the desk.') : enter(d.data().owner === true);
    if (inside) return leave('Your access to the desk has been removed.');
    off.push(db.doc('requests/' + me.uid).onSnapshot(r => { if (inside) return; const x = r.exists && r.data(); if (!x) S.form(); else if (x.status === 'refused') S.refused(); else { waited = true; S.waiting(); } }, () => { if (!inside) S.trouble(); }));
  }, () => inside ? leave('Your access to the desk has been removed.') : S.trouble()));
}
const send = o => fetch(NOTICE, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify({_template:'table', ...o})}).catch(() => {});
const listen = () => db.collection('requests').get({source:'server'}).then(q => q.docs.map(d => ({id:d.id, ...d.data()})).filter(x => x.status === 'waiting'));
async function ask(f) {
  const v = k => f.elements[k].value.trim(), e = $('#askerr'), b = f.querySelector('button');
  if (!v('name') || !v('phone') || !v('role')) { e.textContent = 'Fill in your name, phone and how you work with Chariot.'; return; }
  b.disabled = true; e.textContent = '';
  const r = {name:v('name').slice(0,100), phone:v('phone').slice(0,30), role:v('role').slice(0,120), reason:v('reason').slice(0,500)};
  try { await db.doc('requests/' + me.uid).set({...r, email:me.email, status:'waiting', at:firebase.firestore.FieldValue.serverTimestamp()}); }
  catch { b.disabled = false; e.textContent = 'Your request didn\'t send. Check your connection and try again.'; return; }
  /* The first request goes to the office mailbox as a one-time link, which is the only thing that can approve an owner.
     After that, the owner approves people from inside the desk and the mailbox link has no power. */
  let first = false; try { first = !(await db.doc('settings/owner').get({source:'server'})).exists; } catch {}
  if (first) { try { await auth.sendSignInLinkToEmail(OFFICE, {url:HERE + '?approve=1', handleCodeInApp:true}); } catch { show(`<h1>The approval email didn't send</h1><p>Your request is saved. Wait a minute, then try again.</p><button type="button" class="btn gate-g" data-g="resend">Send the email again</button>`); } return; }
  send({_subject:'Practice desk access request', ...r, email:me.email, 'to approve or refuse':'Open ' + HERE + '#access and sign in. Nobody gets in until you approve them there.'});
}
document.addEventListener('click', async e => {
  if (e.target.closest('#signout')) return leave();
  const t = e.target.closest('[data-g]'); if (!t) return; const a = t.dataset.g;
  if (a === 'in') { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'}); t.disabled = true;
    const keep = !!($('#keep') && $('#keep').checked); store('desk.keep', keep ? '1' : null);
    try { await auth.setPersistence(firebase.auth.Auth.Persistence[keep ? 'LOCAL' : 'SESSION']); await auth.signInWithPopup(p); } catch (x) { S.start({'auth/popup-blocked':'Your browser blocked the Google window. Allow pop-ups for this site, then try again.','auth/popup-closed-by-user':'','auth/cancelled-popup-request':''}[x.code] ?? 'Google sign-in didn\'t finish. Please try again.'); } }
  else if (a === 'out') leave();
  else if (a === 'retry') check();
  else if (a === 'resend') { t.disabled = true; try { await auth.sendSignInLinkToEmail(OFFICE, {url:HERE + '?approve=1', handleCodeInApp:true}); S.waiting(); } catch { t.disabled = false; } }
  else if (a === 'own') { t.disabled = true; const x = (await listen()).find(y => y.id === t.dataset.id), b = db.batch();
    b.set(db.doc('settings/owner'), {uid:x.id}); b.set(db.doc('members/' + x.id), {name:x.name, email:x.email, owner:true, at:Date.now()}); b.update(db.doc('requests/' + x.id), {status:'approved'});
    try { await b.commit(); await auth.signOut(); S.approved(); } catch { t.disabled = false; $('#askerr').textContent = 'That didn\'t save. Try again.'; } }
  else { e.preventDefault(); history.replaceState(null, '', a === 'reg' ? '#register' : location.pathname); S.start(); }
});
document.addEventListener('submit', e => { if (e.target.id === 'ask') { e.preventDefault(); ask(e.target); } });

/* What the desk itself uses */
window.DESK = {
  watch: (f, bad) => { off.push(db.collection('requests').onSnapshot(s => f(s.docs.map(d => ({id:d.id, ...d.data(), at:d.data().at ? d.data().at.toMillis() : Date.now()}))), bad)); off.push(db.collection('members').onSnapshot(s => f(null, s.docs.map(d => ({id:d.id, ...d.data()}))), bad)); },
  approve: r => { const b = db.batch(); b.set(db.doc('members/' + r.id), {name:r.name, email:r.email, at:Date.now()}); b.update(db.doc('requests/' + r.id), {status:'approved'}); return b.commit().then(() => send({_subject:'Your practice desk access is approved', _cc:r.email, name:r.name, message:'You can now sign in at https://chariotfinancialservices.com/desk/ with the Google account ' + r.email + '.'})); },
  refuse: r => db.doc('requests/' + r.id).update({status:'refused'}),
  remove: id => { const b = db.batch(); b.delete(db.doc('members/' + id)); b.delete(db.doc('requests/' + id)); return b.commit(); },
  async restore(o) { for (const c of COLS) for (const id of Object.keys(o[c] || {})) await db.doc(c + '/' + id).set(o[c][id]); }
};
window.claude = {use: n => allowed.then(a => ({
  db: a.db,
  user: {me: async () => ({id:me.uid, name:a.name, isOwner:a.owner, canEdit:true}), profiles: async ids => { const o = {}; for (const i of ids) try { const d = await a.db.doc('members/' + i).get(); if (d.exists) o[i] = {name:d.data().name}; } catch {} return o; }},
  downloads: {save: async f => { const u = URL.createObjectURL(new Blob([f.data])), l = document.createElement('a'); l.href = u; l.download = f.filename; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1e3); }}
})[n] || null)};

if (!window.DESK_CONFIG) return S.setup();
firebase.initializeApp(window.DESK_CONFIG); auth = firebase.auth(); db = firebase.firestore();
let note = ''; try { note = sessionStorage.getItem('desk.msg') || ''; sessionStorage.removeItem('desk.msg'); } catch {}
const linkIn = auth.isSignInWithEmailLink(location.href);
if (linkIn) (async () => {
  S.link();
  try { await auth.setPersistence(firebase.auth.Auth.Persistence.NONE); await auth.signInWithEmailLink(OFFICE, location.href); history.replaceState(null, '', location.pathname); S.approver(await listen()); }
  catch (e) { history.replaceState(null, '', location.pathname); show(denied(e) ? '<h1>This link has done its job</h1><p>The desk already has an owner. Sign in to approve anyone else.</p><button type="button" class="btn gate-g" data-g="out">Go to sign in</button>' : '<h1>This link no longer works</h1><p>Links work once and run out. Register again to get a new one.</p><button type="button" class="btn gate-g" data-g="out">Go to sign in</button>'); }
})();
else auth.onAuthStateChanged(u => { if (inside) { if (!u) location.reload(); return; } me = u; if (u) check(); else S.start(esc(note)); });
})();

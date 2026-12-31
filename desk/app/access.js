/* Who gets in. Sign-in is by Google. The project's access rules decide what each account may read;
   this file only shows the right screen. No client record is requested until an account is allowed. */
(() => {
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS = ['people','returns','cos','utrs','calls','prefs'], IDLE = 30 * 60e3, NOTICE = 'https://formsubmit.co/ajax/info@chariotfinancialservices.com';
let open, auth, db, me = null, off = [], idle, inside = false;
const allowed = new Promise(r => { open = r; });
const show = h => { $('#gatein').innerHTML = h; const f = $('#gatein h1'); if (f) { f.tabIndex = -1; f.focus({preventScroll:true}); } };
const button = t => `<button type="button" class="btn gate-g" data-g="in">${t}</button>`;
const other = '<button type="button" class="link" data-g="out">Use a different Google account</button>';
const wantsIn = () => location.hash === '#register';

const S = {
  setup: () => show('<h1>Practice desk</h1><p>The desk isn\'t switched on yet.</p>'),
  start: m => show(wantsIn()
    ? `<h1>Register for access</h1><p>Start with your Google account. You'll then tell Sanjoy who you are, and he decides whether to let you in.</p>${m ? `<p class="err" role="alert">${m}</p>` : ''}${button('Register with Google')}<p class="small">Clients don't need to register. Please call 07497 528077.</p><p class="small"><a href="#" data-g="signin">I already have access</a></p>`
    : `<h1>Practice desk</h1><p>Sign in with the Google account that has access.</p>${m ? `<p class="err" role="alert">${m}</p>` : ''}${button('Sign in with Google')}<p class="small"><a href="#register" data-g="reg">Register for access</a></p>`),
  checking: () => show('<h1>Practice desk</h1><p>Checking your access</p>'),
  form: () => show(`<h1>Ask for access</h1><p><b>${esc(me.email)}</b> doesn't have access yet. Send Sanjoy a request.</p><form id="ask">
    <label>Your name<input type="text" name="name" maxlength="100" required value="${esc(me.displayName || '')}"></label>
    <label>Phone<input type="tel" name="phone" maxlength="30" required></label>
    <label>How do you work with Chariot?<input type="text" name="role" maxlength="120" required placeholder="For example, bookkeeper"></label>
    <label>Why do you need access? (optional)<textarea name="reason" maxlength="500" rows="3"></textarea></label>
    <p class="err" id="askerr" role="alert"></p><button type="submit" class="btn gate-g">Send request</button></form>
    <p class="small">Clients don't need to register. Please call 07497 528077. We use these details only to decide on your request. See our <a href="/privacy-policy/">Privacy Policy</a>.</p>${other}`),
  waiting: () => show(`<h1>Your request has been sent</h1><p>Sanjoy will check it. If he approves, this page opens the desk. You can also close it and sign in later as <b>${esc(me.email)}</b>.</p>${other}`),
  refused: () => show(`<h1>This desk is private</h1><p>Your request wasn't approved. If you think that's a mistake, please call 07497 528077.</p>${other}`),
  trouble: () => show(`<h1>Something went wrong</h1><p>Your access couldn't be checked. Check your connection and try again.</p><button type="button" class="btn gate-g" data-g="retry">Try again</button>${other}`)
};
const stop = () => { off.forEach(f => f()); off = []; };
const denied = e => e && e.code === 'permission-denied';

function enter(owner) {
  if (inside) return; inside = true;
  const name = me.displayName || me.email;
  open({db, owner, name, email: me.email});
  document.body.classList.remove('gated'); $('#gate').remove();
  const wake = () => { clearTimeout(idle); idle = setTimeout(() => leave('You were signed out after 30 minutes without activity.'), IDLE); };
  ['pointerdown','keydown','scroll'].forEach(k => addEventListener(k, wake, {passive:true, capture:true})); wake();
}
/* Leaving always reloads, so nothing already on screen stays in the page */
async function leave(m) { stop(); try { m ? sessionStorage.setItem('desk.msg', m) : sessionStorage.removeItem('desk.msg'); } catch {} try { await auth.signOut(); } catch {} location.reload(); }

async function check() {
  S.checking(); stop();
  let owner = false;
  try { await db.collection('requests').limit(1).get({source:'server'}); owner = true; } catch (e) { if (!denied(e)) return S.trouble(); }
  if (owner) return enter(true);
  /* Watch this person's own entry, so approval opens the desk and removal closes it at once */
  off.push(db.doc('members/' + me.uid).onSnapshot(d => {
    if (d.exists) return enter(false);
    if (inside) return leave('Your access to the desk has been removed.');
    off.push(db.doc('requests/' + me.uid).onSnapshot(r => { if (inside) return; const x = r.exists && r.data(); if (!x) S.form(); else if (x.status === 'refused') S.refused(); else S.waiting(); }, () => { if (!inside) S.trouble(); }));
  }, () => inside ? leave('Your access to the desk has been removed.') : S.trouble()));
}
async function ask(f) {
  const v = k => f.elements[k].value.trim(), e = $('#askerr'), b = f.querySelector('button');
  if (!v('name') || !v('phone') || !v('role')) { e.textContent = 'Fill in your name, phone and how you work with Chariot.'; return; }
  b.disabled = true; e.textContent = '';
  const r = {name:v('name').slice(0,100), phone:v('phone').slice(0,30), role:v('role').slice(0,120), reason:v('reason').slice(0,500)};
  try { await db.doc('requests/' + me.uid).set({...r, email:me.email, status:'waiting', at:firebase.firestore.FieldValue.serverTimestamp()}); }
  catch { b.disabled = false; e.textContent = 'Your request didn\'t send. Check your connection and try again.'; return; }
  /* The request is already safe in the desk. This only tells Sanjoy to look. */
  fetch(NOTICE, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify({_subject:'Practice desk access request', _template:'table', ...r, email:me.email, 'to approve or refuse':'Open https://chariotfinancialservices.com/desk/open.html#access and sign in. Nobody gets in until you approve them there.'})}).catch(() => {});
}
document.addEventListener('click', async e => {
  if (e.target.closest('#signout')) return leave();
  const t = e.target.closest('[data-g]'); if (!t) return; const a = t.dataset.g;
  if (a === 'in') { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'}); t.disabled = true;
    try { await auth.signInWithPopup(p); } catch (x) { S.start({'auth/popup-blocked':'Your browser blocked the Google window. Allow pop-ups for this site, then try again.','auth/popup-closed-by-user':'','auth/cancelled-popup-request':''}[x.code] ?? 'Google sign-in didn\'t finish. Please try again.'); } }
  else if (a === 'out') leave();
  else if (a === 'retry') check();
  else { e.preventDefault(); history.replaceState(null, '', a === 'reg' ? '#register' : location.pathname); S.start(); }
});
document.addEventListener('submit', e => { if (e.target.id === 'ask') { e.preventDefault(); ask(e.target); } });

/* What the desk itself uses */
window.DESK = {
  watch: (f, bad) => { off.push(db.collection('requests').onSnapshot(s => f(s.docs.map(d => ({id:d.id, ...d.data(), at:d.data().at ? d.data().at.toMillis() : Date.now()}))), bad)); off.push(db.collection('members').onSnapshot(s => f(null, s.docs.map(d => ({id:d.id, ...d.data()}))), bad)); },
  approve: r => { const b = db.batch(); b.set(db.doc('members/' + r.id), {name:r.name, email:r.email, at:Date.now()}); b.update(db.doc('requests/' + r.id), {status:'approved'}); return b.commit(); },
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
/* Signed in for this tab only: closing it signs you out */
auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(() => {}).then(() => auth.onAuthStateChanged(u => { if (inside) { if (!u) location.reload(); return; } me = u; if (u) check(); else S.start(esc(note)); }));
})();

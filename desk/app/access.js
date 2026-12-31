/* Who gets in. Anyone can register with any email address, but nobody can sign in to the desk until they are approved.
   The project's access rules decide what each account may read; this file only shows the right screen.
   No client record is requested until an account is allowed. */
(() => {
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLS = ['people','returns','cos','utrs','calls','prefs'], IDLE = 30 * 60e3, OFFICE = 'info@chariotfinancialservices.com', NOTICE = 'https://formsubmit.co/ajax/' + OFFICE, HERE = 'https://chariotfinancialservices.com/desk/open.html', LONG = 12;
let open, auth, db, me = null, off = [], idle, poll, inside = false, busy = false;
const allowed = new Promise(r => { open = r; });
const box = (s, k, v) => { try { if (v === undefined) return s.getItem(k); v === null ? s.removeItem(k) : s.setItem(k, v); } catch {} return null; };
const store = (k, v) => box(localStorage, k, v), tab = (k, v) => box(sessionStorage, k, v);
const show = h => { clearInterval(poll); $('#gatein').innerHTML = h; const f = $('#gatein h1'); if (f) { f.tabIndex = -1; f.focus({preventScroll:true}); } };
const go = (g, t, c = 'btn gate-g') => `<button type="button" class="${c}" data-g="${g}">${t}</button>`, note = m => m ? `<p class="note" role="alert">${m}</p>` : '';
const pw = (n, l, a) => `<label>${l}<input type="password" name="${n}" autocomplete="${a}" required ${a === 'new-password' ? `minlength="${LONG}"` : ''}></label>`;
const other = go('out', 'Use a different account', 'link'), or = '<p class="or"><span>or</span></p>';
const about = (v = {}) => `<label>Your name<input type="text" name="name" autocomplete="name" maxlength="100" required value="${esc(v.name || '')}"></label>
  <label>Phone<input type="tel" name="phone" autocomplete="tel" maxlength="30" required value="${esc(v.phone || '')}"></label>
  <label>How do you work with Chariot?<input type="text" name="role" maxlength="120" required placeholder="For example, bookkeeper" value="${esc(v.role || '')}"></label>
  <label>Why do you need access? (optional)<textarea name="reason" maxlength="500" rows="2">${esc(v.reason || '')}</textarea></label>`;
const small = '<p class="small">Clients don\'t need to register. Please call 07497 528077. We use these details only to decide on your request. See our <a href="/privacy-policy/">Privacy Policy</a>.</p>';
const S = {
  setup:() => show('<h1>Practice desk</h1><p>The desk isn\'t switched on yet.</p>'),
  start:m => location.hash === '#register' ? S.register(m) : S.signin(m),
  signin:m => show(`<h1>Sign in</h1>${note(m)}<form id="signin"><label>Email<input type="email" name="email" autocomplete="username" required value="${esc(store('desk.email') || '')}"></label>${pw('pass', 'Password', 'current-password')}
    <label class="keep"><input type="checkbox" id="keep" ${store('desk.keep') ? 'checked' : ''}><span>Remember me on this computer</span></label><p class="small keepnote">Only tick this on your own computer.</p>
    <p class="err" id="err" role="alert"></p><button type="submit" class="btn gate-g">Sign in</button></form>${go('forgot', 'Forgotten your password?', 'link')}${or}${go('google', 'Sign in with Google', 'btn ghost gate-g')}
    <p class="join">Not registered yet? <a href="#register" data-g="reg">Register for access</a></p>`),
  register:m => show(`<h1>Register for access</h1><p>Use any email address. You can sign in once your request is approved.</p>${note(m)}<form id="register">
    <label>Email<input type="email" name="email" autocomplete="email" maxlength="200" required></label>${pw('pass', `Choose a password (at least ${LONG} characters)`, 'new-password')}${about()}
    <p class="err" id="err" role="alert"></p><button type="submit" class="btn gate-g">Register</button></form>${or}${go('google', 'Register with Google', 'btn ghost gate-g')}${small}
    <p class="join">Already approved? <a href="#" data-g="signin">Sign in</a></p>`),
  forgot:() => show(`<h1>Reset your password</h1><form id="forgot"><label>Email<input type="email" name="email" autocomplete="username" required value="${esc(store('desk.email') || '')}"></label><p class="err" id="err" role="alert"></p><button type="submit" class="btn gate-g">Email me a reset link</button></form>${go('signin', 'Back to sign in', 'link')}`),
  checking:() => show('<h1>Practice desk</h1><p>Checking your access</p>'),
  verify:m => { show(`<h1>Confirm your email address</h1><p>We've emailed a link to <b>${esc(me.email)}</b>. Click it, then come back to this page. If you can't see it, look in Junk.</p>${note(m)}<p class="err" id="err" role="alert"></p>${go('verified', 'I\'ve clicked the link')}${go('verify', 'Send it again', 'link')}<br>${other}`); poll = setInterval(() => confirmed(true), 5000); },
  form:() => show(`<h1>Register for access</h1><p><b>${esc(me.email)}</b> isn't registered yet. Fill this in, and you can sign in once it's approved.</p><form id="ask">${about({name:me.displayName})}<p class="err" id="err" role="alert"></p><button type="submit" class="btn gate-g">Send request</button></form>${small}${other}`),
  waiting:() => show(`<h1>Your request has been sent</h1><p>It has gone to ${OFFICE} for approval. Once it's approved, sign in as <b>${esc(me.email)}</b>.</p>${other}`),
  refused:() => show(`<h1>This desk is private</h1><p>Your request wasn't approved. If you think that's a mistake, please call 07497 528077.</p>${other}`),
  link:() => show('<h1>Approve the first request</h1><p>Checking the link from your email</p>'),
  approver:l => show(`<h1>Approve the owner</h1><p>The first person you approve becomes the owner of the desk. Only approve yourself.</p>${l.map(x => `<div class="askbox"><b>${esc(x.name)}</b><span>${esc(x.email)}</span><span>${esc(x.phone)}, ${esc(x.role)}</span><button type="button" class="btn gate-g" data-g="own" data-id="${esc(x.id)}">This is me. Approve</button></div>`).join('') || '<p><b>There are no requests waiting.</b> Register first, then open the link in the new email.</p>'}<p class="err" id="err" role="alert"></p>`),
  approved:() => show(`<h1>Approved</h1><p>You're the owner of this desk. Now sign in with the details you registered.</p>${go('out', 'Go to sign in')}`),
  noemail:() => show(`<h1>The approval email didn't send</h1><p>Your request is saved. Wait a minute, then try again.</p>${go('resend', 'Send the email again')}`),
  trouble:() => show(`<h1>Something went wrong</h1><p>Your access couldn't be checked. Check your connection and try again.</p>${go('retry', 'Try again')}${other}`)
};
const WHY = {'auth/invalid-credential':'That email or password isn\'t right.','auth/wrong-password':'That email or password isn\'t right.','auth/user-not-found':'That email or password isn\'t right.','auth/invalid-email':'Check the email address.','auth/email-already-in-use':'That email is already registered. Sign in instead, or reset your password.','auth/weak-password':`Choose a longer password, at least ${LONG} characters.`,'auth/password-does-not-meet-requirements':`Choose a stronger password, at least ${LONG} characters.`,'auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.','auth/network-request-failed':'Check your connection and try again.','auth/popup-blocked':'Your browser blocked the Google window. Allow pop-ups for this site, then try again.','auth/popup-closed-by-user':'','auth/cancelled-popup-request':''};
const why = e => WHY[e && e.code] ?? 'That didn\'t work. Please try again.', denied = e => e && e.code === 'permission-denied';
const stop = () => { off.forEach(f => f()); off = []; clearInterval(poll); };

function enter(name, owner) {
  if (inside) return; inside = true; clearInterval(poll); store('desk.email', store('desk.keep') ? me.email : null);
  open({db, owner, name}); document.body.classList.remove('gated'); $('#gate').remove();
  const wake = () => { clearTimeout(idle); if (store('desk.keep')) return; idle = setTimeout(() => leave('You were signed out after 30 minutes without activity.'), IDLE); };
  ['pointerdown','keydown','scroll'].forEach(k => addEventListener(k, wake, {passive:true, capture:true})); wake();
}
/* Leaving always reloads, so nothing already on screen stays in the page */
async function leave(m) { busy = true; stop(); if (m || location.hash === '#register') history.replaceState(null, '', location.pathname); tab('desk.msg', m || null); tab('desk.reg', null); try { await window.OUTLOOK.forget(); } catch {} try { await auth.signOut(); } catch {} location.reload(); }

async function check() {
  stop(); if (!me.emailVerified) return S.verify();
  S.checking(); let waited = false;
  /* Watch this person's own entry, so approval lets them in and removal shuts them out at once */
  off.push(db.doc('members/' + me.uid).onSnapshot(d => {
    if (d.exists) return waited ? leave('You\'ve been approved. Sign in to open the desk.') : enter(d.data().name || me.email, d.data().owner === true);
    if (inside) return leave('Your access to the desk has been removed.');
    off.push(db.doc('requests/' + me.uid).onSnapshot(r => { if (inside || busy) return; const x = r.exists && r.data();
      if (!x) { let v = null; try { v = JSON.parse(tab('desk.reg')); } catch {} tab('desk.reg', null); v && v.name ? ask(v).catch(() => S.form()) : S.form(); }
      else if (x.status === 'refused') S.refused(); else { waited = true; S.waiting(); } }, () => { if (!inside) S.trouble(); }));
  }, () => inside ? leave('Your access to the desk has been removed.') : S.trouble()));
}
async function confirmed(quiet) {
  try { await me.reload(); me = auth.currentUser || me; if (me.emailVerified) { clearInterval(poll); await me.getIdToken(true); return check(); } } catch {}
  if (!quiet && $('#err')) $('#err').textContent = 'It isn\'t confirmed yet. Click the link in the email first.';
}
const read = f => { const v = k => f.elements[k].value.trim(); return {name:v('name').slice(0,100), phone:v('phone').slice(0,30), role:v('role').slice(0,120), reason:v('reason').slice(0,500)}; };
const send = o => fetch(NOTICE, {method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'}, body:JSON.stringify({_template:'table', ...o})}).catch(() => {});
const listen = () => db.collection('requests').get({source:'server'}).then(q => q.docs.map(d => ({id:d.id, ...d.data()})).filter(x => x.status === 'waiting'));
const mailLink = () => auth.sendSignInLinkToEmail(OFFICE, {url:HERE + '?approve=1', handleCodeInApp:true});
async function ask(r) {
  await db.doc('requests/' + me.uid).set({name:r.name, phone:r.phone, role:r.role, reason:r.reason || '', email:me.email, status:'waiting', at:firebase.firestore.FieldValue.serverTimestamp()});
  /* The first request goes to the office mailbox as a one-time link, which is the only thing that can approve an owner.
     After that, the owner approves people from inside the desk and the mailbox link has no power. */
  let first = false; try { first = !(await db.doc('settings/owner').get({source:'server'})).exists; } catch {}
  if (first) { try { await mailLink(); } catch { S.noemail(); } return; }
  send({_subject:'Practice desk access request', name:r.name, phone:r.phone, role:r.role, reason:r.reason || '', email:me.email, 'to approve or refuse':'Open ' + HERE + '#access and sign in. Nobody gets in until you approve them there.'});
}
const remember = async () => { const keep = !!($('#keep') && $('#keep').checked); store('desk.keep', keep ? '1' : null); await auth.setPersistence(firebase.auth.Auth.Persistence[keep ? 'LOCAL' : 'SESSION']); };

document.addEventListener('submit', async e => {
  const f = e.target, F = {signin:1, register:1, forgot:1, ask:1}; if (!F[f.id]) return; e.preventDefault();
  const v = k => f.elements[k].value.trim(), b = f.querySelector('[type=submit]'), er = $('#err'); b.disabled = true; er.textContent = '';
  try {
    if (f.id === 'signin') { await remember(); await auth.signInWithEmailAndPassword(v('email'), f.elements.pass.value); }
    else if (f.id === 'forgot') { try { await auth.sendPasswordResetEmail(v('email')); } catch (x) { if (x.code !== 'auth/user-not-found') throw x; } S.signin('If that email is registered, a reset link is on its way. Look in Junk too.'); }
    else if (f.id === 'ask') await ask(read(f));
    else { if (f.elements.pass.value.length < LONG) throw {code:'auth/weak-password'}; const r = read(f); await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); tab('desk.reg', JSON.stringify(r)); busy = true;
      const c = await auth.createUserWithEmailAndPassword(v('email'), f.elements.pass.value); me = c.user; try { await me.updateProfile({displayName:r.name}); } catch {} await me.sendEmailVerification({url:HERE}); busy = false; S.verify(); }
  } catch (x) { busy = false; if (f.id === 'register' && !(me && !me.emailVerified && x.code !== 'auth/email-already-in-use')) tab('desk.reg', null); if (me && f.id === 'register') return S.verify('The email didn\'t send. Press Send it again.'); b.disabled = false; er.textContent = f.id === 'ask' ? 'Your request didn\'t send. Check your connection and try again.' : why(x); }
});
document.addEventListener('click', async e => {
  if (e.target.closest('#signout')) return leave();
  const t = e.target.closest('[data-g]'); if (!t) return; const a = t.dataset.g;
  if (a === 'google') { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt:'select_account'}); t.disabled = true; try { await remember(); await auth.signInWithPopup(p); } catch (x) { t.disabled = false; if ($('#err')) $('#err').textContent = why(x); } }
  else if (a === 'out') leave();
  else if (a === 'retry') check();
  else if (a === 'verified') confirmed();
  else if (a === 'verify') { t.disabled = true; try { await me.sendEmailVerification({url:HERE}); S.verify('Sent. It can take a few minutes.'); } catch (x) { t.disabled = false; $('#err').textContent = why(x); } }
  else if (a === 'resend') { t.disabled = true; try { await mailLink(); S.waiting(); } catch { t.disabled = false; } }
  else if (a === 'forgot') S.forgot();
  else if (a === 'own') { t.disabled = true; const x = (await listen()).find(y => y.id === t.dataset.id), b = db.batch();
    b.set(db.doc('settings/owner'), {uid:x.id}); b.set(db.doc('members/' + x.id), {name:x.name, email:x.email, owner:true, at:Date.now()}); b.update(db.doc('requests/' + x.id), {status:'approved'});
    try { await b.commit(); await auth.signOut(); S.approved(); } catch { t.disabled = false; $('#err').textContent = 'That didn\'t save. Try again.'; } }
  else { e.preventDefault(); history.replaceState(null, '', a === 'reg' ? '#register' : location.pathname); S.start(); }
});

/* What the desk itself uses */
window.DESK = {
  watch:(f, bad) => { off.push(db.collection('requests').onSnapshot(s => f(s.docs.map(d => ({id:d.id, ...d.data(), at:d.data().at ? d.data().at.toMillis() : Date.now()}))), bad)); off.push(db.collection('members').onSnapshot(s => f(null, s.docs.map(d => ({id:d.id, ...d.data()}))), bad)); },
  approve:r => { const b = db.batch(); b.set(db.doc('members/' + r.id), {name:r.name, email:r.email, at:Date.now()}); b.update(db.doc('requests/' + r.id), {status:'approved'}); return b.commit().then(() => send({_subject:'Your practice desk access is approved', _cc:r.email, name:r.name, message:'You can now sign in at https://chariotfinancialservices.com/desk/ as ' + r.email + '.'})); },
  refuse:r => db.doc('requests/' + r.id).update({status:'refused'}),
  remove:id => { const b = db.batch(); b.delete(db.doc('members/' + id)); b.delete(db.doc('requests/' + id)); return b.commit(); },
  async restore(o) { for (const c of COLS) for (const id of Object.keys(o[c] || {})) await db.doc(c + '/' + id).set(o[c][id]); }
};
window.claude = {use:n => allowed.then(a => n === 'mcp' ? window.OUTLOOK.resume() : ({
  db:a.db,
  user:{me:async () => ({id:me.uid, name:a.name, isOwner:a.owner, canEdit:true}), profiles:async ids => { const o = {}; for (const i of ids) try { const d = await a.db.doc('members/' + i).get(); if (d.exists) o[i] = {name:d.data().name}; } catch {} return o; }},
  downloads:{save:async f => { const u = URL.createObjectURL(new Blob([f.data])), l = document.createElement('a'); l.href = u; l.download = f.filename; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1e3); }}
})[n] || null)};

if (!window.DESK_CONFIG) return S.setup();
firebase.initializeApp(window.DESK_CONFIG.google); auth = firebase.auth(); db = firebase.firestore();
const msg = tab('desk.msg') || ''; tab('desk.msg', null);
if (auth.isSignInWithEmailLink(location.href)) (async () => {
  S.link(); const back = go('out', 'Go to sign in');
  try { await auth.setPersistence(firebase.auth.Auth.Persistence.NONE); await auth.signInWithEmailLink(OFFICE, location.href); history.replaceState(null, '', location.pathname); S.approver(await listen()); }
  catch (e) { history.replaceState(null, '', location.pathname); show(denied(e) ? '<h1>This link has done its job</h1><p>The desk already has an owner. Sign in to approve anyone else.</p>' + back : '<h1>This link no longer works</h1><p>Links work once and run out. Register again to get a new one.</p>' + back); }
})();
else auth.onAuthStateChanged(u => { if (busy) return; if (inside) { if (!u) location.reload(); return; } me = u; if (u) check(); else S.start(esc(msg)); });
})();

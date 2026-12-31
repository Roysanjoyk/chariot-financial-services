/* Where the links in sign-in emails lead: choosing a new password, or confirming an email address. For clients and staff. */
(() => {
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), LONG = 12, SITE = 'https://chariotfinancialservices.com';
const q = new URLSearchParams(location.search), mode = q.get('mode'), code = q.get('oobCode') || '', back = q.get('continueUrl') || '';
/* A one-time sign-in link belongs to the practice desk */
if (mode === 'signIn') return location.replace('../desk/open.html' + location.search);
history.replaceState(null, '', location.pathname); /* the one-time code isn't left in the address bar or history */
const staff = back.startsWith(SITE + '/desk/'), client = back.startsWith(SITE + '/client/');
const signin = c => [!staff && ['../client/open.html', client ? 'Sign in' : 'Sign in as a client'], !client && ['../desk/open.html', staff ? 'Sign in to the practice desk' : 'Sign in as staff']].filter(Boolean).map(([u, t], n) => `<a class="btn wide ${n || c ? 'ghost' : ''}" href="${u}" style="margin-top:10px">${t}</a>`).join('');
const help = '<p class="small" style="margin-top:18px">Need help? Call <a href="tel:+447497528077">07497 528077</a>.</p>';
const show = h => { $('#page').innerHTML = `<div class="gate"><div class="gatebox">${h}</div></div>`; const x = $('#page h1'); x.tabIndex = -1; x.focus({preventScroll:true}); };
const old = () => show(`<h1>This link has run out</h1><p>Links work once and don't last long. Go to the sign-in page and press <b>Forgotten your password?</b> to get a new one.</p>${signin()}${help}`);
const fail = e => /action-code|user-disabled|user-not-found/.test(e && e.code || '') ? old() : show(`<h1>Something went wrong</h1><p>Check your connection, then open the link in your email again.</p>${help}`);
if (!code || !window.DESK_CONFIG) return show(`<h1>This link isn't complete</h1><p>Open it straight from the email, or copy the whole link into your browser.</p>${signin(1)}${help}`);
const auth = firebase.initializeApp(window.DESK_CONFIG.google, 'account').auth();
if (mode === 'resetPassword') auth.verifyPasswordResetCode(code).then(email => {
  show(`<h1>Choose a new password</h1><p>For <b>${esc(email)}</b></p><form id="new"><input type="text" name="email" autocomplete="username" value="${esc(email)}" readonly hidden><label>New password<input type="password" name="pass" autocomplete="new-password" minlength="${LONG}" required aria-describedby="ph"></label><p class="small" id="ph">At least ${LONG} characters. Three or four random words work well.</p><p class="err" id="err" role="alert"></p><button type="submit" class="btn wide">Save my new password</button></form>${help}`);
  $('#new').addEventListener('submit', async e => { e.preventDefault(); const p = e.target.elements.pass.value, b = e.target.querySelector('button'), x = $('#err'); if (p.length < LONG) { x.textContent = `Use at least ${LONG} characters.`; return; } b.disabled = true; x.textContent = '';
    try { await auth.confirmPasswordReset(code, p); show(`<h1>Your password has been changed</h1><p>Sign in with your new password.</p>${signin()}`); }
    catch (z) { if (/action-code/.test(z.code || '')) return old(); b.disabled = false; x.textContent = /password/.test(z.code || '') ? 'Choose a stronger password.' : 'That didn\'t save. Check your connection and try again.'; } });
}, fail);
else if (['verifyEmail', 'verifyAndChangeEmail', 'recoverEmail'].includes(mode)) auth.applyActionCode(code).then(() => show(mode === 'recoverEmail' ? `<h1>Your email address has been changed back</h1><p>If you didn't ask for the change, choose a new password now: go to the sign-in page and press <b>Forgotten your password?</b></p>${signin()}${help}` : `<h1>Your email address is confirmed</h1><p>Go back to the page you were on, or sign in here.</p>${signin()}`), fail);
else old();
})();

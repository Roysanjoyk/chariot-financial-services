/* Outlook, straight from Microsoft to this browser. Each person connects their own mailbox. Nothing is stored in the desk. */
window.OUTLOOK = (() => {
  const G = 'https://graph.microsoft.com/v1.0', SCOPES = ['User.Read', 'Mail.ReadWrite', 'Calendars.ReadWrite'];
  let app = null, who = null;
  const conf = () => window.DESK_CONFIG && window.DESK_CONFIG.outlook;
  const kept = () => { try { return localStorage.getItem('desk.keep'); } catch { return null; } };
  async function start() {
    if (app) return app;
    try { sessionStorage.removeItem('msal.interaction.status'); } catch {} /* left behind if the page was closed half way through signing in */
    app = new msal.PublicClientApplication({auth:{clientId:conf().clientId, authority:'https://login.microsoftonline.com/' + conf().tenant, redirectUri:new URL('app/outlook.html', document.baseURI).href}, cache:{cacheLocation:kept() ? 'localStorage' : 'sessionStorage'}});
    await app.initialize(); who = app.getAllAccounts()[0] || null; return app;
  }
  const fail = c => Object.assign(new Error(c), {code:c});
  async function token() { try { return (await app.acquireTokenSilent({scopes:SCOPES, account:who})).accessToken; } catch { throw fail('needs_reauth'); } }
  async function call(path, o = {}) {
    let r; try { r = await fetch(G + path, {method:o.method || 'GET', headers:{Authorization:'Bearer ' + await token(), 'Content-Type':'application/json', Prefer:'outlook.timezone="GMT Standard Time"'}, body:o.body && JSON.stringify(o.body), signal:AbortSignal.timeout(3e4)}); } catch (e) { throw typeof e.code === 'string' ? e : fail('offline'); }
    if (r.status === 401) throw fail('needs_reauth'); if (r.status === 429) throw fail('rate_limited'); if (r.status === 403) throw fail('not_granted'); if (!r.ok) throw fail('failed');
    return r.status === 204 ? {} : r.json();
  }
  const F = '$select=id,subject,from,receivedDateTime,bodyPreview,hasAttachments,isRead,webLink', id = encodeURIComponent;
  const mail = m => ({uri:'mail:///messages/' + m.id, id:m.id, subject:m.subject || '', sender:(m.from && m.from.emailAddress || {}).address || '', senderName:(m.from && m.from.emailAddress || {}).name || '', receivedDateTime:m.receivedDateTime, summary:m.bodyPreview || '', hasAttachments:m.hasAttachments, isRead:m.isRead, webLink:m.webLink});
  const T = {
    async outlook_email_search(a) {
      if (a.sender) return (await call(`/me/messages?$top=${a.limit || 8}&${F}&$search=${id(`"from:${a.sender.replace(/["\\]/g, '')}"`)}`)).value.map(mail);
      const n = a.limit || 25, k = a.offset || 0, r = await call(`/me/mailFolders/inbox/messages?$top=${n}&$skip=${k}&$orderby=receivedDateTime%20desc&${F}`);
      return [...r.value.map(mail), ...(r['@odata.nextLink'] ? [{moreResults:true, nextOffset:k + n}] : [])];
    },
    /* Every email to or from one person, in any folder, newest first. "way" says who sent it. */
    async outlook_client_search(a) {
      const A = a.address.trim().toLowerCase(), me = (who.username || '').toLowerCase(), mine = f => f === me || f.startsWith('/o=') || f.endsWith('@chariotfinancialservices.com'); /* Outlook gives some of your own sent emails an internal "/O=" address */
      return (await call(`/me/messages?$top=25&${F},sentDateTime,isDraft&$search=${id(`"participants:${A.replace(/["\\]/g, '')}"`)}`)).value.filter(m => !m.isDraft).map(m => { const x = mail(m), f = x.sender.toLowerCase(); return {...x, t:m.sentDateTime || m.receivedDateTime, way:f === A ? 'in' : mine(f) ? 'out' : ''}; }).filter(x => x.way && x.t).sort((x, y) => y.t.localeCompare(x.t));
    },
    async outlook_files(a) { return (await call(`/me/messages/${id(a.id)}/attachments?$select=id,name,isInline`)).value.filter(x => !x.isInline && x.name).map(x => ({n:x.name})); },
    async read_resource(a) { return [await call(`/me/messages/${id(a.uri.replace('mail:///messages/', ''))}?$select=id,body`)]; },
    async outlook_calendar_search(a) { return (await call(`/me/calendarView?startDateTime=${id(a.afterDateTime)}T00:00:00&endDateTime=${id(a.beforeDateTime)}T23:59:59&$orderby=start/dateTime&$top=${a.limit || 15}&$select=id,subject,start,end,isAllDay,isCancelled,attendees`)).value; },
    async outlook_create_draft(a) { return [await call('/me/messages', {method:'POST', body:{subject:a.subject, body:{contentType:'HTML', content:a.body}, toRecipients:a.to.map(x => ({emailAddress:{address:x}}))}})]; },
    async outlook_create_reply_draft(a) { const d = await call(`/me/messages/${id(a.messageId)}/createReply`, {method:'POST', body:{}}), h = d.body && d.body.content || ''; const at = h.search(/<body[^>]*>/i), n = at < 0 ? 0 : h.indexOf('>', at) + 1;
      return [await call(`/me/messages/${id(d.id)}`, {method:'PATCH', body:{body:{contentType:'HTML', content:h.slice(0, n) + a.body + h.slice(n)}}})]; },
    async outlook_create_event(a) { return [await call('/me/events', {method:'POST', body:{subject:a.subject, start:a.start, end:a.end, body:{contentType:'text', content:a.body}, attendees:a.attendees.map(x => ({emailAddress:{address:x.email, name:x.name}, type:'required'})), isOnlineMeeting:true, onlineMeetingProvider:'teamsForBusiness'}})]; }
  };
  /* SharePoint. This needs one more permission, asked for separately the first time. The desk only ever uses the one library in config.js. */
  const FS = ['Files.ReadWrite.All'], drive = () => '/drives/' + window.DESK_CONFIG.files.drive;
  async function files(path, o = {}) {
    let t; try { t = (await app.acquireTokenSilent({scopes:FS, account:who})).accessToken; } catch { throw fail('files_off'); }
    let r; try { r = await fetch(path.startsWith('https://graph.microsoft.com/') ? path : G + drive() + path, {method:o.method || 'GET', headers:{Authorization:'Bearer ' + t, 'Content-Type':o.bytes ? 'application/octet-stream' : 'application/json'}, body:o.bytes || o.body && JSON.stringify(o.body), signal:AbortSignal.timeout(o.bytes ? 18e4 : 3e4)}); } catch { throw fail('offline'); }
    if (r.status === 401) throw fail('files_off'); if (r.status === 403) throw fail('not_granted'); if (r.status === 404) throw fail('missing'); if (r.status === 409) throw fail('exists'); if (r.status === 423) throw fail('locked'); if (r.status === 429 || r.status >= 500) throw fail('rate_limited'); if (!r.ok) throw fail('failed');
    return r.json();
  }
  const SEL = '$select=id,name,size,webUrl,folder,parentReference', item = x => ({id:x.id, name:x.name, size:x.size, url:x.webUrl, folder:!!x.folder, parent:(x.parentReference || {}).id});
  const SP = {
    async ready() { if (!who) return false; try { await app.acquireTokenSilent({scopes:FS, account:who}); return true; } catch { return false; } },
    async allow() { await start(); if (!who) throw fail('needs_reauth'); await app.acquireTokenPopup({scopes:FS, account:who}); },
    async list(folder) { let u = (folder ? `/items/${id(folder)}` : '/root') + `/children?$top=200&${SEL}`; const o = []; while (u && o.length < 3000) { const r = await files(u); o.push(...r.value.map(item)); u = r['@odata.nextLink']; } return o; },
    async get(x) { return item(await files(`/items/${id(x)}?${SEL}`)); },
    async make(folder, name) { return item(await files((folder ? `/items/${id(folder)}` : '/root') + '/children', {method:'POST', body:{name, folder:{}, '@microsoft.graph.conflictBehavior':'fail'}})); },
    async save(folder, name, bytes) { return item(await files(`/items/${id(folder)}:/${id(name)}:/content?@microsoft.graph.conflictBehavior=rename`, {method:'PUT', bytes})); },
    async move(x, folder) { return item(await files(`/items/${id(x)}`, {method:'PATCH', body:{parentReference:{id:folder}}})); }
  };
  const box = {callTool:async (_, t, a) => ({content:(await T[t](a)).map(x => ({type:'text', text:JSON.stringify(x)}))})};
  return {
    files:SP,
    ready:() => !!conf(),
    /* Quietly picks up an earlier connection */
    async resume() { if (!conf()) return null; await start(); return who ? box : null; },
    async connect() { await start(); const r = await app.loginPopup({scopes:SCOPES, prompt:'select_account'}); who = r.account; app.setActiveAccount(who); return box; },
    async forget() { if (!conf()) return; try { await start(); await app.clearCache(); } catch {} }
  };
})();

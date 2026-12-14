// Run with node tests/enquiry-events.cjs. No network, personal data or GA hits.
const source = require('node:fs').readFileSync(require('node:path').join(__dirname,'../analytics-events.js'),'utf8');
const install = new Function('document','window','location','localStorage','sessionStorage',source);
const events = [], session = new Map();
const storage = {setItem:(k,v)=>session.set(k,v),getItem:k=>session.get(k),removeItem:k=>session.delete(k)};
function page(path, analytics=true, age=0) {
  const handlers = {};
  install({readyState:'complete',addEventListener:(name,fn)=>handlers[name]=fn},
    {gtag:(...args)=>events.push(args)}, {origin:'https://example.org',pathname:path},
    {getItem:()=>JSON.stringify({version:1,analytics,savedAt:new Date(Date.now()-age).toISOString()})}, storage);
  return {
    click:href=>handlers.click({target:{closest:()=>({getAttribute:()=>href})}}),
    focus:()=>handlers.focusin({target:{closest:()=>true}}),
    submit:()=>handlers.submit({target:{matches:s=>s==='form.contact-form'}})
  };
}
function expect(...names) {
  const actual=events.splice(0);
  if(actual.map(e=>e[1]).join()!==names.join() || actual.some(e=>e[0]!=='event'||e[2].send_to!=='G-6GVKWZF6YZ'||/mailto:|tel:|private/.test(JSON.stringify(e)))) throw Error(JSON.stringify(actual));
}
const thanks='/contact/thank-you/';
for(const p of [page('/contact/',false),page('/contact/',true,184*86400000)]) {
  p.click('tel:123'); p.click('mailto:private@example.org'); p.focus(); p.submit(); page(thanks); expect();
}
const p=page('/contact/');
p.click('tel:123'); p.click('mailto:private@example.org'); p.focus(); p.focus();
expect('click_to_call','click_to_email','enquiry_start');
page(thanks); expect();
p.submit(); expect('enquiry_submit_attempt');
page(thanks); page(thanks); expect('generate_lead');
p.submit(); page(thanks,false); page(thanks); expect('enquiry_submit_attempt');
p.submit(); session.set('chariot_pending_enquiry',String(Date.now()-31*60000)); page(thanks); expect('enquiry_submit_attempt');

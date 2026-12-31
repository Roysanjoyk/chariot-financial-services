const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try {
  const origin='http://127.0.0.1:8765';
  for(let i=0;i<40;i++){try{if((await fetch(origin)).ok)break;}catch{} await new Promise(r=>setTimeout(r,250));}
  browser=await chromium.launch();
  fs.mkdirSync('browser-screenshots',{recursive:true});
  for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
   const page=await browser.newPage({viewport});
   await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   assert.equal((await page.goto(origin+'/')).status(),200);
   await page.locator('#cb-reject').click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('chariot_consent')).analytics),false);
   if(name==='mobile')await page.locator('[data-cf-menu-toggle]').click();
   const toolsLink=page.locator('.cf-nav__list > li:has(> a[href="/calculators/"]) + li > a[href="/free-tools/"]');
   assert.equal(await toolsLink.count(),1);
   assert.equal(await toolsLink.isVisible(),true);
   assert.equal(await toolsLink.innerText(),'Free Tools');
   assert.ok(await toolsLink.evaluate(a=>a.getBoundingClientRect().right<=innerWidth+1));
   assert.equal((await page.request.get(origin+'/free-tools/')).status(),200);
   await page.locator('button[aria-controls="sub-services"]').click();
   const link=page.locator('#sub-services a[href="/making-tax-digital/"]');
   await link.waitFor({state:'visible'});
   await page.screenshot({path:'browser-screenshots/'+name+'-menu.png'});
   await link.click();
   await page.waitForURL('**/making-tax-digital/');
   assert.match(await page.locator('h1').innerText(),/Making Tax Digital/i);
   assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://chariotfinancialservices.com/making-tax-digital/');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Horizontal overflow');
   await page.screenshot({path:'browser-screenshots/'+name+'-mtd.png',fullPage:true});
   await page.locator('main a[href="/contact/"]').first().click();
   await page.waitForURL('**/contact/');
   assert.equal(await page.locator('main form').count(),1);
   const next=await page.locator('main form input[name="_next"]').getAttribute('value');
   assert.equal(next,'https://chariotfinancialservices.com/contact/thank-you/');
   // Check the destination without sending any data.
   assert.equal((await page.goto(origin+new URL(next).pathname)).status(),200);
   assert.equal(await page.evaluate(()=>typeof window.gtag),'undefined');
   // Exercise the public Facebook journeys on the local copy. All external traffic stays blocked.
   const config = () => page.evaluate(() => (window.dataLayer || []).find(e => e[0] === 'config')?.[2]);
   const campaigns = [
    ['/self-assessment/', 'sa_2025_26', 'sa', 'tax', 'Self Assessment tax return', 'Request a Self Assessment quote'],
    ['/gp-locum-accountants/', 'gp_locums', 'gp', 'gp', 'GP locum accountancy', 'Request a GP locum quote']
   ];
   const checkQuote = async (service, option, title) => {
    const path = '/contact/?service=' + service + '#enquiry';
    await page.locator('main a[href="' + path + '"]').first().click();
    await page.waitForURL(origin + path);
    assert.equal(await page.inputValue('#cf-service'), option);
    assert.equal(await page.innerText('#cf-enquiry-title'), title);
    assert.ok(await page.isVisible('#cf-quote-note'));
    assert.match(await page.innerText('#cf-message-privacy'), /tax references/);
    assert.equal(await page.inputValue('#cf-message'), '');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Quote form overflow');
    await page.selectOption('#cf-service', 'Payroll');
    assert.equal(await page.innerText('#cf-enquiry-title'), 'Request a conversation');
    assert.ok(await page.isHidden('#cf-quote-note'));
   };
   await page.goto(origin + '/insights/self-assessment-records/');
   await checkQuote(...campaigns[0].slice(3));
   for(const [path, campaign, suffix, ...details] of campaigns) {
    const tagged = origin + path + '?utm_source=facebook&utm_medium=social&utm_campaign=' + campaign + '&utm_content=';
    await page.goto(tagged + 'profile_' + suffix);
    assert.equal(await config(), undefined, 'Analytics must remain off after rejection');
    await checkQuote(...details);
   }
   await page.evaluate(() => localStorage.removeItem('chariot_consent'));
   for(const [path, campaign, suffix] of campaigns) {
    const tagged = origin + path + '?utm_source=facebook&utm_medium=social&utm_campaign=' + campaign + '&utm_content=';
    for(const placement of ['profile_', 'featured_']) {
     const content = placement + suffix;
     await page.goto(tagged + content + '&fbclid=ignore_this_value');
     if(suffix === 'sa' && placement === 'profile_') await page.locator('#accept-cookies').click();
     const fields = await config();
     assert.equal(fields.page_location, origin + path);
     assert.equal(fields.campaign_source, 'facebook');
     assert.equal(fields.campaign_medium, 'social');
     assert.equal(fields.campaign_name, campaign);
     assert.equal(fields.campaign_content, content);
     assert.ok(!JSON.stringify(fields).includes('ignore_this_value'));
    }
    await page.goto(tagged + 'profile_' + suffix + '&utm_content=duplicate');
    assert.equal((await config()).campaign_content, undefined);
   }
   await page.goto(origin + '/contact/');
   await page.evaluate(() => window.ChariotCookies.withdrawConsent());
   await page.locator('#reject-cookies').click();
   console.log(name + ' Facebook consent, campaign tags, records guide and quote routes passed');
   await page.goto(origin+'/ixbrl-tagging/');
   assert.equal(await page.locator('#sub-services a[href="/ixbrl-tagging/"]').count(),1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await checkQuote('ixbrl','iXBRL conversion and tagging','Request an iXBRL quote');
   await page.goto(origin+'/pricing/#ixbrl-prices');
   await page.locator('[data-estimate="ixbrl"]').click();
   const checkAmount=async value=>assert.equal(await page.innerText('#amount'),value);
   await checkAmount('By quotation');
   await page.selectOption('#ix-scope','simple');
   await page.selectOption('#ix-pages','short');
   await checkAmount('£118.80');
   await page.selectOption('#ix-tax','simple');
   await checkAmount('£177.60');
   await page.selectOption('#ix-pages','long');
   await checkAmount('£237.60');
   await page.selectOption('#ix-tax','none');
   await checkAmount('£178.80');
   await page.check('#ix-urgent');
   await checkAmount('By quotation');
   await page.uncheck('#ix-urgent');
   await page.selectOption('#ix-pages','pdf');
   await checkAmount('By quotation');
   await page.selectOption('#ix-pages','short');
   await page.selectOption('#ix-scope','group');
   await checkAmount('By quotation');
   assert.equal(await page.locator('#estimate-quote').getAttribute('href'),'/contact/?service=ixbrl#enquiry');
   await page.selectOption('#group','company');
   assert.equal(await page.locator('#estimate-quote').getAttribute('href'),'/contact/#enquiry');
   console.log(name+' iXBRL fees, review triggers and quote route passed');
   // Intercept every provider request locally. Never send a real enquiry.
   let posts=0;
   const leads=()=>page.evaluate(()=>(window.dataLayer||[]).filter(e=>e[1]==='generate_lead').length);
   await page.route('https://firestore.googleapis.com/**',async route=>{
    posts++;
    const w=route.request().postDataJSON().writes[0];
    assert.match(w.update.name,/\/enquiries\/[a-z0-9]{15}$/);
    assert.deepEqual(w.update.fields.email,{stringValue:'test@example.com'});
    assert.ok(Object.keys(w.update.fields).every(k=>['name','email','phone','service','best_time','preferred_date','message'].includes(k)));
    assert.equal(w.updateTransforms[0].fieldPath,'at');
    return route.fulfill({status:posts===1?503:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
   });
   const send=async()=>{
    await page.fill('#cf-name','Internal test');
    await page.fill('#cf-email','test@example.com');
    await page.selectOption('#cf-service',{index:1});
    await page.locator('button[type=submit]').click();
   };
   await page.goto(origin+'/contact/');
   await page.clock.install();
   await send();
   await page.waitForFunction(()=>/confirm/.test(document.querySelector('#enquiry-status').textContent));
   assert.equal(await page.isEnabled('button[type=submit]'),true);
   assert.match(await page.innerText('#enquiry-status'),/couldn’t confirm/);
   assert.equal(await leads(),0);
   assert.equal(posts,1);
   await send();
   await page.waitForURL(origin+'/contact/thank-you/',{waitUntil:'load'});
   assert.equal(await leads(),0);
   await page.evaluate(()=>localStorage.removeItem('chariot_consent'));
   await page.goto(origin+'/contact/');
   await page.locator('#accept-cookies').click();
   await send();
   await page.waitForURL(origin+'/contact/thank-you/',{waitUntil:'load'});
   assert.equal(await leads(),1);
   await page.reload();
   assert.equal(await leads(),0);
   assert.equal(posts,3);
   console.log(name+' simulated failure, declined analytics, single lead and refresh passed');
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});

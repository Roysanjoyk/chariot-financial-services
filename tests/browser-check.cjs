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
   // Check the destination without posting any data to FormSubmit.
   assert.equal((await page.goto(origin+new URL(next).pathname)).status(),200);
   assert.equal(await page.evaluate(()=>typeof window.gtag),'undefined');
   // Intercept every provider request locally. Never send a real enquiry.
   let posts=0;
   const leads=()=>page.evaluate(()=>(window.dataLayer||[]).filter(e=>e[1]==='generate_lead').length);
   await page.route('https://formsubmit.co/**',async route=>{
    posts++;
    if(posts===1)return route.fulfill({status:204});
    return route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(origin+new URL(next).pathname)+')</script>'});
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
   await page.waitForFunction(()=>document.querySelector('button[type=submit]').disabled);
   await page.clock.fastForward(21000);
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
   console.log(name+' simulated timeout, declined analytics, single lead and refresh passed');
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});

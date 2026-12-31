/* The tax return questions. Answers stay in this browser until the client presses Send. */
{
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='chariot-return-v1', MAIL='info@chariotfinancialservices.com';
const STEPS=['You','Income','Details','Reliefs','Documents','Send'];
const YEARS={
  '2025/26':{from:'6 April 2025',to:'5 April 2026',due:'31 January 2027',iso:[2027,0,31],cb:'£60,000'},
  '2024/25':{from:'6 April 2024',to:'5 April 2025',due:'31 January 2026',iso:[2026,0,31],cb:'£60,000'},
  '2023/24':{from:'6 April 2023',to:'5 April 2024',due:'31 January 2025',iso:[2025,0,31],cb:'£50,000'},
  'Earlier or several years':{from:'6 April',to:'5 April',due:'',cb:'£50,000 (£60,000 from April 2024)'}
};
let S={step:0,max:0,a:{year:'2025/26',src:[],rel:[]},have:[]}, seen=null, errs={};

const YN=['Yes','No'], YNU=['Yes','No','Not sure'];
const SRC={
  job:['A job','Paid through PAYE, including jobs you left'],
  self:['Self-employment','Sole trader, freelance, contractor, locum or CIS'],
  rent:['Rent from UK property','Including a room or a holiday let'],
  div:['Dividends','From shares, funds or your own company'],
  sav:['Savings interest','Banks and building societies, not ISAs'],
  pen:['Pension or benefits','State, workplace or private pension, taxable benefits'],
  sold:['Something you sold','Property, shares or crypto'],
  over:['Income from abroad','Pay, rent, interest or dividends from outside the UK'],
  oth:['Something else','Tips, commission, trusts or anything you are unsure about']
};
const REL={
  pens:['I paid into a personal pension','Only what you paid yourself, not through your employer'],
  gift:['I gave to charity with Gift Aid',''],
  loan:['I have a student loan','Including a postgraduate loan'],
  kids:['Child Benefit was paid to me or my partner',''],
  marr:['I am married or in a civil partnership, and one of us earned under £12,570','You may be able to share an unused allowance'],
  poa:['I have already paid some of this tax','Known as payments on account'],
  eis:['I invested through EIS, SEIS or a VCT',''],
  loss:['I made a loss in an earlier year',''],
  hmrc:['HMRC has written to me or charged a penalty','']
};
const has=k=>S.a.src.includes(k), rel=k=>S.a.rel.includes(k), old=()=>S.a.existing==='Yes', Y=()=>YEARS[S.a.year];
const num=v=>{const n=parseFloat(String(v??'').replace(/[^0-9.]/g,''));return isNaN(n)?null:n};
const gbp=v=>{const n=num(v);return n===null?'':'£'+Math.round(n).toLocaleString('en-GB')};

/* Each question: id, label, type, options, hint, when it shows */
const Q={
 you:[
  {id:'existing',l:'Has Chariot looked after your tax before?',t:'pick',o:YN,req:1},
  {id:'first',l:'First name',t:'text',ac:'given-name',req:1,pair:1},{id:'last',l:'Last name',t:'text',ac:'family-name',req:1,pair:2},
  {id:'email',l:'Email address',t:'email',ac:'email',req:1,pair:1},{id:'phone',l:'Phone (optional)',t:'tel',ac:'tel',pair:2},
  {id:'year',l:'Which tax year is this for?',t:'list',o:Object.keys(YEARS),d:k=>YEARS[k].due?`${YEARS[k].from} to ${YEARS[k].to}`:''},
  {id:'uk',l:'Did you live in the UK for the whole of that year?',t:'pick',o:YN},
  {id:'filed',l:'Have you sent HMRC a tax return before?',t:'pick',o:YNU,s:()=>!old()},
  {id:'utr',l:'Do you have a Unique Taxpayer Reference (UTR)?',h:"It's a 10-digit number on letters from HMRC. Just tell us yes or no. Please don't type the number here.",t:'pick',o:YNU,s:()=>!old()},
  {id:'prev',l:'Did another accountant do your last return?',t:'pick',o:YN,s:()=>!old()&&S.a.filed!=='No'},
  {id:'prevn',l:'Name of that accountant or firm',h:"We'll ask you before we contact them.",t:'text',s:()=>!old()&&S.a.filed!=='No'&&S.a.prev==='Yes'}
 ],
 job:[
  {id:'jobn',l:'How many jobs did you have in the year?',t:'pick',o:['1','2','3 or more']},
  {id:'jobpay',l:'Total pay before tax, roughly',t:'money'},
  {id:'jobleft',l:'Did you leave any of them during the year?',t:'pick',o:YN},
  {id:'jobdir',l:'Were you a director of a company that paid you?',t:'pick',o:YN},
  {id:'jobben',l:'Did you get a company car, medical cover or other benefits?',t:'pick',o:YNU},
  {id:'jobexp',l:'Did you pay for work costs yourself?',h:'For example professional fees, uniform or business mileage that your employer did not pay back.',t:'pick',o:YNU}
 ],
 self:[
  {id:'trade',l:'What kind of work was it?',t:'pick',o:['Doctor, dentist or healthcare','Building or trades','Driver or courier','Freelance or consultancy','Online selling','Something else']},
  {id:'tradew',l:'Describe it in a few words',t:'text'},
  {id:'start',l:'Did you start this work during the tax year?',t:'pick',o:YN},
  {id:'startd',l:'When did you start?',t:'date',s:()=>S.a.start==='Yes'},
  {id:'sales',l:'Total sales or fees before any costs, roughly',t:'money'},
  {id:'costs',l:'Total business costs, roughly',t:'pick',o:['Under £1,000','£1,000 or more','Not sure']},
  {id:'cis',l:'Did contractors take tax off your payments under CIS?',t:'pick',o:YNU,s:()=>S.a.trade==='Building or trades'},
  {id:'car',l:'Did you use your own vehicle for work?',h:"Travel to clients or temporary sites, not ordinary commuting.",t:'pick',o:YN},
  {id:'home',l:'Did you do some of the work from home?',t:'pick',o:YN},
  {id:'vat',l:'Were you VAT registered?',t:'pick',o:YN},
  {id:'recs',l:'How have you kept your records?',t:'pick',o:['Spreadsheet','Accounting software','Bank statements and receipts',"I haven't yet"]}
 ],
 rent:[
  {id:'props',l:'How many properties did you let?',t:'pick',o:['1','2','3 or more']},
  {id:'rents',l:'Total rent before any costs, roughly',h:'If you own it with someone, give your share.',t:'money'},
  {id:'joint',l:'Do you own any of them with someone else?',t:'pick',o:YN},
  {id:'mort',l:'Is there a mortgage or loan on any of them?',t:'pick',o:YN},
  {id:'agent',l:'Does a letting agent collect the rent?',t:'pick',o:YN}
 ],
 div:[
  {id:'divown',l:'Were any dividends from your own company?',t:'pick',o:YN},
  {id:'divamt',l:'Total dividends, roughly',t:'money'}
 ],
 sav:[{id:'savamt',l:'Total interest, roughly',t:'money'}],
 pen:[
  {id:'penk',l:'Which did you receive?',t:'many',o:['State Pension','Workplace or private pension','Taxable benefits',"I'm not sure"]},
  {id:'penamt',l:'Total for the year before tax, roughly',t:'money'}
 ],
 sold:[
  {id:'soldk',l:'What did you sell or give away?',t:'many',o:['UK home or other UK property','Shares or funds','Crypto','A business','Something else']},
  {id:'soldamt',l:'What did it sell for in total, roughly?',t:'money'},
  {id:'sold60',l:'Did you report a property sale to HMRC within 60 days?',t:'pick',o:YNU,s:()=>(S.a.soldk||[]).includes('UK home or other UK property')}
 ],
 over:[
  {id:'overk',l:'What came from abroad?',t:'many',o:['Pay','Rent','Interest','Dividends','Pension','Something else']},
  {id:'overc',l:'Which countries?',t:'text'},
  {id:'overtax',l:'Was tax taken off in that country?',t:'pick',o:YNU}
 ],
 oth:[{id:'othw',l:'Tell us what it was and roughly how much',t:'area'}],
 rel:[
  {id:'pensamt',l:'How much did you pay into your pension?',t:'money',s:()=>rel('pens')},
  {id:'giftamt',l:'How much did you give with Gift Aid?',t:'money',s:()=>rel('gift')},
  {id:'loank',l:'Which student loan do you have?',t:'many',o:['Plan 1','Plan 2','Plan 4','Postgraduate','Not sure'],s:()=>rel('loan')},
  {id:'kidsinc',l:()=>`Did you or your partner have income over ${Y().cb}?`,t:'pick',o:YNU,s:()=>rel('kids')},
  {id:'poaamt',l:'How much have you already paid?',t:'money',s:()=>rel('poa')},
  {id:'hmrcw',l:'What did HMRC say?',t:'area',s:()=>rel('hmrc')},
  {id:'more',l:'Anything else Sanjoy should know? (optional)',t:'area'}
 ]
};
const lab=q=>typeof q.l==='function'?q.l():q.l, on=q=>!q.s||q.s();

/* Documents to find, worked out from the answers */
function docs(){
  const a=S.a,y=Y(),end=y.due?`the year to ${y.to}`:'each tax year',d=[],add=(n,w)=>d.push([n,w]);
  if(!old()){
    add('Photo ID','Your passport or driving licence. We have to check this by law.');
    add('Proof of address','A council tax, utility or bank statement from the last three months.');
    if(a.filed==='Yes')add('Last tax return and calculation','The copy your accountant sent you, or from your HMRC online account.');
  }
  if(has('job')){
    add(`P60 for ${end}`,a.jobn&&a.jobn!=='1'?'One from each employer you were still with at the end of the tax year.':'Your employer gives you this by the end of May.');
    if(a.jobleft==='Yes')add('P45 or final payslip','For each job you left during the year.');
    if(a.jobben&&a.jobben!=='No')add('P11D or final payslip showing benefits','Your employer can tell you which one they use.');
    if(a.jobexp&&a.jobexp!=='No')add('List of work costs you paid','What it was, the date and the amount. Add your mileage if you drove for work.');
  }
  if(has('self')){
    if(a.recs==='Accounting software')add('Profit and loss report from your software',`For ${end}, with the list of transactions if you can.`);
    else if(a.recs==='Spreadsheet')add('Your income and costs spreadsheet',`Covering ${end}.`);
    else add('List of business income and costs',"Use the blank record sheet below if you don't have one.");
    add('Business bank statements',`Covering ${end}. Use your personal account statements if that's where the money went.`);
    if(a.cis&&a.cis!=='No')add('CIS deduction statements','One from each contractor for each month.');
    if(a.trade==='Doctor, dentist or healthcare'){add('NHS pension contribution records','For example Locum A and B forms, or a statement from each practice.');add('Professional fees and indemnity receipts','For example GMC, GDC, BMA, MDU or MPS.')}
    if(a.car==='Yes')add('Business mileage log','Date, where you went and the miles.');
    if(a.home==='Yes')add('Hours worked from home','A rough number for each month is enough to start with.');
  }
  if(has('rent')){
    add(a.agent==='Yes'?"Letting agent's yearly statement":'List of rent received',a.agent==='Yes'?'Or the monthly statements if they have not sent a yearly one.':'Date and amount for each property.');
    if(a.mort==='Yes')add('Mortgage interest statement','Ask the lender for the interest you paid in the tax year. Capital repayments do not count.');
    add('Property cost receipts','Repairs, insurance, agent fees, service charges and similar.');
    if(a.joint==='Yes')add('Ownership split','What share each owner has.');
  }
  if(has('div'))add(a.divown==='Yes'?'Dividend vouchers from your company':'Dividend statements or tax certificate',a.divown==='Yes'?'With the date and amount of each one.':'Most investment platforms have this ready to download.');
  if(has('sav'))add('Interest statement from each bank','You can usually download it. Leave out ISAs.');
  if(has('pen')){
    const k=a.penk||[];
    if(!k.length||k.includes('Workplace or private pension')||k.includes("I'm not sure"))add('P60 from your pension provider',`For ${end}.`);
    if(k.includes('State Pension')||k.includes("I'm not sure"))add('State Pension letter','The one from DWP that shows your weekly amount.');
    if(k.includes('Taxable benefits'))add('Benefits letter','Showing the taxable amount for the year.');
  }
  if(has('sold')){
    const k=a.soldk||[];
    if(k.includes('UK home or other UK property')){add('Completion statements','From when you bought and when you sold, plus bills for improvements.');if(a.sold60==='Yes')add('Your 60-day property report','The copy or reference HMRC gave you.')}
    if(k.includes('Shares or funds'))add('Share purchase and sale records','A capital gains report from your platform is ideal.');
    if(k.includes('Crypto'))add('Full crypto transaction history','Exported from every exchange and wallet.');
    if(!k.length||k.includes('Something else')||k.includes('A business'))add('Purchase and sale records','What you paid, what you got and any selling costs.');
  }
  if(has('over')){add('Foreign income statements',`Showing income for ${end}, in the original currency.`);if(a.overtax&&a.overtax!=='No')add('Proof of foreign tax paid','A tax certificate or assessment from that country.')}
  if(a.uk==='No')add('Dates in and out of the UK','Every arrival and departure you can remember, and your move date.');
  if(rel('pens'))add('Pension contribution statement','From your provider, for the same tax year.');
  if(rel('gift'))add('Gift Aid donation list','Charity, date and amount.');
  if(rel('kids')&&a.kidsinc!=='No')add('Child Benefit amount received','From your bank statements or the Child Benefit letter.');
  if(rel('eis'))add('EIS3, SEIS3 or VCT certificate','From the company or fund you invested in.');
  if(rel('loss')&&!old())add('Record of the earlier loss','Usually in the tax return for that year.');
  if(rel('hmrc'))add('Letters from HMRC','Every page, please.');
  return d;
}
function fee(){
  if(old()||!S.a.src.length)return null;
  const hard=has('over')||has('sold')||has('oth')||S.a.uk==='No', n=(has('self')?1:0)+(has('rent')?1:0);
  return hard||n>1?479:n?239:159;
}
function know(){
  const a=S.a,k=[],y=Y(),q=(has('self')?num(a.sales)||0:0)+(has('rent')?num(a.rents)||0:0);
  const past=y.iso&&new Date()>new Date(y.iso[0],y.iso[1],y.iso[2],23,59);
  if(past)k.push(`This return was due on ${y.due}. The sooner it goes in, the less HMRC can add in penalties and interest.`);
  if(!old()&&(a.utr==='No'||a.filed==='No'&&a.utr!=='Yes'))k.push("You need a UTR before a return can be filed, and it can take a few weeks to arrive. Send your answers as soon as you can so this gets started first.");
  if(has('self')&&num(a.sales)!==null&&num(a.sales)<=1000)k.push('If your sales from all self-employed work were £1,000 or less, you may not need to report them. Sanjoy will check.');
  else if(has('self')&&a.costs==='Under £1,000')k.push('You may be able to take off a flat £1,000 trading allowance in place of your actual costs. Sanjoy will use whichever is better for you.');
  if(a.year==='2025/26'&&q>30000)k.push(`Your sales and rent come to about ${gbp(q)}. If the final figure is over £30,000, HMRC will expect digital records and quarterly updates from 6 April 2027 (Making Tax Digital).`);
  if(a.year==='2024/25'&&q>50000)k.push(`Your sales and rent come to about ${gbp(q)}. If the final figure was over £50,000, Making Tax Digital has applied to you since 6 April 2026.`);
  if(rel('kids')&&a.kidsinc==='Yes')k.push('Some or all of the Child Benefit may have to be paid back through this return, by whichever of you has the higher income.');
  if(has('sold')&&(a.soldk||[]).includes('UK home or other UK property')&&a.sold60!=='Yes')k.push('Tax on the sale of a UK property that was not your main home is usually due within 60 days of completion. Tell Sanjoy the completion date when you speak.');
  return k;
}

/* Drawing the questions */
const pick=(q,type)=>{
  const v=S.a[q.id], many=type==='checkbox';
  return `<fieldset class="${errs[q.id]?'bad':''}"><legend>${esc(lab(q))}</legend>${q.h?`<span class="hint">${esc(q.h)}</span>`:''}<div class="${q.t==='list'?'stackd':'seg'}">${q.o.map((o,i)=>`<label class="opt"><input type="${type}" id="${q.id}-${i}" name="${q.id}" value="${esc(o)}" ${(many?(v||[]).includes(o):v===o)?'checked':''}><span>${esc(o)}${q.d&&q.d(o)?`, ${esc(q.d(o))}`:''}</span></label>`).join('')}</div>${errs[q.id]?`<span class="err">${esc(errs[q.id])}</span>`:''}</fieldset>`};
function field(q){
  if(!on(q))return'';
  if(q.t==='pick'||q.t==='list')return pick(q,'radio');
  if(q.t==='many')return pick(q,'checkbox');
  const v=esc(S.a[q.id]??''),h=q.h?`<span class="hint" id="${q.id}-h">${esc(q.h)}</span>`:'',at=`id="${q.id}" name="${q.id}" ${q.h?`aria-describedby="${q.id}-h"`:''}`;
  const inp=q.t==='area'?`<textarea ${at}>${v}</textarea>`:q.t==='money'?`<div class="money"><span aria-hidden="true">£</span><input type="text" inputmode="numeric" ${at} value="${v}"></div>`:`<input type="${q.t}" ${at} value="${v}" ${q.ac?`autocomplete="${q.ac}"`:''} ${q.t==='date'?'style="max-width:240px"':''}>`;
  return `<div class="f ${errs[q.id]?'bad':''}"><label class="q" for="${q.id}">${esc(lab(q))}</label>${h}${inp}${errs[q.id]?`<span class="err">${esc(errs[q.id])}</span>`:''}</div>`;
}
const fields=list=>{let o='';for(let i=0;i<list.length;i++){const q=list[i];if(q.pair===1){o+=`<div class="two">${field(q)}${field(list[++i])}</div>`}else o+=field(q)}return o};
const tiles=(name,set)=>`<fieldset class="${errs[name]?'bad':''}"><legend style="position:absolute;clip-path:inset(50%)">Choose all that apply</legend><div class="tiles">${Object.entries(set).map(([k,[b,s]])=>`<label class="opt"><input type="checkbox" id="${name}-${k}" name="${name}" value="${k}" ${S.a[name].includes(k)?'checked':''}><span><b>${esc(b)}</b>${s?`<small>${esc(s)}</small>`:''}</span></label>`).join('')}</div>${errs[name]?`<span class="err">${esc(errs[name])}</span>`:''}</fieldset>`;
const span=()=>Y().due?`between ${Y().from} and ${Y().to}`:'in the years you need help with';
const VIEW=[
 ()=>`<h2>About you</h2><p class="lead">This tells us who you are and which year to work on.</p>${fields(Q.you)}`,
 ()=>`<h2>Where did your money come from?</h2><p class="lead">Tick everything you had ${span()}, even if tax was already taken off.</p>${tiles('src',SRC)}${S.a.src.length&&!has('job')?`<p class="note"><b>Did you also have a job?</b> Tick it even though your employer took the tax. HMRC needs all your income on the return, and leaving it out gives the wrong bill.</p>`:''}`,
 ()=>`<h2>A little more detail</h2><p class="lead">Your best guess is fine. Sanjoy uses your documents for the final figures. Skip anything you don't know.</p>${Object.keys(SRC).filter(has).map(k=>`<h3>${esc(SRC[k][0])}</h3>${fields(Q[k])}`).join('')}`,
 ()=>`<h2>Things that can change your bill</h2><p class="lead">Tick any that applied to you ${span()}. If none did, just carry on.</p>${tiles('rel',REL)}${fields(Q.rel)}`,
 ()=>{const d=docs();return `<h2>Your documents</h2><p class="lead">These are the ones your answers point to. Tick what you already have. You don't need to send anything yet.</p><ul class="docs">${d.map(([n,w],i)=>`<li><div><b>${esc(n)}</b><small>${esc(w)}</small></div><label class="opt"><input type="checkbox" id="have-${i}" name="have" value="${esc(n)}" ${S.have.includes(n)?'checked':''}><span>I have this</span></label></li>`).join('')}</ul>${has('self')||has('rent')?`<p class="note"><b>No records yet?</b> Copy our blank record sheet, then paste it into the first cell of Excel or Google Sheets.<br><button type="button" class="link" id="sheet">Copy the blank record sheet</button> <span id="sheetok" role="status"></span></p>`:''}<p class="note"><b>Please don't email ID, your UTR or your National Insurance number.</b> Sanjoy will send you a private link to upload documents.</p>`},
 ()=>`<h2>Check and send</h2><p class="lead">Have a quick look through. You can change anything.</p>${sections().map(([t,rows,st])=>`<table class="sum"><caption>${esc(t)} <button type="button" class="link" data-go="${st}">Change</button></caption><tbody>${rows.map(([l,v])=>`<tr><td>${esc(l)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`).join('')}
  <div class="send"><h3>Send your answers to Sanjoy</h3><p>They go to him through your client area. If you've been signed out, you'll be asked to sign in first.</p><div class="go" style="margin:0"><button type="button" class="btn" id="sendit">Send my answers</button><button type="button" class="btn ghost" id="copy">Copy them for myself</button></div><p class="ok" id="copied" role="status"></p><div id="raw" hidden></div></div>`
];
const name=()=>`${S.a.first||''} ${S.a.last||''}`.trim();
function val(q){const v=S.a[q.id];if(v==null||v===''||(Array.isArray(v)&&!v.length))return'';if(q.t==='money')return gbp(v);if(q.t==='date'){const[y,m,d]=v.split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}return Array.isArray(v)?v.join('; '):String(v).replace(/\s+/g,' ').trim()}
const rows=list=>list.filter(on).map(q=>[lab(q).replace(/ \(optional\)/,'').replace(/\?$/,''),val(q)]).filter(r=>r[1]);
function sections(){
  const o=[['About you',[['Name',name()],...rows(Q.you.filter(q=>q.id!=='first'&&q.id!=='last'))],0]];
  o.push(['Income',[['Types of income',S.a.src.map(k=>SRC[k][0]).join('; ')]],1]);
  Object.keys(SRC).filter(has).forEach(k=>{const r=rows(Q[k]);if(r.length)o.push([SRC[k][0],r,2])});
  const r=[...(S.a.rel.length?[['Applies to me',S.a.rel.map(k=>REL[k][0]).join('; ')]]:[]),...rows(Q.rel)];if(r.length)o.push(['Reliefs and other points',r,3]);
  return o;
}
function summary(){
  const d=docs(),today=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
  return ['MY TAX RETURN ANSWERS','For Sanjoy at Chariot Financial Services, '+today,'',...sections().flatMap(([t,r])=>['== '+t+' ==',...r.map(([l,v])=>`${l}: ${v}`),'']),'== My documents ==',...d.map(([n])=>`${S.have.includes(n)?'[have]':'[to find]'} ${n}`),''].join('\n');
}
const SHEET=()=>{const r=['Money in or out','Date','Who or what for','Category','Amount (£)','Receipt? (yes/no)'];return [r,['In','','','Sales or rent','',''],['Out','','','Materials or stock','',''],['Out','','','Travel','',''],['Out','','','Phone and internet','',''],['Out','','','Insurance','',''],['Out','','','Professional fees','',''],['Out','','','Repairs','','']].map(x=>x.join('\t')).join('\n')};

function side(){
  const d=S.a.src.length?docs():docs().slice(0,0), names=d.map(x=>x[0]), f=fee();
  const got=names.filter(n=>S.have.includes(n)).length, late=S.step>3;
  $('#folder').innerHTML=`<h2>${late?`${got} of ${d.length} documents ready`:'Your documents'}</h2><p>${late?(got===d.length?"That's everything we expect to need.":"Don't worry about the rest yet. Send your answers first."):d.length?`${d.length} to find so far. This list changes with your answers.`:'Your list builds here once you choose your income.'}</p><ul ${late?'hidden':''} class="slips" tabindex="${d.length>6?0:-1}" aria-label="Documents to find">${names.map(n=>`<li class="${seen&&!seen.includes(n)?'new':''}">${esc(n)}</li>`).join('')}</ul>${f?`<div class="fee"><span>Fees for a return like this start from</span><strong>£${f}</strong><span>including VAT, for each tax year. Sanjoy confirms your fee in writing before any work starts.</span></div>`:old()?`<div class="fee"><span>Your fee is as agreed with Sanjoy.</span></div>`:''}`;
  seen=names;
  const k=know();$('#know').innerHTML=k.length?`<h2>Worth knowing</h2>${k.map(t=>`<p>${esc(t)}</p>`).join('')}`:'';
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}}
function render(focus){
  const id=document.activeElement&&document.activeElement.id;
  $('#top').classList.toggle('small',S.step>0);
  $('#steps').innerHTML=STEPS.map((s,i)=>`<li><button type="button" data-go="${i}" class="${i<S.step?'done':''}" ${i===S.step?'aria-current="step"':''} ${i>S.max?'disabled':''}>${s}</button></li>`).join('');
  $('#form').innerHTML=VIEW[S.step]()+`<div class="go">${S.step<5?`<button type="submit" class="btn">Continue</button>`:''}${S.step?`<button type="button" class="btn ghost" data-go="${S.step-1}">Back</button>`:''}</div><p class="keep">Your answers stay in this browser until you send them. On a shared computer, clear them when you finish. <button type="button" class="link" id="clear">Clear my answers</button></p>`;
  side();save();
  if(focus==='top'){const h=$('#form h2');h.tabIndex=-1;h.focus({preventScroll:true});window.scrollTo({top:S.step?0:$('#steps').getBoundingClientRect().top+scrollY-10});$('#steps [aria-current]').scrollIntoView({block:'nearest',inline:'center'})}
  else if(focus==='err'){const e=$('#form .bad input');e&&(e.focus(),e.scrollIntoView({block:'center'}))}
  else if(id){const e=document.getElementById(id);e&&e.focus({preventScroll:true})}
}
function check(){
  errs={};
  if(S.step===0){Q.you.filter(q=>q.req&&on(q)&&!S.a[q.id]).forEach(q=>errs[q.id]=q.id==='existing'?'Choose yes or no.':`Enter your ${lab(q).toLowerCase()}.`);
    if(S.a.email&&!/^\S+@\S+\.\S+$/.test(S.a.email))errs.email='Check your email address. It should look like name@example.com.'}
  if(S.step===1&&!S.a.src.length)errs.src='Tick at least one. If none fit, choose "Something else".';
  return !Object.keys(errs).length;
}
function go(n){if(n>S.step&&!check()){render('err');return}errs={};S.step=n;S.max=Math.max(S.max,n);render('top')}
async function copy(t){try{await navigator.clipboard.writeText(t);return true}catch{return false}}

const form=$('#form');
form.addEventListener('submit',e=>{e.preventDefault();if(S.step<5)go(S.step+1)});
form.addEventListener('input',e=>{const t=e.target;if(/radio|checkbox/.test(t.type)||!t.name||t.id==='rawt')return;S.a[t.name]=t.value;side();save()});
form.addEventListener('change',e=>{const t=e.target;
  if(t.type==='radio'){S.a[t.name]=t.value;delete errs[t.name];render()}
  else if(t.type==='checkbox'){const list=t.name==='have'?S.have:(S.a[t.name]=S.a[t.name]||[]),i=list.indexOf(t.value);t.checked?i<0&&list.push(t.value):i>=0&&list.splice(i,1);const set={src:SRC,rel:REL}[t.name];if(set)list.sort((x,y)=>Object.keys(set).indexOf(x)-Object.keys(set).indexOf(y));delete errs[t.name];t.name==='have'?(side(),save()):render()}
  else if(t.closest('.money')){const n=num(t.value);t.value=S.a[t.name]=n===null?'':Math.round(n).toLocaleString('en-GB');side();save()}
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button,a');if(!b)return;
  if(b.dataset.go!==undefined){go(+b.dataset.go)}
  else if(b.id==='clear'){if(b.dataset.sure){S={step:0,max:0,a:{year:'2025/26',src:[],rel:[]},have:[]};seen=null;errs={};try{localStorage.removeItem(KEY)}catch{}render('top')}else{b.dataset.sure=1;b.textContent='Press again to clear everything'}}
  else if(b.id==='sheet'){$('#sheetok').textContent=await copy(SHEET())?'Copied. Now paste it into a blank spreadsheet.':'Your browser blocked the copy. Ask Sanjoy for the sheet instead.'}
  else if(b.id==='sendit'){try{sessionStorage.setItem('cl.answers',JSON.stringify({text:summary(),year:S.a.year}));location.href='open.html'}catch{$('#copied').textContent='Your browser blocked this. Copy your answers and email them to '+MAIL+' instead.'}}
  else if(b.id==='copy'){
    const t=summary();
    if(await copy(t))$('#copied').textContent='Copied.';
    else{const r=$('#raw');r.hidden=false;r.innerHTML=`<label for="rawt">Select all of this text and copy it.</label><textarea id="rawt" readonly></textarea>`;$('#rawt').value=t;$('#rawt').focus();$('#rawt').select();$('#copied').textContent=''}
  }
});
function start(d){
  let v=d&&d.a?d:null;if(!v)try{v=JSON.parse(localStorage.getItem(KEY))}catch{}
  if(!v)try{const w=JSON.parse(sessionStorage.getItem('cl.who'));if(w){const n=String(w.name||'').replace(/^(Dr|Mr|Mrs|Ms|Miss)\.? /,'').trim().split(/\s+/);S.a.first=n[0]||'';S.a.last=n.slice(1).join(' ');S.a.email=w.email||'';if(YEARS[w.year])S.a.year=w.year}}catch{}
  if(v&&v.a&&YEARS[v.a.year]&&Array.isArray(v.a.src)&&Array.isArray(v.a.rel)&&VIEW[v.step])S={step:v.step,max:v.max||v.step,a:v.a,have:v.have||[]};
  render();
}
start();
}

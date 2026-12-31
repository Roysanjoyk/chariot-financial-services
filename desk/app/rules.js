/* Chariot practice desk: rules. No page code here, so each function can be tested by itself. */
(function(root){
const num=v=>{const n=parseFloat(String(v??'').replace(/[^0-9.\-]/g,''));return isNaN(n)?null:n};
const gbp=n=>{const p=Math.abs(n)%1>0.004;return '£'+Math.abs(n).toLocaleString('en-GB',{minimumFractionDigits:p?2:0,maximumFractionDigits:p?2:0})};
const at=v=>{if(v instanceof Date)return v;const[y,m,d]=String(v).slice(0,10).split('-').map(Number);return new Date(y,m-1,d,12)};
const day=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}), short=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const isoDay=v=>day(at(v)), iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const low=t=>t[0].toLowerCase()+t.slice(1);
const STAGES={
 returns:[['new','New answers','Reply, agree the fee and send the engagement letter'],['setup','Letter and ID','Waiting for the signed letter and ID'],['docs','Documents','Waiting for documents'],['prep','Preparing','Work through the points to check, then prepare the return'],['info','Need more','Ask for what is missing'],['approve','With client','Send the figures and approval letter'],['file','Ready to file','File with HMRC and save the receipt'],['filed','Filed','Tell the client and explain how to pay']],
 cos:[['info','Records','Ask the director for the records'],['prep','Preparing','Prepare the accounts and company tax return'],['approve','With director','Send the accounts and tax return to sign'],['file','Ready to file','File with Companies House and HMRC'],['filed','Filed','Tell the director and explain how to pay']],
 utrs:[['info','Not registered','Ask the client to register for Self Assessment'],['sent','Waiting for HMRC','Check whether the UTR has arrived'],['got','UTR received','Let the client know what happens next']],
 calls:[['booked','Booked','Prepare for the call'],['done','Done','Write up the call'],['off','Cancelled','Rebook if they still want it']]
};
const NEXT={returns:{new:'setup',setup:'docs',docs:'prep',prep:'approve',info:'prep',approve:'file',file:'filed'},cos:{info:'prep',prep:'approve',approve:'file',file:'filed'},utrs:{info:'sent',sent:'got'},calls:{booked:'done'}};
const LAST={returns:'filed',cos:'filed',utrs:'got',calls:'done'};
const stage=(k,s)=>STAGES[k].find(x=>x[0]===s)||STAGES[k][0], pos=(k,s)=>STAGES[k].findIndex(x=>x[0]===s);
const CHECKS=[['letter','Engagement letter signed'],['id','ID and address checked for money laundering rules'],['agent','HMRC agent authorisation in place'],['clear','Previous accountant has given clearance'],['signed','Signed approval letter received']];
const SAMPLE=`== About you ==
Name: Priya Sample
Has Chariot looked after your tax before: No
Email address: priya@example.com
Phone: 07700 900123
Which tax year is this for: 2025/26
Did you live in the UK for the whole of that year: Yes
Have you sent HMRC a tax return before: Yes
Do you have a Unique Taxpayer Reference (UTR): Yes
Did another accountant do your last return: Yes
Name of that accountant or firm: Example & Co
== Income ==
Types of income: A job; Self-employment; Rent from UK property
== A job ==
Total pay before tax, roughly: £62,000
Did you leave any of them during the year: No
== Self-employment ==
What kind of work was it: Doctor, dentist or healthcare
Did you start this work during the tax year: Yes
When did you start: 1 September 2025
Total sales or fees before any costs, roughly: £24,500
Total business costs, roughly: Under £1,000
Did you use your own vehicle for work: Yes
== Rent from UK property ==
Total rent before any costs, roughly: £9,600
Do you own any of them with someone else: Yes
Is there a mortgage or loan on any of them: Yes
== Reliefs and other points ==
Applies to me: I paid into a personal pension; Child Benefit was paid to me or my partner
How much did you pay into your pension: £3,000
Did you or your partner have income over £60,000: Yes
== My documents ==
[have] Photo ID
[to find] Proof of address
[have] P60 for the year to 5 April 2026
[to find] Business bank statements
[to find] NHS pension contribution records
[to find] Mortgage interest statement
[to find] Pension contribution statement`;

/* Reads the text a client emails from the questionnaire */
function parse(text){
  const a=[],docs=[];let sec='',last=null;
  for(let line of text.replace(/\u00a0/g,' ').split(/\r?\n/)){
    line=line.replace(/^[>\s]+/,'').trim();if(!line){last=null;continue}
    let m=line.match(/^==\s*(.+?)\s*==$/);if(m){sec=m[1];last=null;continue}
    if(!sec)continue;
    if(m=line.match(/^\[(have|to find)\]\s*(.+)$/i)){docs.push({n:m[2],have:/have/i.test(m[1]),got:false});last=null;continue}
    if(sec==='My documents')continue;
    if(m=line.match(/^(.{3,120}?):\s+(.+)$/)){last={s:sec,l:m[1],v:m[2]};a.push(last)}else if(last)last.v+=' '+line;
  }
  const g=l=>(a.find(x=>x.l===l)||{}).v||'';
  return {name:g('Name'),email:g('Email address'),phone:g('Phone'),year:g('Which tax year is this for'),answers:a,docs};
}
const G=(c,l)=>((c.answers||[]).find(x=>x.l.startsWith(l))||{}).v||'';
const isOld=c=>G(c,'Has Chariot looked after')==='Yes', first=c=>c.hello||String(c.name||'').replace(/^(Dr|Mr|Mrs|Ms|Miss)\.? /,'').split(' ')[0]||'there';
function due(c){const m=/^(\d{4})\/\d\d$/.exec(c.year||'');if(!m)return null;const y=+m[1]+2+(c.amend?1:0),d=new Date(y,0,31,23,59);return{t:'31 January '+y,jul:'31 July '+y,past:new Date()>d,julPast:new Date()>new Date(y,6,31,23,59),d}}
const checks=c=>CHECKS.filter(([k])=>k==='clear'?G(c,'Did another accountant')==='Yes':k==='id'?!isOld(c):true);

function points(c){
  const p=[],add=(b,t)=>p.push([b,t]),inc=G(c,'Types of income'),app=G(c,'Applies to me'),d=due(c);
  const sales=num(G(c,'Total sales')),rent=num(G(c,'Total rent')),q=(sales||0)+(rent||0),t=G(c,'What kind of work');
  if(c.amend)add('Amendment',`This changes a return already filed. ${d?`The last day is ${d.t}.`:''} Check the tax, interest and payments on account it alters.`);
  if(d&&d.past&&!c.amend)add('Late return',`It was due ${d.t}. Check penalties, interest and whether there is a reasonable excuse.`);
  if(G(c,'Do you have a Unique')&&G(c,'Do you have a Unique')!=='Yes')add('No UTR confirmed','Register for Self Assessment first, or find the existing UTR. Check whether the 5 October notification date was missed.');
  if(G(c,'Did you live in the UK')==='No')add('Residence','Work through the Statutory Residence Test and split-year treatment. SA109 cannot go through the free HMRC online service.');
  if(c.year==='2025/26'&&q>30000)add('Making Tax Digital from 6 April 2027',`Sales and rent come to about ${gbp(q)} before costs. Over £30,000 on this return means quarterly updates from April 2027, so quote for that too.`);
  if(c.year==='2024/25'&&q>50000)add('Making Tax Digital since 6 April 2026',`Sales and rent come to about ${gbp(q)} before costs. Check they have signed up.`);
  if(sales!==null&&sales<=1000)add('Sales of £1,000 or less','May be covered by the trading allowance. Check total gross trading income from every trade.');
  else if(G(c,'Total business costs')==='Under £1,000')add('Trading allowance','Compare £1,000 with actual costs. It is not available on income from their own employer, company or partnership.');
  if(G(c,'Did you start this work')==='Yes')add('New trade',`Started ${G(c,'When did you start')||'during the year'}. Look for costs paid before trading began.`);
  if(/health/i.test(t))add('NHS pension','Agree superannuation paid to the locum forms or statements, and check for forms not yet sent. Late forms may be refused.');
  if(/Yes|Not sure/.test(G(c,'Did contractors take tax')))add('CIS','Agree deductions to the monthly statements and claim them on the return.');
  if(G(c,'Did you use your own vehicle')==='Yes')add('Vehicle','Mileage rate or actual costs. Stay with the method already used for that vehicle.');
  if(G(c,'Were you VAT registered')==='Yes')add('VAT registered','Check whether figures are with or without VAT and use them consistently.');
  if(G(c,'Is there a mortgage')==='Yes')add('Mortgage interest','For residential lets, a basic rate tax reduction and not a cost. Interest only, not capital.');
  if(G(c,'Do you own any of them')==='Yes')add('Joint ownership','Married couples are taxed half each unless a Form 17 is in place.');
  if(G(c,'Were you a director')==='Yes')add('Director','Complete the director box. Check dividends, benefits and any overdrawn loan account.');
  if(/Yes|Not sure/.test(G(c,'Did you get a company car')))add('Benefits','Agree to the P11D or payrolled benefits so nothing is taxed twice.');
  if(/Yes|Not sure/.test(G(c,'Did you pay for work costs')))add('Employment expenses','Claim only what was wholly, exclusively and necessarily for the job, and not reimbursed.');
  if(/property/i.test(G(c,'What did you sell')))add('Property sale','Check private residence relief, the 60-day return and any tax already paid on it.');
  if(/Crypto/.test(G(c,'What did you sell')))add('Crypto','Pool each token and match same-day and 30-day purchases. Swaps count as disposals.');
  if(/abroad/.test(inc))add('Foreign income',`${G(c,'Which countries')||'Country not given'}. Check the treaty and claim credit for foreign tax where allowed.`);
  if(/personal pension/.test(app))add('Pension relief','Gross up payments made after basic rate relief, and claim any higher rate relief.');
  if(/Child Benefit/.test(app)&&G(c,'Did you or your partner have income')!=='No')add('Child Benefit charge','Falls on whichever partner has the higher adjusted net income. Check who that is.');
  if(/civil partnership/.test(app))add('Marriage Allowance','Check the recipient is a basic rate taxpayer, and whether earlier years can be claimed.');
  if(/student loan/.test(app))add('Student loan',`${G(c,'Which student loan')||'Plan not given'}. Include repayments already taken through payroll.`);
  if(/payments on account|already paid/.test(app))add('Payments on account',`Client says ${G(c,'How much have you already paid')||'some tax has been paid'}. Agree it to the HMRC statement.`);
  if(/loss in an earlier/.test(app))add('Losses brought forward','Agree to the earlier return and check it was claimed in time.');
  if(/HMRC has written/.test(app))add('HMRC letter',G(c,'What did HMRC say')||'Ask for a copy before starting.');
  if(G(c,'Did another accountant')==='Yes')add('Previous accountant',`${G(c,'Name of that accountant')||'Name not given'}. Get the client's permission, then ask for professional clearance and papers.`);
  if(G(c,'Anything else'))add('Client also says',G(c,'Anything else'));
  return p;
}

/* Where to send documents: the client area, or a link pasted in by hand */
const AREA_URL='https://chariotfinancialservices.com/client/', sendTo=l=>l===AREA_URL?'Please send everything through your client area:\n'+l:'Please upload everything here. The link is private to you:\n'+l;
/* A ready-written email for each stage */
function mail(c){
  const w=[],L=[],y=c.year||'',yr=/^\d/.test(y)?y+' ':'',d=due(c),am=c.amend,last=d&&(am?`The last day to change this return is ${d.t}`:`The return and any tax are due by ${d.t}`),out=(c.docs||[]).filter(x=>!x.got).map(x=>x.n),ks=c.ck||{},fg=c.fig||{};
  const idDocs=/^(Photo ID|Proof of address)$/,list=a=>a.map(x=>'- '+x).join('\n'),p=t=>t&&L.push(t);let s='';
  const link=()=>c.link?p(sendTo(c.link)):(w.push('No upload link yet. Paste the SharePoint file request link above, or send it separately.'),p("I'll send you a private upload link separately. Please don't email ID or tax references."));
  const by=()=>c.by?p(`It would help to have everything by ${isoDay(c.by)}.${d&&!d.past?` ${last}.`:''}`):d&&!d.past&&p(`${last}, so the sooner I have these the better.`);
  p(`Hello ${first(c)},`);
  if(c.stage==='new'){
    s=`Your ${yr}tax return: next steps`;p((c.answers||[]).length?`Thank you for sending your answers. I've read through them and I'd be glad to prepare your ${yr}tax return.`:`I'd be glad to prepare your ${yr}tax return.`);
    const f=num(c.fee);if(f)p(`My fee is ${gbp(f)} plus VAT, so ${gbp(Math.round(f*120)/100)} in total.`);else w.push('No fee entered, so the email leaves it out.');
    w.push('Attach the engagement letter before you send this.');p("I've attached an engagement letter that sets out what I'll do and what it costs. If you're happy with it, please sign it and send it back.");
    if(!isOld(c)&&!ks.id)p('I also have to check your ID by law before I start. A photo of your passport or driving licence and a recent proof of address will do.');
    const o=out.filter(n=>!idDocs.test(n));if(o.length)p('These are the documents I need for the return:\n'+list(o));link();by();p("If you can't find something, let me know and we'll work out another way to get it.");
  }else if(c.stage==='setup'){
    s=`Before I start your ${yr}tax return`;const o=[...(ks.letter?[]:['Your signed engagement letter']),...(isOld(c)||ks.id?[]:['Photo ID, and proof of address from the last three months'])];
    if(!o.length){p("Thank you, I have your signed letter and everything I need to confirm your ID. I'm ready for your documents whenever you are.");w.push('Letter and ID are both ticked. You can move this client on.')}
    else{p('A quick reminder that I still need the following before I can start:\n'+list(o));link();p("If anything in the letter isn't clear, give me a call on 07497 528077 and I'll talk you through it.")}
  }else if(c.stage==='docs'||c.stage==='info'){
    s=c.stage==='docs'?`Documents for your ${yr}tax return`:`A question about your ${yr}tax return`;const o=c.stage==='docs'?out:out.filter(n=>(c.ask||[]).includes(n));
    p(c.stage==='docs'?(out.length<(c.docs||[]).length?'Thank you for what you have sent so far.':"I'm ready to start on your return as soon as your documents are in."):"I'm working on your return and need a little more from you before I can finish it.");
    if(c.stage==='info'&&c.askq)p(c.askq.trim());
    if(o.length){p((c.stage==='docs'?'These are still to come:\n':'Please could you send me:\n')+list(o));link()}
    else w.push(c.stage==='docs'?'Every document is ticked as received. You can move this client on.':c.askq?'':'Choose what to ask for, or type a question.');
    by();p("If something is proving hard to find, tell me and we'll sort it out together.");
  }else if(c.stage==='prep'){
    s=`I've started your ${yr}tax return`;p(`I have what I need and I've started on your ${yr}tax return.`);p("There's nothing for you to do for now. I'll get in touch if I have a question. When it's ready, I'll show you the figures so you can check them before anything goes to HMRC.");
  }else if(c.stage==='approve'){
    s=`Your ${yr}tax return is ready to check`;p(`Your ${yr}tax return is ready for you to check.`);figs(c,fg,d,p,w);
    w.push('Attach the approval letter before you send this.');p("I've attached an approval letter with the main figures and what you've told me. Please read it through. If it's all correct, sign it and send it back. If anything looks wrong or is missing, tell me and I'll change it.");p("I won't send anything to HMRC until I have your signed letter.");
  }else if(c.stage==='file'){return null}
  else{
    s=`Your ${yr}tax return has been filed`;p(`Your ${yr}tax return is with HMRC${c.filed?`. They accepted it on ${isoDay(c.filed)}`:''}. I've attached a copy and HMRC's receipt for your records.`);if(!c.filed)w.push('No filing date entered, so the email leaves it out.');w.push('Attach the filed return and the HMRC receipt.');
    const o=figs(c,fg,d,p,w);if(o>0)p("You can pay at https://www.gov.uk/pay-self-assessment-tax-bill. Your payment reference is your 10-digit UTR followed by the letter K.");
    p('Please keep your records safe in case HMRC asks to see them.');if(c.rev)p("If you've been happy with how this went, a short Google review would really help me:\nhttps://g.page/r/CZpcoiU02JBSEBM/review");
  }
  p('Kind regards,\nSanjoy');
  return{s,b:L.join('\n\n'),w:w.filter(Boolean)};
}
function figs(c,f,d,p,w){
  const b=num(f.bal),a=num(f.poa)||0;if(b===null){w.push('No tax figure entered, so the email leaves the amount out.');return 0}
  const now=b+a,when=c.amend?"Please pay it as soon as you can, as HMRC adds interest each day.":d?(d.past?`This was due on ${d.t}, so please pay it as soon as you can. HMRC adds interest each day.`:`Please pay it by ${d.t}.`):'';
  if(now<=0){p(now<0?`You're due a refund of ${gbp(now)}.`:'You have no tax to pay for this year.')}
  else if(a>0&&b>0)p(`You have ${gbp(now)} to pay. That is ${gbp(b)} for the year itself, plus ${gbp(a)} as a first payment towards next year's bill. ${when}`);
  else p(`You have ${gbp(now)} to pay. ${when}`);
  if(a>0&&d&&!d.julPast)p(`There is a second payment of ${gbp(a)} towards next year, due by ${d.jul}. If you expect to earn less next year, let me know, as we may be able to reduce it.`);
  return now;
}


/* Company deadlines. Month-end year ends stay at month end, as Companies House and HMRC treat them. */
function addM(d,n){d=at(d);const end=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()===d.getDate(),t=new Date(d.getFullYear(),d.getMonth()+n,1,12),last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();t.setDate(end?last:Math.min(d.getDate(),last));return t}
const addD=(d,n)=>{const t=new Date(at(d));t.setDate(t.getDate()+n);return t};
function coDates(c){
  if(!c.ye){const l=[...(c.accDue?[['Accounts to Companies House',at(c.accDue)]]:[]),...(c.cs?[['Confirmation statement',at(c.cs)]]:[])].sort((x,y)=>x[1]-y[1]);return l.length?{acc:c.accDue?at(c.accDue):null,list:l}:null}
  const ye=at(c.ye),inc=c.isFirst&&c.inc?at(c.inc):null,long=inc&&ye>=addM(inc,12),o={};
  o.start=inc||addD(addM(ye,-12),1);
  o.acc=c.accDue?at(c.accDue):long?new Date(Math.max(addM(inc,21),addM(ye,3))):addM(ye,9);
  o.pay=addD(addM(ye,9),1);o.ret=addM(ye,12);o.long=long;
  if(long){o.ap1=addD(addM(inc,12),-1);o.pay1=addD(addM(o.ap1,9),1)}
  o.list=[['Accounts to Companies House',o.acc]];
  if(c.kind!=='Dormant'){if(long)o.list.push(['Corporation Tax, first 12 months',o.pay1],['Corporation Tax, remaining days',o.pay],['Both company tax returns',o.ret]);else o.list.push(['Corporation Tax payment',o.pay],['Company tax return',o.ret])}
  if(c.cs)o.list.push(['Confirmation statement',at(c.cs)]);
  o.list.sort((x,y)=>x[1]-y[1]);return o;
}
const coDocs=c=>c.kind==='Dormant'?['Confirmation that the company did nothing in the year','Any bank statements']:['Bank statements for the whole year','Sales invoices or sales report','Purchase invoices and receipts','Payroll reports, if anyone was paid','Loan and finance statements','Dividends and money taken by the director',...(c.isFirst?[]:['Last year\'s accounts and tax return'])];
const COCHECKS=[['letter','Engagement letter signed'],['id','Director\'s ID and address checked for money laundering rules'],['agentct','HMRC agent authorisation for Corporation Tax'],['frame','Accounting standard chosen, with the least disclosure allowed'],['code','Companies House authentication code held'],['signed','Accounts and tax return signed by the director']];
const coChecks=c=>COCHECKS.filter(([k])=>k!=='agentct'||c.kind!=='Dormant');
function coPoints(c){
  const p=[],add=(b,t)=>p.push([b,t]),d=coDates(c);
  if(!c.ye)add('Year end missing','Add the year end from Companies House so the deadlines can be worked out.');
  if(c.kind==='Dormant'){add('Dormant accounts','Check there were no transactions at all in the year, other than allowed ones such as filing fees and the first shares.');add('HMRC','Confirm HMRC has the company down as dormant, so no tax return is expected.')}
  else{
    if(d&&d.start){const neu=d.start>=new Date(2025,3,6);add('Micro-entity accounts (FRS 105)',`Two of these three must be met: turnover up to ${neu?'£1 million':'£632,000'}, balance sheet total up to ${neu?'£500,000':'£316,000'}, 10 staff or fewer. If so, FRS 105 puts the least on the public record.`)}
    if(d&&d.long)add('Two tax returns',`The first accounts run past 12 months. One return covers up to ${day(d.ap1)} and a second covers the rest, each with its own payment date.`);
    add('Director\'s loan account','If the director owes the company at the year end, check whether it is repaid within nine months and one day. Otherwise extra tax may be due.');
    add('Dividends','Check there were enough profits, and that vouchers and minutes exist. They also go on the director\'s own tax return.');
    if(c.vat)add('VAT','Agree sales and the VAT balance to the VAT returns for the year.');
  }
  if(c.cs)add('Confirmation statement',`Due ${isoDay(c.cs)}.`);
  return p;
}
const wrap=(c,L)=>[`Hello ${first(c)},`,...L.filter(Boolean),'Kind regards,\nSanjoy'].join('\n\n'), list=a=>a.map(x=>'- '+x).join('\n');
const upload=(c,w)=>{if(c.link)return sendTo(c.link);w.push('No upload link yet. Paste the SharePoint file request link above, or send it separately.');return "I'll send you a private upload link separately."};
function coMail(c){
  const w=[],d=coDates(c),n=c.co||'your company',yr=c.ye?` for the year to ${isoDay(c.ye)}`:'',out=(c.docs||[]).filter(x=>!x.got).map(x=>x.n),b=num((c.fig||{}).tax),dead=d&&c.kind!=='Dormant'&&d.pay;
  if(c.stage==='info'){const f=num(c.fee);if(!out.length)w.push('Every record is ticked as received. You can move this on.');
    return{s:`${n}: records for the accounts`,b:wrap(c,[`I'm getting ready to prepare the accounts${c.kind==='Dormant'?'':' and tax return'} for ${n}${yr}.`,out.length&&`Please could you send me:\n${list(out)}`,upload(c,w),d&&d.acc&&`The accounts are due at Companies House by ${day(d.acc)}.${c.by?` To leave time for questions, I'd like everything by ${isoDay(c.by)}.`:''}`,"If you're not sure about something on the list, just ask. A quick call on 07497 528077 is often easiest."]),w}}
  if(c.stage==='prep')return{s:`${n}: I've started the accounts`,b:wrap(c,[`I have the records for ${n} and I've started on the accounts${yr}.`,"There's nothing for you to do for now. I'll get in touch if I have a question, and you'll see everything before it's filed."]),w};
  if(c.stage==='approve'){w.push(`Attach the accounts${c.kind==='Dormant'?'':', the tax return'} and the approval letter.`);if(b===null&&c.kind!=='Dormant')w.push('No Corporation Tax figure entered, so the email leaves it out.');
    return{s:`${n}: accounts ready for you to check`,b:wrap(c,[`The accounts${c.kind==='Dormant'?'':' and company tax return'} for ${n}${yr} are ready for you to check.`,b!==null&&c.kind!=='Dormant'&&(b>0?`The company has ${gbp(b)} of Corporation Tax to pay${dead?` by ${day(d.long?d.pay1:d.pay)}`:''}.`:'The company has no Corporation Tax to pay for this period.'),"Please read them through. If you're happy, sign and send them back. If anything looks wrong or is missing, tell me and I'll change it.","I won't file anything until I have your signed copy."]),w}}
  if(c.stage==='file')return null;
  w.push('Attach the filed accounts and the receipts.');if(!c.filed)w.push('No filing date entered, so the email leaves it out.');
  return{s:`${n}: accounts filed`,b:wrap(c,[`The accounts for ${n}${yr} have been filed${c.filed?` and were accepted on ${isoDay(c.filed)}`:''}. I've attached copies for your records.`,b>0&&c.kind!=='Dormant'&&`Please pay the ${gbp(b)} of Corporation Tax${dead?` by ${day(d.long?d.pay1:d.pay)}`:''} at https://www.gov.uk/pay-corporation-tax. You'll need the 17-character payment reference for this period, which I can give you.`,'Please keep the company records safe in case they are ever asked for.']),w};
}
function utrMail(c){
  const w=[];
  if(c.stage==='info')return{s:'Your tax reference: please register with HMRC',b:wrap(c,["Before I can file a tax return for you, HMRC needs to give you a Unique Taxpayer Reference (UTR). It's a 10-digit number that stays with you for life.","Please register for Self Assessment here:\nhttps://www.gov.uk/register-for-self-assessment","HMRC can take a few weeks to send the number, so it's best to do this today. If you get stuck, ring me on 07497 528077 and we'll go through it together.","When it arrives, let me know, but please don't put the number in an email."]),w};
  if(c.stage==='sent')return{s:'Has your tax reference arrived?',b:wrap(c,[`I'm checking whether HMRC has sent your Unique Taxpayer Reference (UTR) yet${c.sent?`. You registered on ${isoDay(c.sent)}`:''}.`,'It may come by post, or show in your HMRC online account or the HMRC app first.',"As soon as you have it, let me know and I can carry on with your return. Please don't put the number in an email. You can read it to me over the phone."]),w};
  return{s:'Your tax reference: next steps',b:wrap(c,["Thank you, I have your Unique Taxpayer Reference. Keep HMRC's letter somewhere safe, as you'll use the number every year.","I'll now ask HMRC to add me as your agent, then carry on with your tax return."]),w};
}
function askMail(c,kind){
  if(kind==='agent')return{s:'Please let me deal with HMRC for you',b:wrap(c,["I've asked HMRC to add me as your tax agent. This lets me file your return, check your account and speak to HMRC for you.","HMRC will send you a letter with a code. Please pass the code on to me as soon as it comes, because it runs out."]),w:[]};
  const w=c.irvlink?[]:['Paste the link from your agent services account first.'];
  return{s:'Please approve my request to see your HMRC income record',b:wrap(c,["To make sure nothing is missed on your tax return, I'd like to check it against the pay, pension and tax details HMRC already holds.",c.irvlink?`Please open this link, sign in to your personal tax account and accept:\n${c.irvlink}`:"I'll send you a link from HMRC. Please open it, sign in to your personal tax account and accept.","It only lets me look at your income record. I can't change anything with it, and I'll never ask for your HMRC password."]),w};
}
/* HMRC income records */
const clean=t=>String(t).replace(/\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi,'[NI number removed]').replace(/\b\d{5}\s?\d{5}\b/g,'[reference removed]').replace(/(date of birth\s*:?\s*)[^\n]+/gi,'$1[removed]');
const KINDS={job:'Job',pension:'Pension',state:'State Pension',benefit:'Taxable benefit'};
function tidy(o){const s=(v,n)=>v==null?'':String(v).slice(0,n||80),m=v=>{const x=num(v);return x===null?'':x};return{code:s(o&&o.taxCode,14),year:s(o&&o.taxYear,12),rows:(Array.isArray(o&&o.items)?o.items:[]).slice(0,30).map(x=>({k:KINDS[x.type]?x.type:'job',n:s(x.name),r:s(x.ref,24),a:s(x.start,20),z:s(x.end,20),p:m(x.pay),t:m(x.tax),l:m(x.studentLoan),b:m(x.benefits)}))}}
function compare(c){
  const h=c.hm,o=[];if(!h||!h.rows||!h.rows.length)return o;const sum=k=>h.rows.filter(x=>k.includes(x.k)).reduce((s,x)=>s+(num(x.p)||0),0),jobs=h.rows.filter(x=>x.k==='job'),has=t=>G(c,'Types of income').includes(t);
  const near=(a,b)=>Math.abs(a-b)<=Math.max(500,b*.05);
  if(jobs.length){const e=num(G(c,'Total pay before tax')),n=G(c,'How many jobs'),t=sum(['job']);
    if((c.answers||[]).length&&!has('A job'))o.push(['bad','Job not mentioned',`HMRC shows ${jobs.length} job${jobs.length>1?'s':''} paying ${gbp(t)}. The client did not say they had one.`]);
    else if(e!==null)o.push(near(e,t)?['ok','Pay agrees',`HMRC has ${gbp(t)} and the client said about ${gbp(e)}.`]:['bad','Pay is different',`HMRC has ${gbp(t)} and the client said about ${gbp(e)}. A difference of ${gbp(t-e)}.`]);
    if(n&&(n==='3 or more'?jobs.length<3:jobs.length!==+n))o.push(['bad','Number of jobs',`HMRC shows ${jobs.length} and the client said ${n.toLowerCase()}.`]);
    if(jobs.some(x=>num(x.b)))o.push(['bad','Benefits to include',`HMRC shows ${gbp(jobs.reduce((s,x)=>s+(num(x.b)||0),0))} of benefits. Agree them to the P11D.`])}
  const pn=sum(['pension','state','benefit']);if(pn){const e=num(G(c,'Total for the year before tax'));if((c.answers||[]).length&&!has('Pension'))o.push(['bad','Pension or benefits not mentioned',`HMRC shows ${gbp(pn)}.`]);else if(e!==null)o.push(near(e,pn)?['ok','Pension agrees',`HMRC has ${gbp(pn)}.`]:['bad','Pension is different',`HMRC has ${gbp(pn)} and the client said about ${gbp(e)}.`])}
  const y=h.year&&/(\d{4})\D+(\d{2,4})/.exec(h.year),cy=/^(\d{4})/.exec(c.year||'');if(y&&cy&&y[1]!==cy[1])o.unshift(['bad','Different tax year',`These figures are for ${h.year}, but this return is for ${c.year}.`]);
  return o;
}
/* What needs doing, soonest first */
const deadline=(k,c)=>{if(k==='returns'){const d=due(c);return d?d.d:null}if(k==='cos'){const d=coDates(c);return d?(d.list.find(x=>x[1]>=new Date(Date.now()-864e5))||d.list[0])[1]:null}return null};
const R={num,gbp,at,iso,isoDay,day,short,low,STAGES,NEXT,LAST,stage,pos,SAMPLE,parse,G,isOld,first,due,checks,points,mail,addM,coDates,coDocs,coChecks,coPoints,coMail,utrMail,askMail,clean,tidy,compare,KINDS,deadline,AREA_URL,sendTo};
if(typeof module!=='undefined')module.exports=R;else root.R=R;
})(this);

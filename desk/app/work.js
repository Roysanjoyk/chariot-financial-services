/* Chariot practice desk: repeat work, deadlines, invoices and reminders. No page code here, so it can be tested by itself.
   Deadlines follow GOV.UK: VAT one month and seven days after the period; Making Tax Digital 7 August, 7 November,
   7 February and 7 May; payroll reported on or before payday and paid by the 22nd; Self Assessment 31 January. */
(function(root){
const R=root.R||require(__dirname+'/rules.js');
const {num,gbp,at,iso,isoDay,day,first,coDates,coDocs,due,STAGES,NEXT,LAST,low}=R;
STAGES.jobs=[['todo','To do','Ask for what you need, then start'],['wait','Waiting for client','Waiting for what you asked for'],['prog','In progress','Finish the work'],['check','Client to approve','Waiting for the client to approve'],['done','Done','Tell the client it is finished'],['off','Not needed','Nothing to do']];
NEXT.jobs={todo:'wait',wait:'prog',prog:'check',check:'done'};LAST.jobs='done';

const d0=(y,m,d)=>new Date(y,m,d,12), eom=(y,m)=>d0(y,m+1,0), isEnd=d=>eom(d.getFullYear(),d.getMonth()).getDate()===d.getDate();
/* Adds months. Month ends stay month ends. */
const add=(d,n)=>{const e=eom(d.getFullYear(),d.getMonth()+n);return isEnd(d)?e:d0(e.getFullYear(),e.getMonth(),Math.min(d.getDate(),e.getDate()))};
const plus=(d,n)=>d0(d.getFullYear(),d.getMonth(),d.getDate()+n);
/* Lower case at the start of a phrase, except for names */
const lc=t=>/^(VAT|UTR|PAYE|Making Tax|Corporation|Self Assessment)/.test(t)?t:low(t);
const EVERY={1:'Every month',3:'Every 3 months',12:'Every year'};

/* Each kind of repeat work. co: for a company. ev: how often. ask: what the client normally sends. steps: before it is done. */
const SVC={
 sa:{n:'Self Assessment tax return',ev:[12],from:'First tax year'},
 acc:{n:'Company accounts and tax return',co:1,ev:[12],from:'First year end'},
 vat:{n:'VAT return',any:1,ev:[3,1,12],from:'First VAT period ends',amt:'VAT to pay (£)',ask:['Sales invoices or sales report','Purchase invoices and receipts','Bank statements for the period'],steps:['Sales and purchases checked','VAT return prepared','Client has approved the figures','Return filed and receipt saved']},
 mtd:{n:'Making Tax Digital update',ev:[3],from:'First quarter ends',ask:['Income for the quarter','Costs and receipts for the quarter'],steps:['Income and costs checked','Client has approved the update','Update sent to HMRC and receipt saved']},
 cs:{n:'Confirmation statement',co:1,ev:[12],from:'Next due date',steps:['Directors, address, shares and activity confirmed','People with significant control checked','Directors\' identity codes given to Companies House','Statement filed and fee paid']},
 pay:{n:'Payroll',any:1,ev:[1],from:'First payday',amt:'To pay HMRC (£)',ask:['Hours or salaries for the month','Starters, leavers, sick leave and other changes'],steps:['Payroll run and checked','Payslips sent','Sent to HMRC on or before payday']},
 book:{n:'Bookkeeping',any:1,ev:[1,3],from:'First period ends',lag:1,ask:['Bank statements','Sales invoices','Receipts and bills'],steps:['Everything entered','Bank reconciled','Questions answered by the client']},
 rev:{n:'Regular review',any:1,ev:[1,3,12],from:'First period ends',lag:1,steps:['Records up to date','Figures prepared','Sent to the client']},
 other:{n:'Other work',any:1,ev:[1,3,12],from:'First period ends',lag:1,steps:[]}
};
const jobName=c=>c.t==='other'&&c.what?c.what:SVC[c.t]?SVC[c.t].n:c.what||'Work';
/* "VAT return to 31 December 2026" */
const jobFull=c=>{const n=jobName(c);return!c.p?n:c.t==='pay'?`${n} for ${isoDay(c.p)}`:c.t==='cs'?n:`${n} to ${isoDay(c.p)}`};

const taxYear=y=>`${y}/${String(y+1).slice(2)}`;
/* When one period is due, and how early it should appear */
function when(s,p){
  if(s.t==='vat')return{due:+s.every===12?add(p,2):plus(isEnd(p)?eom(p.getFullYear(),p.getMonth()+1):add(p,1),7),show:plus(p,-7)};
  if(s.t==='mtd'){const m=p.getMonth(),y=p.getFullYear();return{due:d0(y,m+1,7),show:plus(p,-7)}}
  if(s.t==='pay')return{due:p,show:plus(p,-14)};
  if(s.t==='cs')return{due:p,show:plus(p,-42)};
  return{due:plus(p,num(s.lag)??14),show:p};
}
/* PAYE for a payday: the tax month ends on the 5th and payment is due by the 22nd */
const payeBy=p=>{const d=at(p);return d.getDate()<=5?d0(d.getFullYear(),d.getMonth(),22):d0(d.getFullYear(),d.getMonth()+1,22)};
/* Making Tax Digital quarters end on the 5th of July, October, January and April */
const mtdEnd=d=>{d=at(d);for(let k=0;k<15;k++){const e=d0(d.getFullYear(),d.getMonth()+k,5);if([6,9,0,3].includes(e.getMonth())&&e>=d0(d.getFullYear(),d.getMonth(),d.getDate()))return e}};
/* Every period that should now be on the desk for one piece of repeat work. `last` is the newest one already made. */
function periods(s,now){
  const o=[],T=d0(now.getFullYear(),now.getMonth(),now.getDate());if(!s||s.off||!s.from||!SVC[s.t])return o;
  if(s.t==='sa'){let y=+String(s.from).slice(0,4);for(let k=0;k<30&&y;k++,y++){if(d0(y+1,3,6)>T)break;if(!s.last||String(y)>s.last)o.push({key:String(y),year:taxYear(y),old:d0(y+2,0,31)<T})}return o}
  const a=s.t==='mtd'?mtdEnd(s.from):at(s.from);if(isNaN(a))return o;
  for(let k=0;k<400;k++){const p=add(a,k*(+s.every||12)),key=iso(p);if(s.t==='acc'){if(p>T)break;if(!s.last||key>s.last)o.push({key,p:key,old:add(p,12)<T});continue}
    const w=when(s,p);if(w.show>T)break;if(!s.last||key>s.last)o.push({key,p:key,due:iso(w.due),old:w.due<plus(T,-60)})}
  return o.slice(-24);
}
/* The next one still to come, for the client's record */
function upcoming(s,now){
  if(s.off||!s.from)return'';const T=now;
  if(s.t==='sa'){let y=+String(s.from).slice(0,4);while(d0(y+1,3,6)<=T||s.last&&String(y)<=s.last)y++;return`${taxYear(y)} from 6 April ${y+1}`}
  const a=s.t==='mtd'?mtdEnd(s.from):at(s.from);for(let k=0;k<400;k++){const p=add(a,k*(+s.every||12));if(s.last&&iso(p)<=s.last)continue;if(s.t==='acc')return`year to ${day(p)}`;const w=when(s,p);return s.t==='cs'||s.t==='pay'?day(w.due):`period to ${day(p)}, due ${day(w.due)}`}
  return'';
}

/* Dates still to come between two days, for the calendar */
function ahead(s,a,b){
  const o=[];if(!s||s.off||!s.from||s.t==='sa'||s.t==='acc'||!SVC[s.t])return o;const f=s.t==='mtd'?mtdEnd(s.from):at(s.from);
  for(let k=0;k<400;k++){const p=add(f,k*(+s.every||12)),q=iso(when(s,p).due);if(q>b)break;if(q>=a&&!(s.last&&iso(p)<=s.last))o.push(q)}
  return o;
}

/* Emails for repeat work */
const wrap=(c,L)=>[`Hello ${first(c)},`,...L.filter(Boolean),'Kind regards,\nSanjoy'].join('\n\n'), list=a=>a.map(x=>'- '+x).join('\n');
function jobMail(c){
  const w=[],n=jobFull(c),s=SVC[c.t]||{},co=c.co?` for ${c.co}`:'',out=(c.docs||[]).filter(x=>!x.got).map(x=>x.n),b=num(c.amt),d=c.due&&isoDay(c.due),low1=lc(n),late=c.due&&c.due<iso(new Date()),soon=late?`The deadline was ${d}, so please send these as soon as you can.`:`The deadline is ${d}, so the sooner I have these the better.`;
  if(c.stage==='todo'||c.stage==='wait'){
    if(c.t==='cs')return{s:`${c.co||'Your company'}: checking the details at Companies House`,b:wrap(c,[`Once a year Companies House needs to know that the details it holds for ${c.co||'your company'} are still right.${d?` This is due by ${d}.`:''}`,'Has anything changed with the directors, the registered address, the shareholders or what the company does?','If nothing has changed, just reply "no changes" and I\'ll take care of it.']),w};
    if(!out.length&&!c.askq){w.push('Nothing is listed as outstanding. Type what you need, or move this on.')}
    return{s:`${n}${co}: what I need`,b:wrap(c,[`I'm getting ready to start on your ${low1}${co}.`,out.length&&`Please could you send me these, if you haven't already:\n${list(out)}`,c.askq&&c.askq.trim(),c.link&&R.sendTo(c.link),c.by?`It would help to have everything by ${isoDay(c.by)}.${d&&!late&&c.by<c.due?` The deadline is ${d}.`:''}`:d&&(c.t==='pay'&&!late?`Payday is ${d}, so the sooner I have these the better.`:SVC[c.t]&&SVC[c.t].lag?'':soon)]),w}}
  if(c.stage==='check'){w.push('Attach the figures before you send this.');if(s.amt&&b===null)w.push('No amount entered, so the email leaves it out.');
    return{s:`${n}${co}: ready for you to check`,b:wrap(c,[`Your ${low1}${co} is ready for you to check. I've attached the figures.`,b!==null&&s.amt&&(b>0?`The amount to pay is ${gbp(b)}${c.t==='vat'&&d?`, due by ${d}`:c.t==='pay'?`, due by ${day(payeBy(c.p))}`:''}.`:b<0?`HMRC owes you ${gbp(b)}.`:'There is nothing to pay.'),"If you're happy with it, reply to say so and I'll finish it off. If anything looks wrong, tell me and I'll change it."]),w}}
  if(c.stage==='done'){if(s.amt&&b===null)w.push('No amount entered, so the email leaves it out.');
    return{s:`${n}${co}: all done`,b:wrap(c,[`Your ${low1}${co} is finished${/^(vat|mtd|pay)$/.test(c.t)?' and has been sent to HMRC':c.t==='cs'?' and has been filed at Companies House':''}.`,b>0&&s.amt&&`Please pay HMRC ${gbp(b)}${c.t==='vat'&&d?` by ${d}`:c.t==='pay'?` by ${day(payeBy(c.p))}`:''}.`,"There's nothing else you need to do for now."]),w}}
  return null;
}

/* Invoices */
const vatOn=n=>Math.round(n*20)/100, total=x=>{const n=num(x.net)||0;return n+(x.vat===false?0:vatOn(n))};
const nextNo=l=>{const m=l.map(x=>/^(.*?)(\d+)$/.exec(x.no||'')).filter(Boolean).sort((a,b)=>b[2]-a[2])[0];return m?m[1]+String(+m[2]+1).padStart(m[2].length,'0'):''};
const invState=(x,now)=>x.st==='paid'?'paid':x.st==='void'?'void':x.st!=='sent'?'draft':x.due&&at(x.due)<d0(now.getFullYear(),now.getMonth(),now.getDate())?'late':'sent';

/* One reminder for each client, covering everything still outstanding */
function chase(p,W,now){
  const L=[],keys=[],T=d0(now.getFullYear(),now.getMonth(),now.getDate()),dl=c=>c.due&&!(SVC[c.t]||{}).lag?c.due<iso(T)?`The deadline was ${isoDay(c.due)}.`:`${c.t==='pay'?'Payday is':"It's due by"} ${isoDay(c.due)}.`:'',miss=c=>(c.docs||[]).filter(x=>!x.got).map(x=>x.n),up=[];
  for(const{k,i,c}of W){
    if(k==='returns'){const y=(c.year?c.year+' ':'')+'tax return',d=due(c);
      if(c.stage==='setup'){const o=[...((c.ck||{}).letter?[]:['Your signed engagement letter']),...(p.idok?[]:['Photo ID, and proof of address from the last three months'])];if(o.length){L.push(`Before I can start on your ${y}, I still need:\n${list(o)}`);keys.push([k,i])}}
      if(c.stage==='docs'||c.stage==='info'){const o=c.stage==='info'&&(c.ask||[]).length?miss(c).filter(n=>c.ask.includes(n)):miss(c);if(o.length||c.stage==='info'&&c.askq){L.push([o.length?`For your ${y}, I still need:\n${list(o)}`:`For your ${y}:`,c.stage==='info'&&c.askq&&c.askq.trim()].filter(Boolean).join('\n\n')+(d&&!d.past?`\n\nIt's due by ${d.t}.`:''));keys.push([k,i])}}
      if(c.stage==='approve'){L.push(`Your ${y} is ready, and I'm waiting for your signed approval letter. I can't send it to HMRC until I have that.${d&&!d.past?` It's due by ${d.t}.`:''}`);keys.push([k,i])}}
    if(k==='cos'){const n=c.co||'your company',d=coDates(c);
      if(c.stage==='info'&&miss(c).length){L.push(`For the ${n} accounts${c.ye?` to ${isoDay(c.ye)}`:''}, I still need:\n${list(miss(c))}${d&&d.acc>T?`\n\nThey're due at Companies House by ${day(d.acc)}.`:''}`);keys.push([k,i])}
      if(c.stage==='approve'){L.push(`The ${n} accounts are ready, and I'm waiting for your signed copy. I can't file them until I have it.${d&&d.acc>T?` They're due at Companies House by ${day(d.acc)}.`:''}`);keys.push([k,i])}}
    if(k==='utrs'){if(c.stage==='info'){L.push("I can't file a tax return for you until HMRC gives you a tax reference (UTR). Please register here as soon as you can, because it can take a few weeks:\nhttps://www.gov.uk/register-for-self-assessment");keys.push([k,i])}
      if(c.stage==='sent'){L.push("Has your tax reference (UTR) arrived from HMRC yet? When it does, let me know, but please don't put the number in an email.");keys.push([k,i])}}
    if(k==='jobs'){const n=jobFull(c),l=lc(n)+(c.co?` for ${c.co}`:'');
      if(c.stage==='wait'&&c.t==='cs'){L.push(`${c.co||'Your company'}'s yearly statement to Companies House ${c.due&&c.due<iso(T)?'was':'is'} due${c.due?` by ${isoDay(c.due)}`:''}. Has anything changed with the directors, address, shareholders or what the company does? If not, just reply "no changes".`);keys.push([k,i])}
      else if(c.stage==='wait'&&(miss(c).length||c.askq)){L.push(`For your ${l}, I still need:\n${list([...miss(c),...(c.askq?[c.askq.trim()]:[])])}${dl(c)?`\n\n${dl(c)}`:''}`);keys.push([k,i])}
      if(c.stage==='check'){L.push(`Your ${l} is ready, and I'm waiting for you to say you're happy with it.${dl(c)?` ${dl(c)}`:''}`);keys.push([k,i])}}
    if(k==='inv'){const s=invState(c,now);if(s==='late'){L.push(`Invoice ${c.no||''} for ${gbp(total(c))}${c.for?` (${c.for})`:''} was due on ${isoDay(c.due)}. If you've already paid it, thank you, and please ignore this. If not, the payment details are on the invoice.`.replace('Invoice  ','My invoice '));keys.push([k,i])}}
    if(c.link&&!up.includes(c.link))up.push(c.link);
  }
  if(!L.length)return null;
  const one=L.length===1,inv=keys.every(([k])=>k==='inv');
  return{keys,s:inv?'A quick reminder about my invoice':one&&W.length===1&&keys[0][0]==='jobs'?'A quick reminder about your '+lc(jobName(W[0].c)):'A quick reminder: what I still need from you',
    b:wrap(p,[one?"I'm following up on something I still need from you.":"I'm following up on a few things.",...L,!inv&&up.length&&(up.length===1&&up[0]===R.AREA_URL?`You can send documents and sign things in your client area:\n${up[0]}`:`You can upload documents here. ${up.length>1?'These links are':'The link is'} private to you:\n${up.join('\n')}`),"If you've already sent something on this list, or anything isn't clear, just let me know."])};
}

/* Money laundering checks: what is still missing for one client */
function amlGaps(p){const a=p.aml||{},o=[];if(!a.id)o.push('photo ID');if(!a.addr)o.push('proof of address');if(!a.pep)o.push('sanctions and political exposure check');else if(a.pepr==='match')o.push('a match on the sanctions or political exposure check');if(!a.risk)o.push('risk rating');else if(a.risk!=='low'&&!String(a.why||'').trim())o.push('reason for the risk rating');if(!a.rev)o.push('next review date');return o}

const W={lc,SVC,EVERY,jobName,jobFull,periods,upcoming,ahead,when,payeBy,mtdEnd,jobMail,vatOn,total,nextNo,invState,chase,amlGaps,taxYear,addMonths:add};
if(typeof module!=='undefined')module.exports=W;else root.W=W;
})(typeof window!=='undefined'?window:this);

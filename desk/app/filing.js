/* Where a client's document belongs in SharePoint, following the folders already there. No page or Microsoft code here, so it can be tested by itself. */
(function(root){
const words=t=>String(t||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const bare=t=>words(t).replace(/^(dr|mr|mrs|ms|miss|prof)\b ?/,'').replace(/ client file$/,'').replace(/\blimited\b/g,'ltd');
const isCo=t=>/\b(ltd|limited|llp|plc)\b/i.test(t||'');

/* The client's own folder. Returns the folder, null if there is none, or 'ask' if more than one could be right. */
function clientFolder(list,name){
  const n=bare(name),f=(list||[]).filter(x=>x.folder!==false);let m=f.filter(x=>bare(x.name)===n);
  if(!m.length&&!isCo(name)){const w=n.split(' ');if(w.length>1)m=f.filter(x=>{const v=bare(x.name).split(' ');return!isCo(x.name)&&v.length>1&&v[0]===w[0]&&v[v.length-1]===w[w.length-1]})}
  return m.length===1?m[0]:m.length?'ask':null;
}
const folderName=name=>clean(String(name||'').replace(/^(Dr|Mr|Mrs|Ms|Miss|Prof)\.? /,'')+' - Client file');

/* Kinds of document. The first match wins. `find` picks an existing folder, `make` names a new one; without `make` it goes with that year's work. */
const KINDS={
 id:{n:'ID or proof of address',is:/photo id|passport|driving licen|proof of address|identity/i,find:/\bid\b|onboarding/i,make:'ID and HMRC authorisation'},
 letter:{n:'Signed engagement letter',is:/engagement letter|terms of business/i,find:/engagement/i,make:'Engagement and fees'},
 prev:{n:'Earlier tax return or accounts',is:/last year'?s|previous|prior|earlier|tax return and calculation/i,find:/previous|prior/i},
 hmrc:{n:'Letter from HMRC',is:/hmrc (letter|notice|statement)|letter from hmrc|penalt|tax code notice/i,find:/hmrc (notices|letters)|notices and letters/i},
 job:{n:'P60, P45, payslip or P11D',is:/\bp60|\bp45|\bp11d|payslip|employ/i,find:/employment|payslips|payroll/i},
 subs:{n:'Professional subscription',is:/subscription|membership|\bgmc\b|\bbma\b|\bmdu\b|\bmps\b|professional (fee|body)/i,find:/subscription|professional fees/i},
 locum:{n:'Locum or freelance income',is:/locum|freelance|sales (invoice|report)|invoices? (you|sent|issued)|income for the quarter|other income/i,find:/locum|income evidence|self.?employ|sales/i},
 cost:{n:'Receipts and business costs',is:/receipt|expense|cost|purchase|bills?\b|mileage/i,find:/expense|receipt|cost/i},
 home:{n:'Rent or property',is:/\brent|mortgage|property|letting|tenan/i,find:/property|rental|letting|mortgage/i},
 pension:{n:'Pension',is:/pension|superannuation/i,find:/pension/i},
 share:{n:'Shares, dividends or investments',is:/dividend|shares?\b|investment|\beis\b|\bseis\b|capital gain|crypto|mutual/i,find:/dividend|shares\b|investment|\beis\b|mutual/i,not:/share register/i},
 bank:{n:'Bank statement or interest',is:/bank|interest|savings/i,find:/bank|interest/i},
 quiz:{n:'Questionnaire answers',is:/questionnaire/i,find:/questionnaire/i},
 other:{n:'Something else',is:/$^/}
};
const kindOf=t=>Object.keys(KINDS).find(k=>KINDS[k].is.test(t||''))||'other';
const YEAR=/(20\d\d)[/-](\d\d)/, yr=y=>{const m=YEAR.exec(y||'');return m?`${m[1]}-${m[2]}`:/^20\d\d$/.test(y||'')?y:''};
/* The year a company's accounts belong to: "2025/26", or "2025" for a year that ends in December */
const coYear=ye=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(ye||'');return!m?'':m[2]==='12'&&m[3]==='31'?m[1]:`${m[1]-1}/${m[1].slice(2)}`};
const has=(n,y)=>new RegExp(y+'(?![-/]?\\d)').test(n);

/* The folder inside it. f: {kind, title, file, job:{co, year, area}}. `area` is for work like VAT and payroll. Returns {id,name} of an existing folder or {make:'NN Name'}. */
function subFolder(list,f){
  const L=(list||[]).filter(x=>x.folder!==false&&!/\(internal\)/i.test(x.name)),y=yr((f.job||{}).year),co=(f.job||{}).co,K=KINDS[f.kind]||KINDS.other;
  const all=(list||[]).filter(x=>x.folder!==false),num=all.filter(x=>/^\d\d /.test(x.name)),mk=t=>{const n=num.length>=all.length/2||!all.length;const top=Math.max(0,...num.map(x=>+x.name.slice(0,2)));return{make:(n?String(top+1).padStart(2,'0')+' ':'')+t}};
  const score=x=>{const w=new Set(words(x.name).split(' ').filter(v=>v.length>2));let s=words([f.title,f.file].join(' ')).split(' ').filter(v=>w.has(v)).length*2;if(y&&has(x.name,y))s+=3;else if(YEAR.test(x.name)&&y)s-=2;if(/\buk\b/i.test(x.name))s+=1;return s};
  const best=l=>l.sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name))[0];
  const work=()=>{const r=co?/accounts/i:/self assessment|tax returns?|returns prepared|claims/i,w=L.filter(x=>r.test(x.name)&&!/previous|prior|appeal/i.test(x.name)),e=y&&w.find(x=>has(x.name,y)),any=w.find(x=>!/20\d\d/.test(x.name));return e||any};
  /* What Chariot prepared and the client signed goes with the finished return or accounts */
  const area=(f.job||{}).area,inArea=()=>L.find(x=>words(x.name).includes(words(area).replace(/s$/,'')))||mk(area);
  if(f.kind==='signed'&&area)return inArea();
  if(f.kind==='signed'){const r=L.find(x=>co?/accounts/i.test(x.name)&&(!y||has(x.name,y)||!/20\d\d/.test(x.name)):/returns prepared|final report/i.test(x.name));return r||work()||mk(y?`${co?'Accounts and CT':'Self Assessment'} ${y}`:'Signed documents')}
  if(area&&!/^(id|letter|hmrc|prev|bank)$/.test(f.kind))return inArea();
  if(K.find){const m=L.filter(x=>K.find.test(x.name)&&!(K.not&&K.not.test(x.name)));if(m.length)return best(m)}
  if(K.make)return mk(K.make);
  if(area)return inArea();
  if(y){const w=L.find(x=>has(x.name,y)&&(co?/accounts/i:/self assessment|tax return|claims/i).test(x.name));if(w)return w}
  const sup=L.find(x=>/supporting documents/i.test(x.name));if(sup)return sup;
  if(y)return mk(`${co?'Accounts and CT':'Self Assessment'} ${y}`);
  const c=L.find(x=>/correspondence/i.test(x.name));return c||mk('Correspondence');
}

/* SharePoint doesn't allow some characters in names */
function clean(t){return String(t||'').replace(/["*:<>?/\\|#%~]/g,' ').replace(/[\u0000-\u001f]/g,'').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'').slice(0,120).trim()||'Document'}
/* "2027-01-03 P60 for the year - HSBC Nov.pdf". A name like IMG_1234 adds nothing, so it is left out. */
function fileName(day,title,orig){
  const m=/^(.*?)(\.[A-Za-z0-9]{1,8})?$/.exec(String(orig||'')),ext=(m[2]||'').toLowerCase(),b=clean(m[1]||''),dull=!m[1]||/^(img|image|scan|scanned|photo|pxl|dsc|doc|document|file|screenshot|whatsapp|untitled|new|camscanner)?[\s_\-()0-9.at]*$/i.test(m[1]),t=title?clean(title):'';
  const say=t?(dull||words(t).includes(words(b))?t:words(b).includes(words(t))?b:`${t} - ${b}`):b;
  return `${day} ${/^\d{4}-\d\d-\d\d /.test(say)?say.slice(11):say}`.slice(0,140).trim()+ext;
}
/* The kinds of file worth keeping. Programs, web pages and scripts are never put in SharePoint. */
const OK=/\.(pdf|jpe?g|png|heic|heif|webp|gif|tiff?|docx?|xlsx?|csv|txt|rtf|odt|ods|pptx?|zip|msg|eml)$/i;
const F={OK,clientFolder,folderName,KINDS,kindOf,subFolder,fileName,clean,yr,coYear,isCo};
if(typeof module!=='undefined')module.exports=F;else root.FILING=F;
})(typeof window!=='undefined'?window:this);

// Annual UK estimates, 2026/27. Keep unrounded values until display.
function calculate(id,x){
 const {profit:p,salary:s,other:o,expenses:e}=x;
 const pos=n=>Math.max(0,n), band=(n,a,b)=>pos(Math.min(n,b)-a);
 const result=(title,value,rows,note='')=>({title,value,rows,note});
 const rates=x.scot?[[3967,19],[16956,20],[31092,21],[62430,42],[125140,45],[Infinity,48]]:[[37700,20],[125140,40],[Infinity,45]];
 const pa=n=>pos(12570-pos(n-100000)/2);
 function income(n,allow=pa(n)){
   return rates.reduce((sum,[top,r],i)=>sum+band(n-allow,i?rates[i-1][0]:0,top)*r/100,0);
 }
 const ni=(n,r)=>band(n,12570,50270)*r+pos(n-50270)*.02;
 const corp=(n,count=0,extra=0)=>{
   const a=n+extra, low=50000/(count+1), high=5*low;
   const relief=a>low&&a<high?(high-a)*.015*n/a:0;
   return {tax:a<=low?n*.19:n*.25-relief,relief,low,high};
 };
 function company(sal){
   const er=pos(sal-5000)*.15, base=p-sal-er;
   if(base<-.001)throw Error('Salary plus employer NI exceeds profit. Reduce the salary or increase the profit.');
   const ct=corp(pos(base)).tax, div=pos(base-ct), a=pa(sal+div);
   const wages=pos(sal-a), top=pos(sal+div-a), start=wages+500;
   const dt=band(top,start,37700)*.1075+band(top,Math.max(start,37700),125140)*.3575+pos(top-Math.max(start,125140))*.3935;
   const it=income(sal,a),ee=ni(sal,.08);
   return [sal,er,ct,div,it,ee,dt,sal+div-it-ee-dt];
 }
 const labels=['Director salary','Employer NI','Corporation Tax','Gross dividends','Salary Income Tax','Director NI','Dividend tax','Personal take-home'];
 if(id==='sole'||id==='mix'){
   const b=company(s);
   if(id==='mix'){
     const a=company(x.first);
     return result('Change in annual take-home · B minus A',b[7]-a[7],labels.map((l,i)=>[l,a[i],b[i]]),'Both options start with the same profit. Compare the last row for personal cash after tax.');
   }
   const it=income(p), c=ni(p,.06), a=[0,0,0,0,it,c,0,p-it-c];
   return result('Company minus sole trader · annual cash',b[7]-a[7],labels.map((l,i)=>[i===4?'Income Tax excluding dividends':i===5?'Personal NI':l,a[i],b[i]]),'A positive difference favours the company on cash alone. Include any extra annual costs before deciding.');
 }
 if(id==='ct'){
   const {tax,relief,low,high}=corp(p,x.count,x.extra);
   return result('Corporation Tax',tax,[['Augmented profits',p+x.extra],['Lower limit',low],['Upper limit',high],['Marginal Relief',relief],['Profit after tax¹',p-tax]],'Effective rate '+(p?tax/p*100:0).toFixed(2)+'%. ¹Excludes exempt distributions.');
 }
 if(id==='vat'){
   const base=x.inc?x.amount/(1+x.rate/100):x.amount;
   const net=Math.round(base*100)/100,total=x.inc?x.amount:Math.round((base*(1+x.rate/100)+1e-8)*100)/100;
   return result('VAT at '+x.rate+'%',total-net,[['Net amount',net],['VAT',total-net],['Gross amount',total]]);
 }
 if(id==='cis'){
   if(x.material>x.amount)throw Error('Excluded costs cannot exceed the invoice before VAT.');
   const base=x.amount-x.material,d=Math.round(base*x.rate+1e-7)/100;
   return result('Payment after CIS deduction',x.amount+x.vat-d,[['Amount subject to CIS',base],['CIS withheld',d],['VAT paid to you',x.vat],['Invoice including VAT',x.amount+x.vat]]);
 }
 if(id==='rent'){
   const raw=x.rent-e, profit=pos(raw-x.loss), fin=x.interest+x.held;
   const before=income(o+profit), credit=Math.min(fin,profit,pos(o+profit-pa(o+profit)))*.2;
   const used=Math.min(before,credit),tax=before-used-income(o);
   return result('Additional annual Income Tax',tax,[['Taxable rental profit',profit],['Tax increase before relief',before-income(o)],['Finance cost tax reduction',used],['Unused finance costs¹',pos(fin-credit*5)],['Property loss remaining',pos(x.loss-raw)],['Cash after interest and tax',raw-x.interest-tax]],'¹Costs restricted by profits or adjusted income. A mortgage capital repayment would further reduce cash.');
 }
 if(id==='cgt'){
   const gain=x.sale-x.cost-e, pooled=gain+x.gains-x.loss;
   const old=Math.min(x.held,pos(pooled-3000)),aea=Math.min(3000,pos(pooled)),due=pos(pooled-old-aea);
   const basic=Math.min(due,pos(37700-x.taxable)),higher=due-basic;
   return result('Estimated Capital Gains Tax',basic*.18+higher*.24,[['Gain or loss on this disposal',gain],['Net gains after current losses',pooled],['Earlier losses used',old],['Annual exemption used',aea],['Gains at 18%',basic],['Gains at 24%',higher],['Losses remaining',x.held-old+pos(-pooled)]]);
 }
 if(id!=='gp'&&id!=='self')throw Error('Unknown calculator');
 const gp=id==='gp', fees=gp?x.sessions*x.fee:x.sales;
 const net=fees-e, profit=pos(net), it=income(o+profit)-income(o), c=ni(profit,.06);
 const rows=[['Gross fees or sales',fees],['Allowable costs',e],['Profit or loss',net],['Extra Income Tax',it],['Class 4 NI estimate',c],['Annual cash after tax',net-it-c],['Monthly tax reserve',(it+c)/12]];
 if(gp&&x.nhs)rows.push(['Pensionable fees (90%)',fees*.9],['Employer contribution to collect',fees*.9*.1438]);
 return result('Annual tax and NI to set aside',it+c,rows,(o?'Class 4 is shown before any annual limit adjustment for Class 1 contributions. ':'')+(net<0?'No relief for trading losses is modelled. ':'')+(gp?'Cash is before member pension contributions. Employer pension money is separate from spendable fees.':'Excludes payments on account and amounts already paid.'));
}
if(typeof module!=='undefined')module.exports=calculate;

if(typeof document!=='undefined'){
 const by=id=>document.getElementById(id);
 const panel=by('toolbox'), fields=Array.from(panel.querySelectorAll('input, select'));
 const pounds=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
 const money=n=>pounds.format(Math.abs(n)<.005?0:n);
 function update(){
   try{
     const values={};
     for(const f of fields){
       const raw=f.value.trim().replace(/^£\s*/,'');
       const v=Number(raw.replaceAll(',',''));
       const whole=f.dataset.kind==='int';
       const ok=/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw)&&v<=(whole?100000:1e10)&&(!whole||Number.isInteger(v));
       f.setAttribute('aria-invalid',String(!ok));
       if(!ok)throw Error(f.labels[0].textContent+' — '+(whole?'enter a whole number from 0 to 100,000.':'enter £0 to £10 billion with up to two decimal places.'));
       values[f.id]=v;
     }
     const r=calculate(panel.dataset.tool,values);
     by('caption').textContent=r.title;
     by('answer').textContent=money(r.value);
     by('lines').innerHTML=r.rows.map(([label,...numbers])=>'<tr><th scope="row">'+label+'</th>'+numbers.map(n=>'<td>'+money(n)+'</td>').join('')+'</tr>').join('');
     by('footnote').textContent=r.note;
     by('warning').textContent='';by('estimates').hidden=false;
   }catch(error){by('warning').textContent=error.message;by('estimates').hidden=true}
 }
 panel.addEventListener('input',update);
 by('resetTool').addEventListener('click',()=>{for(const f of fields){if(f.tagName==='SELECT')f.selectedIndex=0;else f.value=f.defaultValue;f.removeAttribute('aria-invalid')}update()});
 by('printTool').addEventListener('click',()=>window.print());
 update();
}
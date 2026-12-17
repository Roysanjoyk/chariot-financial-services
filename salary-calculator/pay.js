// 2026/27. Annual tax estimate, 12 equal monthly pay periods.
function salaryEstimate(gross, scotland=false, sacrifice=0, plan=0, postgraduate=false) {
  const round=x=>Math.round(x*100+1e-7)/100;
  const pension=round(gross*sacrifice/100);
  const pay=round(gross-pension);
  const allowance=Math.max(0,12570-Math.max(0,pay-100000)/2);
  const taxable=Math.max(0,pay-allowance);
  const rates=scotland?[[3967,19],[16956,20],[31092,21],[62430,42],[125140,45],[Infinity,48]]:[[37700,20],[125140,40],[Infinity,45]];
  let lower=0;
  const bands=rates.map(([upper,rate])=>{
    const amount=Math.max(0,Math.min(taxable,upper)-lower);
    lower=upper;
    return {amount,rate,tax:round(amount*rate/100)};
  });
  const tax=round(bands.reduce((total,b)=>total+b.tax,0));
  const monthly=pay/12;
  const ni=round(12*round(Math.max(0,Math.min(monthly,4189)-1048)*.08+Math.max(0,monthly-4189)*.02));
  const loan=(threshold,rate)=>12*Math.floor(Math.max(0,monthly-threshold)*rate/100+1e-9);
  const student=plan?loan(({1:2241.66,2:2448.75,4:2816.25,5:2083.33})[plan],9):0;
  const post=postgraduate?loan(1750,6):0;
  return {gross,pension,tax,ni,student,post,allowance,bands,net:round(pay-tax-ni-student-post)};
}
if(typeof module!=='undefined') module.exports=salaryEstimate;
if(typeof document!=='undefined'){
  const el=id=>document.getElementById(id);
  const money=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
  const gbp=x=>money.format(x);
  const keys=['net','tax','ni','pension','student','post'];
  function updateSalary(){
    const raw=el('salary').value.trim().replace(/^£\s*/,'');
    const gross=Number(raw.replaceAll(',',''));
    const invalid=!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw)||gross>10000000;
    const bad=el('sacrifice').value===''||!el('sacrifice').validity.valid;
    el('salary').setAttribute('aria-invalid',String(invalid));
    el('sacrifice').setAttribute('aria-invalid',String(bad));
    el('issue').textContent=invalid?'Enter a salary from £0 to £10,000,000, with up to two decimal places.':bad?'Enter a pension percentage between 0 and 100, with up to two decimal places.':'';
    el('figures').hidden=el('detailsPay').hidden=invalid||bad;
    if(invalid||bad)return;
    const r=salaryEstimate(gross,el('nation').value==='S',Number(el('sacrifice').value),Number(el('loan').value),el('pg').checked);
    const pct=x=>(gross?100*x/gross:0);
    el('monthNet').textContent=gbp(r.net/12);
    el('yearNet').textContent=gbp(r.net)+' a year';
    el('weekNet').textContent=gbp(r.net/52)+' a week';
    el('effective').textContent=pct(r.tax).toFixed(1)+'%';
    el('highest').textContent=(r.bands.filter(b=>b.amount>0).pop()?.rate||0)+'%';
    el('split').innerHTML=keys.map(k=>'<span class="s-'+k+'" style="width:'+pct(r[k])+'%"></span>').join('');
    for(const k of ['gross',...keys]){
      el(k+'M').textContent=gbp(r[k]/12);
      el(k+'Y').textContent=gbp(r[k]);
    }
    el('bands').innerHTML='<li>Personal Allowance available <strong>'+gbp(r.allowance)+'</strong></li>'+r.bands.map(b=>'<li><span>'+gbp(b.amount)+' at '+b.rate+'%</span><strong>'+gbp(b.tax)+'</strong></li>').join('');
  }
  el('payInputs').addEventListener('input',updateSalary);
  el('restorePay').addEventListener('click',()=>{for(const id of ['salary','sacrifice'])el(id).value=el(id).defaultValue;for(const id of ['nation','loan'])el(id).selectedIndex=0;el('pg').checked=false;updateSalary()});
  updateSalary();
}
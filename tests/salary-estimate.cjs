const assert = require('node:assert/strict');
const salary = require('../salary-calculator/pay.js');
assert.equal(salary(0).net,0);
assert.equal(salary(12570).tax,0);
assert.equal(salary(12576).ni,0);
assert.equal(salary(50268).ni,3015.36);
assert.equal(salary(50270).tax,7540);
assert.equal(salary(45000).net,35920.08);
assert.equal(salary(110000).allowance,7570);
assert.equal(salary(125140).tax,42516);
assert.equal(salary(125240).tax,42561);
assert.equal(salary(16537,true).tax,753.73);
assert.equal(salary(60000,true,5,2,true).net,37283.95);
assert.equal(salary(30000,false,0,1).student,276);
assert.equal(salary(30000,false,0,4).student,0);
assert.equal(salary(30000,false,0,5).student,444);
for (const region of [true,false]) for(let g=0;g<=250000;g+=137){
 const r=salary(g,region,3,2,true);
 assert.ok(r.net>=0 && Math.abs(r.net+r.tax+r.ni+r.student+r.post+r.pension-g)<.001);
}

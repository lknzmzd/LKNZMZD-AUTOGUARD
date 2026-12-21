import test from 'node:test';import assert from 'node:assert/strict';import {assess,validateCandidates,checks} from './purchase.mjs';
const base={id:'a',name:'Car',km:120000,price:1000000,repairs:200000,fees:30000,reserve:100000,checks:{}};
test('unknowns do not count as passes',()=>{const a=assess(base);assert.equal(a.score,null);assert.equal(a.coverage,0);assert.equal(a.totalBudget,1330000)});
test('pass and issue are weighted',()=>{const a=assess({...base,checks:{identity:'pass',engine:'issue'}});assert.equal(a.score,50);assert.equal(a.critical.length,1);assert.equal(a.coverage,Math.round(10/checks.reduce((x,y)=>x+y[2],0)*100))});
test('reject invalid amounts and results',()=>{assert.throws(()=>assess({...base,price:-1}));assert.throws(()=>assess({...base,checks:{engine:'excellent'}}))});
test('duplicate IDs rejected',()=>assert.throws(()=>validateCandidates([base,base])));
test('valid list accepted',()=>assert.equal(validateCandidates([base]).length,1));

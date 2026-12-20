import assert from 'node:assert/strict';
import {test} from 'node:test';
import {core} from './core.mjs';
import {validateFinance,ownership,compareScenario} from './finance.mjs';
const date='2026-12-20';
const profile=()=>({purchaseDate:'2025-01-01',purchaseKm:100000,purchaseCents:1000000,valuationDate:'2026-01-01',valuationKm:115000,valueCents:700000});
const expense=(id,vehicleId,date,category,cents)=>({id,vehicleId,date,category,cents,note:category});
const fuel=(id,vehicleId,date,odometer,cents)=>({id,vehicleId,date,odometer,cents,milliliters:50000,full:true});
const fixture=()=>{
 const state=core.empty();
 state.vehicles=[{id:'a',name:'Car A',odometer:117000,finance:profile()},{id:'b',name:'Car B',odometer:30000}];
 state.expenses=[expense('e1','a','2025-01-01','Repair',50000),expense('e2','a','2025-06-01','Maintenance',30000),
  expense('e3','a','2026-01-01','Finance interest & fees',20000),expense('e4','a','2025-12-01','Insurance',40000),
  expense('e5','a','2024-12-31','Repair',90000),expense('e6','a','2026-01-02','Tax',10000),expense('e7','b','2025-01-01','Repair',20000)];
 state.fuel=[fuel('f1','a','2025-07-01',110000,100000),fuel('f2','a','2026-01-02',116000,5000),fuel('f3','b','2025-07-01',20000,3000)];
 return core.validate(state);
};
const scenario=()=>({months:36,saleNow:700000,keepEnd:400000,keepMonthly:20000,keepOneOff:100000,
 replacementPrice:1400000,replacementEnd:900000,replacementMonthly:15000,replacementOneOff:50000});
test('v2 migration retains service and recurring reminder metadata, no fabricated profile',()=>{
 const old={version:2,vehicles:[{id:'v',name:'Old',odometer:100}],expenses:[{...expense('e','v','2026-01-01','Maintenance',0),serviceKm:120,workshop:'Workshop'}],
 fuel:[fuel('f','v','2026-01-01',130,1000)],reminders:[{id:'r',vehicleId:'v',title:'Oil',dueDate:'2026-01-01',dueKm:100,done:true,repeatMonths:12,repeatKm:10000,completedDate:'2026-01-01',completedKm:140}]};
 const migrated=core.migrate(old);assert.equal(migrated.version,3);assert.equal(migrated.vehicles[0].odometer,140);assert.equal(migrated.vehicles[0].finance,undefined);
 assert.deepEqual(migrated.expenses,old.expenses);assert.deepEqual(migrated.fuel,old.fuel);assert.deepEqual(migrated.reminders,old.reminders);assert.equal(old.version,2);
});
test('v3 roundtrip preserves profile and expenses verbatim',()=>{const s=fixture();assert.deepEqual(core.migrate(JSON.parse(JSON.stringify(s))),s)});
test('finance category is recognized in monthly reports',()=>assert.equal(core.report(fixture(),'a','2026-01').totals['Finance interest & fees'],20000));
test('profile is optional; missing profile does not invent depreciation',()=>assert.equal(ownership(fixture(),'b',date),null));
test('validate valid purchase to valuation window',()=>assert.deepEqual(validateFinance(profile()),profile()));
test('invalid or backwards dates rejected',()=>{
 for(const patch of [{purchaseDate:'2025-02-29'},{valuationDate:'2024-12-31'},{valuationDate:'not-date'}])assert.throws(()=>validateFinance({...profile(),...patch}));
});
test('invalid or reversed mileage rejected',()=>{
 for(const patch of [{purchaseKm:-1},{valuationKm:99999},{valuationKm:115000.5},{valuationKm:10000001}])assert.throws(()=>validateFinance({...profile(),...patch}));
});
test('invalid amount, negative value and free purchase rejected; zero resale accepted',()=>{
 for(const patch of [{purchaseCents:0},{valueCents:-1},{purchaseCents:1.5},{valueCents:'700000'}])assert.throws(()=>validateFinance({...profile(),...patch}));
 assert.equal(validateFinance({...profile(),valueCents:0}).valueCents,0);
});
test('v3 backup rejects incomplete/invalid profile and odometer conflict',()=>{
 const s=fixture();s.vehicles[0].finance={purchaseDate:'2025-01-01'};assert.throws(()=>core.migrate(s));
 s.vehicles[0].finance=profile();s.vehicles[0].odometer=100000;assert.throws(()=>core.migrate(s));
});
test('ownership cost includes only matching vehicle and inclusive valuation window',()=>{
 const r=ownership(fixture(),'a',date);
 assert.equal(r.recordedCents,240000);assert.equal(r.fuelCents,100000);assert.equal(r.expenseCents,140000);assert.equal(r.repairCents,50000);assert.equal(r.maintenanceCents,30000);assert.equal(r.financeCents,20000);
 assert.equal(r.depreciationCents,300000);assert.equal(r.ownershipCents,540000);assert.equal(r.entries,5);
});
test('normalized cost uses valuation mileage and elapsed days, not latest odometer',()=>{
 const r=ownership(fixture(),'a',date);assert.equal(r.distance,15000);assert.equal(r.days,365);assert.equal(r.centsPerKm,36);assert.equal(r.monthlyCents,Math.round(540000*365.25/12/365));assert.equal(r.annualCents,Math.round(540000*365.25/365));
});
test('repair analysis excludes unrelated amounts and avoids duplicate service expense',()=>{
 const r=ownership(fixture(),'a',date);assert.equal(r.repairToPurchase,5);assert.ok(Math.abs(r.serviceShare-100/3)<1e-10);
});
test('appreciation and negative estimated ownership cost are retained',()=>{
 const s=fixture();s.vehicles[0].finance.valueCents=1500000;const r=ownership(s,'a',date);
 assert.equal(r.depreciationCents,-500000);assert.equal(r.ownershipCents,-260000);assert.ok(r.centsPerKm<0);
});
test('short holding period suppresses annualization',()=>{
 const s=fixture();s.vehicles[0].finance.valuationDate='2025-01-30';const r=ownership(s,'a',date);assert.equal(r.days,29);assert.equal(r.annualCents,null);assert.equal(r.monthlyCents,null);
 s.vehicles[0].finance.valuationDate='2025-01-31';assert.notEqual(ownership(s,'a',date).annualCents,null);
});
test('same-day and zero distance do not divide by zero',()=>{
 const s=fixture();s.vehicles[0].finance.valuationDate='2025-01-01';s.vehicles[0].finance.valuationKm=100000;const r=ownership(s,'a',date);assert.equal(r.days,0);assert.equal(r.distance,0);assert.equal(r.centsPerKm,null);assert.equal(r.monthlyCents,null);
});
test('in-window conflicting fuel or service mileage suppresses cost per km',()=>{
 let s=fixture();s.fuel[0].odometer=120000;let r=ownership(s,'a',date);assert.equal(r.mileageConflict,true);assert.equal(r.centsPerKm,null);assert.equal(r.ownershipCents,540000);
 s=fixture();s.expenses[0].serviceKm=99999;assert.equal(ownership(s,'a',date).centsPerKm,null);
});
test('future valuation withheld and invalid today/unknown vehicle rejected',()=>{
 const s=fixture();assert.ok(ownership(s,'a','2025-12-31').unavailable);assert.throws(()=>ownership(s,'a','bad date'));assert.throws(()=>ownership(s,'missing',date));
});
test('empty logs explicitly report zero entries and unknown spending share',()=>{
 const s=fixture();s.expenses=[];s.fuel=[];const r=ownership(s,'a',date);assert.equal(r.entries,0);assert.equal(r.recordedCents,0);assert.equal(r.serviceShare,null);assert.equal(r.ownershipCents,300000);
});
test('scenario formula separates economic cost from upfront price-minus-sale',()=>{
 const r=compareScenario(scenario());assert.equal(r.keepValueLoss,300000);assert.equal(r.replaceValueLoss,500000);assert.equal(r.keepOperating,820000);assert.equal(r.replaceOperating,590000);assert.equal(r.keepCents,1120000);assert.equal(r.replaceCents,1090000);assert.equal(r.upfrontNetCents,700000);assert.equal(r.lower,'replace');assert.equal(r.differenceCents,-30000);
});
test('scenario excludes arbitrary past purchase/repair costs',()=>{
 assert.deepEqual(compareScenario({...scenario(),pastPurchase:99999999,pastRepair:99999999}),compareScenario(scenario()));
});
test('scenario ties and alternative winning sides',()=>{
 const p={...scenario(),months:12,saleNow:500000,keepEnd:300000,keepMonthly:10000,keepOneOff:0,replacementPrice:1000000,replacementEnd:800000,replacementMonthly:10000,replacementOneOff:0};
 assert.equal(compareScenario(p).lower,'equal');assert.equal(compareScenario({...p,replacementMonthly:20000}).lower,'keep');assert.equal(compareScenario({...p,replacementMonthly:5000}).lower,'replace');
});
test('scenario allows appreciation and cash released from cheaper replacement',()=>{
 const r=compareScenario({...scenario(),saleNow:900000,keepEnd:1000000,replacementPrice:500000,replacementEnd:650000});assert.equal(r.keepValueLoss,-100000);assert.equal(r.replaceValueLoss,-150000);assert.equal(r.upfrontNetCents,-400000);
});
test('scenario rejects missing fields, negative values, noninteger cents and invalid horizons',()=>{
 for(const patch of [{months:0},{months:121},{months:2.5},{keepEnd:undefined},{keepMonthly:-1},{saleNow:0.1},{replacementPrice:0},{replacementOneOff:1000000001}])assert.throws(()=>compareScenario({...scenario(),...patch}));
});
test('maximum horizon and amount arithmetic remains safe in integer cents',()=>{
 const p={months:120,saleNow:1000000000,keepEnd:0,keepMonthly:1000000000,keepOneOff:1000000000,replacementPrice:1000000000,replacementEnd:0,replacementMonthly:1000000000,replacementOneOff:1000000000};
 const r=compareScenario(p);assert.ok(Number.isSafeInteger(r.keepCents));assert.equal(r.keepCents,122000000000);assert.equal(r.lower,'equal');
});

// Purchase assessment is advisory, not a mechanical diagnosis.
export const checks=[
 ['identity','VIN and registration match',5],['title','Ownership and liens verified',5],
 ['history','Service and accident history reviewed',4],['body','Body, rust and paint inspected',4],
 ['engine','Engine and cooling checked',5],['transmission','Transmission and drivetrain checked',5],
 ['brakes','Brakes, tires and suspension checked',5],['electronics','Lights, diagnostics and electronics checked',4],
 ['drive','Cold start and road test completed',5],['inspection','Independent inspection completed',5]
];
export function assess(c){
 if(!c||typeof c!=='object')throw Error('Missing candidate');
 const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
 if(typeof c.name!=='string'||!c.name.trim()||c.name.length>120)throw Error('Enter a vehicle name');
 if(!money(c.price)||c.price===0||!money(c.repairs)||!money(c.fees)||!money(c.reserve))throw Error('Invalid cost');
 if(!Number.isSafeInteger(c.km)||c.km<0||c.km>10000000)throw Error('Invalid mileage');
 const statuses=c.checks||{};
 for(const key of Object.keys(statuses))if(!checks.some(x=>x[0]===key)||!['pass','issue','unknown'].includes(statuses[key]))throw Error('Invalid inspection result');
 let assessed=0,passed=0,issues=0,unknown=0;
 for(const [key,,weight] of checks){const s=statuses[key]||'unknown';if(s==='unknown')unknown+=weight;else{assessed+=weight;if(s==='pass')passed+=weight;else issues+=weight}}
 const total=checks.reduce((a,x)=>a+x[2],0);
 const score=assessed?Math.round(passed/assessed*100):null;
 return {score,coverage:Math.round(assessed/total*100),issues,unknown,totalBudget:c.price+c.repairs+c.fees+c.reserve,unverified:checks.filter(x=>(statuses[x[0]]||'unknown')==='unknown').map(x=>x[1]),critical:checks.filter(x=>x[2]===5&&statuses[x[0]]==='issue').map(x=>x[1])};
}
export function validateCandidates(list){if(!Array.isArray(list)||list.length>100)throw Error('Invalid candidate list');const ids=new Set();for(const c of list){if(typeof c.id!=='string'||c.id.length>100||ids.has(c.id))throw Error('Invalid candidate ID');ids.add(c.id);assess(c)}return list}

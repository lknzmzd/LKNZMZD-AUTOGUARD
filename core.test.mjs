import {core} from './core.mjs';
function runChecks(c){
 const tests=[];function check(n,f){f();tests.push(n)}function eq(a,b){if(a!==b)throw Error(`${a} != ${b}`)}function rejects(f){let ok=false;try{f()}catch{ok=true}if(!ok)throw Error("Expected rejection")}
 const v={id:"v",name:"Demo",odometer:100};
 const s=c.empty();s.vehicles.push(v);
 const f=(id,odo,ml,full)=>({id,vehicleId:"v",date:"2026-01-01",odometer:odo,milliliters:ml,cents:1000,full});
 check("empty state",()=>eq(c.validate(c.empty()).version,3));
 check("valid state",()=>eq(c.validate(s),s));
 check("money exact",()=>eq(c.money("12.34"),1234));
 check("money invalid",()=>rejects(()=>c.money("12.345")));
 check("zero money",()=>rejects(()=>c.money("0")));
 check("liters exact",()=>eq(c.liters("42.125"),42125));
 check("invalid liters",()=>rejects(()=>c.liters("-1")));
 check("no measurement with one fill",()=>eq(c.consumption([f("1",100,50000,true)]).lPer100,null));
 check("partial fill accumulation",()=>eq(c.consumption([f("1",100,50000,true),f("2",300,20000,false),f("3",600,30000,true)]).lPer100,10));
 check("trailing partial excluded",()=>eq(c.consumption([f("1",100,50000,true),f("2",600,50000,true),f("3",700,20000,false)]).lPer100,10));
 check("out-of-order logs",()=>eq(c.consumption([f("2",600,50000,true),f("1",100,50000,true)]).lPer100,10));
 check("zero distance",()=>eq(c.consumption([f("1",100,50000,true),f("2",100,50000,true)]).lPer100,null));
 check("unknown vehicle",()=>rejects(()=>c.validate({...s,fuel:[{...f("1",100,50000,true),vehicleId:"x"}]})));
 check("duplicate id",()=>rejects(()=>c.validate({...s,vehicles:[v,v]})));
 check("invalid calendar date",()=>rejects(()=>c.validate({...s,fuel:[{...f("1",100,50000,true),date:"2026-02-30"}]})));
 check("expenses plus fuel",()=>eq(c.summary({...s,fuel:[f("1",100,50000,true)],expenses:[{vehicleId:"v",cents:300}]}, "v").total,1300));
 check("odometer due",()=>eq(c.reminderStatus({done:false,dueKm:100,dueDate:null},"2026-01-01",100),"Due"));
 check("date upcoming",()=>eq(c.reminderStatus({done:false,dueKm:null,dueDate:"2026-01-15"},"2026-01-01",0),"Upcoming"));
 check("completed takes precedence",()=>eq(c.reminderStatus({done:true,dueKm:0,dueDate:null},"2026-01-01",100),"Completed"));
 check("reminder requires deadline",()=>rejects(()=>c.validate({...s,reminders:[{id:"r",vehicleId:"v",title:"Test",dueDate:null,dueKm:null,done:false}]})));
 return tests;
}
const checks=runChecks(core); for(const name of checks) console.log('PASS '+name); console.log(checks.length+' checks passed');

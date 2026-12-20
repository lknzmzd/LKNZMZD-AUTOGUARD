import {validateFinance} from './finance.mjs';
export function createCore(){
 const fail=m=>{throw new Error(m)};
 const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 const str=(x,max=120)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
 const int=(x,min=0,max=1000000000)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const cats=["Maintenance","Repair","Insurance","Tax","Inspection","Parking","Other","Finance interest & fees"];
 const serviceCats=["Maintenance","Repair"];
 const isService=r=>serviceCats.includes(r.category);
 const recurring=r=>r.repeatMonths!=null||r.repeatKm!=null;
 const empty=()=>({version:3,vehicles:[],expenses:[],fuel:[],reminders:[]});
 function validate(s){
  if(!obj(s)||s.version!==3)fail("Unsupported backup version");
  const ids=new Set(), vehicleIds=new Set();
  for(const key of ["vehicles","expenses","fuel","reminders"]){
   if(!Array.isArray(s[key])||s[key].length>10000)fail("Invalid "+key);
   for(const r of s[key]){
    if(!obj(r)||!str(r.id,100)||ids.has(r.id))fail("Invalid or duplicate ID");
    ids.add(r.id);
    if(key==="vehicles"){if(!str(r.name)||!int(r.odometer,0,10000000))fail("Invalid vehicle");if(r.finance!=null){validateFinance(r.finance);if(r.finance.valuationKm>r.odometer)fail("Valuation mileage exceeds recorded odometer");}vehicleIds.add(r.id);continue;}
    if(!vehicleIds.has(r.vehicleId))fail("Unknown vehicle");
    if(key==="expenses"&&(!date(r.date)||!cats.includes(r.category)||!int(r.cents,isService(r)?0:1)||!str(r.note,300)))fail("Invalid expense");
    if(key==="expenses"&&r.serviceKm!=null&&(!isService(r)||!int(r.serviceKm,0,10000000)))fail("Invalid service mileage");
    if(key==="expenses"&&r.workshop!=null&&(!isService(r)||!str(r.workshop,120)))fail("Invalid workshop");
    if(key==="fuel"&&(!date(r.date)||!int(r.odometer,0,10000000)||!int(r.milliliters,1,1000000)||!int(r.cents,1)||typeof r.full!=="boolean"))fail("Invalid fuel entry");
    if(key==="reminders"&&(!str(r.title)||!(r.dueDate===null||date(r.dueDate))||!(r.dueKm===null||int(r.dueKm,0,10000000))||(r.dueDate===null&&r.dueKm===null)||typeof r.done!=="boolean"))fail("Invalid reminder");
    if(key==="reminders"){
      if(r.repeatMonths!=null&&!int(r.repeatMonths,1,120))fail("Invalid repeat months");
      if(r.repeatKm!=null&&!int(r.repeatKm,1,10000000))fail("Invalid repeat kilometers");
      if(recurring(r)&&((r.dueDate!==null)!==(r.repeatMonths!=null)||(r.dueKm!==null)!==(r.repeatKm!=null)))fail("Each deadline needs its matching repeat interval");
      if(r.completedDate!=null&&(!r.done||!date(r.completedDate)))fail("Invalid completion date");
      if(r.completedKm!=null&&(!r.done||!int(r.completedKm,0,10000000)))fail("Invalid completion mileage");
    }
   }
  }
  return s;
 }
 function highestMileage(s,id){
  const v=s.vehicles.find(v=>v.id===id);if(!v)fail("Unknown vehicle");
  return Math.max(v.odometer,v.finance?.valuationKm??0,...s.fuel.filter(f=>f.vehicleId===id).map(f=>f.odometer),...s.expenses.filter(e=>e.vehicleId===id&&e.serviceKm!=null).map(e=>e.serviceKm),...s.reminders.filter(r=>r.vehicleId===id&&r.completedKm!=null).map(r=>r.completedKm));
 }
 function migrate(s){
  if(!obj(s))fail("Invalid backup");
  if(s.version===3)return validate(s);
  if(s.version!==1&&s.version!==2)fail("Unsupported backup version");
  const fields={vehicles:["id","name","odometer"],expenses:["id","vehicleId","date","category","cents","note"],fuel:["id","vehicleId","date","odometer","milliliters","cents","full"],reminders:["id","vehicleId","title","dueDate","dueKm","done"]};
  if(s.version===2){
   fields.expenses.push("serviceKm","workshop");
   fields.reminders.push("repeatMonths","repeatKm","completedDate","completedKm");
  }
  const next=empty();
  for(const [key,names] of Object.entries(fields)){
   if(!Array.isArray(s[key])||s[key].length>10000)fail("Invalid "+key);
   next[key]=s[key].map(r=>{if(!obj(r))fail("Invalid record");return Object.fromEntries(names.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]]))});
  }
  validate(next);
  if(next.expenses.some(e=>e.category==="Finance interest & fees"||(s.version===1&&e.cents===0)))fail("Invalid legacy expense");
  const byId=new Map(next.vehicles.map(v=>[v.id,v]));
  for(const f of next.fuel){const v=byId.get(f.vehicleId);v.odometer=Math.max(v.odometer,f.odometer);}
  for(const e of next.expenses)if(e.serviceKm!=null){const v=byId.get(e.vehicleId);v.odometer=Math.max(v.odometer,e.serviceKm);}
  for(const r of next.reminders)if(r.completedKm!=null){const v=byId.get(r.vehicleId);v.odometer=Math.max(v.odometer,r.completedKm);}
  return next;
 }
 function money(x,allowZero=false){if(typeof x==="string")x=x.replace(",",".");if(typeof x!=="string"||!/^\d{1,8}(\.\d{1,2})?$/.test(x))fail("Use a positive amount with up to 2 decimals");const [a,b=""]=x.split(".");const cents=Number(a)*100+Number(b.padEnd(2,"0"));if(!int(cents,allowZero?0:1))fail("Amount out of range");return cents;}
 function liters(x){if(typeof x==="string")x=x.replace(",",".");if(typeof x!=="string"||!/^\d{1,4}(\.\d{1,3})?$/.test(x))fail("Invalid liters");const [a,b=""]=x.split(".");const n=Number(a)*1000+Number(b.padEnd(3,"0"));if(!int(n,1,1000000))fail("Liters out of range");return n;}
 function consumption(entries){
  const sorted=[...entries].sort((a,b)=>a.odometer-b.odometer||a.date.localeCompare(b.date));
  if(sorted.some((f,i)=>i>0&&(f.odometer===sorted[i-1].odometer||f.date<sorted[i-1].date)))return {km:0,segments:0,lPer100:null,warning:"Check duplicate mileage or inconsistent fuel dates."};
  let start=null, ml=0, km=0, measured=0, segments=0;
  for(const f of sorted){
   if(start!==null)ml+=f.milliliters;
   if(f.full){
    if(start!==null&&f.odometer>start){km+=f.odometer-start;measured+=ml;segments++;}
    start=f.odometer;ml=0;
   }
  }
  return {km,segments,lPer100:km?measured/1000/km*100:null,warning:null};
 }
 function summary(s,id){
  const v=s.vehicles.find(v=>v.id===id);if(!v)fail("Unknown vehicle");
  const es=s.expenses.filter(e=>e.vehicleId===id),fs=s.fuel.filter(e=>e.vehicleId===id);
  const fuel=fs.reduce((a,e)=>a+e.cents,0),expenses=es.reduce((a,e)=>a+e.cents,0);
  return {fuel,expenses,total:fuel+expenses,odometer:highestMileage(s,id),...consumption(fs)};
 }
 function reminderStatus(r,today,km){if(r.done)return "Completed";if((r.dueDate!==null&&r.dueDate<=today)||(r.dueKm!==null&&r.dueKm<=km))return "Due";if((r.dueDate!==null&&Date.parse(r.dueDate)-Date.parse(today)<=30*86400000)||(r.dueKm!==null&&r.dueKm-km<=500))return "Upcoming";return "Planned";}
 function report(s,id,month){
  if(typeof month!=="string"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail("Select a valid month");
  if(!s.vehicles.some(v=>v.id===id))fail("Unknown vehicle");
  const totals=Object.fromEntries([...cats,"Fuel"].map(c=>[c,0]));let entries=0,fuelMl=0;
  for(const e of s.expenses)if(e.vehicleId===id&&e.date.slice(0,7)===month){totals[e.category]+=e.cents;entries++}
  for(const f of s.fuel)if(f.vehicleId===id&&f.date.slice(0,7)===month){totals.Fuel+=f.cents;fuelMl+=f.milliliters;entries++}
  return {month,totals,total:Object.values(totals).reduce((a,b)=>a+b,0),entries,fuelMl};
 }
 function addMonths(day,months){
  if(!date(day)||!int(months,1,120))fail("Invalid recurrence");
  const d=new Date(day+"T00:00:00Z"),original=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
  const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1,0);
  d.setUTCDate(Math.min(original,end.getUTCDate()));
  const next=d.toISOString().slice(0,10);if(!date(next))fail("Next deadline outside supported calendar");return next;
 }
 function completeReminder(s,id,today,newId){
  validate(s);const r=s.reminders.find(r=>r.id===id);
  if(!r||r.done||!date(today))fail("Reminder cannot be completed");
  const km=highestMileage(s,r.vehicleId),next=structuredClone(s);
  Object.assign(next.reminders.find(r=>r.id===id),{done:true,completedDate:today,completedKm:km});
  if(recurring(r))next.reminders.push({id:newId,vehicleId:r.vehicleId,title:r.title,done:false,dueDate:r.repeatMonths==null?null:addMonths(today,r.repeatMonths),dueKm:r.repeatKm==null?null:km+r.repeatKm,repeatMonths:r.repeatMonths??null,repeatKm:r.repeatKm??null});
  return validate(next);
 }
 function reopenReminder(s,id){
  const next=structuredClone(s),r=next.reminders.find(r=>r.id===id);
  if(!r||!r.done||recurring(r))fail("Only completed one-time reminders can be reopened");
  r.done=false;delete r.completedDate;delete r.completedKm;return validate(next);
 }
 return {empty,validate,migrate,money,liters,summary,consumption,reminderStatus,cats,serviceCats,isService,recurring,highestMileage,report,addMonths,completeReminder,reopenReminder};
}
export const core = createCore();

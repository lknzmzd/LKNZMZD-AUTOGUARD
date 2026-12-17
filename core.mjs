export function createCore(){
 const fail=m=>{throw new Error(m)};
 const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 const str=(x,max=120)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
 const int=(x,min=0,max=1000000000)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const cats=["Maintenance","Repair","Insurance","Tax","Inspection","Parking","Other"];
 const empty=()=>({version:1,vehicles:[],expenses:[],fuel:[],reminders:[]});
 function validate(s){
  if(!obj(s)||s.version!==1)fail("Unsupported backup version");
  const ids=new Set(), vehicleIds=new Set();
  for(const key of ["vehicles","expenses","fuel","reminders"]){
   if(!Array.isArray(s[key])||s[key].length>10000)fail("Invalid "+key);
   for(const r of s[key]){
    if(!obj(r)||!str(r.id,100)||ids.has(r.id))fail("Invalid or duplicate ID");
    ids.add(r.id);
    if(key==="vehicles"){if(!str(r.name)||!int(r.odometer,0,10000000))fail("Invalid vehicle");vehicleIds.add(r.id);continue;}
    if(!vehicleIds.has(r.vehicleId))fail("Unknown vehicle");
    if(key==="expenses"&&(!date(r.date)||!cats.includes(r.category)||!int(r.cents,1)||!str(r.note,300)))fail("Invalid expense");
    if(key==="fuel"&&(!date(r.date)||!int(r.odometer,0,10000000)||!int(r.milliliters,1,1000000)||!int(r.cents,1)||typeof r.full!=="boolean"))fail("Invalid fuel entry");
    if(key==="reminders"&&(!str(r.title)||!(r.dueDate===null||date(r.dueDate))||!(r.dueKm===null||int(r.dueKm,0,10000000))||(r.dueDate===null&&r.dueKm===null)||typeof r.done!=="boolean"))fail("Invalid reminder");
   }
  }
  return s;
 }
 function money(x){if(typeof x!=="string"||!/^\d{1,8}(\.\d{1,2})?$/.test(x))fail("Use a positive amount with up to 2 decimals");const [a,b=""]=x.split(".");const cents=Number(a)*100+Number(b.padEnd(2,"0"));if(!int(cents,1))fail("Amount out of range");return cents;}
 function liters(x){if(typeof x!=="string"||!/^\d{1,4}(\.\d{1,3})?$/.test(x))fail("Invalid liters");const [a,b=""]=x.split(".");const n=Number(a)*1000+Number(b.padEnd(3,"0"));if(!int(n,1,1000000))fail("Liters out of range");return n;}
 function consumption(entries){
  const sorted=[...entries].sort((a,b)=>a.odometer-b.odometer||a.date.localeCompare(b.date));
  let start=null, ml=0, km=0, measured=0, segments=0;
  for(const f of sorted){
   if(start!==null)ml+=f.milliliters;
   if(f.full){
    if(start!==null&&f.odometer>start){km+=f.odometer-start;measured+=ml;segments++;}
    start=f.odometer;ml=0;
   }
  }
  return {km,segments,lPer100:km?measured/1000/km*100:null};
 }
 function summary(s,id){
  const v=s.vehicles.find(v=>v.id===id);if(!v)fail("Unknown vehicle");
  const es=s.expenses.filter(e=>e.vehicleId===id),fs=s.fuel.filter(e=>e.vehicleId===id);
  const fuel=fs.reduce((a,e)=>a+e.cents,0),expenses=es.reduce((a,e)=>a+e.cents,0);
  return {fuel,expenses,total:fuel+expenses,odometer:Math.max(v.odometer,...fs.map(f=>f.odometer)),...consumption(fs)};
 }
 function reminderStatus(r,today,km){if(r.done)return "Completed";if((r.dueDate!==null&&r.dueDate<=today)||(r.dueKm!==null&&r.dueKm<=km))return "Due";if((r.dueDate!==null&&Date.parse(r.dueDate)-Date.parse(today)<=30*86400000)||(r.dueKm!==null&&r.dueKm-km<=500))return "Upcoming";return "Planned";}
 return {empty,validate,money,liters,summary,consumption,reminderStatus,cats};
}
export const core = createCore();

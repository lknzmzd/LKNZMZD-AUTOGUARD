import {core} from './core.mjs';
const $=id=>document.getElementById(id);
const key='lknzmzd.autoguard.v1';
let state=core.empty(),active='',blocked=false;
const report=m=>{$('notice').textContent=m};
const localDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fmt=c=>new Intl.NumberFormat('en-DE',{style:'currency',currency:'EUR'}).format(c/100);
const uid=()=>crypto.randomUUID();
function persist(next){core.validate(next);localStorage.setItem(key,JSON.stringify(next));state=next;blocked=false;render();}
function mutate(fn){if(blocked)throw Error('Storage could not be loaded. Import a valid backup before changing data.');const next=structuredClone(state);fn(next);persist(next);}
try{const raw=localStorage.getItem(key);if(raw)state=core.validate(JSON.parse(raw));}catch(e){blocked=true;report('Saved data could not be read. Changes are blocked until a valid backup is imported.');}
function form(id,fn){$(id).addEventListener('submit',e=>{e.preventDefault();try{fn(Object.fromEntries(new FormData(e.target)));e.target.reset();setDates();report('Saved locally.');}catch(err){report(err.message);}})}
const km=x=>{if(typeof x!=='string'||!/^\d+$/.test(x))throw Error('Enter whole kilometers');return Number(x)};
const vehicleId=()=>{if(!active)throw Error('Select a vehicle');return active};
form('vehicle',d=>{const id=uid();mutate(s=>s.vehicles.push({id,name:d.name.trim(),odometer:km(d.odometer)}));active=id;render()});
form('odometer',d=>{const n=km(d.odometer);if(n<core.summary(state,vehicleId()).odometer)throw Error('New odometer cannot be below recorded mileage');mutate(s=>{s.vehicles.find(v=>v.id===active).odometer=n})});
form('expense',d=>mutate(s=>s.expenses.push({id:uid(),vehicleId:vehicleId(),date:d.date,category:d.category,cents:core.money(d.amount),note:d.note.trim()})));
form('fuel',d=>mutate(s=>s.fuel.push({id:uid(),vehicleId:vehicleId(),date:d.date,odometer:km(d.odometer),milliliters:core.liters(d.liters),cents:core.money(d.amount),full:d.full==='on'})));
form('reminder',d=>mutate(s=>s.reminders.push({id:uid(),vehicleId:vehicleId(),title:d.title.trim(),dueDate:d.dueDate||null,dueKm:d.dueKm===''?null:km(d.dueKm),done:false})));
function setDates(){for(const el of document.querySelectorAll('input[name=date]'))if(!el.value)el.value=localDay();}
function action(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{try{fn();report('Saved locally.')}catch(e){report(e.message)}};return b;}
function list(id,rows,describe,extra,key){const ul=$(id);ul.replaceChildren();if(!rows.length){const li=document.createElement('li');li.textContent='No records yet.';ul.append(li);return;}for(const r of rows){const li=document.createElement('li'),span=document.createElement('span');span.textContent=describe(r);li.append(span);if(extra)li.append(extra(r));li.append(action('Delete',()=>{if(confirm('Delete this record?'))mutate(s=>{s[key]=s[key].filter(x=>x.id!==r.id)})}));ul.append(li)}}
function render(){
 if(!state.vehicles.some(v=>v.id===active))active=state.vehicles[0]?.id||'';
 $('active').replaceChildren(...state.vehicles.map(v=>new Option(v.name,v.id)));$('active').value=active;$('workspace').hidden=!active;if(!active)return;
 const m=core.summary(state,active), metrics=[['Recorded costs',fmt(m.total)],['Fuel',fmt(m.fuel)],['Other expenses',fmt(m.expenses)],['Odometer',m.odometer.toLocaleString()+' km'],['Fuel economy',m.lPer100===null?'Not enough data':m.lPer100.toFixed(2)+' L/100 km']];
 $('metrics').replaceChildren(...metrics.map(([label,value])=>{const div=document.createElement('div'),strong=document.createElement('strong');div.className='metric';div.textContent=label;strong.textContent=value;div.append(strong);return div}));
 const rows=k=>state[k].filter(r=>r.vehicleId===active).reverse();
 list('expenses',rows('expenses'),r=>r.date+' · '+r.category+' · '+r.note+' · '+fmt(r.cents),null,'expenses');
 list('fuelList',rows('fuel'),r=>r.date+' · '+r.odometer+' km · '+r.milliliters/1000+' L · '+fmt(r.cents)+(r.full?' · Full':' · Partial'),null,'fuel');
 list('reminders',rows('reminders'),r=>core.reminderStatus(r,localDay(),m.odometer)+' · '+r.title+(r.dueDate?' · '+r.dueDate:'')+(r.dueKm!==null?' · '+r.dueKm+' km':''),r=>action(r.done?'Reopen':'Complete',()=>mutate(s=>{const item=s.reminders.find(x=>x.id===r.id);item.done=!item.done})),'reminders');
}
$('active').onchange=e=>{active=e.target.value;render()};
$('categories').replaceChildren(...core.cats.map(c=>new Option(c,c)));
$('export').onclick=()=>{try{const raw=blocked?localStorage.getItem(key):JSON.stringify(state,null,2);if(raw===null)throw Error('No backup data available');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='autoguard-'+localDay()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){report(e.message)}};
$('import').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>5000000)throw Error('Backup exceeds 5 MB');const next=core.validate(JSON.parse(await f.text()));if(confirm('Replace all existing AutoGuard records? Export a backup first if needed.')){persist(next);report('Backup imported.')}}catch(err){report(err.message)}finally{e.target.value=''}};
setDates();render();
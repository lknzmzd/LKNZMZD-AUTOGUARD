import {core} from './core.mjs';
const $=id=>document.getElementById(id), key='lknzmzd.autoguard.v1';
let state=core.empty(),active='',snapshot=null,blocked=false;
const edits=new Map(), uid=()=>crypto.randomUUID();
const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fmt=c=>new Intl.NumberFormat('en-DE',{style:'currency',currency:'EUR'}).format(c/100);
const num=n=>new Intl.NumberFormat('en-DE').format(n);
const report=(m,error=false)=>{$('notice').textContent=m;$('notice').classList.toggle('error',error)};
const km=x=>{if(typeof x!=='string'||!/^\d+$/.test(x))throw Error('Use whole kilometers or months');return Number(x)};
const optional=x=>x===''?null:km(x);
const rows=k=>state[k].filter(r=>r.vehicleId===active);
const today=day();
try{snapshot=localStorage.getItem(key);if(snapshot!==null){const old=JSON.parse(snapshot);state=core.migrate(old);if(old.version===1)report('Existing records loaded. Your next save upgrades them to the new format.')}}catch{blocked=true;report('Saved data could not be read. Export the original data or import a valid backup before saving.',true)}
function persist(next,recover=false){
 if(blocked&&!recover)throw Error('Import a valid backup or reload before making changes.');
 core.validate(next);
 if(localStorage.getItem(key)!==snapshot)throw Error('Data changed in another tab. Reload before saving.');
 const raw=JSON.stringify(next);localStorage.setItem(key,raw);snapshot=raw;state=next;blocked=false;
}
function mutate(fn){if(blocked)throw Error('Import a valid backup or reload before making changes.');const next=structuredClone(state);fn(next);persist(next)}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)report('Data changed in another tab. Reload before editing.',true)});
const defs={vehicle:['vehicles','Add vehicle'],expense:['expenses','Add expense'],fuel:['fuel','Log refueling'],reminder:['reminders','Add reminder']};
function visibility(){
 const service=core.serviceCats.includes($('categories').value),repeat=$('repeat').checked;
 for(const [id,visible] of [['serviceFields',service],['repeatFields',repeat]]){
  $(id).hidden=!visible;for(const input of $(id).querySelectorAll('input'))input.disabled=!visible;
 }
}
function reset(id){
 const form=$(id);form.reset();edits.delete(id);
 if(form.elements.namedItem('date'))form.elements.date.value=day();
 form.querySelector('[type=submit]').textContent=defs[id][1];form.querySelector('.cancel').hidden=true;visibility();
}
const resetAll=()=>Object.keys(defs).forEach(reset);
function upsert(s,key,row,edit){if(!edit){s[key].push(row);return}const i=s[key].findIndex(x=>x.id===edit);if(i<0)throw Error('Record no longer exists');s[key][i]=row}
function preserve(s,id){s.vehicles.find(v=>v.id===id).odometer=core.highestMileage(s,id)}
function bind(id,fn){
 const f=$(id);f.onsubmit=e=>{e.preventDefault();try{if(fn(Object.fromEntries(new FormData(f)),edits.get(id))===false)return;reset(id);render();report('Saved locally.')}catch(err){report(err.message,true)}};
 f.querySelector('.cancel').onclick=()=>reset(id);
}
bind('vehicle',(d,edit)=>{
 const id=edit||uid(),n=km(d.odometer);
 if(edit&&n<core.highestMileage(state,id)){
  const candidate=structuredClone(state);candidate.vehicles.find(v=>v.id===id).odometer=n;
  if(core.highestMileage(candidate,id)>n)throw Error('Correct higher historical mileage entries first.');
  if(!confirm('Reduce current odometer? Do this only to correct an error.'))return false;
 }
 mutate(s=>upsert(s,'vehicles',{id,name:d.name.trim(),odometer:n},edit));
 if(active!==id){active=id;for(const name of ['expense','fuel','reminder'])reset(name)}
});
bind('expense',(d,edit)=>{
 if(!active)throw Error('Select a vehicle');
 const service=core.serviceCats.includes(d.category);
 mutate(s=>{preserve(s,active);upsert(s,'expenses',{id:edit||uid(),vehicleId:active,date:d.date,category:d.category,cents:core.money(d.amount,service),note:d.note.trim(),serviceKm:service?optional(d.serviceKm):null,workshop:service?d.workshop.trim()||null:null},edit);preserve(s,active)});
});
bind('fuel',(d,edit)=>{
 if(!active)throw Error('Select a vehicle');
 mutate(s=>{preserve(s,active);upsert(s,'fuel',{id:edit||uid(),vehicleId:active,date:d.date,odometer:km(d.odometer),milliliters:core.liters(d.liters),cents:core.money(d.amount),full:d.full==='on'},edit);preserve(s,active)});
});
bind('reminder',(d,edit)=>{
 if(!active)throw Error('Select a vehicle');
 const repeat=d.repeat==='on';if(repeat&&d.repeatMonths===''&&d.repeatKm==='')throw Error('Enter a repeat interval or disable repeat.');
 mutate(s=>{
  if(edit&&s.reminders.find(r=>r.id===edit)?.done)throw Error('Reopen a one-time completed reminder before editing.');
  upsert(s,'reminders',{id:edit||uid(),vehicleId:active,title:d.title.trim(),dueDate:d.dueDate||null,dueKm:optional(d.dueKm),done:false,repeatMonths:repeat?optional(d.repeatMonths):null,repeatKm:repeat?optional(d.repeatKm):null},edit);
 });
});
function showView(id){for(const v of document.querySelectorAll('.view'))v.hidden=v.id!==id;for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===id))}
document.querySelector('nav').onclick=e=>{const b=e.target.closest('button[data-view]');if(b)showView(b.dataset.view)};
$('openMaintenance').onclick=()=>showView('maintenanceView');
$('logService').onclick=()=>{if(edits.has('expense')&&!confirm('Discard current expense edit?'))return;reset('expense');$('categories').value='Maintenance';visibility();showView('expensesView');$('expense').elements.date.focus()};
function startEdit(id,r){
 if(edits.has(id)&&edits.get(id)!==r.id&&!confirm('Discard current edit?'))return;
 const f=$(id);reset(id);edits.set(id,r.id);
 const fields=id==='vehicle'?{name:r.name,odometer:core.highestMileage(state,r.id)}:id==='expense'?{date:r.date,category:r.category,amount:(r.cents/100).toFixed(2),note:r.note,serviceKm:r.serviceKm,workshop:r.workshop}:id==='fuel'?{date:r.date,odometer:r.odometer,liters:r.milliliters/1000,amount:(r.cents/100).toFixed(2),full:r.full}:{title:r.title,dueDate:r.dueDate,dueKm:r.dueKm,repeat:core.recurring(r),repeatMonths:r.repeatMonths,repeatKm:r.repeatKm};
 for(const [name,value] of Object.entries(fields)){const input=f.elements.namedItem(name);if(input.type==='checkbox')input.checked=Boolean(value);else input.value=value??''}
 visibility();f.querySelector('[type=submit]').textContent='Save changes';f.querySelector('.cancel').hidden=false;
 const view={expense:'expensesView',fuel:'fuelView',reminder:'maintenanceView'}[id];if(view)showView(view);
 f.scrollIntoView({block:'nearest'});f.querySelector('input').focus();
}
$('editVehicle').onclick=()=>{const v=state.vehicles.find(v=>v.id===active);if(v)startEdit('vehicle',v)};
$('deleteVehicle').onclick=()=>{const v=state.vehicles.find(v=>v.id===active);if(!v||!confirm('Delete '+v.name+' and all its expenses, fuel logs and reminders? This cannot be undone without a backup.'))return;try{mutate(s=>{s.vehicles=s.vehicles.filter(x=>x.id!==v.id);for(const k of ['expenses','fuel','reminders'])s[k]=s[k].filter(x=>x.vehicleId!==v.id)});resetAll();active=state.vehicles[0]?.id||'';render();report('Vehicle deleted.')}catch(e){report(e.message,true)}};
$('active').onchange=e=>{if(edits.size&&!confirm('Switch vehicle and discard unsaved edits?')){e.target.value=active;return}active=e.target.value;resetAll();render()};
$('categories').replaceChildren(...core.cats.map(c=>new Option(c,c)));
$('expenseFilter').append(...core.cats.map(c=>new Option(c,c)));
$('categories').onchange=visibility;$('repeat').onchange=visibility;
$('expenseFilter').onchange=render;$('reminderFilter').onchange=render;
$('month').value=today.slice(0,7);$('month').onchange=()=>{if(!$('month').value||!$('month').validity.valid)$('month').value=day().slice(0,7);render()};
function node(tag,text,className){const el=document.createElement(tag);if(className)el.className=className;el.textContent=text;return el}
function action(label,fn,kind='secondary'){const b=node('button',label,kind);b.type='button';b.onclick=()=>{try{fn()}catch(e){report(e.message,true)}};return b}
function remove(r,key,form){if(!confirm('Delete this record?'))return;mutate(s=>{preserve(s,active);s[key]=s[key].filter(x=>x.id!==r.id)});if(edits.get(form)===r.id)reset(form);render();report('Record deleted.')}
function list(id,records,describe,actions,message='No records yet.'){
 const ul=$(id);ul.replaceChildren();
 if(!records.length){ul.append(node('li',message,'muted'));return}
 for(const r of records){const li=document.createElement('li'),info=node('div','','record-info'),controls=node('div','','record-actions'),d=describe(r);
 if(d.status)info.append(node('span',d.status,'status '+d.status));info.append(node('strong',d.title),node('small',d.detail));controls.append(...actions(r));li.append(info,controls);ul.append(li)}
}
function bar(label,value,max){const row=node('div','','bar-row'),meter=document.createElement('meter');meter.min=0;meter.max=Math.max(1,max);meter.value=value;meter.setAttribute('aria-label',label+' '+fmt(value));row.append(node('span',label),meter,node('strong',fmt(value)));return row}
function reports(m){
 const selected=$('month').value||day().slice(0,7),r=core.report(state,active,selected);
 $('monthlyTotal').replaceChildren(node('strong',fmt(r.total)),node('p',r.entries+' records · '+num(r.fuelMl/1000)+' L purchased','muted'));
 const categories=Object.entries(r.totals).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
 $('breakdown').replaceChildren(...(categories.length?categories.map(([label,value])=>bar(label,value,r.total)):[node('p','No recorded costs for this month.','muted')]));
 const [y,mo]=selected.split('-').map(Number),periods=[];
 for(let i=5;i>=0;i--){const n=y*12+mo-1-i;if(n<0)continue;const month=String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');periods.push(core.report(state,active,month))}
 const max=Math.max(0,...periods.map(p=>p.total));$('trend').replaceChildren(...periods.map(p=>bar(p.month,p.total,max)));
 const due=rows('reminders').filter(r=>['Due','Upcoming'].includes(core.reminderStatus(r,day(),m.odometer))).sort((a,b)=>Number(core.reminderStatus(b,day(),m.odometer)==='Due')-Number(core.reminderStatus(a,day(),m.odometer)==='Due'));
 list('attention',due.slice(0,5),r=>({title:r.title,detail:[r.dueDate,r.dueKm!=null?num(r.dueKm)+' km':null].filter(Boolean).join(' · '),status:core.reminderStatus(r,day(),m.odometer)}),()=>[],'No due or upcoming reminders.');
 if(due.length>5)$('attention').append(node('li','+'+(due.length-5)+' more reminders','muted'));
}
function render(){
 if(!state.vehicles.some(v=>v.id===active))active=state.vehicles[0]?.id||'';
 $('active').replaceChildren(...state.vehicles.map(v=>new Option(v.name,v.id)));$('active').value=active;
 for(const id of ['workspace','activeWrap','garageActions'])$(id).hidden=!active;if(!active)return;
 const m=core.summary(state,active);
 $('metrics').replaceChildren(...[['Recorded costs',fmt(m.total)],['Fuel',fmt(m.fuel)],['Other expenses',fmt(m.expenses)],['Odometer',num(m.odometer)+' km'],['Fuel economy',m.lPer100===null?'Not enough data':m.lPer100.toFixed(2)+' L/100 km']].map(([label,value])=>{const el=node('div',label,'metric');el.append(node('strong',value));return el}));
 $('fuelWarning').hidden=!m.warning;$('fuelWarning').textContent=m.warning||'';
 $('fuelDetails').textContent=m.warning||(m.segments?m.segments+' measured full-tank intervals · '+num(m.km)+' km':'At least two accurately logged full tanks are needed.');
 reports(m);
 const expenses=rows('expenses').sort((a,b)=>b.date.localeCompare(a.date));
 const expDesc=r=>({title:r.note+' · '+fmt(r.cents),detail:[r.date,r.category,r.serviceKm!=null?num(r.serviceKm)+' km':null,r.workshop].filter(Boolean).join(' · ')});
 const expActions=r=>[action('Edit',()=>startEdit('expense',r)),action('Delete',()=>remove(r,'expenses','expense'),'secondary danger')];
 list('expenses',expenses.filter(r=>!$('expenseFilter').value||r.category===$('expenseFilter').value),expDesc,expActions);
 list('services',expenses.filter(core.isService),expDesc,expActions,'No maintenance or repair records yet.');
 list('fuelList',rows('fuel').sort((a,b)=>b.date.localeCompare(a.date)||b.odometer-a.odometer),r=>({title:fmt(r.cents)+' · '+num(r.milliliters/1000)+' L',detail:r.date+' · '+num(r.odometer)+' km · '+(r.full?'Full tank':'Partial fill')}),r=>[action('Edit',()=>startEdit('fuel',r)),action('Delete',()=>remove(r,'fuel','fuel'),'secondary danger')]);
 const status=r=>core.reminderStatus(r,day(),m.odometer),order={Due:0,Upcoming:1,Planned:2,Completed:3},filter=$('reminderFilter').value;
 list('reminders',rows('reminders').filter(r=>filter==='all'||(filter==='open'?!r.done:status(r)===filter)).sort((a,b)=>order[status(a)]-order[status(b)]||(a.dueDate??'9999-12-31').localeCompare(b.dueDate??'9999-12-31')||(a.dueKm??Infinity)-(b.dueKm??Infinity)),r=>({title:r.title,status:status(r),detail:[r.dueDate?'Due '+r.dueDate:null,r.dueKm!=null?'At '+num(r.dueKm)+' km':null,r.repeatMonths!=null?'Every '+r.repeatMonths+' mo':null,r.repeatKm!=null?'Every '+num(r.repeatKm)+' km':null,r.completedDate?'Completed '+r.completedDate:null,r.completedKm!=null?'At '+num(r.completedKm)+' km':null].filter(Boolean).join(' · ')}),r=>{
  const buttons=[];
  if(!r.done)buttons.push(action('Complete',()=>{if(core.recurring(r)&&!confirm('Complete today at '+num(m.odometer)+' km and schedule the next occurrence?'))return;persist(core.completeReminder(state,r.id,day(),uid()));if(edits.get('reminder')===r.id)reset('reminder');render();report(core.recurring(r)?'Completed and next reminder scheduled.':'Reminder completed.')}),action('Edit',()=>startEdit('reminder',r)));
  else if(!core.recurring(r))buttons.push(action('Reopen',()=>{persist(core.reopenReminder(state,r.id));render();report('Reminder reopened.')}));
  buttons.push(action('Delete',()=>remove(r,'reminders','reminder'),'secondary danger'));return buttons;
 },'No reminders match this filter.');
}
$('export').onclick=()=>{try{const raw=blocked?localStorage.getItem(key):JSON.stringify(state,null,2);if(raw===null)throw Error('No backup available');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='autoguard-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){report(e.message,true)}};
$('importButton').onclick=()=>$('import').click();
$('import').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>5000000)throw Error('Backup exceeds 5 MB');const next=core.migrate(JSON.parse(await f.text()));if(confirm('Replace all existing AutoGuard records? Export a backup first if needed.')){persist(next,true);resetAll();active=state.vehicles[0]?.id||'';render();report('Backup imported.')}}catch(err){report(err.message,true)}finally{e.target.value=''}};
resetAll();render();

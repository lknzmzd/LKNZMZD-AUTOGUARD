import {checks,assess,validateCandidates} from './purchase.mjs';
const $=id=>document.getElementById(id), storage='lknzmzd.autoguard.purchase.v1';
let candidates=[],snapshot=null,locked=false,editing=null;
const money=x=>{if(!/^[0-9]{1,8}([.,][0-9]{1,2})?$/.test(x))throw Error('Use an amount with up to 2 decimals');const [a,b='']=x.replace(',','.').split('.');return Number(a)*100+Number(b.padEnd(2,'0'))};
const fmt=x=>new Intl.NumberFormat('en-DE',{style:'currency',currency:'EUR'}).format(x/100);
const note=(s,bad=false)=>{$('purchaseNotice').textContent=s;$('purchaseNotice').classList.toggle('error',bad)};
try{snapshot=localStorage.getItem(storage);if(snapshot)candidates=validateCandidates(JSON.parse(snapshot))}catch{locked=true;note('Purchase records cannot be read. Export the original browser data before editing.',true)}
const save=next=>{if(locked)throw Error('Saved purchase data is invalid');validateCandidates(next);if(localStorage.getItem(storage)!==snapshot)throw Error('Another tab changed purchase data. Reload.');const raw=JSON.stringify(next);localStorage.setItem(storage,raw);snapshot=raw;candidates=next};
const form=$('candidateForm'),checkBox=$('inspectionChecks');
for(const [id,title] of checks){const label=document.createElement('label');label.textContent=title;const sel=document.createElement('select');sel.name='check_'+id;for(const [v,t] of [['unknown','Not checked'],['pass','Passed'],['issue','Issue found']])sel.add(new Option(t,v));label.append(sel);checkBox.append(label)}
function reset(){form.reset();editing=null;$('candidateSubmit').textContent='Save candidate';$('cancelCandidate').hidden=true}
function el(tag,txt){const n=document.createElement(tag);n.textContent=txt;return n}
function render(){
 const wrap=$('candidateList');wrap.replaceChildren();
 if(!candidates.length)wrap.append(el('p','No candidates yet. Add a vehicle and inspect it before comparing.'));
 for(const c of candidates){const a=assess(c),card=el('article','');card.className='comparison-card';
 card.append(el('h3',c.name),el('p',c.km.toLocaleString()+' km · Asking '+fmt(c.price)));
 card.append(el('p','Estimated purchase budget: '+fmt(a.totalBudget)));
 card.append(el('p','Inspection: '+(a.score===null?'Not assessed':a.score+'% of checked criteria passed')+' · Coverage '+a.coverage+'%'));
 if(a.critical.length)card.append(el('p','Critical flags: '+a.critical.join(', ')));
 if(a.unverified.length)card.append(el('p','Not checked: '+a.unverified.join(', ')));
 const actions=el('div','');actions.className='tools';
 const edit=el('button','Edit');edit.className='secondary';edit.onclick=()=>{editing=c.id;form.elements.name.value=c.name;form.elements.km.value=c.km;for(const k of ['price','repairs','fees','reserve'])form.elements[k].value=(c[k]/100).toFixed(2);form.elements.notes.value=c.notes||'';for(const [id] of checks)form.elements['check_'+id].value=c.checks?.[id]||'unknown';$('candidateSubmit').textContent='Update candidate';$('cancelCandidate').hidden=false;form.scrollIntoView({block:'start'})};
 const del=el('button','Delete');del.className='secondary danger';del.onclick=()=>{if(!confirm('Delete this purchase candidate?'))return;try{save(candidates.filter(x=>x.id!==c.id));if(editing===c.id)reset();render()}catch(e){note(e.message,true)}};
 const print=el('button','Print report');print.className='secondary';print.onclick=()=>{const w=window.open('','_blank');if(!w){note('Allow popups to print the report.',true);return}const lines=[c.name,'Mileage: '+c.km+' km','Price: '+fmt(c.price),'Estimated budget: '+fmt(a.totalBudget),'Inspection coverage: '+a.coverage+'%','Checked-item pass rate: '+(a.score??'N/A')+'%',...checks.map(([id,title])=>title+': '+(c.checks?.[id]||'unknown')),'Notes: '+(c.notes||''),'Advisory only; obtain an independent inspection.'];const pre=w.document.createElement('pre');pre.textContent=lines.join('\\n');w.document.body.append(pre);w.document.title='AutoGuard purchase report';w.print()};
 actions.append(edit,del,print);card.append(actions);wrap.append(card)}
}
form.onsubmit=e=>{e.preventDefault();try{const d=new FormData(form);const c={id:editing||crypto.randomUUID(),name:String(d.get('name')).trim(),km:Number(d.get('km')),price:money(String(d.get('price'))),repairs:money(String(d.get('repairs'))),fees:money(String(d.get('fees'))),reserve:money(String(d.get('reserve'))),notes:String(d.get('notes')).slice(0,2000),checks:Object.fromEntries(checks.map(([id])=>[id,String(d.get('check_'+id))]))};assess(c);save(editing?candidates.map(x=>x.id===editing?c:x):[...candidates,c]);reset();render();note('Purchase assessment saved locally.')}catch(err){note(err.message,true)}};
$('cancelCandidate').onclick=reset;
$('purchaseExport').onclick=()=>{const blob=new Blob([JSON.stringify(candidates,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='autoguard-purchase.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('purchaseImport').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>1000000)throw Error('File too large');const list=validateCandidates(JSON.parse(await f.text()));if(confirm('Replace all purchase candidates?')){save(list);reset();render();note('Candidates imported')}}catch(err){note(err.message,true)}finally{e.target.value=''}};
$('purchaseImportButton').onclick=()=>$('purchaseImport').click();
render();

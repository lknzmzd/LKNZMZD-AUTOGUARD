// Lightweight DOM contract test, NOT a substitute for real Chromium/Playwright.
// Builds the form fixture from the shipped HTML, runs actual app event handlers,
// and checks persisted records and user-facing output.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const opts=()=>({toggle(){},add(){},remove(){}});
class Element {
 constructor(tag='div',attributes={}) {
  this.tagName=tag.toUpperCase();this.attrs=attributes;this.id=attributes.id||'';
  this.type=attributes.type|| (tag==='button'?'submit':tag==='input'?'text':'');
  this.name=attributes.name||'';this.defaultValue=attributes.value||'';this.value=this.defaultValue;
  this.checked=false;this.disabled=false;this.hidden=Object.hasOwn(attributes,'hidden');
  this.children=[];this.classList=opts();this.validity={valid:true};this.dataset={view:attributes['data-view']};
  this._text='';this.className='';
 }
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
 set textContent(value){this._text=String(value);this.children=[]}
 append(...children){this.children.push(...children);if(this.tagName==='SELECT'&&!this.value&&children.length)this.value=children[0].value}
 replaceChildren(...children){this.children=[];this._text='';if(this.tagName==='SELECT')this.value='';this.append(...children)}
 setAttribute(name,value){this.attrs[name]=String(value)}
 querySelectorAll(tag){return this.children.filter(e=>e.tagName===tag.toUpperCase())}
 querySelector(selector){
  if(selector==='[type=submit]')return this.submit;
  if(selector==='.cancel')return this.cancel;
  if(selector==='input')return Object.values(this.elements||{}).find(e=>e instanceof Element&&e.tagName==='INPUT');
  return null;
 }
 focus(){} scrollIntoView(){} click(){this.onclick?.({target:this})}
 reset(){for(const e of Object.values(this.elements||{}))if(e instanceof Element){e.value=e.tagName==='SELECT'?(e.children[0]?.value||e.defaultValue):e.defaultValue;e.checked=false}}
}
function attributes(tag){
 const out={};for(const m of tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g))out[m[1]]=m[2]??'';return out;
}
const map=new Map();
for(const m of html.matchAll(/<(\w+)\b([^>]*\bid="[^"]+"[^>]*)>/g)){
 const a=attributes(m[2]);map.set(a.id,new Element(m[1],a));
}
for(const m of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)){
 const form=map.get(attributes(m[1]).id);form.elements={namedItem(n){return this[n]}};
 for(const t of m[2].matchAll(/<(input|select)\b([^>]*\bname="[^"]+"[^>]*)>/g)){
  const a=attributes(t[2]),el=(a.id&&map.get(a.id))||new Element(t[1],a);
  form.elements[a.name]=el;
 }
 form.submit=new Element('button',{type:'submit'});form.cancel=new Element('button',{type:'button'});
}
for(const [group,form,fields] of [['serviceFields','expense',['serviceKm','workshop']],['repeatFields','reminder',['repeatMonths','repeatKm']]]){
 map.get(group).children=fields.map(k=>map.get(form).elements[k]);
}
const nav=new Element('nav');
const views=[...html.matchAll(/<section id="([^"]+)" class="view"/g)].map(m=>map.get(m[1]));
const navButtons=[...html.matchAll(/<button data-view="([^"]+)"/g)].map(m=>new Element('button',{'data-view':m[1]}));
// Initial selects outside forms get the values declared in markup.
for(const [id,value] of [['expenseFilter',''],['reminderFilter','open']])map.get(id).value=value;
globalThis.document={getElementById(id){assert.ok(map.has(id),'Unknown HTML id: '+id);return map.get(id)},querySelector(s){assert.equal(s,'nav');return nav},querySelectorAll(s){return s==='.view'?views:navButtons},createElement(tag){return new Element(tag)}};
globalThis.Option=class extends Element {constructor(label,value){super('option',{value});this.textContent=label}};
globalThis.FormData=class {constructor(f){this.entries=Object.values(f.elements).filter(e=>e instanceof Element&&!e.disabled&&(e.type!=='checkbox'||e.checked)).map(e=>[e.name,e.type==='checkbox'?'on':String(e.value)])}[Symbol.iterator](){return this.entries[Symbol.iterator]()}};
const key='lknzmzd.autoguard.v1';
const legacy={version:2,vehicles:[{id:'a',name:'Alpha',odometer:2000},{id:'b',name:'Beta',odometer:1500}],expenses:[{id:'e',vehicleId:'a',date:'2025-02-01',category:'Repair',cents:10000,note:'Repair'}],fuel:[],reminders:[]};
let stored=JSON.stringify(legacy);
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>{assert.equal(k,key);return stored},setItem(k,v){assert.equal(k,key);stored=v}}});
globalThis.window={addEventListener(){}};
globalThis.confirm=()=>true;
const get=id=>map.get(id);
const set=(id,fields)=>{const f=get(id);for(const [k,v] of Object.entries(fields))f.elements[k].value=String(v);f.oninput?.({target:f})};
const submit=id=>get(id).onsubmit({target:get(id),preventDefault(){}});
const read=()=>JSON.parse(stored);
const finance={purchaseDate:'2025-01-01',purchaseKm:1000,purchasePrice:10000,valuationDate:'2025-12-31',valuationKm:2000,estimatedValue:8000};
const scenario={months:36,saleNow:7000,keepEnd:4000,keepMonthly:200,keepOneOff:1000,replacementPrice:14000,replacementEnd:9000,replacementMonthly:150,replacementOneOff:500};
test('app wiring: v2 load, profile save, vehicle edit, switching, scenario, reload-safe data and stale writes',async()=>{
 await import('./app.mjs');
 assert.match(get('financeResults').textContent,/Save an ownership profile/);
 assert.equal(read().version,2,'Migration writes only after a successful save');
 set('financeProfile',finance);submit('financeProfile');
 assert.equal(read().version,3);assert.equal(read().vehicles[0].finance.valueCents,800000);
 assert.match(get('financeResults').textContent,/€2,100.00/);assert.match(get('vehicleComparison').textContent,/Beta/);
 get('editVehicle').onclick();set('vehicle',{name:'Alpha renamed',odometer:2000});submit('vehicle');
 assert.equal(read().vehicles[0].finance.purchaseCents,1000000);assert.equal(read().vehicles[0].name,'Alpha renamed');
 set('scenario',scenario);submit('scenario');assert.match(get('scenarioResults').textContent,/Replacing costs €300.00 less/);
 set('scenario',{replacementMonthly:300});assert.match(get('scenarioResults').textContent,/Inputs changed/);submit('scenario');assert.match(get('scenarioResults').textContent,/Keeping costs/);
 get('active').onchange({target:{value:'b'}});assert.match(get('financeResults').textContent,/Save an ownership profile/);assert.match(get('scenarioResults').textContent,/Enter both scenarios/);
 get('active').onchange({target:{value:'a'}});assert.equal(get('financeProfile').elements.purchasePrice.value,'10000.00');assert.match(get('financeResults').textContent,/€2,100.00/);
 // Malformed inputs must not overwrite data; valuation cannot regress below purchase.
 const before=stored;set('financeProfile',{valuationKm:999});submit('financeProfile');assert.equal(stored,before);assert.match(get('financeProfileStatus').textContent,/Valuation mileage/);
 get('resetFinance').onclick();assert.equal(Number(get('financeProfile').elements.valuationKm.value),2000);
 // Detect another tab's write and keep the latest raw data.
 const external=read();external.vehicles[1].name='External';stored=JSON.stringify(external);
 set('financeProfile',{estimatedValue:7000});submit('financeProfile');
 assert.match(get('notice').textContent,/Reload before saving/);assert.equal(read().vehicles[0].finance.valueCents,800000);assert.equal(read().vehicles[1].name,'External');
});

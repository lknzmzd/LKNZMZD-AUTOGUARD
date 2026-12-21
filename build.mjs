import {mkdir,rm,copyFile} from 'node:fs/promises';
const dir=new URL('./dist/',import.meta.url);
await rm(dir,{recursive:true,force:true});
await mkdir(dir,{recursive:true});
for(const name of ['index.html','style.css','app.mjs','core.mjs','finance.mjs','purchase.mjs','purchase-ui.mjs'])await copyFile(new URL(name,import.meta.url),new URL(name,dir));
console.log('Static production files written to dist/');

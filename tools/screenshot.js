// Screenshots of the built page: node tools/screenshot.js  (writes build/shot_*.png)
const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});const url='file://'+path.resolve('build/test.html');
const views=[['laptop',1280,800,null],['phone',390,844,null],['korea',1280,800,['korean','japanese','northern_chinese']],['europe',1280,800,['italian','french','german_austrian','balkan']],['seasia',1280,800,['thai','vietnamese','malaysian_singaporean','lao']],['close',1280,800,['korean']]];
for(const[n,w,h,ids]of views){const p=await b.newPage({viewport:{width:w,height:h}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
 await p.goto(url);await p.waitForFunction(()=>window.__fa&&window.__fa.ready(),null,{timeout:60000});
 if(ids)await p.evaluate(([ids,n])=>{const f=window.__fa,v=f.viewFor(f.boxOf(ids.map(i=>f.HB[i]),n==='close'?-60:10));if(n==='close')v.S*=1.8;f.fly(v)},[ids,n]);
 await p.waitForTimeout(ids?1800:600);await p.screenshot({path:`build/shot_${n}.png`});console.log(n,errs.length?errs:'ok');await p.close()}
await b.close()})();

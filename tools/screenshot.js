// Screenshot the site at a few views and report page errors.
// usage: node tools/screenshot.js [url]   (default: the Vite dev server)
// The page exposes window.__fa only in dev or with ?debug in the URL.
const {chromium}=require('playwright');
const url=process.argv[2]||'http://localhost:5173/?debug';
(async()=>{const b=await chromium.launch();const errs=[];
const views=[['laptop',1280,800,null],['phone',390,844,null],['korea',1280,800,['korean',1.6]],['europe',1280,800,['italian',.9]],['seasia',1280,800,['thai',.8]],['close',1280,800,['korean',3.2]]];
for(const[n,w,h,v]of views){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(n+': '+e.message));
 await p.goto(url);await p.waitForFunction(()=>window.__fa&&window.__fa.ready(),null,{timeout:90000});await p.waitForTimeout(600);
 if(v)await p.evaluate(([id,S])=>{const H=window.__fa.HB[id];window.__fa.fly({cx:H.x,cy:H.y,S})},v);await p.waitForTimeout(v?2200:300);
 await p.screenshot({path:`build/shot_${n}.png`});console.log(n,'ok');await p.close()}
console.log(errs.length?errs:'no errors');await b.close()})();

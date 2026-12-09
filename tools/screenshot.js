// Screenshot the built page at laptop and phone size: node tools/screenshot.js
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const html=fs.readFileSync('build/test.html','utf8');
for(const[w,h,n]of[[1280,800,'laptop'],[390,844,'phone']]){const p=await b.newPage({viewport:{width:w,height:h}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.setContent('<!doctype html><html><head><meta charset=utf-8></head><body>'+html+'</body></html>');await p.waitForTimeout(3000);await p.screenshot({path:`build/shot_${n}.png`});console.log(n,errs.length?errs:'no errors')}
await b.close()})();

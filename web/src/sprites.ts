// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { D, hash } from './core';
import { ch } from './view';
/* ===== pixel sprite engine: 24x24, auto outline ===== */
let SZ=24;const OUT='#2a1a10';
const G=()=>new Array(SZ*SZ).fill(null);
const px=(g,x,y,c)=>{x=Math.floor(x);y=Math.floor(y);if(c&&x>=0&&y>=0&&x<SZ&&y<SZ)g[y*SZ+x]=c};
const at=(g,x,y)=>(x<0||y<0||x>=SZ||y>=SZ)?null:g[y*SZ+x];
const cf=(c,x,y)=>typeof c==='function'?c(x,y):c;
function el(g,cx,cy,rx,ry,c,cond){for(let y=0;y<SZ;y++)for(let x=0;x<SZ;x++){const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry;if(dx*dx+dy*dy<=1&&(!cond||cond(x,y)))px(g,x,y,cf(c,x,y))}}
function rc(g,x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)px(g,x+i,y+j,cf(c,x+i,y+j))}
const hx=c=>{const n=parseInt(c.slice(1),16);return[n>>16,(n>>8)&255,n&255]};
function sh(c,t){return'#'+hx(c).map(v=>Math.round(Math.max(0,Math.min(255,t>0?v+(255-v)*t:v*(1+t)))).toString(16).padStart(2,'0')).join('')}
const inE=(cx,cy,rx,ry)=>(x,y)=>{const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry;return dx*dx+dy*dy<=1};
function rng(seed){let s=(seed%2147483646)+1;return()=>(s=s*16807%2147483647)/2147483647}
function scat(g,R,inC,n,f,w=1,h=1){let k=0,t=0;while(k<n&&t++<600){const x=Math.floor(R()*SZ),y=Math.floor(R()*SZ);if(inC(x,y)&&inC(x+w-1,y)&&inC(x,y+h-1)&&inC(x+w-1,y+h-1)){f(g,x,y,R);k++}}}
function strands(g,R,inC,n,cols,y0,y1,thick){for(let k=0;k<n;k++){const b=y0+R()*(y1-y0),ph=R()*6,c=cols[k%cols.length];for(let x=0;x<SZ;x++){const y=Math.round(b+Math.sin(x*.75+ph)*1.1);if(inC(x,y)){px(g,x,y,c);if(thick&&inC(x,y+1))px(g,x,y+1,sh(c,-.12))}}}}
const dot=c=>(g,x,y)=>px(g,x,y,c);
const swirl=(x,y)=>Math.sin(x*1.4+y*2.3)+Math.sin(x*.7-y*1.9)*.5;
function mound(g,cx,cy,rx,ry,c,pat){el(g,cx,cy,rx,ry,(x,y)=>{const v=pat?pat(x,y):0;let k=v>.9?sh(c,.22):v<-.9?sh(c,-.16):c;if(y+.5>cy+ry*.45)k=sh(k,-.14);return k})}
const K={
 tofu:(g,x,y)=>{rc(g,x,y,3,2,'#fbf7ea');rc(g,x,y+2,3,1,'#d8cfb6')},
 yolk:(g,x,y)=>{rc(g,x,y,2,2,'#f5a01b');px(g,x,y,'#ffd067')},
 green:(g,x,y)=>{px(g,x,y,'#4f9e35');px(g,x+1,y,'#9ad35c')},
 chili:(g,x,y)=>{px(g,x,y,'#7e140d');px(g,x+1,y,'#b8261a')},
 meat:(g,x,y)=>{rc(g,x,y,3,2,'#73401f');rc(g,x,y,3,1,'#9c5a33')},
 shrimp:(g,x,y)=>{px(g,x,y,'#e0673e');px(g,x+1,y,'#f6a77a');px(g,x+2,y,'#f08a5a');px(g,x,y+1,'#e0673e');px(g,x+2,y+1,'#fbd0b4')},
 fish:(g,x,y)=>{rc(g,x,y,4,2,'#f7f1e6');rc(g,x,y+1,4,1,'#ddd2be')},
 weed:(g,x,y)=>{px(g,x,y,'#2d5a2b');px(g,x+1,y+1,'#3f7a37');px(g,x+2,y,'#2d5a2b')},
 tteok:(g,x,y)=>{rc(g,x,y,3,2,'#fffdf6');px(g,x+2,y+1,'#ddd6c6')},
 spam:(g,x,y)=>{rc(g,x,y,3,3,'#e58e83');rc(g,x,y,3,1,'#f4b8ad')},
 saus:(g,x,y)=>{rc(g,x,y,2,2,'#b04a33');px(g,x,y,'#d7735a')},
 potato:(g,x,y)=>{rc(g,x,y,3,2,'#ecc673');px(g,x,y,'#f8e0a6')},
 nut:(g,x,y)=>{px(g,x,y,'#c4904f');px(g,x+1,y,'#e0b476')},
 mush:(g,x,y)=>{rc(g,x,y,3,1,'#7b5233');px(g,x+1,y+1,'#efe3c6')},
 tom:(g,x,y)=>{rc(g,x,y,2,2,'#d63a2a');px(g,x,y,'#f37a62')},
 cuke:(g,x,y)=>{px(g,x,y,'#3e8a3a');px(g,x+1,y,'#c8eca2')},
 leaf:(g,x,y)=>{px(g,x,y,'#3c8a2e');px(g,x+1,y,'#6cbc4c');px(g,x,y+1,'#6cbc4c');px(g,x+1,y+1,'#2f6e25')},
 lime:(g,x,y)=>{px(g,x,y,'#5fae35');px(g,x+1,y,'#e2f4b0');px(g,x+2,y,'#5fae35');px(g,x+1,y+1,'#5fae35')},
 egg:(g,x,y)=>{rc(g,x,y,4,3,'#fbf8ee');rc(g,x+1,y+1,2,1,'#f08a1a');px(g,x+1,y,'#fffdf7')},
};
function bowl(g,o){const b=o.body||'#f4efe4',cy=10,rim=o.rim||sh(b,-.12);
 el(g,12,cy,10.5,10,x=>x<5?sh(b,.25):x>16?sh(b,-.22):b,(x,y)=>y>=cy);
 if(o.band)for(let x=0;x<SZ;x++)if(at(g,x,cy+4))px(g,x,cy+4,o.band);
 rc(g,9,cy+10,6,2,sh(b,-.32));
 el(g,12,cy,10.5,5,rim);
 el(g,12,cy,9,4,(x,y)=>at(g,x,y-1)===rim||y<cy-2.6?sh(o.fill,-.16):o.fill);
 return inE(12,cy,8.4,3.5)}
function pot(g,o,R){const b=o.body||'#4a3127',cy=10,rim=sh(b,-.32);
 rc(g,3,cy,18,9,x=>x<6?sh(b,.2):x>17?sh(b,-.25):b);
 el(g,12,cy+9,9,2.4,sh(b,-.22),(x,y)=>y>=cy+9);
 if(R)scat(g,R,(x,y)=>at(g,x,y)===b,5,dot(sh(b,.3)));
 el(g,12,cy,9.6,4.6,rim);
 el(g,12,cy,8.2,3.5,(x,y)=>at(g,x,y-1)===rim?sh(o.fill,-.16):o.fill);
 return inE(12,cy,7.6,3)}
function plate(g,o={}){const p=o.body||'#f6f2ea';
 el(g,12,16.2,11.5,5.5,sh(p,-.3));el(g,12,15.2,11.5,5.5,sh(p,-.08));el(g,12,15,9,4,p);
 return inE(12,14.4,8,3.4)}
/** Thai curry served at home: jasmine rice on one side of a plate, the curry pooled beside it. */
function curryPlate(g,fill,hi){plate(g);
 el(g,14.8,15,7.6,3.6,sh(fill,-.22));el(g,14.8,14.6,7.2,3.2,(x,y)=>swirl(x,y)>.8?hi:fill);
 // a domed scoop of jasmine rice resting on the curry's edge, with its own shadow
 el(g,7.6,13.6,5,3,'#b9b09c');el(g,7.6,11.8,4.8,3.6,(x,y)=>y>13.4?'#e2dbc9':x<6&&y<11?'#ffffff':(x*3+y*2)%7==0?'#e9e3d4':'#f8f5ec');
 return inE(16,14.6,5.6,2.6)}
function tray(g,fill){rc(g,1,9,22,11,'#8f979c');rc(g,1,9,22,1,'#c9d0d3');rc(g,1,19,22,1,'#6d7478');rc(g,2,10,20,8,fill);[[1,9],[22,9],[1,19],[22,19]].forEach(([x,y])=>g[y*SZ+x]=null);return inE(12,14,9.6,4)}

const DA={
 sundubu_jjigae(g,R){const C=pot(g,{fill:'#d23f26'},R);scat(g,R,C,3,K.tofu,3,3);K.yolk(g,11,9);scat(g,R,C,4,K.green,2);scat(g,R,C,5,dot('#f37042'))},
 jjajangmyeon(g,R){const C=bowl(g,{fill:'#f0d184',band:'#c9302c'});strands(g,R,C,4,['#f6e2a6','#d9b465'],7,13);el(g,12,9.4,5.6,2.4,(x,y)=>(x+y)%5==0?'#4d3626':'#2a1b13');K.cuke(g,10,7);K.cuke(g,13,7);px(g,12,6,'#c8eca2')},
 budae_jjigae(g,R){const C=pot(g,{body:'#a7adb2',fill:'#de5a2c'});strands(g,R,C,2,['#f3d36a'],8,12);scat(g,R,C,2,K.spam,3,3);scat(g,R,C,3,K.saus,2,2);rc(g,10,7,4,3,'#f7cf3d');px(g,13,9,'#e0ad1f');scat(g,R,C,3,K.green,2)},
 galbitang(g,R){const C=bowl(g,{body:'#3d322d',fill:'#e6d6a6'});rc(g,6,8,9,1,'#f6efe2');rc(g,8,9,6,2,'#7a4a2c');px(g,9,9,'#9c6440');scat(g,R,C,3,(g,x,y)=>rc(g,x,y,2,2,'#f6f2e0'),2,2);scat(g,R,C,4,K.green,2)},
 gyeran_jjim(g,R){pot(g,{fill:'#f0c23a'},R);el(g,12,9.4,8,6,(x,y)=>y<6?'#fde49e':(x*3+y)%7==0?'#e8a52a':'#f6cd48',(x,y)=>y<=10);scat(g,R,inE(12,7,5,2),4,K.green,2)},
 doenjang_jjigae(g,R){const C=pot(g,{fill:'#a77236'},R);scat(g,R,C,2,K.tofu,3,3);scat(g,R,C,3,(g,x,y)=>{px(g,x,y,'#7fa64a');px(g,x+1,y,'#dbe99c')},2);scat(g,R,C,2,K.green,2);scat(g,R,C,2,dot('#c8301e'))},
 pajeon(g,R){plate(g);el(g,12,13,9.5,5,'#b8772c');const P=inE(12,12.6,8.6,4.3);el(g,12,12.6,8.8,4.4,(x,y)=>(x*2+y)%5==0?'#d39039':'#e6ac52');for(let k=0;k<4;k++){const x0=5+k*4;for(let t=0;t<6;t++){const x=x0+t*.7,y=9.5+t;if(P(x|0,y|0))px(g,x,y,t%2?'#9ad35c':'#4f9e35')}}},
 bulgogi(g,R){plate(g);const M=inE(12,12.6,7.6,3.8);el(g,12,12.6,7.6,3.8,'#5f341c');scat(g,R,M,9,K.meat,3,2);scat(g,R,M,4,(g,x,y)=>{px(g,x,y,'#f2e3c0');px(g,x+1,y,'#e6d2a2')},2);scat(g,R,M,3,K.green,2);scat(g,R,M,5,dot('#fbf3dc'))},
 miyeokguk(g,R){const C=bowl(g,{fill:'#a99a6c',band:'#3a68b0'});strands(g,R,C,5,['#2c5a2a','#3d7536'],7,13);scat(g,R,C,2,(g,x,y)=>rc(g,x,y,2,1,'#7a4a30'),2)},
 tteokguk(g,R){const C=bowl(g,{fill:'#eee6d2',band:'#3a68b0'});scat(g,R,C,5,K.tteok,3,2);scat(g,R,C,3,(g,x,y)=>rc(g,x,y,2,1,'#f4cf45'),2);scat(g,R,C,4,dot('#1f2420'));scat(g,R,C,2,K.green,2)},
 shuizhu_yu(g,R){const C=bowl(g,{fill:'#c3271a',band:'#3a68b0'});scat(g,R,C,3,K.fish,4,2);scat(g,R,C,6,K.chili,2);scat(g,R,C,5,dot('#4a2316'));scat(g,R,C,4,dot('#ef5a3a'));scat(g,R,C,2,K.green,2)},
 mapo_tofu(g,R){plate(g);const C=inE(12,13.2,8.2,3.7);el(g,12,13.2,8.4,3.8,'#c2361b');scat(g,R,C,6,(g,x,y)=>{rc(g,x,y,3,2,'#fbf2e2');rc(g,x,y+2,3,1,'#d9a58e')},3,3);scat(g,R,C,4,(g,x,y)=>px(g,x,y,'#6e3018'));scat(g,R,C,5,dot('#3a1a10'));scat(g,R,C,3,K.green,2);scat(g,R,C,4,dot('#ef6a42'))},
 dan_dan(g,R){const C=bowl(g,{fill:'#b5301c',band:'#3a68b0'});strands(g,R,C,4,['#f2dca6','#d9bb7a'],7,13);el(g,11,9,3,1.5,(x,y)=>(x+y)%2?'#7a4628':'#9c5f36');rc(g,15,7,3,2,'#5aa444');rc(g,15,9,3,1,'#d5ecb0');scat(g,R,C,2,K.nut,2)},
 chongqing_xiaomian(g,R){const C=bowl(g,{fill:'#c23a22',band:'#3a68b0'});strands(g,R,C,3,['#f2d898','#dcb36a'],7,13);scat(g,R,C,4,K.nut,2);scat(g,R,C,2,K.leaf,2,2);scat(g,R,C,3,dot('#3a1a10'))},
 kaoyu(g,R){const C=tray(g,'#c13a1d');el(g,11,14,7.5,2.8,(x,y)=>y<13?'#cf8a4a':'#b06a32');for(let y=11;y<=17;y++)for(let x=18;x<=20;x++)if(Math.abs(y-14)<=x-17)px(g,x,y,'#9c5a2a');el(g,5,14,2.4,2.4,'#8f4f24');px(g,4,13,'#141414');for(let x=7;x<17;x+=3)px(g,x,12,'#6a3416');scat(g,R,C,6,K.chili,2);scat(g,R,C,3,K.green,2);scat(g,R,C,4,dot('#3a1a10'))},
 pork_chive_dumplings(g,R){plate(g);el(g,19.5,10.5,2.8,1.8,'#f3eee4');el(g,19.5,10.3,2,1.1,'#3a2010');[[6.5,13],[11,11.2],[15.5,13.2],[10.5,15]].forEach(([cx,cy])=>{el(g,cx,cy,3.6,2.5,(x,y)=>y>=cy+1?'#d39a4e':y<cy-1?'#fffaf0':'#f1e7cf');for(let x=cx-2;x<=cx+2;x+=1.3)px(g,x,cy-2,'#c3ad84');px(g,cx,cy,'#8cc06a')})},
 wonton_noodle_soup(g,R){const C=bowl(g,{fill:'#e2c784',band:'#3a68b0'});strands(g,R,C,3,['#f2d36b','#e0b84a'],7,13);scat(g,R,C,3,(g,x,y)=>{el(g,x+1.5,y+1,2.2,1.5,'#f8efe2');px(g,x+1,y+1,'#efa892')},3,2);scat(g,R,C,3,K.green,2)},
 ramen(g,R){const C=bowl(g,{body:'#2c2725',band:'#b8362b',fill:'#efdcbc'});strands(g,R,C,2,['#f3dc8a'],9,12);el(g,7.5,9.2,2.8,2.1,'#8b4f2f');el(g,7.5,9.2,1.6,1.1,'#f2c6ad');el(g,13,9.6,2.6,1.7,'#fbf8ee');el(g,13,9.6,1.3,.9,'#f08a1a');rc(g,16,3,3,6,'#1f3328');px(g,16,3,'#3d5a46');scat(g,R,C,3,K.green,2)},
 udon(g,R){const C=bowl(g,{fill:'#d6b072',band:'#3b5c8e'});strands(g,R,C,3,['#fcf8ec'],7,12,true);rc(g,15,7,3,2,'#fbf8f2');rc(g,15,7,3,1,'#ee8fa6');scat(g,R,C,4,K.green,2)},
 miso_soup(g,R){const C=bowl(g,{body:'#8b1e18',rim:'#241612',fill:'#c99752'});for(let y=0;y<SZ;y++)for(let x=0;x<SZ;x++)if(C(x,y)&&swirl(x,y)>1)px(g,x,y,'#ddb476');scat(g,R,C,3,(g,x,y)=>{rc(g,x,y,2,2,'#fbf7ea');px(g,x+1,y+1,'#ddd4bd')},2,2);scat(g,R,C,2,K.weed,3,2)},
 curry_udon(g,R){const C=bowl(g,{fill:'#a8672a',band:'#3b5c8e'});for(let y=0;y<SZ;y++)for(let x=0;x<SZ;x++)if(C(x,y)&&swirl(x,y)>.9)px(g,x,y,'#c48541');strands(g,R,C,2,['#f8f1de'],8,12);scat(g,R,C,2,K.meat,3,2);scat(g,R,C,3,K.green,2)},
 yakisoba(g,R){plate(g);mound(g,12,12.4,8,4,'#9a5a2c',swirl);const M=inE(12,12.4,7.4,3.6);scat(g,R,M,4,(g,x,y)=>{px(g,x,y,'#d2e8a2');px(g,x+1,y,'#b2d27a')},2);scat(g,R,M,4,dot('#e3405c'));scat(g,R,M,8,dot('#3f8f3a'));scat(g,R,M,2,(g,x,y)=>rc(g,x,y,2,1,'#e9b9a0'),2)},
 miso_salmon(g,R){plate(g);el(g,12,12.6,8,3.4,(x,y)=>(x+y)%3==0?'#f8c3a2':'#ef8a58');el(g,12,11,7.6,1.9,'#b9612b',(x,y)=>y<=11);scat(g,R,inE(12,11,7,1.6),4,dot('#6f3416'));K.green(g,10,10);K.green(g,14,10)},
 bun_cha(g,R){
  // a woven bamboo tray so the white noodles stand out
  plate(g,{body:'#d2a564'});for(let y=10;y<20;y++)for(let x=1;x<23;x++){const c=at(g,x,y);if(c&&(x+y*2)%4===0)px(g,x,y,sh(c,-.1))}
  // lettuce and herbs at the back
  el(g,6,11,3.8,1.8,'#4f9e35');K.leaf(g,3,10);K.leaf(g,7,9);K.leaf(g,5,12);
  // bundles of white rice vermicelli, strands running across, shadow under each
  [[3,13],[8,15],[2,16]].forEach(([x,y])=>{rc(g,x,y,6,3,(i,j)=>j===y?'#fffdf6':(i+j)%2?'#f6f1e6':'#e2dac8');rc(g,x,y+3,6,1,'#9a7444');px(g,x,y,'#efe8d8');px(g,x+5,y,'#efe8d8')});
  // the dipping bowl: grilled pork patties in nuoc cham with pickled papaya
  el(g,17,13.6,5.6,3.4,'#cfc8b8',(x,y)=>y>=12);el(g,17,11.8,5.6,2.6,'#f4efe4');el(g,17,11.8,4.5,1.9,'#d48f48');
  el(g,15.6,11.8,1.9,1.1,'#5c3218');px(g,15,11,'#8e5530');el(g,18.8,12.2,1.8,1,'#6a3a1e');px(g,18,11,'#94552e');px(g,17,10,'#f4a040');px(g,18,10,'#f7c070');px(g,20,11,'#f4a040')},
 bo_luc_lac(g,R){plate(g);const M=inE(12,13,8,3.6);scat(g,R,M,7,K.leaf,2,2);[[7,10],[11,9],[15,10],[9,12],[13,12]].forEach(([x,y])=>{rc(g,x,y,3,3,'#6a3a22');rc(g,x,y,3,1,'#9a5a32')});scat(g,R,M,2,K.tom,2,2);scat(g,R,M,2,dot('#e9d2e2'))},
 lugaw(g,R){const C=bowl(g,{fill:'#f2ead8',band:'#6aa0c8'});scat(g,R,C,6,dot('#e5a93a'));scat(g,R,C,4,K.green,2);K.egg(g,11,8);K.lime(g,17,5)},
 hainanese_chicken_rice(g,R){plate(g);el(g,8,12,4.6,3.4,(x,y)=>y>13?'#e4dfd2':'#fdfaf2');el(g,15.5,12.4,4.6,2.6,(x,y)=>y<11?'#f0cf7a':'#f6e6bf');[13,15,17].forEach(x=>{px(g,x,12,'#e2c88f');px(g,x,13,'#e2c88f')});K.cuke(g,6,15);K.cuke(g,9,15);K.cuke(g,12,16);el(g,19,15.4,1.6,1,'#e2532a')},
 gaeng_phet(g,R){const C=curryPlate(g,'#d4532c','#ee8a5c');scat(g,R,C,3,(g,x,y)=>rc(g,x,y,3,2,'#f4dfb8'),3,2);scat(g,R,C,2,K.leaf,2,2);scat(g,R,C,3,dot('#a8140e'))},
 gaeng_kari(g,R){const C=curryPlate(g,'#e6ab2e','#f6d27a');scat(g,R,C,3,K.potato,3,2);scat(g,R,C,2,(g,x,y)=>rc(g,x,y,3,2,'#f6e6c4'),3,2);scat(g,R,C,2,K.green,2)},
 nasi_goreng(g,R){plate(g);mound(g,11.5,12.6,7.6,4,'#a96a33',(x,y)=>hash(x,y)*3-1.5);el(g,11.5,8.8,4.6,2.3,(x,y)=>x<8||x>15?'#ecd2a0':'#fffbf0');el(g,11.5,8.6,1.5,1,'#f7a71e');K.cuke(g,17,14);K.tom(g,18,11);el(g,19.6,8.6,2.6,1.8,(x,y)=>(x+y)%3?'#f6e9c8':'#e6cf9a')},
 soto_ayam(g,R){const C=bowl(g,{fill:'#e7b732',band:'#2f8a5a'});strands(g,R,C,2,['#f6f2e6'],8,12);scat(g,R,C,3,(g,x,y)=>rc(g,x,y,2,1,'#f5e3b8'),2);K.egg(g,7,8);scat(g,R,C,3,K.green,2);K.lime(g,17,6)},
 spaghetti_marinara(g,R){plate(g);mound(g,12,12.4,7.8,4,'#f1c86a',swirl);el(g,12,11,4,2.2,(x,y)=>(x+y)%4==0?'#e2553a':'#c4301d');K.leaf(g,12,9)},
 carbonara(g,R){plate(g);mound(g,12,12.4,7.8,4,'#f2d27c',swirl);const M=inE(12,12,7,3.4);scat(g,R,M,5,(g,x,y)=>{rc(g,x,y,2,2,'#c76f4c');px(g,x,y,'#f6dccc')},2,2);scat(g,R,M,8,dot('#2b2420'));scat(g,R,M,4,dot('#fff6dc'))},
 shrimp_scampi(g,R){plate(g);mound(g,11,12.6,7,3.8,'#f0cf7a',swirl);const M=inE(11,12.2,6.4,3.2);scat(g,R,M,3,K.shrimp,3,2);scat(g,R,M,6,dot('#3f8f2c'));el(g,19,12.4,2.4,1.7,'#f6dc3a');px(g,19,12,'#fff6b0')},
 risotto(g,R){plate(g);el(g,12,12.6,8,3.9,(x,y)=>(x*3+y*5)%4==0?'#fbf0cf':y>13?'#dcc590':'#e9d6a2');const M=inE(12,12.4,7.2,3.3);scat(g,R,M,4,K.mush,3,2);scat(g,R,M,5,dot('#3f8f2c'))},
};

/* ingredient templates */
function bottle(g,o){const L=o.liq;rc(g,10,1,4,3,o.cap);rc(g,10,4,4,2,sh(L,.15));el(g,12,8.5,5.6,3,L,(x,y)=>y>=6);rc(g,6,8,12,13,L);rc(g,7,21,10,1,sh(L,-.25));rc(g,7,8,1,13,sh(L,.42));px(g,8,7,sh(L,.42));rc(g,16,8,1,13,sh(L,-.28));rc(g,6,12,12,6,o.label);rc(g,6,17,12,1,sh(o.label,-.22));rc(g,9,14,6,2,o.mark||sh(o.label,-.45))}
function wine(g,o){rc(g,10,1,4,4,o.foil);rc(g,10,5,4,2,o.glass);el(g,12,9,5.6,2.8,o.glass,(x,y)=>y>=7);rc(g,6,9,12,12,o.glass);rc(g,7,21,10,1,sh(o.glass,-.3));rc(g,7,9,1,12,sh(o.glass,.4));rc(g,16,9,1,12,sh(o.glass,-.3));rc(g,6,13,12,6,o.label);rc(g,8,15,8,1,'#7a5a36');rc(g,9,17,6,1,'#b9a37a')}
function tub(g,o){const b=o.body;rc(g,4,11,16,9,x=>x<6?sh(b,.2):x>17?sh(b,-.22):b);el(g,12,20,8,1.6,sh(b,-.28),(x,y)=>y>=20);el(g,12,11,8.6,3,sh(b,-.16));el(g,12,11,7.4,2.2,o.paste);el(g,11,10.2,3.5,1.2,sh(o.paste,.2));if(o.label){rc(g,6,14,12,4,o.label);rc(g,9,15,6,2,o.mark||sh(o.label,-.45))}}
function jar(g,R,o){rc(g,6,3,12,3,o.lid);rc(g,6,5,12,1,sh(o.lid,-.28));rc(g,5,6,14,15,'#dfeceb');rc(g,6,21,12,1,'#b9c9c8');rc(g,6,9,12,12,o.content);if(o.top)rc(g,6,9,12,2,o.top);(o.spk||[]).forEach(c=>scat(g,R,(x,y)=>x>=6&&x<18&&y>=10&&y<21,7,dot(c)));rc(g,6,7,1,13,'#ffffff');rc(g,17,7,1,14,'#a9bcbb')}
function pile(g,R,o){el(g,12,17.8,10,3.8,'#d9d1c2');el(g,12,17.2,10,3.6,'#f3eee4');el(g,12,15.6,7,5.2,(x,y)=>y<13?sh(o.c,.16):y>16?sh(o.c,-.12):o.c,(x,y)=>y<=17);const M=inE(12,15,6.4,4.4);(o.spk||[]).forEach(c=>scat(g,R,M,o.n||7,dot(c)))}
function sprig(g,R,o){const st=o.stem||'#5a8a2e';for(let y=5;y<=21;y++)px(g,12+Math.round(Math.sin(y*.3)*.8),y,st);(o.leaves||[[8,8],[16,10],[8,13],[16,15],[12,5],[9,18],[15,19]]).forEach(([x,y])=>{el(g,x,y,o.rx||3,o.ry||1.8,(xx,yy)=>yy<y-.3?sh(o.leaf,.22):o.leaf);px(g,x,y,sh(o.leaf,-.32))})}
function fruit(g,o){el(g,8.5,13,6,6,(x,y)=>x<7&&y<11?sh(o.rind,.3):o.rind);el(g,16.5,15,5.4,5.4,o.rind);el(g,16.5,15,4.4,4.4,o.flesh);for(let a=0;a<6;a++)px(g,16.5+Math.cos(a)*2.4,15+Math.sin(a)*2.4,sh(o.flesh,-.18));px(g,16,15,'#fffbe8')}
function pods(g,list){list.forEach(([x0,y0,x1,y1,c,cap])=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let t=0;t<=n;t++){const x=x0+(x1-x0)*t/n,y=y0+(y1-y0)*t/n+Math.sin(t/n*3.1)*1.2;px(g,x,y,c);px(g,x+1,y,sh(c,.25));if(t>1&&t<n-1)px(g,x,y+1,sh(c,-.2))}px(g,x1,y1,cap);px(g,x1+1,y1-1,cap)})}
function root(g,c,ring){[[10,14,5,3.2],[15.5,12,3.6,2.6],[6.5,11,2.6,2.1],[16,16.5,2.8,2]].forEach(([x,y,rx,ry])=>el(g,x,y,rx,ry,(xx,yy)=>yy<y-1?sh(c,.2):c));[[8,13],[11,15],[15,12],[13,14]].forEach(([x,y])=>{px(g,x,y,ring);px(g,x,y+1,ring)})}
const P={c:(c,spk)=>(g,R)=>pile(g,R,{c,spk})};
const IA={
 soy_sauce:g=>bottle(g,{liq:'#2a1710',cap:'#c8301e',label:'#f6f0e2',mark:'#c8301e'}),
 guk_ganjang:g=>bottle(g,{liq:'#5a3418',cap:'#2f8a4a',label:'#f6f0e2',mark:'#2f8a4a'}),
 sesame_oil:g=>bottle(g,{liq:'#b5651e',cap:'#f2d24a',label:'#f8e9b8',mark:'#c8301e'}),
 rice_vinegar:g=>bottle(g,{liq:'#efe2b4',cap:'#3a68b0',label:'#ffffff',mark:'#3a68b0'}),
 shaoxing:g=>bottle(g,{liq:'#7a3812',cap:'#c8a24a',label:'#c8301e',mark:'#f2d24a'}),
 oyster_sauce:g=>bottle(g,{liq:'#3c2418',cap:'#c8301e',label:'#f2c84a',mark:'#c8301e'}),
 black_vinegar:g=>bottle(g,{liq:'#2a1710',cap:'#2a1710',label:'#c8301e',mark:'#f2d24a'}),
 dark_soy:g=>bottle(g,{liq:'#140a06',cap:'#f2c84a',label:'#f6f0e2',mark:'#2a1710'}),
 mirin:g=>bottle(g,{liq:'#e9b552',cap:'#f6f0e2',label:'#f3a6b4',mark:'#b83a5a'}),
 sake:g=>bottle(g,{liq:'#e3ecea',cap:'#2a4a7a',label:'#ffffff',mark:'#2a4a7a'}),
 yakisoba_sauce:g=>bottle(g,{liq:'#4f2814',cap:'#f2c84a',label:'#f08a2a',mark:'#ffffff'}),
 fish_sauce:g=>bottle(g,{liq:'#b8742a',cap:'#c8301e',label:'#f6dc4a',mark:'#2f8a4a'}),
 nuoc_mau:g=>bottle(g,{liq:'#4a2008',cap:'#2a1710',label:'#f3e2b8',mark:'#8a4a18'}),
 kecap_manis:g=>bottle(g,{liq:'#22120c',cap:'#f2c84a',label:'#c8301e',mark:'#f2c84a'}),
 olive_oil:g=>bottle(g,{liq:'#a2a634',cap:'#1d1d1d',label:'#f3ead0',mark:'#5a7a2a'}),
 white_wine:g=>wine(g,{glass:'#7a9a4a',label:'#f6efd8',foil:'#c8a24a'}),
 gochujang:g=>tub(g,{body:'#c0211a',paste:'#9e1e14',label:'#f3e2b8',mark:'#c0211a'}),
 doenjang:g=>tub(g,{body:'#8a5a2c',paste:'#8e5f2c',label:'#f3e2b8',mark:'#5a3a18'}),
 chunjang:g=>tub(g,{body:'#3a2c24',paste:'#1c130e',label:'#e8c64a',mark:'#3a2c24'}),
 miso:g=>tub(g,{body:'#e6dcc4',paste:'#c49650',label:'#c8301e',mark:'#ffffff'}),
 red_curry_paste:g=>tub(g,{body:'#e9e4d8',paste:'#c0381e',label:'#2f8a4a',mark:'#f2d24a'}),
 yellow_curry_paste:g=>tub(g,{body:'#e9e4d8',paste:'#e2a12a',label:'#2f8a4a',mark:'#f2d24a'}),
 doubanjiang:(g,R)=>jar(g,R,{lid:'#c8301e',content:'#9a2a17',spk:['#c8462a','#5a1408']}),
 chili_oil:(g,R)=>jar(g,R,{lid:'#c8a24a',content:'#7a1a0e',top:'#d8452a',spk:['#3a0a04','#b8261a']}),
 sesame_paste:(g,R)=>jar(g,R,{lid:'#c8301e',content:'#b98a52',top:'#a8783e',spk:['#d0a872']}),
 saeujeot:(g,R)=>jar(g,R,{lid:'#2f8a4a',content:'#f0b2ac',spk:['#d97a78','#ffffff','#e8908a']}),
 yacai:(g,R)=>jar(g,R,{lid:'#c8a24a',content:'#3d2a1c',spk:['#6b4a2e','#22160e']}),
 gochugaru:P.c('#c62f1c',['#e8582e','#8a1a10']),
 huajiao:P.c('#8a3a22',['#4a1a10','#c58a5a']),
 cumin:P.c('#9a7a46',['#6a5230','#c4a86a']),
 turmeric:P.c('#e9a21a',['#f6c24a','#c77d10']),
 black_pepper:P.c('#3a302a',['#6a5d52','#1d1714']),
 white_pepper:P.c('#e8dfcc',['#c9bda4','#fff8ea']),
 peperoncino:P.c('#b52d1b',['#f2c24a','#7a150c']),
 sambal:P.c('#d43a20',['#f3c94a','#8a1a10']),
 douchi:P.c('#1e1612',['#4a3a2e','#6b5a4a']),
 aonori:P.c('#3f8f3a',['#2c6a2a','#7cc05a']),
 beni_shoga:P.c('#e23d57',['#ff8098','#b82640']),
 dried_chili:g=>pods(g,[[5,19,16,6,'#7e1810','#4f6a28'],[9,20,19,10,'#9a2216','#4f6a28']]),
 birds_eye_chili:g=>pods(g,[[4,18,12,6,'#d8261a','#3f7a2a'],[8,20,16,9,'#e0402a','#3f7a2a'],[12,20,20,11,'#4fa03a','#2f5a1a']]),
 ginger:g=>root(g,'#d8ac6a','#b4843e'),
 galangal:g=>root(g,'#ecc8a4','#cf7d72'),
 lemongrass:g=>{rc(g,8,3,3,19,(x,y)=>y>14?'#efe6bf':x==8?'#a8c85a':'#8fb04a');rc(g,13,5,3,17,(x,y)=>y>15?'#e6dcb0':x==13?'#a8c85a':'#7f9e3e')},
 makrut_lime:g=>{el(g,12,7,3.4,4.5,(x,y)=>x<12?'#3a7a32':'#2e6b2a');el(g,12,15.5,4.4,5.8,(x,y)=>x<12?'#3a7a32':'#2e6b2a');for(let y=3;y<=21;y++)px(g,12,y,'#7fb05a')},
 pandan:g=>{el(g,8.5,12,1.7,9,'#2f8a3a');el(g,12,11,1.8,10,'#3a9a44');el(g,15.5,12.5,1.7,8.5,'#2f8a3a');for(let y=3;y<21;y++)px(g,12,y,'#6cc06a')},
 basil:(g,R)=>sprig(g,R,{leaf:'#4fa83a',rx:3.2,ry:2.2,leaves:[[8,8],[16,10],[8,14],[16,16],[12,5]]}),
 thai_basil:(g,R)=>sprig(g,R,{leaf:'#3a8a30',stem:'#7a3d6a',rx:2.8,ry:1.7}),
 parsley:(g,R)=>sprig(g,R,{leaf:'#2f8a2a',rx:2.3,ry:2,leaves:[[8,6],[11,4],[15,5],[17,8],[7,9],[12,8],[16,12],[8,12]]}),
 oregano:(g,R)=>sprig(g,R,{leaf:'#6f8f3a',rx:1.8,ry:1.3,leaves:[[9,6],[15,6],[9,10],[15,10],[9,14],[15,14],[10,18],[14,18],[12,4]]}),
 lime:g=>fruit(g,{rind:'#5fae35',flesh:'#d6efa2'}),
 lemon:g=>fruit(g,{rind:'#f3d23a',flesh:'#fdf1a6'}),
 calamansi:g=>{[[7,14],[13,10],[16,16]].forEach(([x,y])=>{el(g,x,y,3.6,3.6,'#6fb63a');px(g,x-1,y-1,'#b5e07a')});el(g,16,16,2.4,2.4,'#f6b23a')},
 coconut_milk:g=>{el(g,12,15,9.5,5.6,(x,y)=>y<14?'#ffffff':'#7a4a26',(x,y)=>y>=12);el(g,12,12.5,9.5,3.4,'#8a5a30');el(g,12,12.5,8,2.6,'#ffffff');el(g,12,12.5,5,1.4,'#f1ede2')},
 palm_sugar:g=>{el(g,12,17,7,2.6,'#8a5222');rc(g,5,14,14,3,'#a8692c');el(g,12,14,7,2.6,'#c48441');el(g,13,10,5,1.8,'#8a5222');rc(g,8,8,10,2,'#a8692c');el(g,13,8,5,1.8,'#cf9452')},
 butter:g=>{for(let y=7;y<=9;y++)rc(g,6+(9-y),y,13,1,'#fcebb0');rc(g,5,10,13,8,'#f5d566');rc(g,18,8,2,10,'#dcb444');rc(g,5,14,8,4,'#f5f1e8');rc(g,5,14,8,1,'#d8d2c4')},
 guanciale:g=>{rc(g,4,9,16,10,'#f4dcd0');rc(g,4,9,16,2,'#7a4a3a');rc(g,4,13,16,1,'#d98b80');rc(g,4,16,16,1,'#d98b80');rc(g,18,9,2,10,'#c99a8e');[[6,9],[10,10],[14,9],[17,10]].forEach(([x,y])=>px(g,x,y,'#2a1a12'))},
 pecorino:g=>{for(let y=7;y<=19;y++)rc(g,4,y,Math.round((y-5)*1.25),1,y==7?'#fffaf0':'#f3e7c3');rc(g,4,19,16,2,'#2a2724');for(let y=7;y<=19;y++)px(g,4+Math.round((y-5)*1.25),y,'#3a3632');[[7,14],[9,17],[6,12]].forEach(([x,y])=>px(g,x,y,'#e2d3a6'))},
 parmigiano:g=>{for(let y=7;y<=19;y++)rc(g,4,y,Math.round((y-5)*1.25),1,y==7?'#fbe6a6':'#efcf73');rc(g,4,19,16,2,'#c99436');for(let y=7;y<=19;y++)px(g,4+Math.round((y-5)*1.25),y,'#b98228');[[7,14],[9,17],[6,12],[10,15]].forEach(([x,y])=>px(g,x,y,'#f9e6a8'))},
 dashi:(g,R)=>{rc(g,3,11,12,8,(x,y)=>(x+y)%4?'#2f3f2a':'#45573c');el(g,15.5,12,6,4.2,'#e8b393');scat(g,R,inE(15.5,12,5.4,3.6),8,dot('#c98a6e'));scat(g,R,inE(15.5,12,5.4,3.6),5,dot('#f6d2bc'))},
 anchovy_stock:g=>{rc(g,3,13,10,8,'#2f3f2a');[[12,8],[13,12],[11,16]].forEach(([x,y])=>{el(g,x,y,5,1.3,(xx)=>xx<x?'#d6dcdf':'#a9b3b6');px(g,x-4,y,'#141414');px(g,x+5,y-1,'#a9b3b6');px(g,x+5,y+1,'#a9b3b6')})},
 curry_roux:g=>{rc(g,4,8,16,12,'#8a4e22');for(let x=4;x<20;x+=4)rc(g,x,8,1,12,'#6a3a18');for(let y=8;y<20;y+=4)rc(g,4,y,16,1,'#6a3a18');[[5,9],[9,9],[13,9],[17,9]].forEach(([x,y])=>px(g,x,y,'#b06a34'))},
 terasi:(g,R)=>{rc(g,4,9,16,10,'#5e3d33');scat(g,R,(x,y)=>x>3&&x<20&&y>8&&y<19,10,dot('#7f5a4b'));rc(g,4,15,9,4,'#ece3cc');rc(g,4,15,9,1,'#d2c6a8')},
 garlic:g=>{el(g,12,14,7,6.2,(x,y)=>x<9&&y<12?'#fffdf6':'#f3ecdc');[9,12,15].forEach(x=>{for(let y=10;y<=19;y++)if(at(g,x,y))px(g,x,y,'#d6c9b0')});rc(g,11,5,2,4,'#ece2cc');px(g,11,5,'#fffaf0');rc(g,9,20,6,1,'#c9b89a');px(g,13,13,'#c9a6c8');px(g,10,16,'#c9a6c8')},
 scallion:g=>{[[8,3,19],[13,5,17]].forEach(([x,y0,h])=>rc(g,x,y0,3,h,(xx,yy)=>yy<y0+h*.5?(xx==x?'#6cc04a':'#3f9a35'):yy<y0+h*.8?(xx==x?'#eef8c8':'#cfe89a'):'#f8f8ee'))},
 shallot:g=>{el(g,9,14,4.6,5.6,(x,y)=>x<8?'#c86a8a':'#a8486a');el(g,15.5,15.5,4,4.8,(x,y)=>x<15?'#b05a7a':'#8e3a5a');rc(g,8,7,2,3,'#c8a080');rc(g,15,9,2,3,'#c8a080');px(g,7,12,'#f0b0c4')},
 chicken_stock:(g,R)=>jar(g,R,{lid:'#a9b1b6',content:'#e7b545',top:'#f6d27a',spk:['#f9dc8a','#d09a2a']}),
 rau_thom:(g,R)=>{sprig(g,R,{leaf:'#3f9a3a',rx:2.8,ry:1.9,leaves:[[8,7],[16,9],[12,4]]});[[8,14],[16,16]].forEach(([x,y])=>{el(g,x,y,3,2.1,'#7a3a72');px(g,x,y,'#b06aa6')});[[9,19],[15,20]].forEach(([x,y])=>{el(g,x,y,2.2,1.6,'#5fb84a');px(g,x,y,'#2f7a2a')})},
 coriander_seed:P.c('#b8955a',['#d9b77a','#8a6a3a']),
 thyme:(g,R)=>sprig(g,R,{leaf:'#6b8a4a',stem:'#7a5a3a',rx:1.5,ry:1.1,leaves:[[10,5],[14,5],[10,8],[14,8],[10,11],[14,11],[10,14],[14,14],[10,17],[14,17],[12,3]]}),
 candlenut:g=>{[[8,13],[15,11],[13,17]].forEach(([x,y])=>{el(g,x,y,3.4,3,'#efe2c0');px(g,x-1,y-1,'#fffaee');px(g,x+1,y+1,'#d8c79c')})},
};

function outline(g){const o=g.slice();for(let y=0;y<SZ;y++)for(let x=0;x<SZ;x++){if(g[y*SZ+x])continue;if(at(g,x-1,y)||at(g,x+1,y)||at(g,x,y-1)||at(g,x,y+1))o[y*SZ+x]=OUT}return o}
function toCanvas(g,w=SZ,h=SZ){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h);g.forEach((v,i)=>{if(!v)return;const[r,gg,b]=hx(v);im.data[i*4]=r;im.data[i*4+1]=gg;im.data[i*4+2]=b;im.data[i*4+3]=255});x.putImageData(im,0,0);return c}
function seedOf(s){let h=7;for(const ch of s)h=(h*31+ch.charCodeAt(0))%2147483646;return h}
function makeSprite(fn,id){const g=G();try{fn(g,rng(seedOf(id)))}catch(e){console.warn('sprite',id,e);pile(g,rng(1),{c:'#bbbbbb'})}return toCanvas(outline(g))}
const DSPR={},ISPR={},URL_={};
D.dishes.forEach(d=>DSPR[d.id]=makeSprite(DA[d.id]||(g=>plate(g)),d.id));
D.ingredients.forEach(i=>ISPR[i.id]=makeSprite(IA[i.id]||P.c('#bbbbbb',[]),i.id));
const urlOf=(c,k)=>URL_[k]??=c.toDataURL();
const dImg=id=>`<img class="spr" alt="" src="${urlOf(DSPR[id],'d'+id)}">`;
const iImg=id=>`<img class="spr" alt="" src="${urlOf(ISPR[id],'i'+id)}">`;

export { SZ, OUT, G, px, at, cf, el, rc, hx, sh, inE, rng, scat, strands, dot, swirl, mound, K, bowl, pot, plate, tray, DA, bottle, wine, tub, jar, pile, sprig, fruit, pods, root, P, IA, outline, toCanvas, seedOf, makeSprite, DSPR, ISPR, URL_, urlOf, dImg, iImg };

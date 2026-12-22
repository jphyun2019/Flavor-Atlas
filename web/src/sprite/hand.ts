// @ts-nocheck
// The hand-made sprites (drawn in code, ported from the single-file page): DA for dishes, IA for
// ingredients, and the ingredient templates. Pure (no DOM) so tests and the server can draw them.
import { SZ, G, px, at, el, rc, sh, inE, scat, strands, dot, swirl, mound, hash, K, bowl, pot, plate, curryPlate, tray, stamp, line, skillet, board, basket, basketFront, steamer, steamerFront, sleeveFront, noodles, glassBowl } from './engine.js';

/** A sprite plotted pixel by pixel: 24 rows of colour letters, '.' is empty. */
const art=(g,rows,pal)=>rows.forEach((r,y)=>[...r].forEach((k,x)=>px(g,x,y,pal[k])));

/** One long bean from its pale tip: a lit row over a shaded row with a dark gap under it, and maybe a
 *  blistered spot k pixels along. */
const bean=(g,x0,y0,x1,y1,[hi,lo],k=0)=>{for(let x=x0;x<=x1;x++){const y=Math.round(y0+(y1-y0)*(x-x0)/(x1-x0));if(x>x0&&x<x1)px(g,x,y+2,'#234418');px(g,x,y,x===x0?'#e3eab0':k&&x-x0===k?'#8a5f2a':hi);px(g,x,y+1,lo)}};

// pieces shared by the sprites on the serving pieces
const GYOZA={c:'#f3e6c8',w:'#fff6e0',p:'#d9c49a',g:'#d8a050',b:'#8a5a2a',d:'#5a3418',s:'#3a2010',r:'#c83a1a',h:'#6a4428',k:'#c8b89a',o:'#e8e0d0'};
/** A skewer of three glazed chunks, 20 pixels long. */
const skewer=(g,x,y)=>{line(g,x,y+2,x+19,y+2,'#e8c48a');for(let i=0;i<3;i++)stamp(g,x+2+i*5,y,['.hhb.','hhbbd','hbbbd','.ddd.'],{h:'#e08a42',b:'#a8521e',d:'#5a240c'})};
/** A chip standing up, h pixels tall. */
const chip=(g,x,y,h)=>{rc(g,x,y,2,h,'#f5c242');rc(g,x,y,1,h,'#fff0a8');rc(g,x+2,y+1,1,h,'#9a6420');px(g,x+1,y,'#fff0a8')};
const lemon=(g,x,y)=>stamp(g,x,y,['LLLL','YwwY','.YY.'],{L:'#ffe94a',Y:'#e0b820',w:'#fffbe0'});
/** The same stamp at several spots; a third value of 1 flips it. */
const each=(g,at,rows,pal)=>at.forEach(([x,y,f])=>stamp(g,x,y,rows,pal,!!f));
/** A thin French fry standing up, h pixels tall. */
const fry=(g,x,y,h)=>{rc(g,x,y,2,h,'#f0b840');rc(g,x,y,1,h,'#ffe08a');px(g,x+1,y,'#ffe08a')};
/** A curled shrimp and its colours. */
const SHRIMP=['..oooo..', '.ohphpo.', 'ohpoophr', 'opo..oRr', 'ohpo....', '.oppo...'],SHRIMP_C={ o: '#b8421e', h: '#ffd2b0', p: '#f58a52', r: '#ff6a3a', R: '#d84420' };
/** A small scoop of rice grains: an ellipse with a few shaded grains and a darker foot. */
const rice = (g, cx, cy, rx, ry) => el(g, cx, cy, rx, ry, (x, y) => y + .5 > cy + ry * .5 ? '#ddd4c0' : (x * 3 + y * 2) % 7 === 0 ? '#e6dfcd' : '#fffdf5');
/** A plump sausage, 13 pixels long, with three grill marks. */
const SAUSAGE = ['..kkkkkkkkk..', '.khhhhhhhhgk.', 'khgxggxggxgdk', 'kggxggxggxgdk', '.kddddddddkk.', '..kkkkkkkk...'];
/** A rounded rod r pixels thick from (x0, y0) to (x1, y1). c gets the distance across it (minus is the
 *  lit side, up and to the left) and the distance along it. */
const rod = (g, x0, y0, x1, y1, r, c) => { const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const px0 = x + .5 - x0, py0 = y + .5 - y0, t = px0 * ux + py0 * uy, d = py0 * ux - px0 * uy, o = Math.max(0, -t, t - L); if (Math.hypot(d, o) <= r) px(g, x, y, c(d, t, L)); } };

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
 dry_fried_green_beans(g){plate(g);const A=['#a9d45c','#5f9a34'],B=['#8cbd48','#4a8230'],C=['#c2d873','#7f9f3e'];
  bean(g,6,9,17,7,B,3);bean(g,3,12,14,10,A);bean(g,10,10,21,12,C,7);bean(g,5,15,13,13,B);bean(g,11,14,20,15,A,3);
  // dried chilies and minced pork with preserved greens
  [[13,9],[7,12]].forEach(([x,y])=>{px(g,x,y,'#f0563e');rc(g,x+1,y,2,1,'#d1281c');rc(g,x+1,y+1,2,1,'#8a120e')});
  [[10,8],[16,13]].forEach(([x,y])=>{rc(g,x,y,2,1,'#c98a58');rc(g,x,y+1,2,1,'#74421f')})},
 mango_pomelo_sago(g){art(g,[
  '........................',
  '........................',
  '..........e..ee.........',
  '.........eEe.eE.........',
  '..........EEEE..........',
  '.....RRRlllEEllMRRr.....',
  '...RRRZZmmmMmmmMZZrrr...',
  '..RRYYPPmmMMmmMMYWYYrr..',
  '..RYYPpppYlllMYpPPYYYr..',
  '..RYYYppYYmmmMYpppPYYr..',
  '..RRYWYYYYmmMMYYYYWYrr..',
  '..hRRRYYYYYYYYYYYYrrrZ..',
  '..hhYRRRRRYWYYWRRRrZZZ..',
  '..hhYYyYYYRRRRyYYYZZZZ..',
  '...hyYYYYYYYyYYYYYZZZ...',
  '....YYYYYYyYYYYYYYZZ....',
  '....YWWYyYWWYYWWYYZZ....',
  '.....WsWWWWWWsWWVVV.....',
  '.......WsWWWWWWsV.......',
  '........RRRRRrrr........',
  '........rrrrrrrr........',
  '........................',
  '........................',
  '........................',
 ],{e:'#6fbf4a',E:'#3d8a34',l:'#ffc64d',m:'#f9a326',M:'#dd7a14',p:'#fbd3c2',P:'#ec958a',R:'#d9efe4',r:'#a5cbbb',W:'#fdf8ee',V:'#e3d9ca',s:'#dcbfa6',h:'#ffffff',Y:'#f8cf45',y:'#ffe685',Z:'#dea42b'})},
 // on the shared serving pieces (plate, sleeve, basket, skillet, board, steamer)
 gyoza(g){ plate(g); stamp(g, 15, 9, ['.ooooo.', 'ohhsrro', 'ossssso', 'osrrsso', '.kkkkk.'], GYOZA); [[1, 8], [4, 10], [7, 12], [10, 14]].forEach(([x, y]) => stamp(g, x, y, ['...dddddd..', '..dwcwcwcd.', '.dwccpcpcpd', 'dwcccccccpd', 'dgggggggggd', 'dbgggggggbd', '.dbbbbbbbd.'], GYOZA)); },
 satay(g){ plate(g); skewer(g, 3, 7); skewer(g, 1, 11); stamp(g, 14, 15, ['.oooooo.', 'okqppppo', 'oqppkppo', '.oooooo.'], { o: '#b5562a', q: '#f0c070', p: '#c8843a', k: '#8a4a1a' }); stamp(g, 6, 16, ['rr', 'Rr'], { r: '#e8402f', R: '#a01c18' }); K.cuke(g, 9, 17); K.cuke(g, 9, 16); },
 banh_mi(g){ stamp(g, 0, 0, ['........................', '................gg......', '..............ggGgGGo...', '..............gGbBroxX..', '.............gGbBrgxX...', '.............GbBrgGGbB..', '..........ggGbBrppGbBB..', '..........gGbBrxxPbBBr..', '..........GbBrooXbBBr...', '..........bBrooObBBr....', '.......kkrBrppObBBr.....', '......kKKkrppPbBBr......', '.....kKKKKkPPbBBr.......', '....kKKKKKkkrBBr........', '...kKKKKKkfKkrr.........'], { k:'#e2c296',K:'#c49a6c', b: '#f6cf7e', B: '#e0a04a', r: '#b06a28', p: '#e08a78', P: '#a84e40', o: '#f5922e', O: '#c8601a', g: '#7ccc4a', G: '#3e8e30', x: '#e8342a', X: '#a01c18' }); sleeveFront(g); },
 souvlaki(g){
     // a pita curled round meat, tomato, onion and chips, opening to the upper right
     for (let t = 0; t < 13; t++) { const w = 3 + Math.floor(t / 4); for (let u = -w; u <= w; u++) for (const s of [0, 1]) { const x = 6 + t + Math.floor(u / 2) + s, y = 15 - t + Math.ceil(u / 2); px(g, x, y, u <= -w + 1 ? '#f9e2ae' : u >= w - 1 ? '#c08a48' : '#eec684'); } }
     stamp(g, 9, 1, ['.....oo.yy..', '...ggmmyyxx.', '..gGmMmoxxX.', '..gmMmmowXm.', '...mmMwwmM..', '....mmgGmm..'], { g: '#7ccc4a', G: '#3e8e30', m: '#a8602e', M: '#6e3a1a', o: '#ead0e2', w: '#fffdf4', x: '#f0563e', X: '#b0261a', y: '#ffd95e' }); sleeveFront(g); },
 churros(g){
     const ch = (x, y, n) => { for (let t = 0; t < n; t++) { rc(g, x + t, y - t, 3, 3, '#c67a34'); } for (let t = 0; t < n; t++) { px(g, x + t, y - t, '#f2bd72'); px(g, x + t + 2, y - t + 2, '#7a4216'); if (t % 3 === 1) { px(g, x + t + 1, y - t, '#fff3da'); px(g, x + t + 1, y - t + 1, '#8f5220'); } } };
     ch(5, 11, 9); ch(8, 13, 12); ch(11, 14, 9); sleeveFront(g); },
 fish_and_chips(g){ basket(g); [[13, 4], [16, 3], [19, 6], [11, 6]].forEach(([x, y]) => chip(g, x, y, 10)); stamp(g, 1, 7, ['...hh.hhh..hh..', '.hhhhhhhhhhhhh.', 'hhgghggggghgggk', 'hggggdggggggdgk', 'kdgggggggdgggdk', '.kddddddddddddk', '..kkkkkkkkkkkk.'], { h: '#ffd877', g: '#e8a032', d: '#b8661e', k: '#6e3814' }); lemon(g, 16, 12); basketFront(g); },
 fried_chicken(g){ basket(g);
     // drumsticks: craggy crust down in the basket, a clean bone with a knuckle sticking out
     const leg = (x, y, f = false) => { const r = ['.........wW.', '........wwwW', '........wwW.', '.......wwd..', '..kkkkkww...', '.khhghhgk...', 'khhghggdgk..', 'khgghgggdk..', 'khghggdggk..', 'kgghgggdgk..', 'kggdggdgk...', '.kgggddk....', '..kkkkk.....']; stamp(g, x, y, r, { h: '#f7bd5c', g: '#d9852e', d: '#a9581a', k: '#6e3410', w: '#fffaf0', W: '#c9b99c' }, f); };
     leg(2, 0, true); leg(1, 5, true); leg(11, 1);  basketFront(g); },
 shakshuka_levantine(g){ skillet(g, '#c8321c'); el(g, 11, 13.8, 8, 2.6, '#e2512c'); for (const [x, y] of [[4, 11], [11, 11], [7, 14]]) { el(g, x + 2.5, y + 2, 2.9, 2, '#fffaf0'); rc(g, x + 2, y + 1, 2, 2, '#f59a1b'); px(g, x + 2, y + 1, '#ffd067'); } K.leaf(g, 15, 15); K.leaf(g, 9, 10); K.leaf(g, 4, 15); },
 fajitas(g){ skillet(g); el(g, 11, 13.6, 8, 3.8, '#3a1a10');
     const s = (x, y, a, b, up = 1) => { for (let t = 0; t < 6; t++) { const v = y - Math.floor(t / 3) * up; px(g, x + t, v, a); px(g, x + t, v + 1, b); } };
     const M = ['#c98252', '#7a3f1e'], R = ['#f0563e', '#b0261a'], N = ['#8ed455', '#3e8e30'], Y = ['#ffd95e', '#d99a20'];
     s(5, 11, N[0], N[1]); s(11, 9, M[0], M[1], -1); s(3, 13, M[0], M[1], -1); s(8, 12, R[0], R[1]); s(13, 12, Y[0], Y[1], -1); s(5, 16, Y[0], Y[1]); s(10, 15, M[0], M[1]); s(13, 15, N[0], N[1], -1); },
 pizza_napoletana(g){ board(g); el(g, 12, 13, 9.6, 5, '#9a5524'); el(g, 12, 12, 9.6, 5, (x, y) => (x + y < 18 ? '#f6cf86' : '#e0a558')); el(g, 12, 12, 7.6, 3.6, '#d23a22'); for (const [x, y] of [[7, 10], [13, 9], [10, 13], [15, 12]]) { rc(g, x, y, 4, 2, '#fff6dc'); rc(g, x + 1, y + 2, 2, 1, '#ead9ae'); } K.leaf(g, 11, 11); K.leaf(g, 6, 12); K.leaf(g, 17, 10); },
 tonkatsu(g){ board(g); for (let i = 0; i < 5; i++) { const x = 1 + i * 3; stamp(g, x, 8, ['.hhhh.', 'hggggd', 'hwwwgd', 'hwppgd', 'hwppgd', 'gwwwgd', 'dgggdd', '.dddd.'], { h: '#f7c566', g: '#d98a30', d: '#7e4212', w: '#fff3e0', p: '#f0c8a8' }); } stamp(g, 17, 10, ['.gGg.', 'gGgGg', 'GgGgG', 'gGgGg'], { g: '#c4e88a', G: '#8cc455' }); lemon(g, 18, 15); },
 xiaolongbao(g){ steamer(g);
     const b = (x, y) => stamp(g, x, y, ['...ddd...', '..dwpwd..', '.dwwpwcd.', 'dwwpwpwcd', 'dwpwwcpcd', 'dwwwccccd', 'dwwccccpd', 'dcccccppd', '.ddddddd.'], { w: '#fffaf0', c: '#f0e2c8', p: '#cdb68e', d: '#a07e54' });
     b(8, 4); b(2, 8); b(13, 8); steamerFront(g); },
 har_gow(g){ steamer(g);
     const b = (x, y) => stamp(g, x, y, ['..dddddd..', '.dwpwpwpd.', 'dwwpwpwppd', 'wwoooowwpd', 'woOoooowpd', 'wooOOoowpd', 'dwwoowwppd', '.dddddddd.'], { w: '#fff8f0', p: '#dcc3b2', o: '#ffbb9c', O: '#f08a64', d: '#a87c66' });
     b(7, 4); b(1, 9); b(13, 9); steamerFront(g); },
 siu_mai(g){ steamer(g);
     const b = (x, y) => stamp(g, x, y, ['..mmooMM..', '.mMoOOomM.', 'yymMOOmMyy', 'yyyymMyyyu', 'yYyyYyyYuu', 'uYyyYyyYu.', '.uuuuuuu..'], { o: '#ffa53a', O: '#ec661a', m: '#e0a684', M: '#b57352', y: '#ffe07a', Y: '#dba232', u: '#a06f1a' });
     b(7, 5); b(1, 9); b(13, 9); steamerFront(g); },
 // drawn by the AI, picked by Jonny
 elote(g){plate(g);
  stamp(g,15,15,['GLLLLLG','DGLLLGD','.DGGGD.','..DDD..'],{'G':'#3a8a2a','L':'#b8e060','D':'#2a6a1a'});
  [[3,7],[1,11]].forEach(([x,y])=>stamp(g,x,y,['....ooooooooooooo.','...oyywwkyyrwwykyo','tttokwcckbkwcckrko','uuuokbkkskbkkskkbo','...osbsssbsssbssso','....ooooooooooooo.'],{'o':'#5a3418','y':'#f8d860','w':'#fff0c0','k':'#e8b828','r':'#c83a1a','t':'#c89a5a','c':'#ffffff','b':'#8a5a2a','u':'#8a6a3a','s':'#b88418'}))},
 // drawn by the AI, picked by Jonny
 okonomiyaki(g){skillet(g);
  el(g,10,14,7,5,(x,y)=>(y+.5-14)/5>.45?'#5a2c10':'#8a4a1c');
  el(g,10,13,7,4.5,(x,y)=>(y+.5-13)/4.5>.45?'#a8602a':(x+.5-10)/7+(y+.5-13)/4.5<-.55?'#f0b860':'#d89040');
  el(g,10,12.5,5.5,3.5,(x,y)=>(x+.5-10)/5.5+(y+.5-12.5)/3.5<-.55?'#9a4a22':'#6a2c14');
  line(g,6,14,10,10,'#fff4d8');
  line(g,9,15,13,11,'#fff4d8');
  line(g,7,10,12,15,'#fff4d8');
  line(g,5,12,7,14,'#fff4d8');
  stamp(g,11,10,['......n','....nnn','..nnnnn','nnnnnnn','..nnnnn','....nnn','......n'],{'n':'#26262c'});
  stamp(g,13,10,['....ddd','..ddSSo','ddSSsso','dyyysso','.dgyysd','..dyygd','...deed'],{'d':'#3a1a0c','S':'#9a4a22','o':'#d89040','s':'#6a2c14','y':'#f0d890','g':'#8ab040','e':'#8a4a1c'});
  line(g,15,12,18,12,'#fff4d8');
  stamp(g,5,9,['..ab..','.abba.','abaabb','.bbab.'],{'a':'#e8b890','b':'#c88a60'});
  rc(g,8,14,2,1,'#4a8a2a');
  rc(g,16,11,2,1,'#4a8a2a');},
 // drawn by the AI, fish cakes taken out, picked by Jonny
 tteokbokki(g){tray(g,'#c8301a');
  [[6,5],[1,7],[11,8],[3,11],[10,14],[1,14]].forEach(([x,y])=>stamp(g,x,y,['.....dddddd','.dddwwcccrd','dwwcccrrrrd','drrrrrrrmd.','.ddddddddd.'],{'d':'#5a1408','w':'#fff0d8','c':'#f3d9b0','r':'#e04a28','m':'#a82010'}));
  stamp(g,15,11,['..xxxx..','.xeeeex.','xeeyyyex','xeyyyokx','xkeeeekx','.xxxxxx.'],{'x':'#3a2010','e':'#ffffff','y':'#f0a020','o':'#d07810','k':'#d8cbb0'});
  [[9,10],[7,16],[14,7]].forEach(([x,y])=>stamp(g,x,y,['an','nn'],{'a':'#8ad048','n':'#3a8a28'}));},
 // common dishes from around the world
 sushi(g) { board(g);
   const nig = ['..kkkkkk.', '.kaabaabk', 'kabaabaak', 'kccccccck', 'kwwwwwwsk', 'kwwwwwssk', '.kkkkkkk.'];
   stamp(g, 2, 5, nig, { k: '#8a4a30', a: '#ff9a5e', b: '#ffd9b8', c: '#e0703a', w: '#fffdf4', s: '#d8d0bc' });
   stamp(g, 12, 5, nig, { k: '#7a2430', a: '#e0405a', b: '#ff8a98', c: '#a82440', w: '#fffdf4', s: '#d8d0bc' });
   const maki = f => ({ n: '#20332c', N: '#3c5a4a', w: '#fffdf4', s: '#d8d0bc', f, F: sh(f, .4) });
   const M = ['.NNNN.', 'NwwwwN', 'nwFfwn', 'nwffsn', 'nwsssn', 'nnnnnn', '.nnnn.'];
   stamp(g, 2, 12, M, maki('#7cc04a')); stamp(g, 8, 12, M, maki('#f07a42')); stamp(g, 14, 12, M, maki('#f2c030'));
   stamp(g, 20, 16, ['ga', 'gg'], { g: '#7cb045', a: '#b4dc78' }); },
 onigiri(g) { plate(g);
   each(g, [[11, 3], [2, 6]], ['.....ddd....', '....dwwwd...', '...dwwwwcd..', '...dwwwwcd..', '..dwwwwwwcd.', '..dwwwwwwcd.', '.dwwnnnnwwcd', '.dwwnNnnwccd', 'dwwwnNnnwccd', 'dwwcnNnnccpd', 'dcccnnnncppd', '.dddddddddd.'], { d: '#9a8f78', w: '#fffef8', c: '#e9e2d0', p: '#cfc5ac', n: '#1e2f28', N: '#3f5c4c' });
   stamp(g, 15, 15, ['.yyy.', 'yhhyY', 'yhyyY', '.YYY.'], { y: '#f6cc30', h: '#ffee94', Y: '#c8941c' }); },
 tempura(g) { basket(g);
   stamp(g, 9, 1, ['...gg...', '..gGgg..', '.gGgGgg.', '.ggGggg.', '.gGgGgg.', '..hGgh..', '..hhgg..', '...hg...'], { g: '#4a9a3a', G: '#8ccc5e', h: '#f8d890' });
   const S = ['.......rR.r', '......rRRrR', '.......RRr.', '.....hhkR..', '....hwghk..', '...hwggdk..', '..hwghgdk..', '.hwggdgk...', '.hgwggdk...', 'hwggdgk....', 'hggdgk.....', '.hggdk.....', '..kkk......'], P = { r: '#ff7a48', R: '#d04422', h: '#ffeab0', w: '#fff6d8', g: '#f2c264', d: '#d0903a', k: '#9a5c20' };
   each(g, [[12, 2], [1, 1, 1], [6, 4]], S, P);
   basketFront(g); },
 takoyaki(g) { tray(g, '#e8d4a8');
   each(g, [[1, 4], [8, 4], [15, 4], [1, 11], [8, 11], [15, 11]], ['..kkkk.', '.ksssSk', 'kswsswk', 'ksswwsk', 'kgsnssk', 'kgggSgk', '.kgggk.', '..kkk..'], { k: '#5a2c10', s: '#8a3f16', S: '#6a2c0e', w: '#fff4d8', g: '#e0a050', n: '#5aa03a' });
   line(g, 18, 1, 20, 6, '#e8c890'); px(g, 18, 1, '#fff0c8'); },
 omurice(g) { plate(g);
   el(g, 12, 13, 8.6, 5, '#b87a18');
   el(g, 12, 11.8, 8.6, 5.2, (x, y) => y > 14 ? '#e0a42a' : x + y * 1.6 < 21 ? '#fff0a0' : '#fcd24a');
   const P = { r: '#d8281c', R: '#ff6a50' };
   stamp(g, 5, 8, ['..R....R....R.', '.Rrr..Rrr..Rrr', '.r.rr.r.rr.r.r', 'rr..rrr..rrr..', '.....r....r...'], P);
   K.leaf(g, 18, 15); K.leaf(g, 20, 14); K.tom(g, 4, 15); },
 bibimbap(g) { bowl(g, { body: '#b98a4e', rim: '#e0b878', fill: '#fbf3e0' });
   // six toppings in wedges round a fried egg
   const W = ['#4a9a38', '#f08a2a', '#8a4e2a', '#f4e8b0', '#c8402a', '#7a5a40'];
   el(g, 12, 9.2, 9, 4.6, (x, y) => { const a = (Math.atan2((y + .5 - 9.2) * 2, x + .5 - 12) / Math.PI / 2 + 1.04) % 1, c = W[Math.floor(a * 6) % 6]; return (x + y * 2) % 4 === 0 ? sh(c, .3) : (x + y * 2) % 4 === 2 ? sh(c, -.16) : c; });
   stamp(g, 8, 5, ['..wwww..', '.wwwwww.', 'wwyyyyww', 'wwyYyyww', 'cwyyyoww', '.cwooww.', '..cccc..'], { w: '#fffef6', c: '#dcd2b8', y: '#ffb020', Y: '#ffe08a', o: '#e8860e' }); },
 kung_pao_chicken(g) { plate(g); el(g, 12, 14.4, 8.6, 3.8, '#7a2a10');
   const C = ['.kkkk.', 'khhgmk', 'khgmmk', 'kgmmdk', '.kkkk.'], P = { k: '#5a2008', h: '#f6b46a', g: '#d8803a', m: '#b85e24', d: '#8a3e14' };
   each(g, [[9, 6], [4, 8], [14, 8], [9, 11], [3, 13], [15, 13]], C, P);
   for (const [x, y] of [[13, 7], [2, 11], [8, 16]]) stamp(g, x, y, ['..rR', 'rRRx', 'xx..'], { r: '#f04a30', R: '#c01e14', x: '#7a0e0a' });
   for (const [x, y] of [[8, 9], [14, 12], [12, 16], [18, 12]]) stamp(g, x, y, ['nnN', 'NNd'], { n: '#fff4d0', N: '#f0d090', d: '#b88a4a' });
   for (const [x, y] of [[7, 7], [13, 10], [7, 12], [13, 15]]) stamp(g, x, y, ['ab', 'ba'], { a: '#c4ec90', b: '#4a9a34' }); },
 yangzhou_fried_rice(g) { plate(g); el(g, 12, 12.6, 8.4, 5.4, '#b88430');
   el(g, 12, 11.4, 8, 5.6, (x, y) => { const k = (x * 3 + y * 5) % 7; const c = k === 0 ? '#fff6d4' : k === 3 ? '#e0b458' : '#f6dc98'; return y > 14 ? sh(c, -.14) : c; });
   for (const [x, y] of [[8, 8], [14, 9], [5, 12], [11, 13], [17, 13]]) stamp(g, x, y, ['ab', 'bc'], { a: '#b0e070', b: '#5aac3a', c: '#3a7a28' });
   for (const [x, y] of [[11, 7], [6, 10], [16, 11], [8, 14]]) rc(g, x, y, 2, 1, '#f07a28');
   for (const [x, y] of [[10, 10], [14, 14]]) { rc(g, x, y, 3, 2, '#ffd23a'); rc(g, x, y, 2, 1, '#fff09a'); }
   stamp(g, 14, 4, SHRIMP, SHRIMP_C, true); stamp(g, 3, 13, SHRIMP, SHRIMP_C); },
 tom_yum_goong(g) { bowl(g, { body: '#f4efe4', band: '#3a6ea8', fill: '#f4b064' });
   for (const [x, y] of [[5, 10], [10, 12], [15, 11], [12, 8]]) rc(g, x, y, 2, 1, '#e8602a');
   stamp(g, 4, 5, SHRIMP, SHRIMP_C); stamp(g, 13, 7, SHRIMP, SHRIMP_C, true);
   stamp(g, 9, 10, ['.mmm.', 'mMmmd', '.www.'], { m: '#c89868', M: '#f0d0a0', d: '#8a5c34', w: '#fff2d8' });
   K.leaf(g, 11, 7); K.leaf(g, 17, 12); K.chili(g, 7, 12); K.chili(g, 14, 13);
   line(g, 14, 2, 11, 6, '#d8e88a'); line(g, 15, 2, 12, 6, '#9ab84a'); },
 butter_chicken(g) { curryPlate(g, '#e8742a', '#f79a48');
   each(g, [[13, 10], [17, 12], [12, 14]], ['.hhh.', 'hggmd', 'gmmdd', '.ddd.'], { h: '#ffc884', g: '#f09440', m: '#cc6420', d: '#98420f' });
   for (const [x, y] of [[18, 11], [19, 11], [11, 13], [12, 13], [13, 13], [17, 16], [18, 16], [19, 15]]) px(g, x, y, '#fff4e0');
   K.leaf(g, 16, 14); K.leaf(g, 7, 8); },
 biryani(g) { pot(g, { body: '#a85a34', fill: '#e0a030' });
   el(g, 12, 8.4, 8.2, 5.6, (x, y) => { const k = (x + y * 3) % 8; const c = k < 2 ? '#fffdf2' : k === 4 ? '#f58a24' : k === 6 ? '#fff0c0' : '#ffc93e'; return y > 11 ? sh(c, -.16) : c; }, (x, y) => y < 13);
   stamp(g, 4, 5, ['..kkkk..wW', '.khhggkwwW', 'khhggmmw..', 'khgmgmdk..', '.kgmmdk...', '..kkkk....'], { k: '#6a2a0c', h: '#f0a050', g: '#d0702a', m: '#b05018', d: '#8a3a10', w: '#fffaf0', W: '#d0c0a0' });
   for (const [x, y] of [[15, 6], [17, 9], [12, 9]]) rc(g, x, y, 3, 1, '#9a4a1c');
   K.leaf(g, 13, 3); K.leaf(g, 10, 11); K.leaf(g, 18, 6); },
 samosa(g) { plate(g);
   const S = ['......kk......', '.....khhk.....', '....khhggk....', '....khgggk....', '...khhgggdk...', '...khggbgdk...', '..khhgggggdk..', '..khgbggggdk..', '.khhggggbgddk.', '.kgggggggggdk.', 'kLlLlLlLlLlLdk', '.kdkdkdkdkdkk.'], P = { k: '#7a4212', h: '#ffd884', g: '#ecaa48', d: '#c07a26', b: '#b06a20', L: '#ffe6a4', l: '#d08c34' };
   stamp(g, 9, 2, S, P); stamp(g, 1, 5, S, P);
   el(g, 17.5, 16.5, 3.6, 2.2, '#d8d0c0'); rc(g, 16, 15, 4, 2, '#5aa838'); rc(g, 16, 15, 2, 1, '#a4dc70'); },
 masala_dosa(g) { plate(g);
   for (let t = 1; t < 23; t++) { const y = 10 - Math.round(t * .22); for (let u = 0; u < 7; u++) { const c = ['#ffe2a0', '#f8c870', '#eeae50', '#e29a3c', '#d08430', '#b86c22', '#8a4a14'][u]; px(g, t, y + u, u > 0 && u < 5 && (t * 2 + u * 3) % 9 === 0 ? '#b06420' : c); } }
   stamp(g, 1, 9, ['.kk.', 'kyyk', 'kyok', 'kygk', 'kyyk', 'kyok', '.kk.'], { k: '#8a4a14', y: '#ffd850', o: '#e89a20', g: '#6cb83c' });
   el(g, 7.5, 16.8, 3.4, 2, '#b8b0a0'); el(g, 7.5, 16.4, 2.5, 1.3, '#fffdf0'); px(g, 7, 16, '#6cb83c');
   el(g, 15.5, 16, 3.6, 2.2, '#b8b0a0'); el(g, 15.5, 15.6, 2.7, 1.5, '#d8642a'); px(g, 14, 15, '#ffa860'); px(g, 16, 15, '#3e8e30'); },
 hummus(g) { plate(g);
   el(g, 12, 14.2, 9, 4.6, '#b8904e');
   el(g, 12, 13.6, 9, 4.6, '#fbeac0'); el(g, 12, 13.8, 6.6, 3.2, '#d4ae68'); el(g, 12, 14.2, 6.4, 2.9, '#f2d89c');
   el(g, 12, 14.4, 4.4, 1.7, '#d09a14'); el(g, 11.4, 14, 3.2, 1, '#f8d440');
   for (const [x, y] of [[9, 12], [12, 13], [14, 12]]) stamp(g, x, y, ['.aa.', 'abbc', '.cc.'], { a: '#fff4cc', b: '#eec480', c: '#9a6a2c' });
   for (const [x, y] of [[4, 14], [6, 16], [17, 16], [19, 13]]) rc(g, x, y, 2, 1, '#d0482a');
   K.leaf(g, 7, 10); K.leaf(g, 14, 16);
   stamp(g, 13, 2, ['....ddd..', '..ddwwwd.', '.dwwcwwbd', 'dwwwwwcwd', 'dcwbwwwcd', 'dccwwwccd', '.dccwccd.', '..ddddd..'], { d: '#9a6630', w: '#fbe4b0', c: '#e6be7c', b: '#b87a3a' }); },
 falafel(g) { basket(g);
   const B = ['..kkkk..', '.khhggk.', 'khhgmggk', 'khgggmgk', 'kgmggddk', 'kggmgddk', '.kddddk.', '..kkkk..'], P = { k: '#5a3010', h: '#e8ae58', g: '#b87a30', m: '#8a5420', d: '#8a5420' };
   stamp(g, 8, 2, B, P); stamp(g, 1, 5, B, P);
   stamp(g, 15, 5, ['..kkkk..', '.kgGgGk.', 'kgGLgGgk', 'kGgGgLGk', 'kgLgGgGk', 'kGgGLgGk', '.kgGgGk.', '..kkkk..'], { k: '#6a3c14', g: '#8cbc48', G: '#6a9a34', L: '#c8e486' });
   stamp(g, 8, 8, B, P); K.leaf(g, 6, 4); K.leaf(g, 16, 3); basketFront(g); },
 paella(g) { skillet(g, '#f2b426');
   for (let y = 11; y < 19; y++) for (let x = 3; x < 19; x++) if (inE(11, 14.6, 8.2, 3.7)(x, y)) { const k = (x * 3 + y * 5) % 7; if (k === 0) px(g, x, y, '#ffe48a'); if (k === 4) px(g, x, y, '#d88e18'); }
   // Valencian paella: chicken, flat green beans, butter beans and rosemary, no seafood
   each(g, [[3, 9], [11, 8], [8, 13]], ['.kkkkk.', 'khhggmk', 'khgggmk', 'kggmmdk', '.kkkkk.'], { k: '#6a2e0c', h: '#ffc878', g: '#e08c3a', m: '#c06a24', d: '#94481a' });
   for (const [x, y] of [[9, 11], [4, 15], [15, 14], [14, 17]]) { line(g, x, y, x + 3, y - 1, '#7cc84a'); line(g, x, y + 1, x + 3, y, '#3e8a30'); }
   for (const [x, y] of [[8, 16], [16, 12], [6, 14]]) { rc(g, x, y, 2, 1, '#fffbe8'); px(g, x + 1, y + 1, '#d8c89c'); }
   for (const [x, y] of [[13, 13], [6, 17]]) rc(g, x, y, 2, 1, '#e03a22');
   stamp(g, 8, 6, ['g..g..', '.gGg.g', 'GgGgG.', '..g.g.'], { g: '#4a8a4a', G: '#8abc7a' }); },
 spaghetti_and_meatballs(g) { plate(g); noodles(g, 12, 12.6, 8.6, 4.8, '#f0c45a', '#ffe89a');
   el(g, 12, 9.8, 6.4, 3.2, '#a81e10'); el(g, 12, 9.4, 6, 2.8, '#dc3a20');
   for (const [x, y] of [[5, 12], [6, 13], [17, 12], [16, 13], [12, 13]]) rc(g, x, y, 2, 2, '#dc3a20');
   each(g, [[5, 6], [13, 6], [9, 3]], ['.kkkk.', 'khhggk', 'khgmgk', 'kgmgdk', 'kggddk', '.kkkk.'], { k: '#4e200c', h: '#d08a54', g: '#a05c30', m: '#7e4220', d: '#7e4220' });
   K.leaf(g, 11, 9); K.leaf(g, 12, 2); for (const [x, y] of [[8, 10], [15, 11], [10, 11]]) px(g, x, y, '#fff6dc'); },
 tiramisu(g) { plate(g);
   stamp(g, 3, 3, [
    '.....ccccccccccc..', '....cCcccCccccccc.', '...ccccCcccccCccc.', '..cCcccccccCcccccc', '.ccccCccccccccCcww', 'cccccccccCccccwwww', 'wwwwwwwwwwwwwwwwWs', 'wwwwwwwwwwwwwwwWss', 'sSssSssSssSssSsSsw', 'ssSssSssSssSssSsww', 'wwwwwwwwwwwwwwwwWs', 'sSssSssSssSssSsSs.', 'ssSssSssSssSssSs..', 'WWWWWWWWWWWWWWW...'],
    { c: '#5c2e16', C: '#8a5230', w: '#fff6e0', W: '#e6d2ac', s: '#c08a50', S: '#8e5a2c' });
   rc(g, 8, 1, 2, 3, '#7a4222'); rc(g, 8, 1, 1, 3, '#a86a40'); K.leaf(g, 10, 2); },
 french_onion_soup(g) { bowl(g, { body: '#a86034', rim: '#d0925c', fill: '#7a3c14' });
   el(g, 12, 9.6, 7.8, 3.4, '#a8641c'); el(g, 12, 8.8, 7.8, 3.6, (x, y) => x + y * 2 < 24 ? '#ffe690' : (x * 5 + y * 3) % 11 === 0 ? '#c87a20' : '#f8c848');
   for (const [x, y, n] of [[4, 11, 4], [7, 13, 2], [15, 12, 5], [18, 10, 3]]) { rc(g, x, y, 2, n, '#f8c848'); px(g, x, y + n - 1, '#ffe690'); px(g, x + 1, y + n - 1, '#d0902a'); }
   for (const [x, y] of [[8, 8], [13, 10], [15, 7]]) { rc(g, x, y, 2, 1, '#b8661a'); }
   K.leaf(g, 11, 7); },
 steak_frites(g) { plate(g);
   for (const [x, y, n] of [[14, 7, 7], [16, 5, 9], [18, 6, 8], [20, 8, 6]]) fry(g, x, y, n);
   for (const [x, y] of [[13, 14], [15, 12], [16, 16]]) for (let t = 0; t < 6; t++) { px(g, x + t, y - (t >> 1), '#ffe08a'); px(g, x + t, y + 1 - (t >> 1), '#e0982c'); }
   stamp(g, 1, 7, ['...kkkkkk.....', '..khhgggkkk...', '.khgxggxgghk..', 'khgxggxggxghk.', 'kgxggxggxgggk.', 'kgggxggxggxgdk', 'kfggggxggxggdk', '.kfddgggxgddfk', '..kfffdddddfk.', '...kkkkkkkkk..'], { k: '#3a1608', h: '#c87a4a', g: '#96502a', x: '#4e220e', d: '#723616', f: '#f0d0a0' });
   stamp(g, 6, 9, ['yYy', 'yyo'], { y: '#ffe878', Y: '#fff8c8', o: '#e0b030' }); K.leaf(g, 4, 17); },
 hamburger(g) { tray(g, '#fbf3e0');
   // checked paper under the burger
   for (let y = 10; y < 18; y++) for (let x = 2; x < 22; x++) if (((x >> 1) + (y >> 1)) % 2) px(g, x, y, '#e8604a');
   stamp(g, 3, 1, ['.....hhhhhhh......', '...hhshhshhhbb....', '..hshhhbbbsbbbb...', '.hhhhsbbbbbbsbbb..', '.hhbbbbbsbbbbbbd..', 'hbbbbbbbbbbbbbbdd.', 'dbbbbbbbbbbbbbddd.', 'gLgGgLLgGgLgGgLgGg', '.rRrrrrrRrrrrrRrr.', 'yyyyyyyyyyyyyyyyyy', 'mMmmyymMmmmymmMmmm', 'mmmMmyMmmmMmmmmmnn', '.nnnnnnnnnnnnnnnn.', 'hbbbbbbbbbbbbbbbdd', '.bbbbbbbbbbbbbddd.', '..dddddddddddddd..'],
    { h: '#ffcf7e', b: '#e09a40', d: '#b06a22', s: '#fff6da', g: '#5cb038', G: '#3c8428', L: '#a0dc60', r: '#e8402a', R: '#ff8466', y: '#ffc428', m: '#8a4a22', M: '#b06c3c', n: '#5c2c10' }); },
 hot_dog(g) { plate(g);
   stamp(g, 1, 6, ['..hhhhhhhhhhhhhhhhhh..', '.hbbbbbbbbbbbbbbbbbbd.', '.rRRRRRRRRRRRRRRRRRRr.', 'rRryyrrryyrrryyrrryyrr', 'rryrryryrryryrryryrryx', 'rrrrrryyrrryyrrryyrrrx', '.xxxxxxxxxxxxxxxxxxxx.', 'hhhhhhhhhhhhhhhhhhhhbd', 'hbbbbbbbbbbbbbbbbbbbdd', '.bbbbbbbbbbbbbbbbbddd.', '..dddddddddddddddddd..'], { h: '#ffdc96', b: '#eaac56', d: '#b87430', r: '#c84a2a', R: '#f08a60', x: '#82260f', y: '#ffd63a' }); },
 mac_and_cheese(g) { skillet(g, '#c8741a'); el(g, 11, 13.4, 8, 3.8, '#e0921e');
   const A = ['.yhhy.', 'yyyyyo', 'yo..yo', 'oo..oo'], B = ['yh..yh', 'yy..yo', 'yyhyyo', '.oooo.'], P = { y: '#ffd040', h: '#fff2a8', o: '#b8640e' };
   each(g, [[8, 8], [3, 10], [14, 10], [8, 15]], A, P); each(g, [[9, 11], [3, 14], [14, 14]], B, P);
   for (const [x, y] of [[7, 9], [15, 9], [9, 15], [12, 14]]) px(g, x, y, '#4a9a34'); },
 pancakes(g) { plate(g);
   for (const y of [14, 11.4, 8.8, 6.2]) { el(g, 12, y + 1.6, 8, 3.2, '#9a5a1e'); el(g, 12, y + .8, 8, 3.2, '#f8dc9c'); el(g, 12, y, 8, 3.2, (x) => x < 8 ? '#e8b05a' : '#d08e3c'); }
   el(g, 12, 6, 5.6, 2, '#a04e10'); el(g, 11.4, 5.7, 4.6, 1.3, '#d07a24');
   for (const [x, y, n] of [[6, 7, 5], [10, 8, 8], [16, 7, 6]]) { rc(g, x, y, 2, n, '#a04e10'); rc(g, x, y, 1, n - 1, '#d88a34'); }
   stamp(g, 10, 3, ['YYYy', 'yyyo', 'yyyo'], { Y: '#fffad0', y: '#ffe676', o: '#d8a82c' }); },
 buffalo_wings(g) { basket(g);
   for (const x of [18, 20]) { rc(g, x, 4, 2, 9, '#8cc850'); rc(g, x, 4, 1, 9, '#c8ec90'); }
   // a flat bent at the joint, and a plump drumette with the end of its bone showing
   const P = { k: '#6a1a08', h: '#ffc078', g: '#f4702a', o: '#dc4e1c', d: '#a8300e', w: '#fffaf0', W: '#d8c8a8' };
   const D = ['..kkkk.....', '.khhggkk...', 'khhgggogk..', 'khgggoogkw.', 'kggogoodkwW', '.kgoodkk.W.', '..kkkk.....'], F = ['.kkk....kkk.', 'khhgk..khggk', 'khggokkhgook', '.kggogggoodk', '..kgooooddk.', '...kkddddk..', '.....kkkk...'];
   stamp(g, 6, 1, F, P); stamp(g, 1, 5, D, P, true); stamp(g, 9, 7, D, P);
   basketFront(g); },
 bbq_ribs(g) { board(g);
   stamp(g, 1, 4, ['..kkkkkkkkkkkkkkkkkk..', '.khhghhhghhhghhhghhhk.', 'khhggkhggkhggkhggkhggk', 'khggmkggmkggmkggmkggmk', 'khgmmkgmmkgmmkgmmkgmmk', 'kggmmkgmmkgmmkgmmkgmmk', 'kgmmdkmmdkmmdkmmdkmmdk', 'kmmddkmddkmddkmddkmddk', '.kkkkkkkkkkkkkkkkkkkk.', '..wW..wW..wW..wW..wW..', '..wW..wW..wW..wW..wW..', '..WW..WW..WW..WW..WW..'], { k: '#3e1208', h: '#f0844a', g: '#c04c22', m: '#962e14', d: '#6e1e0c', w: '#fffaf0', W: '#d4c4a4' }); },
 nachos(g) { tray(g, '#e8d4a8');
   const T = ['....kk....', '...khyk...', '..khyyyk..', '.khyyoyyk.', 'khyyyyyyok', '.kkkkkkkk.'], P = { k: '#a86a1c', h: '#fff0a8', y: '#f8cc58', o: '#d89a30' };
   each(g, [[2, 4], [12, 4], [7, 2], [1, 9], [13, 10], [6, 9]], T, P);
   for (const [x, y] of [[5, 8], [9, 7], [14, 8], [4, 13], [11, 13], [17, 14]]) { rc(g, x, y, 4, 2, '#ffa01e'); rc(g, x, y, 2, 1, '#ffd060'); px(g, x + 1, y + 2, '#ffa01e'); }
   for (const [x, y] of [[8, 5], [16, 11], [3, 11]]) stamp(g, x, y, ['.g.', 'gLg', '.g.'], { g: '#3e8e30', L: '#d8f0a0' });
   for (const [x, y] of [[13, 7], [7, 12], [18, 9], [10, 15]]) rc(g, x, y, 2, 2, '#dc3a26');
   el(g, 12, 10.5, 2.6, 1.6, '#fffef6'); px(g, 13, 11, '#d8d0c0'); },
 quesadillas(g) { plate(g);
   const Q = ['.........kkk..', '......kkkhhgk.', '...kkkhhgbggdk', '.kkhhgbgggggdk', 'khhggggggbggdk', 'kyygbgggggbgdk', '.kYyyygggggddk', '..kryYyyyggddk', '...kggryYyyyyk', '....kkkgggYryk', '.......kkkkkk.'], P = { k: '#8a5420', h: '#ffeabc', g: '#f4d090', b: '#b47834', d: '#d8a858', y: '#f8a01a', Y: '#ffd85a', r: '#d83a24' };
   stamp(g, 9, 2, Q, P); stamp(g, 1, 6, Q, P);
   el(g, 18.4, 15.8, 3.4, 2.4, '#b8b0a0'); rc(g, 16, 15, 5, 2, '#d8361e'); rc(g, 16, 15, 2, 1, '#ff8a68'); px(g, 19, 15, '#5cb038'); },
 guacamole(g) {
   const T = ['....kk....', '...khyk...', '..khyyyk..', '.khyyoyyk.', 'khyyyyyyok', 'khyyyyyyok', '.kkkkkkkk.'], P = { k: '#a86a1c', h: '#fff0a8', y: '#f8cc58', o: '#d89a30' };
   stamp(g, 11, 1, T, P); stamp(g, 3, 2, T, P);
   bowl(g, { body: '#6e6a68', rim: '#8e8a86', fill: '#4e7a24' });
   el(g, 12, 9.4, 8, 3.8, (x, y) => (x + y * 2) % 6 === 0 ? '#c4e478' : y > 10 ? '#6ea834' : '#8cc446');
   for (const [x, y] of [[7, 9], [14, 8], [11, 11], [17, 10]]) K.tom(g, x, y);
   for (const [x, y] of [[10, 8], [15, 11], [6, 11]]) rc(g, x, y, 2, 1, '#f0dcec');
   K.leaf(g, 12, 7); rc(g, 7, 17, 1, 1, '#8e8a86'); rc(g, 15, 16, 1, 1, '#54504e'); },
 ceviche(g) { glassBowl(g, '#f0dc98');
   each(g, [[9, 4], [3, 6], [15, 7], [9, 9]], ['wwww.', 'wwwcp', 'wccpp', '.qqq.'], { w: '#ffffff', c: '#f2e6da', p: '#d8bfae', q: '#a88a70' });
   stamp(g, 12, 5, SHRIMP, SHRIMP_C); stamp(g, 4, 9, ['yYy', 'yyy'], { y: '#f4b41e', Y: '#ffe07a' });
   for (const [x, y] of [[7, 6], [14, 10]]) stamp(g, x, y, ['.aaa.', 'a...a', 'b....'], { a: '#e060b0', b: '#a83a80' });
   K.leaf(g, 8, 10); K.leaf(g, 12, 3); K.chili(g, 6, 11);
   stamp(g, 17, 2, ['.ggg.', 'gLwLg', 'gwLwg', 'gLwLg', '.ggg.'], { g: '#4a9a34', L: '#a8dc60', w: '#f0fad0' }); },
 char_siu(g) { board(g);
   const S = ['.kkkkk.', 'krrrRgk', 'krhpprk', 'krpphRk', 'krhpprk', 'krpphRk', 'kgrrRRk', '.kkkkk.'], P = { k: '#5a1010', r: '#e8482e', R: '#b01e1a', h: '#ffd2b4', p: '#f0a888', g: '#ff9a50' };
   for (let i = 0; i < 5; i++) stamp(g, 1 + i * 3, 7, S, P);
   el(g, 19.6, 14.6, 2.8, 2.2, '#6a4a2a'); rc(g, 18, 14, 4, 1, '#7a1e14'); px(g, 18, 14, '#d8543a');
   K.green(g, 5, 16); K.green(g, 10, 17); },
 peking_duck(g) { plate(g);
   // a lacquered duck, breast up, its leg and wing towards us
   stamp(g, 1, 3, ['.......kkkkkk........', '.....kkhhhhrrkk......', '...kkhhwhhrrrrRkk....', '..khhwwhhrrrrrrRRk...', '.khhwhhrrrrrrrrRRRk..', '.khhhhrrrkkkkrrRRRRk.', 'khhhrrrkkhhrrkRRRRRRk', 'khhrrrkhhhrrrRkRRRkk.', 'khrrrrkhhrrrRRkRRk...', '.krrrRkhrrrRRkkkk....', '.kRRRRkrrRRRkwwk.....', '..kkRRRkRRRkkwWwk....', '....kkkkkkk..kkk.....'],
     { k: '#4a1408', h: '#f89a48', w: '#ffdc9c', r: '#cc5420', R: '#96300e', W: '#c9b99c' });
   each(g, [[16, 14], [18, 13]], ['..ab', '.ab.', 'ab..'], { a: '#c4ec90', b: '#4a9a34' });
   el(g, 6.4, 17, 2.8, 1.7, '#b8b0a0'); rc(g, 5, 16, 3, 1, '#4a1c10'); rc(g, 5, 17, 3, 1, '#6a3020'); },
 cantonese_spring_rolls(g) {
   const roll = (x0, y0, x1, y1) => { rod(g, x0, y0, x1, y1, 3, () => '#7a4212');
     rod(g, x0, y0, x1, y1, 2.2, (d, t) => d < -1 ? '#ffe09a' : d > 1.1 ? '#c07a28' : Math.floor(t) % 5 === 3 ? '#cf8a30' : '#eeac4a'); };
   roll(5, 13, 12.5, 3.5); roll(12, 18, 20.5, 11); roll(8, 16, 18, 6);
   // the front one is cut, its filling showing
   el(g, 18.4, 5.6, 2.9, 2.9, '#7a4212'); el(g, 18.4, 5.6, 2.2, 2.2, '#ffe6a4'); rc(g, 17, 5, 3, 2, '#6cb83c'); px(g, 18, 4, '#f08030'); px(g, 19, 6, '#f08030'); px(g, 17, 6, '#fffdf0'); px(g, 18, 5, '#a8dc70');
   sleeveFront(g); },
 sashimi(g) { board(g);
   const S = (x, y, a, b, c, k) => stamp(g, x, y, ['.kkkk.', 'kaabak', 'kabaak', 'kbaack', 'kaaback'.slice(0, 6), '.kkkk.'], { k, a, b, c });
   el(g, 12, 9, 9.5, 3, '#e8f0e0'); for (let x = 3; x < 21; x += 2) px(g, x, 7 + (x >> 1) % 3, '#c4d4bc');
   for (const x of [1, 4, 7]) S(x, 8, '#ff8a4e', '#ffd2ae', '#e06a32', '#9a4420');
   for (const x of [11, 14, 17]) S(x, 8, '#d8344e', '#f8788a', '#a81e38', '#6a1426');
   K.leaf(g, 10, 5); K.leaf(g, 12, 6); K.leaf(g, 11, 14);
   stamp(g, 3, 15, ['.gg', 'gag'], { g: '#7cb045', a: '#b4dc78' }); stamp(g, 17, 15, ['ppP', '.pP'], { p: '#ffc0c8', P: '#e88a9a' }); },
 gyudon(g) { bowl(g, { body: '#3a5a9a', rim: '#e8ecf4', fill: '#fffdf5' }); rice(g, 12, 9.6, 8.6, 4);
   const M = ['.kkkkk.', 'kmhmmdk', 'kffmhmk', 'kdmmffk', '.kkkkk.'], P = { k: '#5a2c14', m: '#a8663a', h: '#d09868', d: '#7e4424', f: '#ecc8a0' };
   each(g, [[5, 4], [11, 4, 1], [3, 7, 1], [8, 7], [14, 7]], M, P);
   for (const [x, y] of [[7, 6], [12, 9], [16, 6]]) { rc(g, x, y, 3, 1, '#fff0c4'); px(g, x + 1, y + 1, '#e8cc8c'); }
   stamp(g, 11, 4, ['.rR.', 'rRrr', '.rrR'], { r: '#ff5a5a', R: '#c8243a' }); K.green(g, 6, 9); K.green(g, 15, 11); K.green(g, 9, 11); },
 katsudon(g) { bowl(g, { body: '#a8322a', rim: '#e8c078', fill: '#fffdf5' }); rice(g, 12, 9.6, 8.6, 4);
   el(g, 12, 9, 8.2, 3.8, (x, y) => (x * 2 + y * 3) % 7 < 2 ? '#fff6dc' : '#ffcf48');
   for (let i = 0; i < 4; i++) stamp(g, 4 + i * 4, 4 + (i % 2), ['hhhg', 'hggd', 'hwwd', 'hwpd', 'gwwd', 'gggd', '.dd.'], { h: '#f7bd5c', g: '#d08430', d: '#7e4212', w: '#fff0dc', p: '#e8b898' });
   rc(g, 6, 11, 4, 1, '#ffe88a'); rc(g, 13, 11, 5, 1, '#fff6dc'); K.green(g, 8, 8); K.green(g, 15, 9); K.green(g, 11, 12); },
 curry_rice(g) { curryPlate(g, '#8a4814', '#a8601e');
   for (const [x, y] of [[12, 11], [18, 13]]) stamp(g, x, y, ['oOo', 'ooo', '.q.'], { o: '#ff8a1e', O: '#ffc078', q: '#c05c14' });
   for (const [x, y] of [[16, 11], [13, 14]]) stamp(g, x, y, ['yYy', 'yyy', 'zz.'], { y: '#f4d27a', Y: '#fff0b8', z: '#c89a40' });
   for (const [x, y] of [[10, 14], [16, 15]]) stamp(g, x, y, ['mMm', 'mdd'], { m: '#7e4220', M: '#a86238', d: '#54260e' });
   stamp(g, 5, 10, ['rRr', '.rr'], { r: '#d8283a', R: '#ff6a6a' }); },
 laksa(g) { bowl(g, { band: '#2e8a7a', fill: '#f08a3a' });
   noodles(g, 9.4, 10.2, 5.6, 2.8, '#ffe298', '#fffbe0'); stamp(g, 3, 4, SHRIMP, SHRIMP_C);
   stamp(g, 12, 4, ['.wwww.', 'wwyyww', 'wyyYyw', 'cwyywc', '.cccc.'], { w: '#fffef6', c: '#d8ceb4', y: '#ffb020', Y: '#ffe08a' });
   stamp(g, 15, 10, ['tTt', 'ttu'], { t: '#d8983e', T: '#ffd48a', u: '#a86a1e' }); K.leaf(g, 10, 6); K.leaf(g, 18, 8); rc(g, 9, 13, 2, 1, '#d83a1e'); },
 rendang(g) { plate(g);
   el(g, 12, 14, 8.6, 4, '#3e1c0a'); el(g, 12, 13.4, 8.2, 3.8, '#6a3414');
   const M = ['..kkkk..', '.khggmk.', 'khgmgmdk', 'kgmggmdk', 'kmgmmddk', '.kkkkkk.'], P = { k: '#2e1206', h: '#c88448', g: '#8e4e24', m: '#74391a', d: '#50240e' };
   each(g, [[8, 5], [2, 9], [13, 9], [7, 11]], M, P);
   for (const [x, y] of [[5, 9], [11, 7], [16, 11], [10, 13], [6, 14], [17, 15]]) px(g, x, y, '#f0c890');
   stamp(g, 14, 5, ['..rR', '.rR.', 'rR..'], { r: '#f04a30', R: '#b01c14' }); K.leaf(g, 6, 7); K.leaf(g, 13, 15); K.leaf(g, 4, 15); },
 palak_paneer(g) { bowl(g, { body: '#c07a44', rim: '#e8aa72', fill: '#3e7a22' });
   el(g, 12, 9.6, 8.6, 3.8, (x, y) => (x * 2 + y * 5) % 9 === 0 ? '#7cb440' : (x * 2 + y * 5) % 9 === 4 ? '#346a1c' : '#4e8e2a');
   each(g, [[4, 7], [10, 5], [16, 7], [8, 10], [13, 10]], ['wwwc', 'wwtc', 'cccd'], { w: '#fffdf2', c: '#e8dcbc', t: '#e0b46a', d: '#b8a478' });
   for (const [x, y] of [[8, 8], [9, 8], [15, 9], [12, 9], [17, 11], [5, 11], [6, 12]]) px(g, x, y, '#e4f0c0'); rc(g, 14, 7, 2, 1, '#e0402a'); },
 chana_masala(g) { pot(g, { body: '#8a5a34', fill: '#b8541c' });
   el(g, 12, 8.8, 8, 4, '#c8642a');
   const C = ['.hh.', 'hyyd', 'yyyd', '.dd.'], P = { h: '#fff0b4', y: '#f0c060', d: '#a8681e' };
   each(g, [[5, 6], [10, 5], [15, 6], [3, 9], [8, 8], [13, 8], [17, 9], [6, 11], [11, 11]], C, P);
   K.leaf(g, 9, 7); K.leaf(g, 14, 11); stamp(g, 13, 5, ['aa.', '..a'], { a: '#d060a0' }); K.chili(g, 6, 10); },
 poke(g) { bowl(g, { body: '#e8dcc4', band: '#3a8ab0', fill: '#fffdf5' }); rice(g, 12, 9.6, 8.8, 4);
   each(g, [[4, 5], [8, 4], [6, 8], [11, 6], [10, 9]], ['hhrk', 'hrrk', 'rRRk', '.kk.'], { h: '#ff7a86', r: '#dc3a50', R: '#b0243c', k: '#7a1a2c' });
   stamp(g, 15, 5, ['..dd.', '.gLd.', 'gLygd', 'gyygd', '.gggd'], { d: '#2e6a24', g: '#8cc84a', L: '#c4ec88', y: '#ecf4a8' });
   for (const [x, y] of [[14, 10], [16, 11], [17, 10]]) K.cuke(g, x, y);
   for (const [x, y] of [[9, 6], [12, 7], [7, 9], [11, 10]]) px(g, x, y, '#fff6dc'); K.weed(g, 3, 9); K.green(g, 8, 12); K.green(g, 13, 5); },
 moussaka(g) { plate(g);
   stamp(g, 3, 4, ['....yyyyyyyyyyyy..', '...yYyyoyyyYyyyyy.', '..yYyyyyyyyyyoyyyx', '.yyyoyyYyyyyyyyyxx', 'yyyyyyyyyyoyyyyxXm', 'wwwwwwwwwwwwwwwXmm', 'cwwcwwwcwwwcwwwmmp', 'mMmmmMmmrmmMmmmmpp', 'mmmrmmmMmmmmmrmmpq', 'pPPppPPPppPPppPpqm', 'qqppqqqppqqpppqqmm', 'mMmmrmmMmmmMmmmmm.', 'tTtttTTtttTtttttt.', 'uuttuuutttuuuttu..'],
     { y: '#f8c850', Y: '#ffea9a', o: '#b86a1c', x: '#d89a30', X: '#e8c890', w: '#fff4d4', c: '#ead4a0', m: '#8a3e1e', M: '#b8643a', r: '#d8402a', p: '#6a3a6a', P: '#94609a', q: '#c8b070', t: '#f0cc78', T: '#ffe8a8', u: '#b88a3a' }); K.leaf(g, 11, 4); },
 tabbouleh(g) { glassBowl(g, '#7cbc48');
   el(g, 12, 8, 8.8, 4.6, (x, y) => { const k = (x * 5 + y * 3) % 8; const c = k === 0 ? '#b8e878' : k < 3 ? '#3a8a2c' : k === 5 ? '#2c6e22' : '#5cac3a'; return c; });
   for (const [x, y] of [[6, 7], [12, 5], [16, 8], [10, 9], [14, 10]]) K.tom(g, x, y);
   for (const [x, y] of [[9, 6], [15, 6], [5, 9], [12, 8], [17, 10], [8, 11]]) rc(g, x, y, 2, 1, '#f8e4b0');
   stamp(g, 17, 3, ['.yyy.', 'yYwYy', 'ywwwy', '.yyy.'], { y: '#f2c21c', Y: '#ffe66a', w: '#fffbd0' }); },
 sis_kebab(g) { plate(g);
   const sk = (x, y) => { line(g, x, y + 2, x + 20, y + 2, '#c8ccd0'); px(g, x + 20, y + 2, '#8f979c');
     const M = ['.kkk.', 'khhgk', 'khgdk', 'kgddk', '.kkk.'], P = { k: '#3a1608', h: '#d08a58', g: '#96502a', d: '#6a3216' };
     for (const i of [2, 9, 15]) stamp(g, x + i, y, M, P); rc(g, x + 7, y, 2, 5, '#4a9a34'); rc(g, x + 7, y, 1, 5, '#94d860'); rc(g, x + 14, y, 1, 5, '#e8402a'); };
   sk(1, 5); sk(1, 11); K.tom(g, 6, 17); K.tom(g, 9, 17); stamp(g, 13, 16, ['a.aa', '.aa.'], { a: '#c86aa8' }); K.leaf(g, 17, 16); },
 tortilla_espanola(g) { plate(g);
   // a thick round with one wedge pulled forward
   el(g, 12, 13.6, 8.8, 4.6, '#a8661c'); rc(g, 3, 9, 18, 4, (x, y) => y > 11 ? '#c8862a' : '#e8ac40');
   for (const [x, y] of [[4, 11], [6, 13], [17, 13], [19, 11]]) rc(g, x, y, 2, 1, '#ffe49a');
   el(g, 12, 9, 9, 4.4, (x, y) => (x * 3 + y * 5) % 13 === 0 ? '#b86e20' : x + y * 2 < 25 ? '#ffdf78' : '#f4bc44');
   stamp(g, 7, 9, ['.....kk......', '....kyyk.....', '...kYyybk....', '..kyyyyyyk...', '.kYybyyyyyk..', 'kyyyyyyybyyk.', 'kwpwwppwwpwk.', 'kppwwwpppwwk.', 'kwwppwwwppwk.', '.kkkkkkkkkk..'], { k: '#94581a', y: '#f8c850', Y: '#ffeaa0', b: '#c07a24', w: '#ffe69a', p: '#fff8dc' }); },
 gazpacho(g) { glassBowl(g, '#e8502a');
   el(g, 12, 9.2, 8.6, 3.4, (x, y) => x + y * 2 < 24 ? '#ff7a4a' : '#e8502a');
   for (const [x, y] of [[8, 8], [13, 9], [10, 10]]) stamp(g, x, y, ['ab', 'bc'], { a: '#d4f0a0', b: '#7cc04a', c: '#3e8e30' });
   for (const [x, y] of [[11, 7], [15, 8], [6, 9]]) stamp(g, x, y, ['ab', 'bc'], { a: '#ffe8b0', b: '#e8b45c', c: '#b07a2c' });
   for (const [x, y] of [[13, 7], [16, 10], [8, 11], [12, 11]]) px(g, x, y, '#fff4d0'); line(g, 7, 10, 9, 12, '#f8d848'); K.leaf(g, 11, 8); },
 gnocchi(g) { plate(g); el(g, 12, 13.8, 8.8, 4.2, '#a81e10'); el(g, 12, 13.4, 8.4, 3.8, '#dc3a20');
   // little pillows with the lines of the fork across them
   const N = ['.kkkkk.', 'kwwcwck', 'kwcwcdk', '.kdddk.', '..kkk..'], P = { k: '#8a4a1c', w: '#fff6d4', c: '#f0cc80', d: '#d8a450' };
   each(g, [[9, 5], [4, 7], [13, 8, 1], [8, 9], [3, 11, 1], [13, 12], [8, 13, 1]], N, P);
   for (const [x, y] of [[12, 8], [7, 11], [16, 11]]) { rc(g, x, y, 3, 1, '#ff6a48'); px(g, x + 1, y + 1, '#dc3a20'); }
   K.leaf(g, 11, 4); K.leaf(g, 17, 14); for (const [x, y] of [[7, 8], [14, 10], [10, 14]]) px(g, x, y, '#ffffff'); },
 ratatouille(g) { skillet(g, '#b82c14');
   // rows of overlapping slices: tomato, courgette, aubergine, yellow squash
   const S = (x, y, r, f, h) => stamp(g, x, y, ['.rrr.', 'rfhfr', 'rhffr', 'rfffr', '.rrr.'], { r, f, h });
   const T = ['#b0261a', '#f0563e', '#ffa088'], C = ['#3e8e30', '#c4e48a', '#f0fac4'], A = ['#4a2458', '#e4d4a4', '#fff4d0'], Y = ['#d09a1c', '#ffe07a', '#fff6c4'], L = [T, C, A, Y];
   for (let i = 0; i < 5; i++) S(3 + i * 3, 9 - (i > 0 && i < 4 ? 1 : 0), ...L[i % 4]);
   for (let i = 0; i < 5; i++) S(2 + i * 3, 12, ...L[(i + 2) % 4]);
   for (let i = 0; i < 3; i++) S(5 + i * 3, 15 - 1, ...L[(i + 1) % 4]);
   K.leaf(g, 10, 10); },
 croque_monsieur(g) { plate(g);
   // toast, ham and bechamel in layers, the cheese on top blistered and running down the front
   stamp(g, 2, 5, ['.....yyyyyyyyyyyyyy.', '...yyYYyoOyyyyoyyyyk', '..yYYyyyOOyyyoOoyykb', '.yyYyyoyyyyyyyyyykbb', 'yyyyyyyyyyoOyyyykbbd', 'yYyyyYyyyyyyYyyybbdw', 'byybbyybbyybbybbbdwP', 'bbybbbbbbybbbbbbdwPp', 'dddddddddddddddddPpp', 'wwwwwwwwwwwwwwwwwppb', 'PpPPpPPPpPPpPPpPpbbd', 'hhbbhhhbbhhhbbhhbbd.', 'dddddddddddddddddd..'],
     { y: '#ffcc48', Y: '#fff2ac', o: '#d08028', O: '#8a4614', k: '#c8862a', b: '#d8984a', h: '#f0bc74', d: '#94581f', w: '#fff8e4', p: '#d86a7a', P: '#ffa8b0' }); K.leaf(g, 20, 16); K.leaf(g, 3, 16); },
 wiener_schnitzel(g) { plate(g);
   stamp(g, 1, 6, ['.....kkkkkk...kkk....', '...kkhhhhhgkkkhhgk...', '..khhhgghhggghhgggk..', '.khhgghhbgghhggbgggk.', 'khhghhgggghggggghggdk', 'khgghbggghhgbgghgggdk', 'kgghgggbgggghggggbgdk', '.kgggggghggggggggddk.', '.kddgbgggggbgggdddk..', '..kkddddggddddkkkk...', '....kkkkkkkkkk.......'], { k: '#7a4212', h: '#ffd884', g: '#eaa644', b: '#b4701f', d: '#c07a26' });
   lemon(g, 9, 9); K.leaf(g, 14, 9); K.leaf(g, 16, 16); K.leaf(g, 18, 15); K.potato(g, 4, 17); K.potato(g, 8, 17); },
 bratwurst(g) {
   rod(g, 7, 17, 17, 7, 5.2, (d) => d < -3.4 ? '#ffdc96' : d < 0 ? '#eaac56' : d > 3.6 ? '#a8682a' : '#d89440');
   rod(g, 7, 17, 17, 7, 3.3, (d) => d < 0 ? '#fff0c4' : '#e0b46a');
   // the sausage runs past the roll, grilled in stripes, with sauerkraut and mustard on it
   rod(g, 7, 17, 19.4, 4.6, 2.7, () => '#5a2410');
   rod(g, 7, 17, 19.4, 4.6, 2, (d, t) => Math.floor(t) % 4 === 0 ? '#6a2c12' : d < -.7 ? '#f0b078' : d > .8 ? '#96502a' : '#c87840');
   for (const [x, y] of [[10, 10], [12, 8], [14, 6], [13, 14], [15, 12], [17, 10]]) stamp(g, x, y, ['ab', 'ba'], { a: '#fff6c0', b: '#d4c468' });
   for (const [x, y] of [[11, 13], [12, 12], [12, 11], [13, 11], [14, 11], [14, 10], [14, 9], [15, 9], [16, 9], [16, 8], [16, 7], [17, 7], [18, 7]]) px(g, x, y, '#ffd21e');
   sleeveFront(g); },
 pierogi(g) { plate(g);
   // half moons, crimped along the round edge, browned in butter
   const D = ['...kk.kk.kk...', '..kwdkwdkwdk..', '.kwwckwwkcwdk.', 'kwdwwwwwwwwcdk', 'kwwwwtTTtwwcck', 'kwwwtTTTTtwcdk', 'kcwwwwwwwwccdk', '.kddddddddddk.', '..kkkkkkkkkk..'], P = { k: '#7a4a1a', w: '#fff0be', c: '#f0ca80', t: '#e8ac50', T: '#c67c28', d: '#cf9a48' };
   each(g, [[8, 2], [1, 6], [9, 10]], D, P);
   el(g, 5, 16.2, 2.8, 1.8, '#fffef8'); rc(g, 4, 17, 3, 1, '#d8d0c0'); px(g, 5, 15, '#4a9a34'); px(g, 3, 16, '#4a9a34');
   for (const [x, y] of [[16, 7], [18, 9], [8, 15]]) px(g, x, y, '#4a9a34'); },
 borscht(g) { bowl(g, { band: '#c8323a', fill: '#a81a3e' });
   el(g, 12, 9.8, 8.6, 3.6, (x, y) => (x * 3 + y * 4) % 11 === 0 ? '#e0486a' : '#a81a3e');
   for (const [x, y] of [[5, 9], [15, 7], [16, 11]]) stamp(g, x, y, ['aab', 'abb'], { a: '#d83a64', b: '#7a0e2c' });
   for (const [x, y] of [[6, 11], [14, 12], [7, 7]]) rc(g, x, y, 2, 1, '#f08a3a');
   stamp(g, 8, 6, ['..www..', '.wwwww.', 'wwwwwwc', 'cwwwwcc', '.ccccc.'], { w: '#fffefa', c: '#ecd4dc' });
   stamp(g, 10, 5, ['g..g', '.gGg', 'gGg.', '..g.'], { g: '#3e8e30', G: '#8ed455' }); },
 bangers_and_mash(g) { plate(g);
   el(g, 12, 13.8, 8.6, 4, '#6a3414'); el(g, 12, 13.2, 8.2, 3.6, '#8a4a1e');
   el(g, 12, 9.6, 7.4, 4.8, '#c8a860'); el(g, 12, 9, 7.2, 4.8, (x, y) => y > 11 ? '#ead08c' : x + y < 18 ? '#fffbe0' : (x + y * 2) % 7 === 0 ? '#e8cc84' : '#fbeab4');
   const P = { k: '#4a1c0a', h: '#e0905a', g: '#a8562c', x: '#c87a48', d: '#7a3818' };
   stamp(g, 1, 9, SAUSAGE, P); stamp(g, 9, 12, SAUSAGE, P);
   for (const [x, y, n] of [[10, 5, 4], [14, 6, 5], [12, 5, 3]]) { rc(g, x, y, 2, n, '#7a3e16'); }
   el(g, 12.4, 5.8, 3.8, 1.5, '#8a4a1e'); rc(g, 10, 5, 3, 1, '#c88444');
   for (const [x, y] of [[17, 11], [19, 12], [5, 16], [7, 17]]) stamp(g, x, y, ['a', 'b'], { a: '#a4e060', b: '#4a9a34' }); },
 clam_chowder(g) { bowl(g, { body: '#3a6ea8', rim: '#a8c8e8', fill: '#fbf0d0' });
   el(g, 12, 9.8, 8.4, 3.5, (x, y) => x + y * 2 < 24 ? '#fffbe8' : '#f6e6bc');
   each(g, [[4, 8], [16, 9], [8, 10]], ['yYy', 'yyz'], { y: '#f4d27a', Y: '#fff0b8', z: '#c89a40' });
   // an open clam: ribbed shell behind, its meat in front
   stamp(g, 9, 2, ['..kkkkkk..', '.kLsLsLsk.', 'kLsLLsLLsk', 'ksLsLLsLsk', 'kddddddddk', 'koOOOOOook', '.kooooook.', '..kkkkkk..'], { k: '#4a3a3c', L: '#e4dce4', s: '#a898ac', d: '#6a5a70', o: '#e09858', O: '#ffcf98' });
   for (const [x, y] of [[13, 11], [6, 7], [6, 11]]) rc(g, x, y, 2, 1, '#b84a34'); K.green(g, 7, 9); K.green(g, 14, 12); K.green(g, 10, 12); },
 enchiladas(g) { tray(g, '#a82a14');
   for (let i = 0; i < 3; i++) { const x = 2 + i * 7; stamp(g, x, 6, ['.kkkk.', 'krRRrk', 'kRrrrk', 'krrrdk', 'krrrdk', 'krrrdk', 'krrrdk', 'krrrdk', 'krrrdk', 'kttttk', 'kToTTk', '.kkkk.'], { k: '#5a1408', r: '#d8442a', R: '#ff8058', d: '#a82a14', t: '#f0c478', T: '#ffe0a0', o: '#8a4a20' }); }
   for (const [x, y] of [[2, 9], [9, 8], [16, 10]]) { rc(g, x, y, 6, 3, '#fff0c0'); rc(g, x + 1, y + 1, 3, 1, '#ffc83e'); px(g, x + 5, y + 3, '#fff0c0'); px(g, x + 1, y + 3, '#fff0c0'); }
   K.leaf(g, 5, 8); K.leaf(g, 12, 11); K.leaf(g, 18, 8); stamp(g, 11, 7, ['aa'], { a: '#d060a0' }); },
 tamales(g) { plate(g);
   // two unwrapped tamales, the front one cut to show its filling, under red chile sauce and crumbled cheese
   const log = (x0, y0, x1, y1) => { rod(g, x0, y0, x1, y1, 3.8, () => '#96601c');
     rod(g, x0, y0, x1, y1, 3, (d, t) => d < -1.4 ? '#fff0ac' : d > 1.4 ? '#d89a34' : Math.floor(t) % 4 === 1 ? '#f0c054' : '#ffd668'); };
   const sauce = (x, y) => stamp(g, x, y, ['..rrrrr..', '.rRRrrrr.', 'rRrrrrrrd', 'rrrdrrdrd', '.dd.rd.d.', '....d....'], { r: '#d03a1e', R: '#ff7a50', d: '#96200e' });
   log(8, 9, 17.5, 6.5); sauce(8, 4);
   log(6, 15, 15.5, 12.5); sauce(5, 10);
   el(g, 16.4, 12.4, 2.9, 3.5, '#96601c'); el(g, 16.4, 12.4, 2.1, 2.7, '#ffe08a'); rc(g, 16, 11, 2, 3, '#a8441e'); px(g, 16, 11, '#e07848'); px(g, 17, 13, '#6e2810');
   for (const [x, y] of [[10, 5], [13, 6], [15, 5], [7, 11], [10, 12], [11, 10]]) px(g, x, y, '#fffdf0');
   K.leaf(g, 12, 4); K.leaf(g, 8, 10); K.leaf(g, 19, 15); },
 jollof_rice(g) { plate(g); el(g, 11, 12.6, 8.4, 5, '#8a2a0c');
   el(g, 11, 11.4, 8, 5.4, (x, y) => { const k = (x * 3 + y * 5) % 7, c = k === 0 ? '#ffa860' : k === 3 ? '#c84a18' : '#ec6a28'; return y > 14 ? sh(c, -.16) : c; });
   stamp(g, 11, 7, ['....kkkk...', '..kkhhggk..', '.khhgggmmk.', 'khhggmgmdk.', 'khggmgmmdk.', '.kgmmmddk..', '..kkkkkwwk.', '......kwwWk', '.......kkk.'], { k: '#4e200a', h: '#f0a050', g: '#c06a2a', m: '#9c4c1a', d: '#743210', w: '#fffaf0', W: '#c9b99c' });
   for (const [x, y] of [[4, 14], [7, 15]]) stamp(g, x, y, ['yYy', 'oyo'], { y: '#f8c040', Y: '#ffe898', o: '#a8601a' });
   for (const [x, y] of [[7, 8], [5, 11], [10, 13]]) px(g, x, y, '#5cac3a'); K.leaf(g, 8, 6); stamp(g, 6, 9, ['aa.', '..a'], { a: '#fff0d8' }); },
 tagine(g) { pot(g, { body: '#b8602e', fill: '#c87a1e' });
   el(g, 12, 9, 8.2, 4, '#d8902a');
   for (let x = 4; x < 20; x += 2) { px(g, x, 15, '#f0c890'); px(g, x + 1, 16, '#f0c890'); }
   const M = ['..kkkk..', '.khhggk.', 'khhggmdk', 'khgmmddk', '.kkkkkk.'], P = { k: '#5a2408', h: '#f0ac68', g: '#c07238', m: '#9a5224', d: '#743814' };
   each(g, [[4, 5], [12, 5], [8, 8]], M, P);
   for (const [x, y] of [[10, 5], [5, 10], [17, 10]]) stamp(g, x, y, ['ab', 'bb'], { a: '#c8dc6a', b: '#7a9430' });
   for (const [x, y] of [[16, 9], [10, 7]]) stamp(g, x, y, ['pq', 'qq'], { p: '#8a5a7a', q: '#3e1e34' }); stamp(g, 6, 8, ['yYy', '.y.'], { y: '#f2c21c', Y: '#fffbd0' });
   K.leaf(g, 12, 4); for (const [x, y] of [[7, 6], [15, 7], [11, 9]]) px(g, x, y, '#fff6dc'); },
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
 tianmianjiang:g=>tub(g,{body:'#b8322a',paste:'#4a2414',label:'#f6e6c0',mark:'#7a2a16'}),
 condensed_milk:g=>{el(g,12,20,7.4,1.8,'#8f9aa2');rc(g,5,6,14,14,'#f7f1e0');rc(g,5,6,2,14,'#ffffff');rc(g,17,6,2,14,'#cfc6b0');rc(g,5,10,14,7,'#3a78b8');rc(g,5,10,2,7,'#5f9ad4');rc(g,17,10,2,7,'#285a90');rc(g,9,12,6,3,'#fff6dc');el(g,12,6,7.4,2.2,'#c3ccd2');el(g,12,5.8,6,1.5,'#fff3d4');el(g,11,5.4,3,.8,'#ffffff')},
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


export { DA, bottle, wine, tub, jar, pile, sprig, fruit, pods, root, P, IA };

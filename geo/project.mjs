import fs from 'fs';import {feature} from 'topojson-client';import {geoPath,geoArea} from 'd3-geo';import {geoPatterson} from 'd3-geo-projection';
const topo=JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json'));const land=feature(topo,topo.objects.land);
const g=land.features?land.features[0].geometry:land.geometry;g.coordinates=g.coordinates.filter(p=>Math.max(...p[0].map(q=>q[1]))>-58);
const PX=+process.argv[2]||8000,TOP=80,BOT=-56,M=100;
const pr=geoPatterson().rotate([-10,0]).scale(PX/(2*Math.PI)).translate([PX/2,0]).precision(.1);
const y0=pr([10,TOP])[1],y1=pr([10,BOT])[1];
pr.translate([PX/2+M,-y0+M]);const WW=Math.ceil(PX+2*M),WH=Math.ceil(y1-y0+2*M);
pr.clipExtent([[M-1,M],[WW-M+1,WH-M]]);
fs.writeFileSync('build/land.svgpath',geoPath(pr)(land));
// big lakes (Natural Earth land does not cut them out): Great Lakes, Victoria, Baikal, Tanganyika, ...
const LK=JSON.parse(fs.readFileSync('node_modules/@geo-maps/earth-lakes-10km/map.geo.json'));
const polys=LK.geometries.flatMap(g=>g.type==='MultiPolygon'?g.coordinates:[g.coordinates]).map(c=>({type:'Polygon',coordinates:c})).filter(q=>geoArea(q)>1.2e-4);
fs.writeFileSync('build/lakes.svgpath',polys.map(q=>geoPath(pr)(q)||'').join(''));console.log('lakes',polys.length);
const d=JSON.parse(fs.readFileSync('data/cuisine_data.json'));const out={WW,WH,seeds:{}};
for(const c of d.cuisines)out.seeds[c.id]=c.seeds.map(([la,lo])=>pr([lo>180?lo-360:lo,Math.min(la,TOP-.5)]).map(v=>Math.round(v)));
fs.writeFileSync('build/projection.json',JSON.stringify(out));console.log(WW,WH);

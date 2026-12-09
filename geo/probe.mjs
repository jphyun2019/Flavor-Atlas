import fs from 'fs';import {geoPatterson} from 'd3-geo-projection';
const PX=10000,TOP=80,BOT=-56,M=100;const pr=geoPatterson().rotate([-10,0]).scale(PX/(2*Math.PI)).translate([PX/2,0]);const y0=pr([10,TOP])[1];pr.translate([PX/2+M,-y0+M]);
const rows=fs.readFileSync('geo/probes.txt','utf8').trim().split('\n').map(l=>{const[n,la,lo,e]=l.split(',');return[n,...pr([+lo,+la]),e]});fs.writeFileSync('build/probes.json',JSON.stringify(rows));

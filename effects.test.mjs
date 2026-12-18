import assert from 'node:assert/strict';
import {heartChoreography,createFireworkShow,sparkPosition,drawFireworkShow,fireworkVisibility} from './effects.mjs';
assert.equal(heartChoreography(0).angle,0);
assert.ok(Math.abs(heartChoreography(.8).angle-Math.PI/2)<1e-9);
for(const t of [2.4,3.15,3.899]){assert.equal(heartChoreography(t).angle,Math.PI);assert.equal(heartChoreography(t).phase,'pause')}
assert.equal(heartChoreography(2.4).scale,1);
assert.ok(Math.abs(heartChoreography(3.15).scale-1.018)<1e-9,'subtle 1.8% breathing peak during the hold');
for(let t=2.4;t<3.9;t+=.01){const s=heartChoreography(t).scale;assert.ok(s>=1&&s<=1.018000001,'breathing remains much gentler than the beats')}
assert.equal(heartChoreography(1.6).phase,'beat');
assert.ok(heartChoreography(1.77).scale>1.079&&heartChoreography(1.77).scale<1.081);
assert.ok(heartChoreography(2.08).scale>1.064&&heartChoreography(2.08).scale<1.066);
assert.equal(heartChoreography(3.9).angle,Math.PI);
assert.equal(heartChoreography(3.9).phase,'turn','next turn begins after exactly 1.5s hold');
assert.ok(Math.abs(heartChoreography(5.5).angle-2*Math.PI)<1e-9);
for(const boundary of [2.4,3.9,7.8]){const a=heartChoreography(boundary-.0001),b=heartChoreography(boundary+.0001);assert.ok(Math.abs(a.scale-b.scale)<.000001,'smooth scale across phase boundaries');assert.ok(Math.abs(a.angle-b.angle)<.000001,'no rotation snap')}
let peaks=0;for(let i=161;i<239;i++){const t=i*.01;if(heartChoreography(t).scale>heartChoreography(t-.01).scale&&heartChoreography(t).scale>heartChoreography(t+.01).scale)peaks++}assert.equal(peaks,2);
const show=createFireworkShow(1600,900,false,()=>.5);
assert.equal(show.length,8);assert.ok(show.some(s=>s.x<200)&&show.some(s=>s.x>1400));
assert.ok(show.reduce((n,s)=>n+s.sparks.length,0)<1300);
let clips=0,strokes=0,depth=0;
const check=(...v)=>assert.ok(v.every(Number.isFinite));
const ctx={save(){depth++},restore(){depth--},beginPath(){},closePath(){},rect:check,ellipse:check,clip(rule){assert.equal(rule,'evenodd');clips++},moveTo:check,lineTo:check,arc:check,fill(){},stroke(){strokes++}};
for(let t=0;t<13;t+=.1)drawFireworkShow(ctx,show,t,{w:1600,h:900,cx:900,cy:450,scale:600});
assert.equal(depth,0);assert.equal(clips,0,'no hard-edged silhouette clipping');assert.ok(strokes>1000);
const layout={cx:900,cy:450,scale:600};
assert.ok(fireworkVisibility({x:900,y:450},layout)>.19,'never create a fully blank mask');
assert.ok(fireworkVisibility({x:100,y:450},layout)>.99);
for(let x=500;x<1300;x++)assert.ok(Math.abs(fireworkVisibility({x,y:450},layout)-fireworkVisibility({x:x+1,y:450},layout))<.01,'continuous brightness transition');
const down=show[0].sparks.find(p=>p.vy>0);assert.ok(sparkPosition(show[0],down,3).y>sparkPosition(show[0],down,1).y);
console.log('Passed: half-turn, exactly two beats, then 1.5s gentle breathing; smooth loop boundaries; continuous background fireworks with no polygon mask.');

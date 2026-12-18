import assert from 'node:assert/strict';
import {interpretHands,classifyFingers,classifyPalm,createPoseFilter,isTwoHandHeart,heartbeatScale} from './gestures.mjs';
function hand(x,y=.5,pinch=.03){const lm=Array.from({length:21},()=>({x,y}));lm[0]={x,y:y+.15};lm[4]={x:x-pinch/2,y:y-.1};lm[8]={x:x+pinch/2,y:y-.1};return lm}
assert.equal(interpretHands([]),null);
const close=[hand(.45),hand(.55)],wide=[hand(.2),hand(.8)];
assert.ok(interpretHands(wide).spread>interpretHands(close).spread);
assert.deepEqual(interpretHands(wide),interpretHands([...wide].reverse()));
assert.ok(interpretHands([hand(.3),hand(.9)]).angle<interpretHands(wide).angle);
assert.ok(interpretHands([hand(.2,.25),hand(.8,.25)]).light>interpretHands(wide).light);
assert.ok(interpretHands([hand(.5,.5,.15)]).spread>interpretHands([hand(.5,.5,.01)]).spread);
const scale=hands=>hands.map(lm=>lm.map(p=>({x:.5+(p.x-.5)*.7,y:.5+(p.y-.5)*.7})));
assert.ok(Math.abs(interpretHands(scale(wide)).spread-interpretHands(wide).spread)<1e-10);
for(const hands of [close,wide,[hand(.5)],scale(wide)]){
 const r=interpretHands(hands);assert.ok(r.spread>=0&&r.spread<=.85);assert.ok(Object.values(r).every(Number.isFinite));
}
console.log('Passed: zero/one/two hands, separation, hand-order invariance, rotation, brightness, distance normalization.');
function fingerPose(){
 const p=Array.from({length:21},()=>({x:.5,y:.6,z:0}));
 p[0]={x:.5,y:.8};p[3]={x:.45,y:.4};p[4]={x:.55,y:.6};
 p[5]={x:.6,y:.7};p[6]={x:.6,y:.5};p[7]={x:.55,y:.4};p[8]={x:.45,y:.6};
 for(const i of [9,13,17]){p[i]={x:.5,y:.6};p[i+1]={x:.5,y:.5};p[i+3]={x:.5,y:.7}}
 return p;
}
const heart=fingerPose();assert.equal(classifyFingers(heart,1000,1000).kind,'heart');
const pinch=fingerPose();pinch[3]={x:.4,y:.5};pinch[4]={x:.5,y:.4};pinch[7]={x:.6,y:.5};pinch[8]={x:.51,y:.4};
assert.equal(classifyFingers(pinch,1000,1000).kind,'pinch');
assert.equal(classifyFingers(heart.map(p=>({...p,x:1-p.x})),1000,1000).kind,'heart');
const uncurled=fingerPose();for(const i of [9,13,17])uncurled[i+3]={x:.5,y:.3};
assert.equal(classifyFingers(uncurled,1000,1000).kind,'ambiguous');
const depth=fingerPose();depth[3].z=depth[4].z=.4;
assert.notEqual(classifyFingers(depth,1000,1000).kind,'heart');
assert.equal(classifyFingers([],1000,1000).kind,'unknown');
const filter=createPoseFilter();
assert.equal(filter.update('heart',0),'open');assert.equal(filter.update('heart',100),'open');
assert.equal(filter.update('heart',190),'heart');
assert.equal(filter.update('pinch',220),'heart');assert.equal(filter.update('heart',250),'heart');
assert.equal(filter.update('pinch',300),'heart');assert.equal(filter.update('pinch',410),'pinch');
filter.reset();assert.equal(filter.update('open',420),'open');
console.log('Passed: crossed-finger heart vs tip pinch, mirroring, ambiguous/depth rejection, stability filter. Synthetic landmarks only.');
const pair=[hand(.35),hand(.65)];
pair[0][8]={x:.49,y:.35};pair[1][8]={x:.51,y:.35};
pair[0][4]={x:.49,y:.55};pair[1][4]={x:.51,y:.55};
pair[0][6]={x:.36,y:.32};pair[1][6]={x:.64,y:.32};
assert.equal(isTwoHandHeart(pair),true);
assert.equal(isTwoHandHeart([...pair].reverse()),true);
const loose=structuredClone(pair);loose[0][8].x-=.035;loose[1][8].x+=.035;loose[0][4].x-=.035;loose[1][4].x+=.035;assert.equal(isTwoHandHeart(loose),true);
assert.equal(isTwoHandHeart(scale(pair)),true);
const rotation=pair.map(h=>h.map(p=>({x:.5-(p.y-.5)*480/640,y:.5+(p.x-.5)*640/480})));
assert.equal(isTwoHandHeart(rotation),true);
assert.equal(isTwoHandHeart([pair[0]]),false);
assert.equal(isTwoHandHeart(wide),false);
const broken=structuredClone(pair);broken[1][4].x=.8;
assert.equal(isTwoHandHeart(broken),false);
const touching=structuredClone(pair);touching[0][4]=touching[0][8];touching[1][4]=touching[1][8];
assert.equal(isTwoHandHeart(touching),false);
assert.ok(heartbeatScale(.14)>heartbeatScale(.65)+.08);
assert.ok(heartbeatScale(.33)>heartbeatScale(.65)+.04);
assert.ok(Math.abs(heartbeatScale(.14)-heartbeatScale(1.19))<1e-10);
filter.reset();filter.update('double-heart',0);assert.equal(filter.update('double-heart',200),'double-heart');filter.update('open',250);assert.equal(filter.update('open',580),'open');
console.log('Passed: two-hand heart, order/scale/rotation invariance, missing/separated hands, heartbeat and release.');
const relaxed=structuredClone(pair);relaxed[0][8].x=.44;relaxed[1][8].x=.56;
assert.equal(isTwoHandHeart(relaxed),true,'index tips can leave a natural gap');
const shallow=structuredClone(pair);shallow[0][6].y=shallow[1][6].y=.56;
assert.equal(isTwoHandHeart(shallow),true,'tilted lower knuckles still form a heart');
const quick=createPoseFilter();quick.update('double-heart',0);assert.equal(quick.update('double-heart',75),'double-heart');
quick.update('open',100);assert.equal(quick.update('double-heart',180),'double-heart','brief occlusion does not restart animation');
function palmPose(folded){
 const h=hand(.5,.65);h[0]={x:.5,y:.85};h[4]={x:.22,y:.58};
 for(const [n,i]of [5,9,13,17].entries()){
   const x=.38+n*.08;h[i]={x,y:.65};h[i+1]={x,y:.5};
   h[i+2]={x,y:folded?.58:.4};h[i+3]={x,y:folded?.68:.3};
 }return h;
}
const fistPose=palmPose(true),openPalm=palmPose(false);
assert.equal(classifyPalm(fistPose),'fist');assert.equal(classifyPalm(openPalm),'palm');
assert.equal(classifyPalm(openPalm.map(p=>({...p,x:1-p.x}))),'palm');
assert.equal(classifyPalm(scale([fistPose])[0]),'fist');
assert.equal(classifyFingers(heart,1000,1000).kind,'heart');assert.notEqual(classifyPalm(pinch),'palm');
const partial=structuredClone(openPalm);for(const i of [14,15,16])partial[i]=fistPose[i];
assert.equal(classifyPalm(partial),'neutral');assert.equal(classifyPalm([]),'unknown');
console.log('Passed: fist/open palm, mirror/scale invariance, partial pose and pinch/heart exclusions.');

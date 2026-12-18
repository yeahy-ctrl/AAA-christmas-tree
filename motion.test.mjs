import assert from 'node:assert/strict';
import {createMotionTracker,handFeatures,createFireworkGesture,createSpinController} from './motion.mjs';
import {blessings,createBlessingPicker} from './blessings.mjs';
const base={point:false,compact:false,open:false,normal:.8,angle:0,rub:.2,wrist:{x:.5,y:.5}};
const tracker=createMotionTracker();
tracker.update({...base,point:true,angle:3.1},0);
assert.ok(Math.abs(tracker.update({...base,point:true,angle:-3.1},100).delta)<.1);
tracker.reset();tracker.update({...base,point:true,angle:0},0);
assert.ok(tracker.update({...base,point:true,angle:.2},100).delta>0);
tracker.reset();tracker.update({...base,open:true},0);tracker.update({...base,open:true},150);
tracker.update({...base,open:true,normal:0},220);tracker.update({...base,open:true,normal:-.8},280);
assert.equal(tracker.update({...base,open:true,normal:-.8},420).flip,true);
assert.equal(tracker.update({...base,open:true,normal:-.8},550).flip,false);
tracker.update({...base,open:true,normal:0},600);tracker.update({...base,open:true},650);
assert.equal(tracker.update({...base,open:true},800).flip,false);
tracker.reset();let fired=false;for(let i=0;i<8;i++)fired ||= tracker.update({...base,compact:true,rub:i%2?.3:.15},1000+i*60).sprinkle;
assert.equal(fired,true);
tracker.reset();for(let i=0;i<8;i++)assert.equal(tracker.update({...base,compact:true},2000+i*60).sprinkle,false);
const h=Array.from({length:21},()=>({x:.5,y:.6,z:0}));h[0]={x:.5,y:.85};h[4]={x:.3,y:.7};
for(const [n,i]of [5,9,13,17].entries()){const x=.38+n*.08;h[i]={x,y:.65};h[i+1]={x,y:.5};h[i+2]={x,y:i===5?.4:.58};h[i+3]={x,y:i===5?.3:.68}}
assert.equal(handFeatures(h).point,true);
const down=h.map(p=>({x:1-p.x,y:1-p.y,z:p.z}));assert.equal(handFeatures(down).point,true);
assert.ok(Math.abs(Math.abs(handFeatures(h).angle-handFeatures(down).angle)-Math.PI)<1e-10);
assert.ok(blessings.length>=20);assert.equal(new Set(blessings).size,blessings.length);
const pick=createBlessingPicker();const cycle=Array.from({length:blessings.length},pick);assert.equal(new Set(cycle).size,blessings.length);assert.notEqual(pick(),cycle.at(-1));
console.log('Passed: pointing up/down, angle wrap, flip transition/cooldown, rub vs static pinch, 24 unique shuffled blessings.');
const fireworks=createFireworkGesture();
assert.equal(fireworks.update(['palm','palm'],0),false);
fireworks.update(['fist','fist'],100);fireworks.update(['fist','fist'],300);
fireworks.update(['palm','palm'],400);assert.equal(fireworks.update(['palm','palm'],550),true);
assert.equal(fireworks.update(['palm','palm'],700),false);
fireworks.update(['fist','fist'],800);fireworks.update(['fist','fist'],1000);fireworks.update(['palm','palm'],1100);
assert.equal(fireworks.update(['palm','palm'],1300),false);
fireworks.reset();fireworks.update(['fist','fist'],4000);fireworks.update(['fist','fist'],4200);fireworks.update(['palm'],4300);
assert.equal(fireworks.update(['palm','palm'],4500),false);
console.log('Passed: double-fist to double-palm trigger, no static-palm trigger, cooldown and missing-hand reset.');
for(const direction of [-1,1]){const spin=createSpinController();spin.push(direction*.08,0);let sum=0,maxStep=0;for(let i=0;i<240;i++){const step=spin.step(1/60);sum+=step;maxStep=Math.max(maxStep,Math.abs(step))}assert.ok(Math.abs(sum-direction*Math.PI*2)<.01);assert.ok(maxStep<.12);assert.equal(spin.active,false)}
const still=createSpinController();still.push(.005,0);assert.equal(still.active,false);
console.log('Passed: smooth full revolutions in both directions, bounded frame speed, jitter rejection.');
const fast=createMotionTracker();fast.update({...base,open:true},0);fast.update({...base,open:true},70);fast.update({...base,open:true,normal:-.8},120);assert.equal(fast.update({...base,open:true,normal:-.8},190).flip,true);
const rub=createMotionTracker();rub.update({...base,compact:true,rub:.15},0);rub.update({...base,compact:true,rub:.2},60);assert.equal(rub.update({...base,compact:true,rub:.15},120).sprinkle,false);
// Opening/closing transitions, static clusters, and landmark jitter must not snow.
for(const kind of ['transition','jitter','palm','point']){
 const t=createMotionTracker();
 for(let i=0;i<60;i++){
  const compact=kind==='transition'?i%10<3:true;
  const f={...base,compact,open:kind==='palm',point:kind==='point',rub:kind==='jitter'?.2+(i%2)*.04:.15+(i%2)*.15};
  assert.equal(t.update(f,i*40).sprinkle,false,kind);
 }
}
const deliberate=createMotionTracker();
for(const now of [0,100,200])assert.equal(deliberate.update({...base,compact:true,rub:.15},now).sprinkle,false);
assert.equal(deliberate.update({...base,compact:true,rub:.3},270).sprinkle,false);
assert.equal(deliberate.update({...base,compact:true,rub:.15},340).sprinkle,true);
assert.equal(deliberate.update({...base,compact:true,rub:.3},410).sprinkle,false);
// Full fist is geometrically ineligible, including when the thumb is near index.
const fist=structuredClone(h);for(const i of [5,9,13,17]){fist[i+2].y=.58;fist[i+3].y=.68}fist[4]={...fist[8],x:fist[8].x-.01};
assert.equal(handFeatures(fist).compact,false);
console.log('Passed: fast palm flip; fist/open transitions and jitter rejected; deliberate sustained rubbing triggers.');
// Reference pose: wrist to the side, knuckles high, elongated fingertips hang down.
const dangling=Array.from({length:21},()=>({x:.5,y:.5,z:0}));
dangling[0]={x:.25,y:.53};dangling[1]={x:.35,y:.54};dangling[2]={x:.45,y:.58};dangling[3]={x:.51,y:.61};dangling[4]={x:.55,y:.63};
for(const [i,x,y]of [[5,.53,.30],[9,.60,.29],[13,.67,.30],[17,.72,.32]]){
 dangling[i]={x,y};dangling[i+1]={x:x+.01,y:y+.14};dangling[i+2]={x:x+.02,y:y+.27};dangling[i+3]={x:x+.02,y:y+.35};
}
for(const pose of [dangling,dangling.map(p=>({...p,x:1-p.x})),dangling.map(p=>({...p,x:.5-(p.y-.5)*480/640,y:.5+(p.x-.5)*640/480}))]){
 assert.equal(handFeatures(pose).compact,true,'downward gathering recognized in multiple orientations');
 assert.equal(handFeatures(pose).point,false);
}
const slide=createMotionTracker();
for(const t of [0,100,180])slide.update({...base,compact:true,rubSlide:.1},t);
assert.equal(slide.update({...base,compact:true,rubSlide:.17},250).sprinkle,false);
assert.equal(slide.update({...base,compact:true,rubSlide:.1},330).sprinkle,true,'sliding thumb detected even when thumb/index distance stays constant');
const realRub=createMotionTracker();let didSnow=false;
for(let i=0;i<25;i++){const pose=structuredClone(dangling);pose[4].y+=Math.sin(i*Math.PI/4)*.055;didSnow=realRub.update(handFeatures(pose),i*50).sprinkle||didSnow}
assert.equal(didSnow,true,'reference geometry with small rubbing motion triggers snow');
console.log('Passed: downward reference pose, mirroring/rotation, thumb sliding and small synthetic reference-pose rubbing.');

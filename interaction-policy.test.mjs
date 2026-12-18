import assert from 'node:assert/strict';
import {spreadForPose,repairRenderState} from './interaction-policy.mjs';
let spread=0;
for(const pose of ['sprinkle','open','ambiguous','open']){spread=spreadForPose({pose,count:1,previous:spread});assert.equal(spread,0)}
for(const pose of ['fist','open','palm','palm'])assert.equal(spreadForPose({pose,count:2,previous:.85}),0);
assert.equal(spreadForPose({pose:'palm',count:1}),.85);
assert.equal(spreadForPose({pose:'palm',count:1,heart:true}),0);
const broken={angle:NaN,handAngle:Infinity,tilt:NaN,spread:-1,targetSpread:NaN,zoom:0,light:NaN,targetLight:Infinity};repairRenderState(broken);
assert.ok(Object.values(broken).every(Number.isFinite));assert.equal(broken.targetSpread,0);assert.equal(broken.zoom,.65);
console.log('Passed: snow release preserves tree; double-palm never scatters; single-palm preserved; nonfinite rendering state repaired.');

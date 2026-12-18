export function spreadForPose({pose,count,previous=0,heart=false}){
 if(heart||count===2)return 0;
 if(pose==='palm'&&count===1)return .85;
 if(['fist','point','sprinkle'].includes(pose))return 0;
 // Transitional/unknown finger poses must not silently disperse the tree.
 return Number.isFinite(previous)?previous:0;
}
// Keep a fifth of the lights close to the branches while the outer lights spread.
export function scatterOffset(spread,index){
 return Math.max(0,Math.min(.9,Number.isFinite(spread)?spread:0))*(index%5===0?.06:.42);
}
export function repairRenderState(state){
 for(const key of ['angle','tilt','handAngle','handTilt','spread','targetSpread'])if(!Number.isFinite(state[key]))state[key]=0;
 for(const key of ['zoom','light','targetLight'])if(!Number.isFinite(state[key]))state[key]=1;
 state.zoom=Math.max(.65,Math.min(1.3,state.zoom));
 state.spread=Math.max(0,Math.min(.9,state.spread));
 state.targetSpread=Math.max(0,Math.min(.9,state.targetSpread));
}

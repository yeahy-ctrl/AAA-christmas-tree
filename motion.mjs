const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createSpinController(){
 let remaining=0,velocity=0,lastTrigger=-Infinity;
 return {reset(){remaining=velocity=0;lastTrigger=-Infinity},push(delta,now){
  if(Math.abs(delta)<.025||now-lastTrigger<1000)return;
  const direction=Math.sign(delta);remaining=direction*Math.max(Math.abs(remaining),Math.PI*2);lastTrigger=now;
 },step(dt){
  const desired=Math.sign(remaining)*Math.min(6.8,Math.sqrt(18*Math.abs(remaining)));
  velocity+=(desired-velocity)*(1-Math.exp(-dt*10));
  let travel=velocity*dt;
  if(Math.abs(remaining)<.002){remaining=velocity=0;return 0}
  if(Math.sign(travel)!==Math.sign(remaining))travel=0;
  if(Math.abs(travel)>Math.abs(remaining)){travel=remaining;velocity=0}
  remaining-=travel;return travel;
 },get active(){return Math.abs(remaining)>.002}};
}
export function createFireworkGesture(){
 let fistSince=null,openSince=null,armedUntil=0,lastFire=-Infinity,lastFrame=null;
 const reset=()=>{fistSince=openSince=null;armedUntil=0;lastFrame=null};
 return {reset,update(poses,now){
  if(lastFrame!==null&&now-lastFrame>500)reset();lastFrame=now;
  if(poses.length!==2){reset();return false}
  if(poses.every(p=>p==='fist')){openSince=null;if(fistSince===null)fistSince=now;if(now-fistSince>=180)armedUntil=now+2200;return false}
  fistSince=null;
  if(poses.every(p=>p==='palm')&&now<armedUntil){if(openSince===null)openSince=now;if(now-openSince>=120&&now-lastFire>2500){lastFire=now;armedUntil=0;openSince=null;return true}}
  else openSince=null;
  return false;
 }};
}
export function handFeatures(lm,width=640,height=480){
 const p=lm.map(v=>[v.x*width,v.y*height,(v.z||0)*width]),d=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const scale=Math.max(d(p[0],p[9]),d(p[5],p[17])*.9,1),extended=[],folded=[];
 for(const i of [5,9,13,17]){const chain=d(p[i],p[i+1])+d(p[i+1],p[i+2])+d(p[i+2],p[i+3]);const ratio=d(p[i],p[i+3])/Math.max(chain,1);extended.push(ratio>.8&&d(p[i+3],p[0])>d(p[i+1],p[0])+scale*.12);folded.push(ratio<.8&&d(p[i+3],p[0])<d(p[i+1],p[0])+scale*.18)}
 const center=[0,0,0];for(const i of [4,8,12,16,20])for(let j=0;j<3;j++)center[j]+=p[i][j]/5;
 const cluster=Math.max(...[4,8,12,16,20].map(i=>d(p[i],center)))/scale;
 // A downward sprinkling hand bends at the knuckles while its distal fingers
 // remain elongated. Measure tips relative to knuckles, not screen-up or wrist.
 const distal=[5,9,13,17].map(i=>({reach:d(p[i],p[i+3])/scale,
  straight:d(p[i+1],p[i+3])/Math.max(d(p[i+1],p[i+2])+d(p[i+2],p[i+3]),1)}));
 const thumbNear=Math.min(d(p[4],p[8]),d(p[4],p[12]))/scale;
 const compact=cluster<.78&&thumbNear<.58&&d(p[8],p[12])/scale<.75
  &&distal.filter(f=>f.reach>.42&&f.straight>.8).length>=2;
 const fingerCenter=p[8].map((v,i)=>(v+p[12][i])/2),axis=p[9].map((v,i)=>(v-p[0][i])/scale);
 const rubSlide=p[4].reduce((sum,v,i)=>sum+(v-fingerCenter[i])*axis[i],0)/scale;
 const u=p[5].map((v,i)=>v-p[0][i]),v=p[17].map((v,i)=>v-p[0][i]);
 const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 return {point:!compact&&extended[0]&&folded.slice(1).every(Boolean)&&d(p[4],p[8])/scale>.35,angle:Math.atan2(-(p[8][0]-p[5][0]),-(p[8][1]-p[5][1])),compact,cluster,rub:(d(p[4],p[8])+d(p[4],p[12]))/(2*scale),rubSlide,normal:normal[2]/Math.max(Math.hypot(...normal),1),open:!compact&&extended.filter(Boolean).length>=3,x:1-lm[8].x,y:lm[8].y,wrist:lm[0]};
}
export function createMotionTracker(){
 let prev=null,compactSince=null,rubChannels=[],rubSince=0,face=0,candidate=0,since=0,edgeAt=-Infinity,lastFlip=-Infinity,lastSprinkle=-Infinity;
 function resetRub(){compactSince=null;rubChannels=[]}
 function reset(){prev=null;resetRub();face=candidate=0;since=0;edgeAt=-Infinity}
 return {reset,update(f,now){
  const out={delta:0,sprinkle:false,flip:false,rubReady:false};
  if(!f){reset();return out}
  if(prev&&(now-prev.now>350||Math.hypot(f.wrist.x-prev.f.wrist.x,f.wrist.y-prev.f.wrist.y)>.28))reset();
  if(f.point&&prev?.f.point){let delta=f.angle-prev.f.angle;delta=Math.atan2(Math.sin(delta),Math.cos(delta));out.delta=clamp(delta,-.5,.5)}
  if(f.compact&&!f.open&&!f.point&&Number.isFinite(f.rub)){
   if(compactSince===null)compactSince=now;
   if(now-compactSince>=180){
    out.rubReady=true;
    const values=[f.rub,Number.isFinite(f.rubSlide)?f.rubSlide:f.rub];
    if(!rubChannels.length||now-rubSince>1000){rubChannels=values.map(anchor=>({anchor,direction:0,turns:0}));rubSince=now}
    for(let i=0;i<values.length;i++){
     const c=rubChannels[i],delta=values[i]-c.anchor,direction=Math.sign(delta);
     if(Math.abs(delta)>=.055){if(c.direction&&direction!==c.direction)c.turns++;c.direction=direction;c.anchor=values[i]}
     else if(direction===c.direction)c.anchor=values[i];
    }
    if(rubChannels.some(c=>c.turns>=1)&&now-rubSince>=140&&now-lastSprinkle>900){out.sprinkle=true;lastSprinkle=now;rubChannels=[]}
   }
  }else resetRub();
  // Only an open palm can arm a flip. A single extended index never does.
  if(f.open&&!f.point&&!f.compact){const sign=Math.abs(f.normal)>.2?Math.sign(f.normal):0;
   if(sign&&prev?.f.open&&Math.sign(prev.f.normal)!==sign&&now-prev.now<250)edgeAt=now;
   if(!sign)edgeAt=now;
   if(sign!==candidate){candidate=sign;since=now}
   if(sign&&now-since>=60){if(face&&sign!==face&&now-edgeAt<1200&&now-lastFlip>2000){out.flip=true;lastFlip=now}face=sign}
  }else if(!f.open){face=candidate=0;edgeAt=-Infinity}
  prev={f,now};return out;
 }};
}

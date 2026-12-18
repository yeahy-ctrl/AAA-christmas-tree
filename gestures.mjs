const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Geometric heuristic, not a trained heart-gesture classifier. Unclear poses
// intentionally remain ambiguous instead of triggering the opposite gesture.
export function classifyFingers(lm,width=640,height=480){
  if(!lm||lm.length<21)return {kind:'unknown'};
  const p=lm.map(v=>({x:v.x*width,y:v.y*height,z:(v.z||0)*width}));
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  const scale=d(p[0],p[9]);if(scale<12)return {kind:'unknown'};
  const angle=(a,b,c)=>{const u=[a.x-b.x,a.y-b.y,a.z-b.z],v=[c.x-b.x,c.y-b.y,c.z-b.z];const den=Math.hypot(...u)*Math.hypot(...v);return den<1?180:Math.acos(clamp(u.reduce((s,x,i)=>s+x*v[i],0)/den,-1,1))*180/Math.PI};
  const cross=(a,b)=>a.x*b.y-a.y*b.x,sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
  const b=p[4],c=p[6],e=p[8];
  let crossed=false;
  for(const [thumb,index]of [[2,6],[3,7],[3,6]]){
   const a=p[thumb],c=p[index],r=sub(b,a),s=sub(e,c),den=cross(r,s);
   if(Math.abs(den)>1){const t=cross(sub(c,a),s)/den,u=cross(sub(c,a),r)/den;
    // Interior crossing distinguishes crossed fingers from touching endpoints.
    crossed ||= t>.06&&t<.97&&u>.06&&u<.94&&Math.abs((a.z+t*(b.z-a.z))-(c.z+u*(e.z-c.z)))/scale<.65;
   }
  }
  const gap=d(p[4],p[8])/scale;
  const curled=[9,13,17].filter(i=>d(p[i+3],p[0])<d(p[i+1],p[0])*1.08).length;
  const bent=angle(p[5],p[6],p[8])<155;
  let kind='open';
  const index=sub(e,c),len2=index.x*index.x+index.y*index.y;
  const along=len2?((b.x-c.x)*index.x+(b.y-c.y)*index.y)/len2:0;
  const near=len2?Math.hypot(b.x-c.x-along*index.x,b.y-c.y-along*index.y)/scale:1;
  const overlap=along>.1&&along<.82&&near<.22&&gap>.24&&Math.abs(b.z-(c.z+along*(e.z-c.z)))/scale<.6;
  if((crossed||overlap)&&curled>=2&&gap<1.05)kind='heart';
  else if(crossed)kind='ambiguous';
  else if(gap<.23)kind='pinch';
  else if(gap<.34)kind='ambiguous';
  return {kind,gap,crossed,curled,bent};
}

export function classifyPalm(lm,width=640,height=480){
  if(!lm||lm.length<21)return 'unknown';
  const p=lm.map(v=>[v.x*width,v.y*height,(v.z||0)*width]);
  const d=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const scale=d(p[0],p[9]);if(scale<12)return 'unknown';
  let extended=0,folded=0;
  for(const i of [5,9,13,17]){
    const chain=d(p[i],p[i+1])+d(p[i+1],p[i+2])+d(p[i+2],p[i+3]);
    if(chain<scale*.15)continue;
    const straight=d(p[i],p[i+3])/chain;
    if(straight>.85&&d(p[i+3],p[0])>d(p[i+1],p[0])+scale*.18)extended++;
    if(straight<.72&&d(p[i+3],p[0])<d(p[i+1],p[0])+scale*.12)folded++;
  }
  if(folded===4)return 'fist';
  if(extended===4&&d(p[4],p[8])/scale>.4)return 'palm';
  return 'neutral';
}

// Compare the two hands in image coordinates: landmark z origins are per-hand
// and therefore must not be used as a shared cross-hand depth coordinate.
export function isTwoHandHeart(hands,width=640,height=480){
  if(hands.length!==2||hands.some(h=>h.length<21))return false;
  const [a,b]=hands.map(h=>h.map(p=>({x:p.x*width,y:p.y*height})));
  const d=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  const size=p=>Math.max(d(p[0],p[9]),d(p[5],p[17])*.9);
  const scale=(size(a)+size(b))/2;if(scale<12)return false;
  const indexGap=d(a[8],b[8])/scale,thumbGap=d(a[4],b[4])/scale;
  if(indexGap>1.35||thumbGap>1.35||(indexGap+thumbGap)/2>1.05)return false;
  const top=mid(a[8],b[8]),bottom=mid(a[4],b[4]),heightPx=d(top,bottom);
  if(heightPx/scale<.38||heightPx/scale>3.4)return false;
  const ux=(top.x-bottom.x)/heightPx,uy=(top.y-bottom.y)/heightPx;
  const side=p=>((p.x-bottom.x)*-uy+(p.y-bottom.y)*ux)/scale;
  const along=p=>((p.x-bottom.x)*ux+(p.y-bottom.y)*uy)/heightPx;
  const left=side(a[6]),right=side(b[6]);
  const eachHandOpen=d(a[4],a[8])/scale>.35&&d(b[4],b[8])/scale>.35;
  return eachHandOpen&&left*right<0&&Math.abs(left)>.12&&Math.abs(right)>.12&&Math.abs(left-right)>.55
    &&along(a[6])>-.15&&along(a[6])<2.3&&along(b[6])>-.15&&along(b[6])<2.3;
}

export function heartbeatScale(time){
  const phase=((time%1.05)+1.05)%1.05;
  return 1+.095*Math.exp(-Math.pow((phase-.14)/.065,2))+.055*Math.exp(-Math.pow((phase-.33)/.09,2));
}

export function createPoseFilter(){
  let stable='open',candidate='open',since=0,lastTime=0;
  return {reset(){stable=candidate='open';since=lastTime=0},update(kind,now){
    if(now-lastTime>500){stable=candidate='open';since=now}lastTime=now;
    if(kind!==candidate){candidate=kind;since=now}
    const dwell=kind==='double-heart'?70:kind==='heart'?180:kind==='pinch'?100:stable==='double-heart'?320:140;
    if(now-since>=dwell)stable=candidate;
    return stable;
  }};
}

// Symmetric mapping: detection order and left/right handedness do not affect control.
export function interpretHands(hands,width=640,height=480){
  if(!hands.length)return null;
  const selected=hands.slice(0,2);
  const distance=(a,b)=>Math.hypot((a.x-b.x)*width,(a.y-b.y)*height);
  const center=selected.reduce((p,lm)=>({x:p.x+lm[9].x/selected.length,y:p.y+lm[9].y/selected.length}),{x:0,y:0});
  let openness;
  if(selected.length===2){
    const palmSize=selected.reduce((sum,lm)=>sum+distance(lm[0],lm[9]),0)/2;
    // Scale by palm size so approaching the camera does not itself disperse the tree.
    openness=clamp((distance(selected[0][9],selected[1][9])/Math.max(palmSize,1)-1)/3.5,0,1);
  }else{
    const lm=selected[0];
    openness=clamp((distance(lm[4],lm[8])/Math.max(distance(lm[0],lm[9]),1)-.18)/1.1,0,1);
  }
  return {count:selected.length,angle:(.5-center.x)*5.5,tilt:clamp((center.y-.5)*.55,-.25,.25),spread:openness*.85,light:clamp(1.6-center.y,.65,1.5)};
}

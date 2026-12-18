const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function heartChoreography(seconds){
 const pauseDuration=1.5,duration=2.4+pauseDuration,t=Math.max(0,seconds),cycle=Math.floor(t/duration),phase=t%duration;
 const u=clamp(phase/1.6,0,1),ease=u*u*u*(u*(u*6-15)+10);
 const beat=phase<1.6||phase>=2.4?0:.08*Math.exp(-(((phase-1.77)/.085)**2))+.065*Math.exp(-(((phase-2.08)/.085)**2));
 // One gentle inhale/exhale, with zero velocity at both ends of the hold.
 const breath=phase>=2.4?.018*Math.sin(Math.PI*(phase-2.4)/pauseDuration)**2:0;
 return {angle:(cycle+ease)*Math.PI,scale:1+beat+breath,phase:phase<1.6?'turn':phase<2.4?'beat':'pause'};
}

export function createFireworkShow(width,height,reduced=false,random=Math.random){
 const sites=[[.16,.28,0],[.82,.25,.75],[.48,.16,1.8],[.08,.52,3.1],[.93,.48,3.8],[.30,.35,5.1],[.73,.30,5.9],[.50,.12,7.1]];
 const extent=Math.min(width,height);
 return sites.map(([x,y,delay],j)=>({x:x*width,y:y*height,start:delay,life:4.6,
  color:j%3===0?'#e5af72':j%3===1?'#dbe5dc':'#f4d6a1',
  sparks:Array.from({length:reduced?44:148},(_,i)=>{
   const a=i/148*Math.PI*2+(random()-.5)*.025;
   const angle=reduced?i/44*Math.PI*2:a;
   const ring=i%5===0?.62:Math.sqrt(.7+random()*.3),speed=extent*(.29+random()*.12)*ring;
   return {vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed*.86,drag:.54+random()*.16,gravity:height*(.026+random()*.012),twinkle:random()*6.28,width:.85+random()*.65};
  })}));
}
export function sparkPosition(shell,spark,seconds){
 const t=Math.max(0,seconds),travel=-Math.expm1(-spark.drag*t)/spark.drag;
 return {x:shell.x+spark.vx*travel,y:shell.y+spark.vy*travel+.5*spark.gravity*t*t};
}

// Reduce only the brightness of fireworks behind the subject. No filled mask,
// polygonal clipping, or erased pixels: tails remain continuous across the sky.
export function fireworkVisibility(point,{cx,cy,scale}){
 const s=Math.max(1,scale),x=(point.x-cx)/(s*.34),y=(point.y-cy)/(s*.58);
 return 1-.8*Math.exp(-1.8*(x*x+y*y));
}
export function drawFireworkShow(ctx,shells,elapsed,layout){
 ctx.save();
 try{
  ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  for(const shell of shells){
   const age=elapsed-shell.start;
   if(age<0||age>shell.life+1)continue;
   if(age<.85){
    const u=age/.85,y=layout.h+(shell.y-layout.h)*(1-(1-u)**2);
    ctx.strokeStyle=shell.color;ctx.globalAlpha=.65*fireworkVisibility({x:shell.x,y},layout);ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(shell.x,y+Math.min(50,(layout.h-y)*.25));ctx.lineTo(shell.x,y);ctx.stroke();continue;
   }
   const t=age-.85,fade=clamp((shell.life-t)/1.8,0,1),tail=Math.min(t,1.25);
   for(const spark of shell.sparks){
    ctx.strokeStyle=shell.color;ctx.lineWidth=spark.width;
    // Three tapered tail sections give each streak a bright tip and a fading wake.
    for(let band=0;band<3;band++){
     const midpoint=sparkPosition(shell,spark,t-tail+tail*(band+.5)/3);
     ctx.globalAlpha=fade*(.18+band*.19)*(1+.12*Math.sin(t*9+spark.twinkle))*fireworkVisibility(midpoint,layout);ctx.beginPath();
     for(let k=0;k<=3;k++){
      const q=sparkPosition(shell,spark,t-tail+tail*(band+k/3)/3);
      if(k===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);
     }ctx.stroke();
    }
    const tip=sparkPosition(shell,spark,t);ctx.globalAlpha=fade*.72*fireworkVisibility(tip,layout);ctx.fillStyle='#fff0d8';
    ctx.beginPath();ctx.arc(tip.x,tip.y,spark.width*.8,0,Math.PI*2);ctx.fill();
   }
   if(t<.16){ctx.globalAlpha=(1-t/.16)*.8*fireworkVisibility(shell,layout);ctx.fillStyle='#fff3da';ctx.beginPath();ctx.arc(shell.x,shell.y,5*(1-t/.16),0,Math.PI*2);ctx.fill()}
  }
 }finally{ctx.restore()}
}

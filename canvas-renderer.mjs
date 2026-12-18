// Replacing a lost surface also handles browsers that never send contextrestored.
// The readback hint asks Chromium for a CPU-oriented surface, reducing GPU pressure
// while camera inference is active. Do not rely on the hint alone for recovery.
export function createRecoverableCanvas(initial,{onLost=()=>{},opaque=false}={}){
 let canvas=initial,context,invalid=false;
 const options={alpha:!opaque,willReadFrequently:true};
 function markLost(event){event?.preventDefault();if(!invalid){invalid=true;onLost()}}
 function attach(){
  context=canvas.getContext('2d',options);
  if(!context)throw Error('2D canvas unavailable');
  canvas.addEventListener('contextlost',markLost);
 }
 attach();
 return {
  get canvas(){return canvas},get context(){return context},
  invalidate(){invalid=true},
  recover(){
   if(context.isContextLost?.())markLost();
   if(!invalid)return false;
   const next=canvas.cloneNode(false),nextContext=next.getContext('2d',options);
   if(!nextContext||nextContext.isContextLost?.())return false;
   canvas.replaceWith(next);canvas=next;context=nextContext;invalid=false;
   canvas.addEventListener('contextlost',markLost);
   return true;
  },
  resize(width,height){
   if(canvas.width!==width)canvas.width=width;
   if(canvas.height!==height)canvas.height=height;
  }
 };
}

// Group glow discs by color and opacity instead of performing 21,000 separate
// fill operations per tree frame. Positions and all 7,000 particles are retained.
export function createGlowBatch(){
 const buckets=new Map(),levels=12;
 return {
  clear(){for(const b of buckets.values())b.points.length=0},
  add(color,x,y,size,opacity){
   if(![x,y,size,opacity].every(Number.isFinite)||size<=0||opacity<=.001)return;
   const level=Math.max(1,Math.min(levels,Math.round(opacity*levels))),key=color+':'+level;
   let bucket=buckets.get(key);if(!bucket){bucket={color,opacity:level/levels,points:[]};buckets.set(key,bucket)}
   bucket.points.push(x,y,size);
  },
  draw(ctx){
   const oldAlpha=ctx.globalAlpha;
   try{for(const [radius,alpha]of [[.5,.045],[.28,.13],[.13,.7]]){
    for(const b of buckets.values()){
     if(!b.points.length)continue;
     ctx.fillStyle=b.color;ctx.globalAlpha=b.opacity*alpha;ctx.beginPath();
     for(let i=0;i<b.points.length;i+=3){const x=b.points[i],y=b.points[i+1],r=b.points[i+2]*radius;ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2)}
     ctx.fill();
    }
   }}finally{ctx.globalAlpha=oldAlpha}
  }
 };
}

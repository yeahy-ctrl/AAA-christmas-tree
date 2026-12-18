import {interpretHands,classifyPalm,createPoseFilter,isTwoHandHeart} from './gestures.mjs?v=20261217f';
import {heartChoreography,createFireworkShow,drawFireworkShow} from './effects.mjs?v=20261218f';
import {handFeatures,createMotionTracker,createFireworkGesture,createSpinController} from './motion.mjs?v=20261217g';
import {createBlessingPicker} from './blessings.mjs';
import {spreadForPose,repairRenderState,scatterOffset} from './interaction-policy.mjs?v=20261217d';
import {createRecoverableCanvas,createGlowBatch} from './canvas-renderer.mjs?v=20261217h';
const $=id=>document.getElementById(id);
const BUILD='20261218f';
const health={frames:0,inferences:0,snowTriggers:0,drawErrors:0,contextLosses:0,recoveries:0,pose:'等待手势',inferenceMs:0};
const style=document.createElement('link');style.rel='stylesheet';style.href='upgrade.css';document.head.append(style);
document.querySelector('.intro .eyebrow').textContent='A WINTER WISH · 手中的星光';
document.querySelector('.wish').innerHTML='伸出手，让星光随你流转。<br>愿每一份心愿，都有光回应。';
document.querySelector('.controls').insertAdjacentHTML('afterbegin','<button id="camera" class="primary">开启手势交互</button>');$('burst').classList.remove('primary');
document.body.insertAdjacentHTML('beforeend',`<aside class="hand-panel"><div class="panel-title">GESTURE STUDIO <span id="badge">鼠标模式</span></div><div class="feed" hidden><video id="video" autoplay muted playsinline></video><canvas id="skeleton" width="320" height="240"></canvas></div><p id="status" role="status" aria-live="polite">让光，跟随你的指尖。</p><div class="guide"><span>握拳 / 张开手掌</span><b>聚拢 / 散开</b><span>双拳同时张开</span><b>树后烟花</b><span>双手围成爱心</span><b>心跳特效</b></div><div class="meter"><i id="energy"></i></div><small>点击开启后允许摄像头。画面仅在本机处理，不录制、不上传。</small></aside>`);
const mainLayer=createRecoverableCanvas($('scene'),{opaque:true,onLost:()=>health.contextLosses++});
let canvas=mainLayer.canvas,ctx=mainLayer.context;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let snowCanvas=document.createElement('canvas');snowCanvas.id='snow-overlay';snowCanvas.style.pointerEvents='none';snowCanvas.setAttribute('aria-hidden','true');canvas.after(snowCanvas);
const snowLayer=createRecoverableCanvas(snowCanvas,{onLost:()=>health.contextLosses++});let snowCtx=snowLayer.context;
const glowBatch=createGlowBatch();
document.querySelector('.guide').insertAdjacentHTML('beforeend','<span>仅伸食指转动</span><b>树身绕轴旋转</b><span>五指聚拢搓动</span><b>缓慢飘雪</b><span>张掌翻到另一面</span><b>切换配色</b>');
document.querySelector('#letter p').style.whiteSpace='pre-line';
document.querySelector('.hand-panel').insertAdjacentHTML('beforeend','<details class="effect-preview"><summary>特效预览</summary><button id="preview-snow">预览飘雪</button><button id="preview-fireworks">预览烟花</button><button id="preview-heart">预览爱心循环</button></details>');
document.querySelector('.hand-panel').insertAdjacentHTML('beforeend',`<small id="build-label">版本 ${BUILD}</small><button id="update-app" hidden>新版已就绪，点击更新</button><details class="effect-preview"><summary>运行检查</summary><p id="health" aria-live="off">等待检查</p></details>`);
$('update-app').onclick=()=>location.reload();
async function checkBuild(){try{const response=await fetch('./version.json',{cache:'no-store'});if(response.ok){const latest=await response.json();$('update-app').hidden=latest.version===BUILD}}catch{/* Offline model and rendering remain usable. */}}
setInterval(checkBuild,15000);checkBuild();
setInterval(()=>{$('health').textContent=`绘制 ${health.frames} 帧 · 识别 ${health.inferences} 次\n当前手势：${health.pose}\n手势飘雪触发 ${health.snowTriggers} 次\n绘制异常 ${health.drawErrors} 次 · 画布中断 ${health.contextLosses} 次 · 自动恢复 ${health.recoveries} 次\n最近识别耗时 ${Math.round(health.inferenceMs)}ms`},1000);
const state={angle:.2,tilt:0,zoom:1,spread:0,targetSpread:0,light:1,targetLight:1,theme:0,hand:false,handAngle:0,handTilt:0};
const poseFilter=createPoseFilter();let heartGlow=0,heartTarget=0,restoreTree=false,beating=0,beatTarget=0,heartStartedAt=null,heartPreviewUntil=0;
const motionTracker=createMotionTracker(),fireworkGesture=createFireworkGesture(),pickBlessing=createBlessingPicker();
const spinController=createSpinController();
let wasPointing=false,sparkles=[],snowUntil=0,snowBudget=0,fireworks=[],fireworkStartedAt=0,fireworkLockUntil=0;
function sprinkle(){snowUntil=performance.now()+9000;state.targetSpread=0}
function launchFireworks(){
 fireworkStartedAt=performance.now();fireworkLockUntil=fireworkStartedAt+13000;
 heartTarget=beatTarget=heartGlow=heartPreviewUntil=0;heartStartedAt=null;poseFilter.reset();state.targetSpread=0;
 fireworks=createFireworkShow(w,h,reduced);
}
function showBlessing(){if($('letter').open)return;document.querySelector('#letter p').textContent=pickBlessing();$('letter').showModal()}
$('preview-snow').onclick=sprinkle;$('preview-fireworks').onclick=()=>{state.targetSpread=0;launchFireworks()};
$('preview-heart').onclick=()=>{fireworks=[];fireworkLockUntil=0;heartPreviewUntil=performance.now()+14000;heartStartedAt=null;heartTarget=1;state.targetSpread=0};
let w,h,dpr,last=0,time=0,drag=false,moved=false,px=0,py=0,startX=0,startY=0;
const colors=[['#4b9f88','#b7e6b6','#e8bd70','#fff0bd'],['#6e98c8','#a0d5e9','#c6b3f0','#f5f5ff'],['#a55b76','#e9b1b0','#e0ae69','#fff1d9']];
const particles=[],snow=[];const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function drawGlow(context,color,x,y,size){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(size)||size<=0)return;
 const opacity=context.globalAlpha;context.fillStyle=color;
 for(const [radius,alpha]of [[.5,.045],[.28,.13],[.13,.7]]){context.globalAlpha=opacity*alpha;context.beginPath();context.arc(x,y,size*radius,0,Math.PI*2);context.fill()}
 context.globalAlpha=opacity;
}
function add(x,y,z,size,c){const a=rand(0,Math.PI*2),r=rand(.35,.95);particles.push({x,y,z,size,c,phase:rand(0,6.28),ex:Math.cos(a)*r,ey:rand(-.65,.65),ez:Math.sin(a)*r})}
for(let i=0;i<5600;i++){const t=rand(0,1),a=rand(0,Math.PI*2),branch=.8+.2*Math.pow(Math.sin(t*10*Math.PI),2),r=(1-t)*.37*branch*Math.sqrt(rand(.3,1));add(Math.cos(a)*r,.5-t,Math.sin(a)*r,rand(.6,1.5),Math.random()<.16?2:Math.random()<.25?1:0)}
for(let i=0;i<1300;i++){const t=i/1300,a=t*Math.PI*2*6.3,r=(1-t)*.375;add(Math.cos(a)*r,.5-t,Math.sin(a)*r,rand(1,2.1),2)}
for(let i=0;i<100;i++){const t=rand(.06,.92),a=rand(0,6.28),r=(1-t)*.36;add(Math.cos(a)*r,.5-t,Math.sin(a)*r,rand(2.1,3.4),3)}
// Permanent destinations: the same particles travel between tree and heart.
for(const [slot,p]of particles.entries()){p.slot=slot;const t=rand(0,Math.PI*2),r=p.c>=2?rand(.93,1):Math.sqrt(Math.random()),x=16*Math.pow(Math.sin(t),3),y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);p.hx=x/36*r;p.hy=-(y+2)/36*r;p.hz=rand(-.085,.085)*Math.sqrt(1-r*r)}
for(let i=0;i<140;i++)snow.push({x:Math.random(),y:Math.random(),size:rand(.4,1.4),speed:rand(.008,.025)});
function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2400000/Math.max(1,w*h)));for(const layer of [mainLayer,snowLayer]){layer.resize(Math.max(1,Math.round(w*dpr)),Math.max(1,Math.round(h*dpr)));layer.context.setTransform(dpr,0,0,dpr,0,0)}}addEventListener('resize',resize);resize();
let renderFailureAt=-Infinity;
function recoverLayers(){
 let changed=false;
 if(mainLayer.recover()){canvas=mainLayer.canvas;ctx=mainLayer.context;bindSceneInput();health.recoveries++;changed=true}
 if(snowLayer.recover()){snowCanvas=snowLayer.canvas;snowCtx=snowLayer.context;health.recoveries++;changed=true}
 if(changed)resize();
}
function render(ms){
 // Queue the next frame before drawing: one failed draw must not stop the scene.
 requestAnimationFrame(render);
 try{recoverLayers();drawFrame(ms);health.frames++}catch(error){
  health.drawErrors++;
  mainLayer.invalidate();snowLayer.invalidate();repairRenderState(state);state.spread=state.targetSpread=0;heartGlow=heartTarget=0;
  if(ms-renderFailureAt>5000){console.error('Scene recovered after a drawing error',error);renderFailureAt=ms}
 }
}
function drawFrame(ms){const dt=Math.max(0,Math.min((ms-last)/1000||0,.05));last=ms;time+=dt;
if(heartPreviewUntil){heartTarget=ms<heartPreviewUntil?1:0;if(!heartTarget)heartPreviewUntil=0}
if(heartTarget&&heartStartedAt===null)heartStartedAt=ms;
if(!heartTarget&&heartGlow<.01)heartStartedAt=null;
repairRenderState(state);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
if(!drag&&spinController.active){state.angle+=spinController.step(dt);state.handAngle=state.angle}
else if(state.hand&&!drag){state.angle+=(state.handAngle-state.angle)*Math.min(1,dt*5);state.tilt+=(state.handTilt-state.tilt)*Math.min(1,dt*4)}else if(!drag&&!reduced)state.angle+=dt*.1;
state.spread+=(state.targetSpread-state.spread)*Math.min(1,dt*7);state.light+=(state.targetLight-state.light)*Math.min(1,dt*6);heartGlow+=(heartTarget-heartGlow)*Math.min(1,dt*6);
const mobile=w<760,cx=w*(mobile?.5:.57),cy=h*(mobile?.57:.51),scale=Math.min(h*(mobile?.46:.73),w*(mobile?.95:.58))*state.zoom;
ctx.fillStyle='#030a0b';ctx.fillRect(0,0,w,h);const aura=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*.85);aura.addColorStop(0,'#18362c65');aura.addColorStop(1,'#02080800');ctx.fillStyle=aura;ctx.fillRect(0,0,w,h);
for(const s of snow){if(!reduced)s.y=(s.y+dt*s.speed)%1;ctx.globalAlpha=.15+s.size*.13;ctx.fillStyle='#c7dcd2';ctx.beginPath();ctx.arc(s.x*w,s.y*h,s.size,0,6.28);ctx.fill()}
drawFireworkShow(ctx,fireworks,(ms-fireworkStartedAt)/1000,{w,h,cx,cy,scale,morph:heartGlow});ctx.save();
ctx.globalAlpha=.6;ctx.strokeStyle='#cda96945';for(let i=0;i<4;i++){ctx.beginPath();ctx.ellipse(cx,cy+scale*.56,scale*(.34+i*.045),scale*(.035+i*.008),0,0,6.28);ctx.stroke()}
beating+=(beatTarget-beating)*Math.min(1,dt*8);
const choreography=heartChoreography(heartStartedAt===null?0:(ms-heartStartedAt)/1000);
const morph=heartGlow*heartGlow*(3-2*heartGlow),pulse=reduced?1:1+morph*(choreography.scale-1);
const displayAngle=state.angle*(1-morph)+(reduced?0:choreography.angle)*morph;
const ca=Math.cos(displayAngle),sa=Math.sin(displayAngle),ct=Math.cos(state.tilt),st=Math.sin(state.tilt);ctx.globalCompositeOperation='lighter';glowBatch.clear();
for(const p of particles){const s=scatterOffset(state.spread,p.slot)*(1-morph),x=(p.x+p.ex*s)*(1-morph)+p.hx*morph*pulse,y=(p.y+p.ey*s)*(1-morph)+p.hy*morph*pulse,z=(p.z+p.ez*s)*(1-morph)+p.hz*morph,rx=x*ca+z*sa,rz=-x*sa+z*ca,ry=y*ct-rz*st,depth=y*st+rz*ct,pers=2.6/(2.6+depth),sx=cx+rx*scale*pers,sy=cy+ry*scale*pers,tw=reduced?.9:.78+.22*Math.sin(time*1.8+p.phase),size=p.size*pers*(mobile?.8:1)*(p.c>=2?7:3.4);
const opacity=clamp((.65-depth*.55)*tw*state.light,0,1);glowBatch.add(colors[state.theme][p.c],sx,sy,size,opacity*(1-morph));if(morph>.001){glowBatch.add(colors[2][p.c===3?3:1],sx,sy,size,opacity*morph);if(p.c>=2)glowBatch.add(colors[2][1],sx,sy,size*1.5,morph*.3)}}
glowBatch.draw(ctx);
const topY=cy-scale*.535*ct;ctx.globalAlpha=1-morph;const starSize=mobile?65:95;drawGlow(ctx,colors[state.theme][3],cx,topY,starSize);ctx.fillStyle='#fff2c3';ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=(i%2?4:11)*(mobile?.8:1);ctx.lineTo(cx+Math.cos(a)*r,topY+Math.sin(a)*r)}ctx.closePath();ctx.fill();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.restore();drawSparkles(dt)}requestAnimationFrame(render);
function burst(){restoreTree=false;state.targetSpread=state.targetSpread>.3?0:.9;$('burst').textContent=state.targetSpread?'✧ 聚拢心愿':'✧ 星光散开'}$('burst').onclick=burst;$('palette').onclick=cyclePalette;
function bindSceneInput(){
canvas.onpointerdown=e=>{drag=true;moved=false;px=startX=e.clientX;py=startY=e.clientY;canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;if(Math.hypot(e.clientX-startX,e.clientY-startY)>5)moved=true;state.angle+=(e.clientX-px)*.006;state.tilt=clamp(state.tilt+(e.clientY-py)*.003,-.3,.3);px=e.clientX;py=e.clientY};canvas.onpointerup=()=>{if(drag&&!moved)burst();drag=false};canvas.onpointercancel=()=>drag=false;canvas.addEventListener('wheel',e=>{e.preventDefault();state.zoom=clamp(state.zoom-e.deltaY*.0005,.65,1.3)},{passive:false});
}bindSceneInput();
$('gift').onclick=showBlessing;$('close').onclick=()=>$('letter').close();
function drawSparkles(dt){
 const emitting=performance.now()<snowUntil;
 if(!emitting&&!sparkles.length){snowCanvas.hidden=true;return}
 snowCanvas.hidden=false;
 const ctx=snowCtx;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,w,h);
 if(emitting){snowBudget+=dt*(reduced?8:25);while(snowBudget>=1){snowBudget--;if(sparkles.length<260)sparkles.push({x:rand(0,w),y:rand(-28,-8),vy:rand(48,86),size:rand(1,3.8),phase:rand(0,6.28),alpha:rand(.35,.8)})}}
 ctx.save();sparkles=sparkles.filter(s=>s.y<h+20);
 for(const s of sparkles){s.x+=Math.sin(time*.7+s.phase)*dt*9;s.y+=s.vy*dt;ctx.globalAlpha=s.alpha;ctx.fillStyle='#eff7ff';ctx.beginPath();ctx.arc(s.x,s.y,s.size*.55,0,Math.PI*2);ctx.fill();if(s.size>2.8){ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.phase+time*.16);ctx.strokeStyle='#e5f2ff';ctx.lineWidth=.7;ctx.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3,c=Math.cos(a),n=Math.sin(a),r=s.size;ctx.moveTo(0,0);ctx.lineTo(c*r,n*r);ctx.moveTo(c*r*.65,n*r*.65);ctx.lineTo(c*r*.45-n*r*.22,n*r*.45+c*r*.22)}ctx.stroke();ctx.restore()}}
 ctx.restore();
}
function cyclePalette(){state.theme=(state.theme+1)%colors.length}
const video=$('video'),sk=$('skeleton'),sc=sk.getContext('2d');let detector=null,stream=null,active=false,loading=false,token=0,timer=0,lastVideo=-1,seen=0;
const connections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
function status(s){if($('status').textContent!==s)$('status').textContent=s}
function stop(){spinController.reset();motionTracker.reset();fireworkGesture.reset();wasPointing=false;poseFilter.reset();heartTarget=0;beatTarget=0;restoreTree=false;token++;active=false;loading=false;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;state.hand=false;state.targetSpread=0;state.targetLight=1;$('camera').textContent='开启手势交互';$('badge').textContent='鼠标模式';document.querySelector('.feed').hidden=true;sc.clearRect(0,0,320,240);$('energy').style.width='0%'}
function drawHands(hands){
  for(const lm of hands){
    sc.strokeStyle=lm[9].x<.5?'#d4c28b':'#8ed4e6';sc.lineWidth=1.5;
    for(const [a,b]of connections){sc.beginPath();sc.moveTo(lm[a].x*320,lm[a].y*240);sc.lineTo(lm[b].x*320,lm[b].y*240);sc.stroke()}
    for(let i=0;i<lm.length;i++){sc.fillStyle=[4,8].includes(i)?'#fff6cd':'#9fceb8';sc.beginPath();sc.arc(lm[i].x*320,lm[i].y*240,[4,8].includes(i)?4:2,0,6.28);sc.fill()}
  }
  if(hands.length===2){sc.save();sc.setLineDash([4,4]);sc.strokeStyle='#f3df9c';sc.beginPath();sc.moveTo(hands[0][9].x*320,hands[0][9].y*240);sc.lineTo(hands[1][9].x*320,hands[1][9].y*240);sc.stroke();sc.restore()}
}
function track(){
  if(!active)return;
  try{
    if(video.readyState>=2&&video.currentTime!==lastVideo){
      lastVideo=video.currentTime;
      const inferStart=performance.now();
      const hands=detector.detectForVideo(video,inferStart).landmarks;
      health.inferences++;health.inferenceMs=performance.now()-inferStart;
      const gesture=interpretHands(hands,video.videoWidth,video.videoHeight);
      sc.clearRect(0,0,320,240);
      if(gesture){
        seen=performance.now();state.hand=true;
        if(!wasPointing){state.handAngle=state.angle;state.handTilt=state.tilt}
        state.targetLight=1;

        const palms=hands.map(lm=>classifyPalm(lm,video.videoWidth,video.videoHeight));
        const feature=hands.length===1?handFeatures(hands[0],video.videoWidth,video.videoHeight):null;
        const motion=motionTracker.update(feature,performance.now());
        if(feature?.point){spinController.push(motion.delta,performance.now());state.handAngle=state.angle;state.handTilt=state.tilt;wasPointing=true}
        else if(wasPointing){wasPointing=false;state.handAngle=state.angle}
        if(motion.sprinkle&&feature){health.snowTriggers++;sprinkle()}
        if(motion.flip)cyclePalette();
        if(palms.length===2&&palms.every(p=>p==='fist'))fireworkLockUntil=Math.max(fireworkLockUntil,performance.now()+2200);
        const fired=fireworkGesture.update(palms,performance.now());if(fired)launchFireworks();
        const dualHeart=performance.now()>=fireworkLockUntil&&!palms.every(p=>p==='palm')&&isTwoHandHeart(hands,video.videoWidth,video.videoHeight);
        const raw=dualHeart?'double-heart':motion.rubReady?'sprinkle':palms.includes('fist')?'fist':palms.includes('palm')?'palm':feature?.point?'point':'open';
        const pose=poseFilter.update(raw,performance.now());heartTarget=pose==='double-heart'?1:0;beatTarget=pose==='double-heart'?1:0;
        health.pose=pose;
        if(heartTarget){restoreTree=true;state.targetSpread=0;state.targetLight=1.5}
        else if(pose==='fist'){restoreTree=false;state.targetSpread=0}
        else if(pose==='palm'&&hands.length===1){restoreTree=false;state.targetSpread=.85}
        else if(pose==='point'||pose==='sprinkle'){state.targetSpread=0;restoreTree=false}
        else if(restoreTree){state.targetSpread=0}
        state.targetSpread=spreadForPose({pose,count:hands.length,previous:state.targetSpread,heart:!!heartTarget});
        if(performance.now()<fireworkLockUntil){heartTarget=beatTarget=0;state.targetSpread=0;}
        $('energy').style.width=Math.round(state.targetSpread/.85*100)+'%';
        $('badge').textContent=gesture.count===2?'双手已连接 · 2 / 2':'单手已连接 · 1 / 2';
        status(pose==='double-heart'?'识别：双手比心 · 半圈旋转与双跳循环':pose==='fist'?'识别：握拳 · 圣诞树聚拢':pose==='palm'?'识别：张开手掌 · 星光散开':restoreTree?'已恢复圣诞树 · 握拳或张掌控制聚散':pose==='ambiguous'?'手势待确认 · 请正对镜头露出拇指和食指':gesture.count===2?'双拳同时张开，可点亮树后的烟花。':'张开指尖 · 星光舒展');
        drawHands(hands);
        if(pose==='point')status('单食指模式 · 转动食指，树随之转动');
        if(pose==='sprinkle')status('指尖聚拢 · 轻轻搓动，雪花从天空飘落');
        if(motion.flip)status('翻掌成功 · 已切换圣诞树配色');
        if(hands.length===2&&pose==='palm')status('双手张开 · 保持树形，仅触发烟花');
      }else if(performance.now()-seen>600){
        health.pose='未检测到手';
        state.hand=false;state.targetSpread=0;state.targetLight=1;poseFilter.reset();heartTarget=0;beatTarget=0;restoreTree=false;
        motionTracker.reset();fireworkGesture.reset();wasPointing=false;
        $('badge').textContent='等待手势 · 0 / 2';status('请将一只或两只手完整放入画面，保持光线充足。');$('energy').style.width='0%';
      }
    }
  }catch(e){stop();status('手势识别中断，请重新开启。鼠标仍可操作。');console.error(e);return}
  timer=setTimeout(track,30);
}
$('camera').onclick=async()=>{if(active||loading){stop();status('摄像头已关闭，可继续用鼠标探索。');return}if(!navigator.mediaDevices?.getUserMedia){status('请通过 http://127.0.0.1:8765 在 Chrome 或 Edge 中打开。');return}loading=true;const id=++token;$('camera').textContent='取消开启';status('正在载入本地手势模型…');try{if(!detector){const {FilesetResolver,HandLandmarker}=await import('./vendor/vision_bundle.mjs');const files=await FilesetResolver.forVisionTasks('./vendor/wasm');detector=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'./vendor/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minTrackingConfidence:.5})}if(id!==token)return;status('请在浏览器提示中允许摄像头访问。');const acquired=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30},facingMode:'user'},audio:false});if(id!==token){acquired.getTracks().forEach(t=>t.stop());return}stream=acquired;video.srcObject=stream;await video.play();if(id!==token)return;active=true;loading=false;lastVideo=-1;seen=0;document.querySelector('.feed').hidden=false;$('camera').textContent='关闭摄像头';status('请将一只或两只手放入画面。');track()}catch(e){if(id!==token)return;stop();const messages={NotAllowedError:'摄像头权限未开启。请在地址栏的网站权限中允许摄像头，再重试。',NotFoundError:'未找到摄像头，请连接摄像头后重试。',NotReadableError:'摄像头可能被其他软件占用，请关闭占用后重试。'};status(messages[e.name]||'本地模型载入失败，请确认资源完整并通过本地服务器打开。');console.error(e)}};
addEventListener('pagehide',()=>{stop();detector?.close()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||loading)){stop();status('页面已切到后台，摄像头自动关闭。')}});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as gestures from './gestures.mjs';
import * as motion from './motion.mjs';
import * as policy from './interaction-policy.mjs';
import * as blessings from './blessings.mjs';
import * as effects from './effects.mjs';
import * as renderer from './canvas-renderer.mjs';

// Run the actual application frame and tracking loop with synthetic camera input.
// The canvas checks geometry; this does not simulate a browser/GPU driver.
let frame,now=0,arcs=0,failDraw=false,errors=0,fills=0;
function context(){return {
 lost:false,isContextLost(){return this.lost},globalAlpha:1,setTransform(){},clearRect(){},fillRect(){},beginPath(){},closePath(){},fill(){fills++},stroke(){},save(){},restore(){},translate(){},rotate(){},setLineDash(){},rect(){},clip(){},
 createRadialGradient(){return {addColorStop(){}}},
 arc(...v){if(this.lost)return;if(failDraw){failDraw=false;throw Error('injected draw failure')}assert.ok(v.every(Number.isFinite));assert.ok(v[2]>=0);arcs++},
 ellipse(...v){assert.ok(v.every(Number.isFinite))},moveTo(...v){assert.ok(v.every(Number.isFinite))},lineTo(...v){assert.ok(v.every(Number.isFinite))}
}}
const nodes=new Map();
function makeNode(id){const ctx=context(),listeners={};return {style:{},width:300,height:150,classList:{remove(){}},textContent:'',hidden:false,open:false,readyState:2,videoWidth:1280,videoHeight:720,currentTime:0,
 addEventListener(name,fn){listeners[name]=fn},emit(name,event){listeners[name]?.(event)},cloneNode(){return makeNode(id)},replaceWith(next){nodes.set(id,next)},setAttribute(){},after(){},append(){},insertAdjacentHTML(){},getContext:()=>ctx,showModal(){this.open=true},close(){this.open=false}}}
function node(id){if(!nodes.has(id))nodes.set(id,makeNode(id));return nodes.get(id)}
const sandbox={...gestures,...motion,...policy,...blessings,...effects,...renderer,console:{error(){errors++}},document:{getElementById:node,querySelector:node,createElement:()=>node(Symbol()),body:node('body'),head:node('head'),addEventListener(){}},
 innerWidth:1280,innerHeight:800,devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener(){},requestAnimationFrame:cb=>{frame=cb},performance:{now:()=>now},setTimeout(){},setInterval(){},clearTimeout(){}};
vm.createContext(sandbox);
const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
vm.runInContext(source+`\nthis.test={state,particles,health,mainLayer,snowLayer,snow:()=>snowUntil,startSnow:sprinkle,feed(hands){detector={detectForVideo:()=>({landmarks:hands})};active=true;video.currentTime++;track()}};`,sandbox);
const test=sandbox.test;
function palm(open){const h=Array.from({length:21},()=>({x:.5,y:.6,z:0}));h[0]={x:.5,y:.85};h[4]={x:.22,y:.58};for(const [n,i]of [5,9,13,17].entries()){const x=.38+n*.08;h[i]={x,y:.65};h[i+1]={x,y:.5};h[i+2]={x,y:open?.4:.58};h[i+3]={x,y:open?.3:.68}}return h}
for(let i=0;i<150;i++){
 now+=40;test.feed([palm(Math.floor(i/15)%2===1)]);const before=arcs;frame(now);
 assert.ok(arcs-before>=test.particles.length*3,'tree particles drawn every frame');assert.equal(test.snow(),0,'fist/open never starts snow');
}
assert.ok(test.state.spread>0,'open palm still spreads particles');
const oldTheme=test.state.theme;
for(let i=0;i<4;i++){now+=40;test.feed([palm(true)]);frame(now)}
for(let i=0;i<4;i++){now+=40;test.feed([palm(true).map(p=>({...p,x:1-p.x}))]);frame(now)}
assert.equal(test.state.theme,(oldTheme+1)%3,'palm flip changes palette');
assert.equal(node('letter').open,false,'palm flip does not show a blessing');
assert.ok(test.particles.filter(p=>policy.scatterOffset(.85,p.slot)<.06).length>=1400,'tree contour retained');
test.startSnow();
for(let i=0;i<350;i++){now+=40;const before=arcs;frame(now);assert.ok(arcs-before>=test.particles.length*3)}
failDraw=true;now+=40;frame(now);assert.equal(errors,1);
const before=arcs;now+=40;frame(now);assert.ok(arcs-before>=test.particles.length*3,'drawing resumes after one failed frame');
assert.equal(errors,1);
// Real failure mode: lost contexts ignore drawing and never send contextrestored.
for(const layer of [test.mainLayer,test.snowLayer]){
 const old=layer.canvas;layer.context.lost=true;old.emit('contextlost',{preventDefault(){}});
 const count=arcs;now+=40;frame(now);
 assert.notEqual(layer.canvas,old,'lost surface replaced without restoration event');
 assert.equal(layer.context.isContextLost(),false);assert.ok(arcs-count>=test.particles.length*3);
}
assert.equal(test.health.contextLosses,2);assert.ok(test.health.recoveries>=2);
assert.equal(typeof test.mainLayer.canvas.onpointerdown,'function','mouse controls rebound after canvas replacement');
test.mainLayer.context.lost=true;const old=test.mainLayer.canvas;now+=40;frame(now);
assert.notEqual(test.mainLayer.canvas,old,'silent context loss detected by polling');
const fillStart=fills;now+=40;frame(now);assert.ok(fills-fillStart<1500,'batched rendering dramatically reduces fill calls');
node('preview-fireworks').onclick();
for(let i=0;i<10;i++){now+=300;frame(now)}
node('preview-heart').onclick();
for(let i=0;i<60;i++){now+=40;frame(now)}
now+=15000;frame(now);assert.equal(errors,1,'new effects do not raise drawing errors');
console.log('Passed: repeated fist/open through app tracking, no false snow; particles persist during/after snow; next-frame recovery after draw failure.');
console.log('Passed: palm flip changes color without a dialog; full app fireworks and heart preview render and release.');
console.log('Passed: both canvas contexts lost without restore events, silent loss, automatic replacement, controls rebound and reduced drawing calls.');

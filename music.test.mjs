import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the real player event handlers, including song completion and storage.
const source=fs.readFileSync(new URL('./music.mjs',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
const builtins=[...html.match(/<select id="music-playlist"[\s\S]*?<\/select>/)[0].matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
function player(records=new Map(),settings=new Map()){
 const nodes=new Map(),events=new Map();let finishRead;
 const node=id=>{
  if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',classList:{add(){},remove(){}},setAttribute(k,v){this[k]=v},addEventListener(k,fn){events.set(id+':'+k,fn)}});
  return nodes.get(id);
 };
 const list=node('music-playlist');list.options=builtins.map(value=>({value}));list.value='santa';list.append=option=>list.options.push(option);
 const panel=node('music-player');panel.querySelector=node;
 node('music-volume').value='.35';
 const audio=node('background-music');audio.src='music/santa-tell-me.mp3';audio.paused=true;
 audio.getAttribute=key=>audio[key];audio.removeAttribute=key=>{audio[key]=''};audio.load=()=>{};
 audio.pause=()=>{if(!audio.paused){audio.paused=true;events.get('background-music:pause')?.()}};
 audio.play=async()=>{audio.paused=false;events.get('background-music:play')?.()};
 const db={transaction(){const tx={};tx.objectStore=()=>({
  getAll(){const req={};finishRead=()=>{req.result=[...records.values()];req.onsuccess()};return req},
  put(record,key){records.set(key,record);queueMicrotask(()=>tx.oncomplete?.())}
 });return tx}};
 vm.runInNewContext(source,{
  document:{getElementById:node,createElement:()=>({})},
  localStorage:{getItem:key=>settings.get(key)??null,setItem:(key,val)=>settings.set(key,val)},
  indexedDB:{open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req}},
  URL:{createObjectURL:file=>'blob:'+file.name,revokeObjectURL(){}},addEventListener(){}
 });
 return {audio,list,node,read:()=>finishRead(),end(){audio.paused=true;events.get('background-music:ended')()},records,settings};
}
const p=player();await flush();p.read();await flush();
assert.equal(p.audio.loop,false,'native single-song looping disabled');
await p.node('music-toggle').onclick();assert.equal(p.audio.paused,false);
p.end();await flush();assert.equal(p.list.value,'christmas');assert.equal(p.audio.paused,false);
for(const id of ['christmasList','mistletoe','berries']){
 p.end();await flush();assert.equal(p.list.value,id);assert.equal(p.audio.paused,false);
 assert.ok(fs.existsSync(new URL(p.audio.src,import.meta.url)),'each playlist entry points to an existing audio file');
}
p.end();await flush();assert.equal(p.list.value,'santa','last song wraps to first');
p.node('music-toggle').onclick();p.list.value='christmas';p.list.onchange();assert.equal(p.audio.paused,true,'manual selection preserves pause');
const file=name=>({name,type:'audio/mpeg',size:123,lastModified:1});
p.node('music-file').files=[file('third.mp3'),file('fourth.mp3')];await p.node('music-file').onchange();
assert.equal(p.list.options.length,builtins.length+2,'multiple imports append without replacing existing songs');
assert.match(p.audio.src,/third/);p.end();assert.match(p.audio.src,/fourth/);p.end();assert.equal(p.list.value,'santa');
p.node('music-file').files=[file('third.mp3')];await p.node('music-file').onchange();assert.equal(p.list.options.length,builtins.length+2,'reimport does not duplicate');
const restored=player(p.records,p.settings);await flush();restored.read();await flush();
assert.equal(restored.list.options.length,builtins.length+2);assert.match(restored.audio.src,/third/);assert.equal(restored.audio.paused,true,'reload restores selection without autoplay');
const racing=player(p.records,p.settings);await flush();racing.list.value='christmas';racing.list.onchange();racing.read();await flush();
assert.equal(racing.list.value,'christmas','late storage read must not overwrite user selection');assert.equal(racing.list.options.length,builtins.length+2);
console.log('Passed: song completion advances and wraps, manual pause preserved, multi-file imports persist and join the loop, restore does not override user input.');

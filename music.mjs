const panel=document.getElementById('music-player');
const audio=document.getElementById('background-music');
const toggle=document.getElementById('music-toggle');
const picker=document.getElementById('music-file');
const status=document.getElementById('music-status');
const volume=document.getElementById('music-volume');
const title=document.getElementById('music-title');
const playlist=document.getElementById('music-playlist');
const tracks={
 santa:{title:'Santa Tell Me',artist:'Ariana Grande',src:'music/santa-tell-me.mp3'},
 christmas:{title:'圣诞结',artist:'陈奕迅',src:'music/christmas-knot.mp3'},
 christmasList:{title:'Christmas List',artist:'Anson Seabra',src:'music/christmas-list.mp3'},
 mistletoe:{title:'Mistletoe',artist:'Justin Bieber',src:'music/mistletoe.mp3'},
 berries:{title:'浆果',artist:'TINY7',src:'music/berries.mp3'}
};
const customTracks=new Map();
let sourceUrl='',selection=0,playGeneration=0,dbPromise;
audio.loop=false;
audio.volume=Number(volume.value);
function database(){
 return dbPromise??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('noel-local-music',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('tracks');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
async function savedTracks(){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const request=db.transaction('tracks').objectStore('tracks').getAll();
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
async function saveTrack(record){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('tracks','readwrite');
  tx.objectStore('tracks').put(record,record.id);
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
function setTrack(src,name,artist){
 ++playGeneration;
 audio.pause();audio.removeAttribute('src');audio.load();
 if(sourceUrl){URL.revokeObjectURL(sourceUrl);sourceUrl=''}
 audio.src=src;title.textContent=name;
 panel.querySelector('.music-artist').textContent=artist;
 panel.querySelector('summary').setAttribute('aria-label','背景音乐 '+name);
 status.textContent='已就绪 · 列表循环';toggle.textContent='播放音乐';
}
function rememberTrack(id){try{localStorage.setItem('noel-music-track',id)}catch{}}
function addFile(file,id='local:'+file.name+':'+file.size+':'+file.lastModified){
 if(!customTracks.has(id)){
  const option=document.createElement('option');option.value=id;option.textContent=file.name.replace(/\.[^.]+$/,'');playlist.append(option);
 }
 customTracks.set(id,file);return {id,file};
}
function chooseTrack(id){
 if(customTracks.has(id)){
  const file=customTracks.get(id),url=URL.createObjectURL(file);
  setTrack(url,file.name.replace(/\.[^.]+$/,''),'本地背景音乐');sourceUrl=url;
 }else{
  const track=tracks[id];if(!track)return;
  setTrack(track.src,track.title,track.artist);
 }
 playlist.value=id;rememberTrack(id);
}
playlist.onchange=()=>{
 const wasPlaying=!audio.paused;++selection;chooseTrack(playlist.value);
 if(wasPlaying)void play();
};
async function play(){
 const generation=playGeneration;
 try{await audio.play()}catch(error){
  if(error.name==='AbortError'||generation!==playGeneration)return;
  status.textContent=error.name==='NotAllowedError'?'请再点一次播放音乐':'无法播放，请选择 MP3、M4A 或 WAV 音频';
 }
}
toggle.onclick=()=>{
 if(!audio.getAttribute('src')){picker.click();return}
 if(audio.paused)void play();else audio.pause();
};
document.getElementById('music-choose').onclick=()=>picker.click();
picker.onchange=async()=>{
 const files=Array.from(picker.files||[]);if(!files.length)return;
 picker.value='';
 const valid=files.filter(file=>file.type.startsWith('audio/')||/\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(file.name));
 if(!valid.length){
  status.textContent='请选择音频文件';return;
 }
 const current=++selection,records=valid.map(file=>addFile(file));
 chooseTrack(records[0].id);void play();
 try{await Promise.all(records.map(saveTrack))}catch{
  if(current===selection)status.textContent='可播放；本次未能保存，下次需重新选择';
 }
};
audio.addEventListener('play',()=>{
 toggle.textContent='暂停音乐';toggle.setAttribute('aria-pressed','true');
 status.textContent='正在播放 · 列表循环';panel.classList.add('is-playing');
});
audio.addEventListener('pause',()=>{
 toggle.textContent=audio.getAttribute('src')?'播放音乐':'选择歌曲';
 toggle.setAttribute('aria-pressed','false');panel.classList.remove('is-playing');
 if(audio.getAttribute('src'))status.textContent='已暂停 · 列表循环';
});
audio.addEventListener('ended',()=>{
 const ids=Array.from(playlist.options,option=>option.value);
 if(!ids.length)return;
 ++selection;chooseTrack(ids[(ids.indexOf(playlist.value)+1)%ids.length]);void play();
});
audio.addEventListener('error',()=>{status.textContent='音频无法解码，请换一个 MP3、M4A 或 WAV 文件'});
volume.oninput=()=>{
 audio.volume=Number(volume.value);
 document.getElementById('music-volume-value').textContent=Math.round(audio.volume*100)+'%';
 try{localStorage.setItem('noel-music-volume',volume.value)}catch{}
};
try{
 const saved=localStorage.getItem('noel-music-volume');
 if(saved!==null&&Number.isFinite(Number(saved))){volume.value=Math.max(0,Math.min(1,Number(saved)));volume.oninput()}
}catch{}
const initialSelection=selection;
let preferred='santa';
try{preferred=localStorage.getItem('noel-music-track')||'santa'}catch{}
if(tracks[preferred])chooseTrack(preferred);
savedTracks().then(records=>{
 for(const record of records){
  if(record?.file?.name)addFile(record.file,record.id);
  else if(record?.name)addFile(record,'custom'); // Preserve the older single imported song.
 }
 if(selection===initialSelection&&customTracks.has(preferred))chooseTrack(preferred);
}).catch(()=>{/* Local selection still works if browser storage is unavailable. */});
addEventListener('pagehide',()=>audio.pause());

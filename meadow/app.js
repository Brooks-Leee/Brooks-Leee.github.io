import {$,icon,notice,share} from '../common.js?rev=20261220230317';
import {bounds,cameras,looks,defaults,pack,unpack,clamp} from './preset.js?rev=20261220230317';
import {createRenderer} from './gpu.js?rev=20261220230317';

const canvas=$('live'), clip=$('replay'), pair=$('pair'), stage=$('stage');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let state=unpack(location.hash);
if(!state){notice('这组参数无法识别，已载入默认场景');state={...defaults};}
if(!location.hash&&reduced)state.paused=1;
let sim=state.ms/1000,engine,recording=false,dirty=true,stamp=0,frames=0,begin=0,frame=0,saveTimer;
const small=matchMedia('(pointer:coarse)').matches||innerWidth<730;
let sharedScene=pack(state,sim);
const values=[
 ['wind','风力',' ×'],['direction','风向','°'],['day','日照','%',100],
 ['density','草叶密度','%'],['length','草高',' cm'],['flowers','花量',' ×'],
 ['fov','垂直视角','°'],['width','草叶宽度',' cm'],['haze','雾量',' ×'],
 ['path','小路宽度',' m'],['seed','随机种子','']
];
const controls=values.map(([key,label,unit,mult=1],i)=>{
 const [min,max,scale]=bounds[key];
 const wrap=document.createElement('label');
 wrap.className='setting';
 wrap.innerHTML=`<span>${label}<output></output></span><input type="range" id="${key}" min="${min}" max="${max}" step="${1/scale}" aria-label="${label}">`;
 $(i<6?'sliders':'advanced').append(wrap);
 const input=$(key),output=wrap.querySelector('output');
 input.oninput=()=>{state[key]=clamp(key,input.valueAsNumber);change();};
 return ()=>{
   const v=state[key];
   input.value=v;
   output.textContent=(v*mult).toFixed(Math.log10(scale/mult))+unit;
   input.style.setProperty('--fill',(100*(v-min)/(max-min))+'%');
 };
});
function toggle(el,active){el.setAttribute('aria-pressed',String(!!active));}
function showControls(){
 controls.forEach(update=>update());
 document.querySelectorAll('[data-camera]').forEach(b=>toggle(b,+b.dataset.camera===state.cam));
 document.querySelectorAll('[data-look]').forEach(b=>{
   const l=looks[b.dataset.look];toggle(b,Object.keys(l).every(k=>state[k]===l[k]));
 });
 toggle($('lod'),state.lod);
 $('legend').hidden=recording||!state.lod;
 $('play').innerHTML=icon(state.paused?'play':'pause');
 $('play').title=state.paused?'继续播放':'暂停';
 $('play').setAttribute('aria-label',$('play').title);
 if(state.paused)$('fps').textContent='暂停';
}
function save(){
 clearTimeout(saveTimer);
 if(!recording)history.replaceState(null,'',location.pathname+location.search+pack(state,sim));
}
function change(){
 dirty=true;showControls();
 clearTimeout(saveTimer);
 saveTimer=setTimeout(save,150);
}
function clearPair(){pair.hidden=true;toggle($('ab'),false);}
function split(){pair.style.setProperty('--cut',$('divider').value+'%');}
$('divider').oninput=split;
$('ab').onclick=()=>{
 if(!engine)return;
 if(!pair.hidden){clearPair();return;}
 const prev=$('previous');
 prev.width=canvas.width;prev.height=canvas.height;
 engine.render(state,sim);
 prev.getContext('2d').drawImage(canvas,0,0);
 $('divider').value=50;split();pair.hidden=false;toggle($('ab'),true);
 notice('左侧已定格。调节参数，再拖动中线对比');
};
$('snap').onclick=()=>{
 if(!engine)return;
 engine.render(state,sim);
 canvas.toBlob(blob=>{
   if(!blob){notice('未能保存画面');return;}
   const a=document.createElement('a');
   a.href=URL.createObjectURL(blob);a.download='meadow-'+state.seed+'-'+Date.now()+'.png';
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 });
};
$('focus').onclick=()=>{
 const enlarged=document.body.classList.toggle('expanded');
 const label=enlarged?'退出放大':'放大画面';
 $('focus').title=label;$('focus').setAttribute('aria-label',label);
 $('focus').innerHTML=icon(enlarged?'close':'expand');
};
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('expanded')&&!$('send')?.open)$('focus').click();
});
$('sendScene').onclick=()=>{
 const url=new URL('./',location.href);url.hash=recording?sharedScene:pack(state,sim);
 save();share(url.href,'在另一台设备查看','扫描二维码或复制链接。镜头、风向、光照和草叶设置都会保留。对比用的左侧定格图仅在当前页面可见。');
};
$('reset').onclick=()=>{
 if(!engine)return;
 clearPair();state={...defaults,paused:reduced?1:0};sim=state.ms/1000;change();
};
$('play').onclick=async()=>{
 state.paused=+!state.paused;
 if(recording){
   if(state.paused)clip.pause();
   else try{await clip.play();}catch{state.paused=1;notice('无法播放，已保留静态预览');}
 }
 change();
};
$('lod').onclick=()=>{if(engine){state.lod=1-state.lod;change();}};
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>{
 if(!engine)return;
 clearPair();state.cam=+b.dataset.camera;Object.assign(state,cameras[state.cam]);change();
});
document.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{Object.assign(state,looks[b.dataset.look]);change();});
function move(x,y){
 state.yaw=clamp('yaw',x);state.pitch=clamp('pitch',y);change();
}
let origin;
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);
 origin={x:e.clientX,y:e.clientY,yaw:state.yaw,pitch:state.pitch,id:e.pointerId};
};
canvas.onpointermove=e=>{
 if(origin?.id!==e.pointerId||!canvas.hasPointerCapture(e.pointerId))return;
 const scale=state.fov/canvas.clientHeight;
 move(origin.yaw+(origin.x-e.clientX)*scale,origin.pitch+(e.clientY-origin.y)*scale);
};
canvas.onlostpointercapture=()=>{origin=null;};
canvas.onkeydown=e=>{
 const delta={ArrowRight:[2,0],ArrowLeft:[-2,0],ArrowUp:[0,2],ArrowDown:[0,-2]}[e.key];
 if(delta){e.preventDefault();move(state.yaw+delta[0],state.pitch+delta[1]);}
 if(e.key===' '){e.preventDefault();$('play').click();}
};
canvas.addEventListener('wheel',e=>{
 if(e.ctrlKey)return;
 e.preventDefault();state.fov=clamp('fov',state.fov+Math.sign(e.deltaY)*2);change();
},{passive:false});

function stats(r){
 const ms=v=>v==null?'—':v===0?'≈0':v<.01?'<0.01':v.toFixed(2);
 $('blades').textContent=r.blades.toLocaleString('en-US');
 $('scatter').textContent=ms(r.scatter);
 $('draw').textContent=ms(r.draw);
 $('info').textContent=canvas.width+' × '+canvas.height+'　·　'+r.candidates.toLocaleString('en-US')+' 个候选点　·　'+r.flowers+' 朵花'+(r.draw==null?'　·　设备未提供 GPU 计时':'');
}
function resize(){
 if(!engine)return;
 const scale=small?Math.min(1.8,devicePixelRatio):Math.min(1.5,devicePixelRatio);
 const unit=Math.max(12,Math.min(small?65:120,Math.round(stage.clientWidth*scale/16)));
 engine.resize(unit*16,unit*9);dirty=true;
}
function tick(now){
 if(!engine||document.hidden)return;
 if(!state.paused){
   if(stamp)sim=(sim+Math.min(.1,(now-stamp)/1000))%10;
   if(!begin){begin=now;frames=0;}
   else if(++frames&&now-begin>=600){
     $('fps').textContent=Math.round(frames*1000/(now-begin));begin=now;frames=0;
   }
 }else begin=0;
 stamp=now;
 if(!state.paused||dirty){
   try{const sampled=engine.render(state,sim,dirty);dirty=!!state.paused&&!sampled;}
   catch{fallback('图形设备暂时不可用');return;}
 }
 frame=requestAnimationFrame(tick);
}
function resume(){
 cancelAnimationFrame(frame);begin=stamp=0;
 if(engine&&!document.hidden)frame=requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange',resume);
addEventListener('pageshow',resume);
addEventListener('hashchange',()=>{
 const options=unpack(location.hash);
 if(!options)return;
 clearPair();state=options;sim=state.ms/1000;sharedScene=pack(state,sim);showControls();dirty=true;
});
function enable(active){
 $('fields').disabled=!active;
 $('reset').disabled=!active;
 $('cameras').hidden=!active;$('ab').hidden=!active;$('snap').hidden=!active;
 $('metrics').hidden=!active;$('viewHelp').hidden=!active;
}
function fallback(reason){
 if(recording)return;
 sharedScene=pack(state,sim);recording=true;cancelAnimationFrame(frame);
 engine?.destroy();engine=null;clearPair();enable(false);
 $('fallback').hidden=false;$('reason').textContent=reason;
 $('mode').textContent='默认场景 · 实录';canvas.hidden=true;
 $('play').disabled=false;
 clip.src=clip.dataset.src;
 clip.onplaying=()=>{clip.hidden=false;state.paused=0;showControls();};
 clip.onpause=()=>{state.paused=1;showControls();};
 clip.onerror=()=>{clip.hidden=true;$('mode').textContent='默认场景 · 静帧';$('play').disabled=true;};
 if(!state.paused&&!reduced)clip.play().catch(()=>{state.paused=1;showControls();});
 else{state.paused=1;showControls();}
}
$('retry').onclick=()=>location.reload();
showControls();enable(false);
try{
 const gpu=await createRenderer(canvas,{onStats:stats,onError:fallback,lite:small});
 if(recording)gpu.destroy();
 else{
   engine=gpu;
   canvas.hidden=false;$('mode').textContent=small?'WebGPU · 轻量':'WebGPU · 实时';
   $('play').disabled=false;enable(true);resize();
   new ResizeObserver(resize).observe(stage);
   resume();
 }
}catch(e){
 console.warn(e.message);
 fallback(navigator.gpu?'当前设备或浏览器没能启动 WebGPU。':'这个浏览器暂时不支持 WebGPU。');
}

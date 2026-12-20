// One immutable geometry upload, then only 48 bytes change per frame.
function samples(n){
 const data=new Float32Array(n*16*12);
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 let seed=8417,offset=0;
 for(let side=0;side<2;side++)for(let i=0;i<n;i++)for(let k=0;k<8;k++){
   const u=(i+random()*.63)/n,loose=random()<.25;
   const phi=(k+((i%37)%4)*.09+random()*.35)*Math.PI/4;
   const width=loose?1.15+random()*1.34:.27+random()*.78;
   const a=random(),b=random(),hue=random();
   const gx=(Math.floor(i/6)+.18*b)/Math.ceil(n/6),gy=(k*6+i%6+.08*a)/47;
   data.set([side,u,phi,k,width,a,b,hue*.78,+loose,random(),gx,gy],offset);
   offset+=12;
 }
 return data;
}

export async function particles(canvas,icon){
 const sky=canvas.parentElement,bar=sky.querySelector('.motionBar');
 const stop=bar.querySelector('#stopField');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const values=new Float32Array([0,0,1,0, -1000,-1000,0,0, 0,0,1,.4]);
 const from=new Float32Array([0,0,1]);
 const mouse={x:-1000,y:-1000,goal:0};
 let last=0,request=0,paused=reduce.matches,visible=true,mode=2,transition=1,side=0;
 // Accumulate in double precision so long-lived tabs keep the same speed.
 let elapsed=.4;
 let renderer;
 function resize(){
   if(!renderer)return;
   const w=sky.clientWidth,h=sky.clientHeight;
   if(w<1||h<1)return;
   const compact=w<731;
   // Spend pixels on a crisp edge, not on an unbounded high-DPI surface.
   const scale=Math.min(devicePixelRatio||1,2,Math.sqrt(2800000/(w*h)));
   if(values[0]===w&&values[1]===h&&Math.abs(values[2]-scale)<1e-5)return;
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   values[0]=w;values[1]=h;values[2]=scale;values[3]=+compact;
   const radius=Math.max(78,Math.min(172,w*.12));
   values[7]=1/(radius*radius*.54);
   const n=compact?310:Math.min(930,Math.round(w*.56));
   if(side!==n){renderer.upload(samples(n));side=n;}
   draw();
 }
 function draw(){
   if(!renderer||!side||!visible||document.hidden)return;
   try{renderer.draw(values);}catch{lost();}
 }
 function frame(time){
   request=0;
   if(!renderer||!visible||document.hidden)return;
   const dt=last?Math.min(50,time-last):0;
   last=time;
   if(!paused)elapsed+=dt*.001;
   values[11]=elapsed;
   if(transition<1){
    transition=Math.min(1,transition+dt/880);
    const t=transition*transition*(3-2*transition);
    for(let i=0;i<3;i++)values[8+i]=from[i]*(1-t)+(i===mode?t:0);
   }
   const follow=1-Math.exp(-dt/41);
   values[4]+=(mouse.x-values[4])*follow;
   values[5]+=(mouse.y-values[5])*follow;
   values[6]+=(mouse.goal-values[6])*(1-Math.exp(-dt/118));
   draw();
   if(!paused||transition<1)start();
 }
 function start(){
   if(renderer&&!request&&visible&&!document.hidden)request=requestAnimationFrame(frame);
 }
 function visibility(){
   if(request)cancelAnimationFrame(request);
   last=0;request=0;
   if(visible&&!document.hidden)start();
 }
 function button(){
   const title=paused?'播放粒子':'暂停粒子';
   stop.title=title;stop.setAttribute('aria-label',title);stop.innerHTML=icon(paused?'play':'pause');
 }
 function setPause(value){
   paused=value;
   if(paused){
     values[6]=mouse.goal=0;
     transition=1;
     for(let i=0;i<3;i++)values[i+8]=+(i===mode);
   }
   button();visibility();
 }
 stop.onclick=()=>setPause(!paused);
 reduce.addEventListener('change',e=>setPause(e.matches));
 bar.querySelectorAll('[data-flow]').forEach(btn=>btn.onclick=()=>{
   if(mode===+btn.dataset.flow)return;
   mode=+btn.dataset.flow;
   for(let i=0;i<3;i++)from[i]=values[8+i];
   transition=0;
   bar.querySelectorAll('[data-flow]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.flow===mode)));
   if(paused||reduce.matches)setPause(paused);
   else start();
 });
 sky.addEventListener('pointermove',e=>{
   if(paused||e.pointerType==='touch')return;
   const rect=sky.getBoundingClientRect();
   mouse.x=e.clientX-rect.left;mouse.y=e.clientY-rect.top;
   if(values[6]<.001){values[4]=mouse.x;values[5]=mouse.y;}
   mouse.goal=1;
 },{passive:true});
 sky.addEventListener('pointerleave',()=>{mouse.goal=0;});
 function lost(){
   if(!renderer)return;
   const useAlternate=renderer.name==='webgpu';
   renderer=null;side=0;
   const replacement=canvas.cloneNode(false);
   replacement.removeAttribute('width');replacement.removeAttribute('height');
   canvas.replaceWith(replacement);canvas=replacement;
   bar.hidden=true;
   if(useAlternate)init(false);
 }
 async function init(gpu){
   if(gpu){
     try{renderer=await (await import('./field-gpu.js?rev=20261221074442')).gpuField(canvas,lost);}
     catch(e){console.info('Using the alternate particle renderer',e.message);}
   }
   if(!renderer){
     try{renderer=(await import('./field-gl.js?rev=20261221074442')).glField(canvas,lost);}
     catch{return;}
   }
   canvas.dataset.renderer=renderer.name;
   values[0]=0;
   resize();button();
   if(renderer){bar.hidden=false;visibility();}
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visibility()}).observe(sky);
 new ResizeObserver(resize).observe(sky);
 document.addEventListener('visibilitychange',visibility);
 addEventListener('pageshow',visibility);
 await init(!!navigator.gpu);
}

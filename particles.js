// Project point samples along twisting ribbons, orbit bands and a terrain grid.
// No texture downloads, event logging or framework. Only visible frames run.
export function particles(canvas,icon){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)return;
 const sky=canvas.parentElement,bar=sky.querySelector('.motionBar');
 const stop=bar.querySelector('#stopField');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const {sin,cos,PI,exp}=Math;
 const tau=PI*2;
 const clamp=x=>Math.min(1,Math.max(0,x));
 const ease=x=>x*x*(3-2*x);
 let W,H,ratio,compact,points,clock=.4,last=0,paused=reduce.matches,visible=true,request;
 let weights=[0,0,1],from=[0,0,1],mode=2,transition=1;
 const mouse={x:-1000,y:-1000,size:0,goal:0};
 const ink=['#145dff','#246fff','#00a3fa','#563dfb','#8655fb','#175afa','#239bf1','#b562ef'];
 const buckets=Array.from({length:ink.length*7},()=>[]);
 function setup(){
   W=sky.clientWidth;H=sky.clientHeight;
   if(!W||!H)return;
   ratio=Math.min(devicePixelRatio||1,2);
   canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
   ctx.setTransform(ratio,0,0,ratio,0,0);
   compact=W<731;
   let seed=8417;
   const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
   const n=compact?310:Math.round(Math.min(930,W*.56));
   points=[];
   // Rows act like strands with independent phase and depth. Strays
   // around them keep the field legible even when it is not moving.
   for(let s=0;s<2;s++){
    for(let i=0;i<n;i++)for(let k=0;k<8;k++){
     const lane=i%37, u=(i+rand()*.63)/n;
     const loose=rand()<.25;
     const phi=(k+(lane%4)*.09+rand()*.35)*tau/8;
     const width=loose?1.15+rand()*1.34:.27+rand()*.78;
     const a=rand(),b=rand(),c=rand();
     const col=c<.06?7:c<.19?4:c<.36?3:c<.53?2:c<.68?6:s===0?0:5;
     const gx=(Math.floor(i/6)+.18*b)/Math.ceil(n/6),gy=(k*6+i%6+.08*a)/47;
     points.push({s,u,phi,k,width,a,b,col,loose,r:rand(),gx,gy});
    }
   }
   draw();
 }
 function draw(){
   if(!W||!H||!points)return;
   ctx.clearRect(0,0,W,H);
   const t=clock;
   const [waves,rings,grid]=weights;
   const amplitude=compact?.68:1;
   const radius=Math.max(78,Math.min(172,W*.12));
   for(const b of buckets)b.length=0;
   for(const p of points){
    const {s,u,phi,k,width,a,b,loose,col,r}=p;
    const flip=s?-1:1;
    const phase=u*tau*1.24+t*.27+s*1.74;
    const f=phi+phase*1.34;
    const d=cos(f)*width;
    const ripple=sin(t*.39+u*9.1+phi*.5);
    const v=u*.53-.043;
    let x=0,y=0,z=0,angle=0,color=col;
    if(waves){
      const anchor=compact?.194+.144*sin(u*5.8+t*.26+s*.58):.51-.292*sin(u*6.08-.84+t*.24+s*.22);
      const spread=compact?.071:.20;
      const left=v+(compact?.27*u:0)+.035*d+.017*ripple;
      const height=anchor+spread*width*(sin(f)*(.72+.28*sin(phase*1.5))+.16*cos(phase*3+phi))+(a-.5)*(loose?.24:.037);
      x+=waves*left;y+=waves*height;z+=waves*d;
      angle+=waves*(-1.01*cos(u*6.08-.84+t*.24+s*.22)+.27*sin(f));
    }
    if(rings){
      const spin=t*.16+u*tau;
      const ring=.55+.068*k+.06*width;
      const sy=sin(spin)*ring, sx=cos(spin)*ring;
      const spread=(loose?.065:.01);
      const X=compact?.16+.46*sx:.069+.241*sx+.034*d;
      const Y=compact?.24+.136*sy-.06*sx:.51+.49*sy-.23*sx;
      x+=rings*(X+(a-.5)*spread);
      y+=rings*(Y+(b-.5)*spread*2);z+=rings*sy;
      angle+=rings*spin;
    }
    if(grid){
      const h=p.gy,q=p.gx;
      const sweep=q*6.95+.52*sin(.35*t+s)+h*1.9-.76;
      const hill=.245*cos(sweep)+.068*sin(h*6.5+q*6.+.41*t);
      const spread=(h-.5)*(.59+.19*cos(q*7.4+t*.2+h));
      const drift=(loose&&r>.75)?(a-.5)*.46:0;
      x+=grid*(q*(compact?1.02:.53)-.04+(h-.5)*.12*cos(sweep)+drift*.12);
      y+=grid*(compact?.147+(hill+spread+drift)*.31:.51+hill+spread+drift);
      z+=grid*(.71*cos(h*4.42+q*2.5-t*.29));
      angle-=grid*.86*sin(sweep);
      if(grid>.42){
       const band=.44+.37*sin(h*3.8+q*5.11-t*.31-s*.9)+.25*(a-.5);
       color=band<.14?2:band<.41?0:band<.67?3:band<.8?4:7;
      }
    }
    x=(s?1-x:x)*W;y=(s?1-y:y)*H;
    if(x< -12||x>W+12||y< -12||y>H+12)continue;
    const side=Math.abs(x/W-.5), center=Math.abs(y/H-.485);
    const protect=compact?clamp((center-.187)*8.6):clamp((side-.235)*5.8+Math.max(0,center-.11)*2.9);
    const falloff=compact?clamp((.86-u)*3.45+grid+rings):clamp((.943-u)*4.8+rings);
    const ends=ease(clamp((.5-Math.abs(y/H-.5))*(compact?11:7)));
    let strength=(.24+.48*b+.36*r+.14*z)*ease(protect)*falloff*(loose?.72:1)*ends;
    let response=0;
    if(mouse.size>.01){
      const dx=x-mouse.x,dy=y-mouse.y;
      response=exp(-(dx*dx+dy*dy)/(radius*radius*.54))*mouse.size;
      x+=response*(dx*.65-flip*dy*.36);y+=response*(dy*.65+flip*dx*.36);
      strength+=response*.65;
    }
    if(strength<.055)continue;
    const weight=Math.min(6,Math.floor(strength*6));
    const len=(.63+2.8*r*r+(loose?1.12:.04))*(1+.27*z)*amplitude*(1+.92*response)*(1-grid*.69);
    const dx=cos(angle)*len,dy=sin(angle)*len;
    buckets[weight*ink.length+color].push(x,y,x+dx,y+dy);
   }
   ctx.lineCap='round';
   for(let i=0;i<buckets.length;i++){
     const b=buckets[i];
     if(!b.length)continue;
     const weight=Math.floor(i/ink.length);
     ctx.globalAlpha=.105+weight*.135;
     ctx.strokeStyle=ink[i%ink.length];
     ctx.lineWidth=amplitude*(.83+weight*.25);
     ctx.beginPath();
     for(let j=0;j<b.length;j+=4){ctx.moveTo(b[j],b[j+1]);ctx.lineTo(b[j+2],b[j+3]);}
     ctx.stroke();
   }
   ctx.globalAlpha=1;
 }
 function loop(now){
   request=0;
   if(!visible||document.hidden)return;
   if(now!==last){
     const delta=last?Math.min(64,now-last):16;
     last=now;
     if(!paused)clock+=delta/1000;
     transition=clamp(transition+delta/910);
     weights=from.map((v,i)=>v+((mode===i?1:0)-v)*ease(transition));
     mouse.size+=(mouse.goal-mouse.size)*(1-Math.exp(-delta/154));
     draw();
   }
   if(!paused||transition<1)start();
 }
 function start(){
   if(!request&&visible&&!document.hidden)request=requestAnimationFrame(loop);
 }
 function button(){
   const title=paused?'播放粒子':'暂停粒子';
   stop.title=title;stop.setAttribute('aria-label',title);stop.innerHTML=icon(paused?'play':'pause');
 }
 stop.onclick=()=>{
   paused=!paused;button();
   if(paused){mouse.goal=mouse.size=0;draw();}
   else start();
 };
 bar.querySelectorAll('[data-flow]').forEach(btn=>btn.onclick=()=>{
   if(mode===+btn.dataset.flow)return;
   mode=+btn.dataset.flow;
   from=weights.slice();transition=paused||reduce.matches?1:0;
   bar.querySelectorAll('[data-flow]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.flow===mode)));
   last=0;start();
 });
 sky.addEventListener('pointermove',e=>{
   if(paused||e.pointerType==='touch')return;
   const rect=sky.getBoundingClientRect();
   mouse.x=e.clientX-rect.left;mouse.y=e.clientY-rect.top;mouse.goal=1;
 });
 sky.addEventListener('pointerleave',()=>{mouse.goal=0;});
 const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)start()});
 observer.observe(sky);
 document.addEventListener('visibilitychange',start);
 new ResizeObserver(setup).observe(sky);
 bar.hidden=false;setup();button();if(!paused)start();
}

import {oakGeometry} from './grove.js?rev=20261220215000';
// A single command encoder carries scatter, indirect rendering, and optional asynchronous stats.
export async function createRenderer(canvas, {onStats, onError, lite}) {
  if (!navigator.gpu || !window.isSecureContext) throw Error('WebGPU 需要支持此功能的浏览器和安全连接');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw Error('浏览器没有提供 WebGPU 设备');
  const hasTimer=adapter.features.has('timestamp-query');
  const device=await adapter.requestDevice({requiredFeatures:hasTimer?['timestamp-query']:[]});
  device.lost.then(info=>{ if(info.reason!=='destroyed') onError('图形设备连接中断'); });
  device.addEventListener('uncapturederror',e=>{console.error(e.error.message);onError('渲染发生错误');});
  const ctx=canvas.getContext('webgpu');
  if (!ctx) throw Error('无法创建 WebGPU 画面');
  const fmt=navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({device,format:fmt,alphaMode:'opaque'});
  const response=await fetch(new URL('./field.wgsl?rev=20261220215000',import.meta.url),{cache:'no-cache'});
  if(!response.ok)throw Error('着色器暂时无法加载');
  const module=device.createShaderModule({code:await response.text(),label:'Meadow WGSL'});
  if(module.getCompilationInfo) {
    const report = await module.getCompilationInfo();
    const errors=report.messages.filter(m=>m.type==='error');
    if(errors.length) throw Error(errors.map(m=>m.lineNum+' '+m.message).join(' / '));
  }
  const samples=lite?1:4;
  const n=lite?576:896;
  const cell=.087;
  const distance=n*cell*.481;
  const U=GPUBufferUsage;
  function buffer(label,size,usage){return device.createBuffer({label,size,usage});}
  const uniforms=buffer('View',128,U.UNIFORM|U.COPY_DST);
  const instances=buffer('Blades',n*n*32,U.STORAGE);
  const flowers=buffer('Flower indices',n*n*4,U.STORAGE);
  const args=buffer('Two indirect draw commands',32,U.INDIRECT|U.STORAGE|U.COPY_DST|U.COPY_SRC);
  const initial=new Uint32Array([10,0,0,0,54,0,0,0]);
  const attach=(pipeline,entries)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:entries.map(([binding,buffer])=>({binding,resource:{buffer}}))});
  const scatter=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'scatter'}});
  const computeGroup=attach(scatter,[[0,uniforms],[1,instances],[2,flowers],[3,args]]);
  const oak=oakGeometry();
  const trees=buffer('Oak',oak.byteLength,U.VERTEX|U.COPY_DST);
  device.queue.writeBuffer(trees,0,oak);
  const treeLayout={arrayStride:32,attributes:[0,1].map(i=>({shaderLocation:i,format:'float32x4',offset:i*16}))};
  async function renderProgram(name,binds=[],topology='triangle-list') {
    const pipeline=await device.createRenderPipelineAsync({layout:'auto',label:name,
      vertex:{module,entryPoint:name+'VS',buffers:name==='oak'?[treeLayout]:[]},
      fragment:{module,entryPoint:name==='sky'?'skyFS':name==='land'?'landFS':'colorFS',targets:[{format:fmt}]},
      multisample:{count:samples},primitive:{topology},
      depthStencil:{depthWriteEnabled:name!=='sky',depthCompare:name==='sky'?'always':'less',format:'depth24plus'}});
    const group=attach(pipeline,[[0,uniforms],...binds]);
    return pass=>{pass.setPipeline(pipeline);pass.setBindGroup(0,group);};
  }
  const [sky,land,grass,bloom,tree]=await Promise.all([
    renderProgram('sky'),renderProgram('land'),renderProgram('blade',[[4,instances]],'triangle-strip'),
    renderProgram('flower',[[4,instances],[5,flowers]]),renderProgram('oak')]);
  const stats=buffer('Asynchronous counts',64,U.COPY_DST|U.MAP_READ);
  const timer=hasTimer?device.createQuerySet({type:'timestamp',count:4}):null;
  const timing=hasTimer?buffer('Timing',256,U.QUERY_RESOLVE|U.COPY_SRC):null;
  let waiting=false, stamp=-Infinity, depth, color, w=0,h=0;
  function resize(width,height) {
    if(width===w&&height===h)return;
    canvas.width=w=width;canvas.height=h=height;
    color?.destroy();depth?.destroy();
    const texture=format=>device.createTexture({size:[w,h],format,sampleCount:samples,usage:GPUTextureUsage.RENDER_ATTACHMENT});
    depth=texture('depth24plus');
    if(samples===4)color=texture(fmt);
  }
  function render(state,t,forceStats=false) {
    const {eye,yaw,pitch,fov,day,wind,direction,length,density,haze,flowers:flowerAmount,lod,seed,width,path}=state;
    const rad=Math.PI/180, fy=1/Math.tan(fov*rad*.5),fx=fy*h/w;
    const a=yaw*rad,b=pitch*rad,sy=Math.sin(a),cy=Math.cos(a),sp=Math.sin(b),cp=Math.cos(b);
    const windRad=direction*rad;
    const values=new Float32Array([
      ...eye,t,cy,0,-sy,fx, -sy*sp,cp,-cy*sp,fy, sy*cp,sp,cy*cp,day,
      cell,n,seed,density*.01,Math.sin(windRad),Math.cos(windRad),wind,length*.01,
      haze,flowerAmount,lod?1:0,distance,w,h,width*.005,path
    ]);
    const now=performance.now();
    const sample=!waiting&&(forceStats||now-stamp>420);
    const times=k=>hasTimer&&sample?{timestampWrites:{querySet:timer,beginningOfPassWriteIndex:k,endOfPassWriteIndex:k+1}}:{};
    device.queue.writeBuffer(uniforms,0,values);
    device.queue.writeBuffer(args,0,initial);
    const cmd=device.createCommandEncoder();
    const c=cmd.beginComputePass({label:'Scatter and cull',...times(0)});
    c.setPipeline(scatter);c.setBindGroup(0,computeGroup);c.dispatchWorkgroups(n/8,n/8);c.end();
    const screen=ctx.getCurrentTexture().createView();
    const pass=cmd.beginRenderPass({label:'Meadow',...times(2),
      colorAttachments:[{view:color?color.createView():screen,resolveTarget:color?screen:undefined,
        loadOp:'clear',clearValue:[.3,.45,.5,1],storeOp:color?'discard':'store'}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}});
    sky(pass);pass.draw(3);
    land(pass);pass.draw(384*384*6);
    tree(pass);pass.setVertexBuffer(0,trees);pass.draw(oak.length/8);
    grass(pass);pass.drawIndirect(args,0);
    bloom(pass);pass.drawIndirect(args,16);
    pass.end();
    if(sample) {
      cmd.copyBufferToBuffer(args,0,stats,0,32);
      if(timer) {
        cmd.resolveQuerySet(timer,0,4,timing,0);
        cmd.copyBufferToBuffer(timing,0,stats,32,32);
      }
    }
    device.queue.submit([cmd.finish()]);
    if(sample) {
      stamp=now;waiting=true;
      stats.mapAsync(GPUMapMode.READ).then(()=>{
        const data=stats.getMappedRange(), counters=new Uint32Array(data,0,8);
        const q=new BigUint64Array(data,32,4);
        const result={blades:counters[1],flowers:counters[5],candidates:n*n,
          scatter:hasTimer?Number(q[1]-q[0])/1e6:null,draw:hasTimer?Number(q[3]-q[2])/1e6:null};
        stats.unmap();
        onStats(result);
      }).catch(e=>console.warn(e)).finally(()=>waiting=false);
    }
    return sample;
  }
  return {render,resize,hasTimer,distance,n,cell,samples,adapter:adapter.info?.vendor||'WebGPU',
    idle:()=>device.queue.onSubmittedWorkDone(),destroy:()=>device.destroy()};
}

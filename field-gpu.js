// The vertex stage evaluates an analytic 3D point field. Each instance covers
// just its own anti-aliased capsule. The CPU updates three vec4 uniforms.
const code=`
struct Scene { viewport:vec4f, pointer:vec4f, weights:vec4f }
@group(0) @binding(0) var<uniform> scene:Scene;
struct Sprite {
 @builtin(position) clip:vec4f,
 @location(0) uv:vec2f,
 @location(1) radii:vec2f,
 @location(2) tint:vec4f
}
fn spectrum(k:f32)->vec3f{
 let cyan=vec3f(.02,.66,.97);
 let blue=vec3f(.065,.354,1.);
 let purple=vec3f(.353,.235,.985);
 let lilac=vec3f(.682,.365,.94);
 let mid=mix(blue,purple,smoothstep(.31,.67,k));
 return mix(mix(cyan,mid,smoothstep(.07,.33,k)),lilac,smoothstep(.66,.93,k));
}
@vertex fn vertexMain(@location(0) g:vec4f,@location(1) shape:vec4f,@location(2) random:vec4f,
                      @builtin(vertex_index) id:u32)->Sprite{
 let viewport=scene.viewport.xy;
 let pixel=1./scene.viewport.z;
 let small=scene.viewport.w;
 let amp=mix(1.,.72,small);
 let cursor=scene.pointer;
 let t=scene.weights.w;
 let s=g.x;let u=g.y;let phi=g.z;let k=g.w;
 let width=shape.x;let a=shape.y;let b=shape.z;let band=shape.w;
 let loose=random.x;let r=random.y;let q=random.z;let h=random.w;
 let waves=scene.weights.x;let rings=scene.weights.y;let grid=scene.weights.z;
 var x=0.;var y=0.;var z=0.;var angle=0.;
 var tint=spectrum(band);
 if(waves>0.) {
  let phase=u*7.79115+t*.27+s*1.74;
  let f=phi+phase*1.34;
  let span=u*.53-.043;
  let d=cos(f)*width;
  let ridge=u*6.08-.84+t*.24+s*.22;
  let peak=mix(.51-.292*sin(ridge),.194+.144*sin(u*5.8+t*.26+s*.58),small);
  x+=waves*(span+small*.27*u+.035*d+.017*sin(t*.39+u*9.1+phi*.5));
  y+=waves*(peak+mix(.2,.071,small)*width*(sin(f)*(.72+.28*sin(phase*1.5))+.16*cos(phase*3.+phi))+(a-.5)*mix(.037,.24,loose));
  z+=waves*d;
  angle+=waves*(-1.01*cos(ridge)+.27*sin(f));
 }
 if(rings>0.){
  let spin=t*.16+u*6.2831853;
  let ring=.55+.068*k+.06*width;
  let sy=sin(spin)*ring;let sx=cos(spin)*ring;
  let spread=mix(.01,.065,loose);
  x+=rings*(mix(.069+.241*sx+.034*cos(phi+u*10.44+t*.3618+s*2.33)*width,.16+.46*sx,small)+(a-.5)*spread);
  y+=rings*(mix(.51+.49*sy-.23*sx,.24+.136*sy-.06*sx,small)+(b-.5)*spread*2.);
  z+=rings*sy;
  angle+=rings*spin;
 }
 if(grid>0.){
  let sweep=q*6.95+.52*sin(.35*t+s)+h*1.9-.76;
  let hill=.245*cos(sweep)+.068*sin(h*6.5+q*6.+.41*t);
  let spread=(h-.5)*(.59+.19*cos(q*7.4+t*.2+h));
  let drift=select(0.,(a-.5)*.46,loose>.5 && r>.75);
  x+=grid*(q*mix(.53,1.02,small)-.04+(h-.5)*.12*cos(sweep)+drift*.12);
  y+=grid*(mix(.51,.147,small)+(hill+spread+drift)*mix(1.,.31,small));
  z+=grid*.71*cos(h*4.42+q*2.5-t*.29);
  angle-=grid*.86*sin(sweep);
  tint=mix(tint,spectrum(.44+.37*sin(h*3.8+q*5.11-t*.31-s*.9)+.25*(a-.5)),grid);
 }
 let trail=fract(t*.19+.12);
 let pulse=1.-smoothstep(.0,.085,abs(trail-(.5+(s-.5)*(.96-.9*u))));
 let brush=s*grid;
 let phase=q*7.4+h*1.7+.44*sin(.46*t)-1.34;
 let curl=q*12.1-h*3.6+t*.49;
 let widthAtQ=.26+.12*cos(q*9.+t*.32);
 let stroke=.24*cos(phase)+.086*sin(curl)+widthAtQ*(h-.5)+.044*sin(21.*h+q*6.+t*.65);
 let grain=(a-.5)*(.016+loose*.14);
 let span=mix(.49,1.03,small);
 x=mix(x,q*span-.035+.017*(b-.5),brush);
 y=mix(y,mix(.5,.13,small)+(stroke+grain)*mix(1.,.32,small),brush);
 let slope=-1.776*sin(phase)+1.041*cos(curl)-1.08*sin(q*9.+t*.32)*(h-.5)+.264*cos(21.*h+q*6.+t*.65);
 angle=mix(angle,atan(slope*mix(1.,.32,small)*viewport.y/(span*viewport.x)),brush);
 let pigment=clamp(h+.12*sin(q*5.-t*.42)+.08*(b-.5),0.,1.);
 let warm=mix(mix(vec3f(.22,.17,.71),vec3f(.78,.18,.55),smoothstep(.08,.54,pigment)),vec3f(1.,.52,.08),smoothstep(.46,.88,pigment));
 tint=mix(mix(vec3f(.04,.22,.63),vec3f(.13,.66,1.),h),warm,s);
 tint=mix(tint,vec3f(1.,.74,.29),pulse*.8);
 let xy=mix(vec2f(x,y),1.-vec2f(x,y),s);
 let safe=abs(xy-vec2f(.5,.485));
 let mask=smoothstep(0.,1.,mix((safe.x-.235)*5.8+max(0.,safe.y-.11)*2.9,(safe.y-.244)*9.6,small));
 let fade=clamp(mix((.943-u)*4.8+rings,(.86-u)*3.45+grid+rings,small),0.,1.);
 let ends=smoothstep(0.,1.,(.5-abs(y-.5))*mix(7.,11.,small));
 let diff=xy*viewport-cursor.xy;
 let response=exp(-dot(diff,diff)*cursor.w)*cursor.z;
 let twist=(1.-2.*s)*.36;
 let pos=xy*viewport+response*(diff*.65+vec2f(-diff.y,diff.x)*twist);
 let strength=clamp((.24+.48*b+.36*r+.14*z)*mask*fade*mix(1.,.72,loose)*ends+response*.65,0.,1.);
 let alpha=smoothstep(0.,.09,strength)*min(1.,.05+strength*(.98+.5*pulse-.52*brush));
 let len=(.63+2.8*r*r+loose*1.08+.04)*(1.+.27*z)*amp*(1.+.92*response)*(1.-grid*.69)+brush*amp*(4.+13.*r*r)*(1.-.74*loose);
 let radius=amp*(.5+.75*strength+.8*pulse*r+brush*(.25+1.31*a*a));
 let extent=radius+pixel*.78;
 let local=(vec2f(f32(id&1u),f32(id>>1u))*2.-1.)*vec2f(extent+len*.5,extent);
 let dir=vec2f(cos(angle),sin(angle));
 let corner=pos+dir*(len*.5+local.x)+vec2f(-dir.y,dir.x)*local.y;
 var out:Sprite;
 out.clip=vec4f((corner/viewport*2.-1.)*vec2f(1.,-1.),0.,1.);
 out.uv=local;
 out.radii=vec2f(len*.5,radius);
 out.tint=vec4f(tint,alpha);
 return out;
}
@fragment fn fragmentMain(i:Sprite)->@location(0) vec4f{
 let delta=vec2f(max(abs(i.uv.x)-i.radii.x,0.),i.uv.y);
 let edge=.72/scene.viewport.z;
 let coverage=1.-smoothstep(i.radii.y-edge,i.radii.y+edge,length(delta));
 return vec4f(i.tint.xyz,i.tint.a*coverage);
}`;

export async function gpuField(canvas,lost){
 if(!navigator.gpu)throw Error('WebGPU unavailable');
 const adapter=await navigator.gpu.requestAdapter();
 if(!adapter||adapter.info?.isFallbackAdapter)throw Error('No hardware adapter');
 const device=await adapter.requestDevice();
 const format=navigator.gpu.getPreferredCanvasFormat();
 const module=device.createShaderModule({code,label:'Studio particles'});
 const pipeline=await device.createRenderPipelineAsync({
  layout:'auto',primitive:{topology:'triangle-strip'},
  vertex:{module,entryPoint:'vertexMain',buffers:[{arrayStride:48,stepMode:'instance',
    attributes:[0,1,2].map(i=>({format:'float32x4',offset:i*16,shaderLocation:i}))}]},
  fragment:{module,entryPoint:'fragmentMain',targets:[{format,blend:{
   color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
   alpha:{srcFactor:'zero',dstFactor:'one'}
  }}]}
 });
 const context=canvas.getContext('webgpu');
 context.configure({device,format,alphaMode:'opaque'});
 const params=device.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bindGroup=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:params}}]});
 const verts=device.createBuffer({size:16*930*48,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});
 let count=0;
 device.lost.then(e=>{if(e.reason!=='destroyed')lost();});
 return {
   name:'webgpu',
   upload(data){
     count=data.length/12;
     device.queue.writeBuffer(verts,0,data);
   },
   draw(uniforms){
     device.queue.writeBuffer(params,0,uniforms);
     const encoder=device.createCommandEncoder();
     const pass=encoder.beginRenderPass({colorAttachments:[{
      view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[1,1,1,1]
     }]});
     pass.setPipeline(pipeline);pass.setVertexBuffer(0,verts);pass.setBindGroup(0,bindGroup);pass.draw(4,count);
     pass.end();
     device.queue.submit([encoder.finish()]);
   }
 };
}

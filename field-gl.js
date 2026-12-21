// Point sprites keep the header GPU-driven on browsers without WebGPU.
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 g;
layout(location=1) in vec4 shape;
layout(location=2) in vec4 noisePair;
uniform vec4 viewport;
uniform vec4 pointer;
uniform vec4 weights;
out vec4 tint;
out vec4 rect;
out vec2 direction;
vec3 spectrum(float c) {
 vec3 mid=mix(vec3(.065,.354,1.),vec3(.353,.235,.985),smoothstep(.31,.67,c));
 return mix(mix(vec3(.02,.66,.97),mid,smoothstep(.07,.33,c)),vec3(.682,.365,.94),smoothstep(.66,.93,c));
}
void main(){
 float s=g.x,u=g.y,phi=g.z,k=g.w,t=weights.w;
 float width=shape.x,a=shape.y,b=shape.z;
 float loose=noisePair.x,r=noisePair.y,q=noisePair.z,h=noisePair.w;
 float smallScreen=viewport.w,amp=mix(1.,.72,smallScreen);
 float waves=weights.x,rings=weights.y,grid=weights.z;
 vec2 xy=vec2(0.);
 float z=0.,angle=0.;
 vec3 ink=spectrum(shape.w);
 if(waves>0.) {
  float phase=u*7.79115+t*.27+s*1.74,f=phi+phase*1.34,d=cos(f)*width;
  float ridge=u*6.08-.84+t*.24+s*.22;
  float peak=mix(.51-.292*sin(ridge),.194+.144*sin(u*5.8+t*.26+s*.58),smallScreen);
  xy.x+=waves*(u*.53-.043+smallScreen*.27*u+.035*d+.017*sin(t*.39+u*9.1+phi*.5));
  xy.y+=waves*(peak+mix(.2,.071,smallScreen)*width*(sin(f)*(.72+.28*sin(phase*1.5))+.16*cos(phase*3.+phi))+(a-.5)*mix(.037,.24,loose));
  z+=waves*d;
  angle+=waves*(-1.01*cos(ridge)+.27*sin(f));
 }
 if(rings>0.){
  float spin=t*.16+u*6.283185,ring=.55+.068*k+.06*width;
  float sx=cos(spin)*ring,sy=sin(spin)*ring,spread=mix(.01,.065,loose);
  xy.x+=rings*(mix(.069+.241*sx+.034*cos(phi+u*10.44+t*.3618+s*2.33)*width,.16+.46*sx,smallScreen)+(a-.5)*spread);
  xy.y+=rings*(mix(.51+.49*sy-.23*sx,.24+.136*sy-.06*sx,smallScreen)+(b-.5)*spread*2.);
  z+=rings*sy;angle+=rings*spin;
 }
 if(grid>0.){
  float sweep=q*6.95+.52*sin(.35*t+s)+h*1.9-.76;
  float hill=.245*cos(sweep)+.068*sin(h*6.5+q*6.+.41*t);
  float spread=(h-.5)*(.59+.19*cos(q*7.4+t*.2+h));
  float drift=loose>.5&&r>.75?(a-.5)*.46:0.;
  xy.x+=grid*(q*mix(.53,1.02,smallScreen)-.04+(h-.5)*.12*cos(sweep)+drift*.12);
  xy.y+=grid*(mix(.51,.147,smallScreen)+(hill+spread+drift)*mix(1.,.31,smallScreen));
  z+=grid*.71*cos(h*4.42+q*2.5-t*.29);angle-=grid*.86*sin(sweep);
  ink=mix(ink,spectrum(.44+.37*sin(h*3.8+q*5.11-t*.31-s*.9)+.25*(a-.5)),grid);
 }
 float trail=fract(t*.19+.12);
 float pulse=1.-smoothstep(.0,.085,abs(trail-(.5+(s-.5)*(.96-.9*u))));
 float brush=s*grid;
 float phase=q*7.4+h*1.7+.44*sin(.46*t)-1.34;
 float curl=q*12.1-h*3.6+t*.49;
 float widthAtQ=.26+.12*cos(q*9.+t*.32);
 float stroke=.24*cos(phase)+.086*sin(curl)+widthAtQ*(h-.5)+.044*sin(21.*h+q*6.+t*.65);
 float grain=(a-.5)*(.016+loose*.14);
 float span=mix(.49,1.03,smallScreen);
 xy.x=mix(xy.x,q*span-.035+.017*(b-.5),brush);
 xy.y=mix(xy.y,mix(.5,.13,smallScreen)+(stroke+grain)*mix(1.,.32,smallScreen),brush);
 float slope=-1.776*sin(phase)+1.041*cos(curl)-1.08*sin(q*9.+t*.32)*(h-.5)+.264*cos(21.*h+q*6.+t*.65);
 angle=mix(angle,atan(slope*mix(1.,.32,smallScreen)*viewport.y/(span*viewport.x)),brush);
 float pigment=clamp(h+.12*sin(q*5.-t*.42)+.08*(b-.5),0.,1.);
 vec3 warm=mix(mix(vec3(.22,.17,.71),vec3(.78,.18,.55),smoothstep(.08,.54,pigment)),vec3(1.,.52,.08),smoothstep(.46,.88,pigment));
 ink=mix(mix(vec3(.04,.22,.63),vec3(.13,.66,1.),h),warm,s);
 ink=mix(ink,vec3(1.,.74,.29),pulse*.8);
 xy=mix(xy,1.-xy,s);
 vec2 safe=abs(xy-vec2(.5,.485));
 float mask=smoothstep(0.,1.,mix((safe.x-.235)*5.8+max(0.,safe.y-.11)*2.9,(safe.y-.244)*9.6,smallScreen));
 float fade=clamp(mix((.943-u)*4.8+rings,(.86-u)*3.45+grid+rings,smallScreen),0.,1.);
 float ends=smoothstep(0.,1.,(.5-abs(xy.y-.5))*mix(7.,11.,smallScreen));
 vec2 diff=xy*viewport.xy-pointer.xy;
 float response=exp(-dot(diff,diff)*pointer.w)*pointer.z;
 vec2 pos=xy*viewport.xy+response*(diff*.65+vec2(-diff.y,diff.x)*(1.-2.*s)*.36);
 float strength=clamp((.24+.48*b+.36*r+.14*z)*mask*fade*mix(1.,.72,loose)*ends+response*.65,0.,1.);
 tint=vec4(ink,smoothstep(0.,.09,strength)*min(1.,.05+strength*(.98+.5*pulse-.52*brush)));
 float len=(.63+2.8*r*r+loose*1.08+.04)*(1.+.27*z)*amp*(1.+.92*response)*(1.-grid*.69)+brush*amp*(4.+13.*r*r)*(1.-.74*loose);
 float radius=amp*(.5+.75*strength+.8*pulse*r+brush*(.25+1.31*a*a));
 direction=vec2(cos(angle),sin(angle));
 gl_Position=vec4(((pos+direction*len*.5)/viewport.xy*2.-1.)*vec2(1.,-1.),0.,1.);
 gl_PointSize=ceil((radius*2.+len)*viewport.z+2.);
 rect=vec4(gl_PointSize/viewport.z,len*.5,radius,.72/viewport.z);
}`;
const fragment=`#version 300 es
precision highp float;
in vec4 rect;
in vec4 tint;
in vec2 direction;
out vec4 color;
void main(){
 vec2 p=(gl_PointCoord-.5)*rect.x;
 float d=length(p-direction*clamp(dot(direction,p),-rect.y,rect.y));
 color=vec4(tint.rgb,tint.a*(1.-smoothstep(rect.z-rect.w,rect.z+rect.w,d)));
}`;
export function glField(canvas,lost){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false});
 if(!gl)throw Error('No hardware canvas');
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const uniforms=['viewport','pointer','weights'].map(name=>gl.getUniformLocation(program,name));
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 for(let i=0;i<3;i++){
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,16*i);
 }
 gl.clearColor(1,1,1,1);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 let count=0;
 canvas.addEventListener('webglcontextlost',lost,{once:true});
 return {
  name:'webgl2',
  upload(data){
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   count=data.length/12;
  },
  draw(values){
   for(let i=0;i<3;i++)gl.uniform4fv(uniforms[i],values,4*i,4);
   gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
   gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,count);
  }
 };
}

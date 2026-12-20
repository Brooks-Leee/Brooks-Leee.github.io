// World axes: +X right, +Y up, +Z forward. Lengths in metres.
struct View {
  eye: vec4f,      // xyz, simulation seconds
  right: vec4f,    // xyz, horizontal focal scale
  up: vec4f,       // xyz, vertical focal scale
  front: vec4f,    // xyz, daylight mix
  grid: vec4f,     // cell size, side count, seed, fractional density
  wind: vec4f,     // xz direction, amplitude, blade length
  style: vec4f,    // haze, flowers, LOD overlay, distance
  size: vec4f,     // physical pixels, blade width, path width
}
struct Tuft {
  root: vec4f,
  mix: vec4f,
}
struct Draw {
  vertices: u32,
  count: atomic<u32>,
  start: u32,
  base: u32,
}
@group(0) @binding(0) var<uniform> v: View;
@group(0) @binding(1) var<storage,read_write> bladesOut: array<Tuft>;
@group(0) @binding(2) var<storage,read_write> flowersOut: array<u32>;
@group(0) @binding(3) var<storage,read_write> args: array<Draw>;
@group(0) @binding(4) var<storage,read> blades: array<Tuft>;
@group(0) @binding(5) var<storage,read> flowers: array<u32>;

const TAU=6.2831853;
fn hash32(k:u32)->u32 {
  var s=k*747796405u+2891336453u;
  let w=((s >> ((s>>28u)+4u))^s)*277803737u;
  return (w>>22u)^w;
}
fn unit(k:u32)->f32 { return f32(hash32(k)>>8u)*(1.0/16777216.0); }
fn noise(p:vec2f)->f32 {
  let ip=bitcast<vec2u>(vec2i(floor(p)));
  let k=ip.x*198491317u+ip.y*6542989u;
  let f=fract(p);
  let b=f*f*(3.-2.*f);
  return mix(mix(unit(k),unit(k+198491317u),b.x),mix(unit(k+6542989u),unit(k+205034306u),b.x),b.y);
}
fn ground(p:vec2f)->f32 {
  let x=p.x;
  let z=p.y;
  return .48*sin(z*.27+x*.135)+.26*sin(x*.42-z*.06)+.06*sin(z*.67+x*.78)
       + .52*sin(.26*x+.13*z+1.45)*sin(.15*z)
       + (1.4+1.5*sin(.108*x-.141*z))*smoothstep(8.,38.,z)
       + (1.6+1.7*cos(.11*x+.07*z))*smoothstep(8.,30.,abs(x));
}
fn road(p:vec2f)->f32 {
  let z=p.y;
  let cx=1.25+1.85*sin(z*.31+1.8)+.9*sin(z*.63-.3)+.14*z;
  return abs(p.x-cx)*.88+noise(p*2.1)*.12+noise(p*.94)*.18;
}
fn openField(p:vec2f)->f32 {
  if(v.size.w<.01){return 1.;}
  return smoothstep(v.size.w*.36,v.size.w*.78+.22,road(p));
}
fn project(p:vec3f)->vec4f {
  let d=p-v.eye.xyz;
  let z=dot(d,v.front.xyz);
  return vec4f(dot(d,v.right.xyz)*v.right.w, dot(d,v.up.xyz)*v.up.w, z*1.00024-.045,z);
}
fn sun()->vec3f { return normalize(vec3f(.645,.14+.28*v.front.w,1.)); }
fn sunTint()->vec3f {return mix(vec3f(1.,.62,.27),vec3f(1.,.96,.77),v.front.w);}
fn mist()->vec3f {return mix(vec3f(.98,.75,.55),vec3f(.8,.883,.91),v.front.w);}
fn haze(rgb:vec3f, pos:vec3f, dist:f32)->vec3f {
  let toward=max(0.,dot(normalize(pos-v.eye.xyz),sun()));
  let amount=1.-exp(-.022*dist*v.style.x);
  let rim=pow(toward,20.)*.2;
  return mix(rgb,mist()+sunTint()*rim,amount)+sunTint()*pow(toward,48.)*.073;
}
const OAK=vec2f(6.6,13.2);
fn lightField(p:vec2f)->f32 {
  let s=sun();
  let q=p-OAK+3.4*s.xz/s.y;
  let along=dot(q,normalize(s.xz));
  let radial=length(vec2f(along*s.y*1.65,dot(q,normalize(vec2f(-s.z,s.x)))));
  let shadow=(1.-smoothstep(1.4,4.1,radial))*(.65+.35*noise(p*2.2));
  let sunlit=.50+.50*smoothstep(.24,.78,noise(p*.119)+.13*sin(.53*p.x-.25*p.y));
  return sunlit*(1.-.75*shadow);
}
fn variation(p:vec2f)->f32 {
  return noise(p*.35)*.52+noise(p*1.15)*.28+noise(p*.063)*.2;
}

// One slot at most per candidate. Each output buffer has room for all cells.
// Instance counters live in the indirect commands, so no CPU readback gates drawing.
@compute @workgroup_size(8,8)
fn scatter(@builtin(global_invocation_id) id:vec3u) {
  let n=u32(v.grid.y);
  if(id.x>=n || id.y>=n){return;}
  let cell=vec2i(id.xy)+vec2i(floor(v.eye.xz/v.grid.x))-vec2i(i32(n/2u));
  let bits=bitcast<vec2u>(cell);
  let k=hash32(bits.x*198491317u+bits.y*6542989u+u32(v.grid.z));
  let p=(vec2f(cell)+vec2f(unit(k),unit(k+1u)))*v.grid.x;
  let d=length(v.eye.xz-p);
  if(d>v.style.w || d<.13){return;}
  let lod=smoothstep(4.,v.style.w,d);
  let keep=1.-.77*lod;
  if(unit(k+2u)>=keep*v.grid.w){return;}
  let root=vec3f(p.x,ground(p)-.026,p.y);
  let q=project(root+vec3f(0.,v.wind.w*.46,0.));
  let margin=v.wind.w*1.25+.1;
  if(q.w < -margin || abs(q.x)>q.w+margin*v.right.w || abs(q.y)>q.w+margin*v.up.w){return;}
  let path=openField(p);
  if(unit(k+3u)>path*.99+.004){return;}
  let fade=1.-smoothstep(v.style.w*.78,v.style.w,d);
  let r=unit(k+4u);
  let col=variation(p);
  let lengthScale=(.52+.58*r+.27*col)*(.14+.86*path)*fade;
  let index=atomicAdd(&args[0].count,1u);
  let a=unit(k+5u);
  bladesOut[index]=Tuft(vec4f(root,lengthScale*v.wind.w),vec4f(a,col,unit(k+6u),lod));
  let cluster=smoothstep(.42,.82,noise(.62*p+vec2f(5.42,7.3)));
  if(unit(k+7u)<v.style.y*(.003+.088*cluster) && d<19. && fade>.8 && r>.36){
    let j=atomicAdd(&args[1].count,1u);
    flowersOut[j]=index;
  }
}

struct SkyVertex { @builtin(position) pos:vec4f, @location(0) dir:vec3f }
@vertex fn skyVS(@builtin(vertex_index) id:u32)->SkyVertex {
  let q=vec2f(f32(id & 1u)*4.-1.,f32(id >> 1u)*4.-1.);
  return SkyVertex(vec4f(q,.99999,1.),v.front.xyz+q.x*v.right.xyz/v.right.w+q.y*v.up.xyz/v.up.w);
}
fn ridge(p:f32,k:f32)->f32 {
 let x=p*2.8+k*14.51;
 return noise(vec2f(x,.7))*.119+noise(vec2f(3.75*x,k))*.058+
        noise(vec2f(x*9.8,3.))*.022+noise(vec2f(x*38.,1.1))*.009+noise(vec2f(x*101.,1.1))*.004;
}
@fragment fn skyFS(in:SkyVertex)->@location(0) vec4f{
 let dir=normalize(in.dir);
 let angle=atan2(dir.x,dir.z);
 let y=dir.y;
 let daylight=v.front.w;
 let warm=sunTint();
 let tint=mist();
 let above=smoothstep(-.035,.58,y);
 let sd=length(dir-sun());
 let glow=exp(-sd*4.5);
 let skyColor=mix(vec3f(.09,.26,.48),vec3f(.13,.405,.72),daylight);
 var c=mix(tint,skyColor,pow(above,.65));
 // Layered cirrus
 let uv=dir.xz/(max(y,.008)+.08)*vec2f(.59,1.7);
 var cloud=noise(uv)*.5+noise(uv*2.1)*.27+noise(uv*5.2)*.16+noise(uv*11.)*.07;
 cloud=smoothstep(.48,.77,cloud)*smoothstep(.01,.22,y);
 c=mix(c,mix(vec3f(.97,.688,.48),vec3f(1.),daylight),cloud*.81);
 c+=warm*(glow*.68+.3*exp(-sd*14.));
 let disk=1.-smoothstep(.024,.026,sd);
 c=mix(c,vec3f(1.,1.,.91),disk);
 if(y<.34){
  for(var i=0; i<4; i++){
    let k=f32(i);
    let h=ridge(angle, k+9.)*(1.-k*.135)+.096-.045*k-.118*exp(-pow(abs(angle-.56)*2.9,2.));
    let alpha=1.-smoothstep(h-.0014,h+.0014,y);
    let lit=noise(vec2f(angle*24.+k,y*4.))*smoothstep(.0,.052,y-h+.057);
    let layer=mix(vec3f(.135,.24,.27),tint,.82-.16*k)+lit*.056+warm*glow*(.3-.047*k);
    c=mix(c,layer,alpha);
  }
 }
 return vec4f(c,1.);
}

struct ColorVertex { @builtin(position) pos:vec4f, @location(0) rgb:vec3f }
struct LandVertex { @builtin(position) pos:vec4f, @location(0) rgb:vec3f, @location(1) terrain:vec3f }
@vertex fn landVS(@builtin(vertex_index) index:u32)->LandVertex{
 let corners=array<vec2f,6>(vec2f(0,0),vec2f(0,1),vec2f(1,0),vec2f(1,0),vec2f(0,1),vec2f(1,1));
 let cell=index/6u;
 let p=(vec2f(f32(cell%384u),f32(cell/384u))+corners[index%6u])*.25-vec2f(48,14);
 let h=ground(p);
 let d=distance(p,v.eye.xz);
 let dist=smoothstep(12.,42.,d);
 let world=vec3f(p.x,h,p.y);
 let path=openField(p);
 let tone=lightField(p);
 let day=v.front.w;
 let soil=mix(vec3f(.315,.216,.121),vec3f(.85,.7,.5),noise(p*3.)*.31+tone*.61);
 let grass=mix(vec3f(.101,.167,.065),mix(vec3f(.435,.48,.174),vec3f(.315,.496,.225),day),dist)*(.58+.53*tone);
 var rgb=mix(soil,grass,smoothstep(.13,.96,path+.22*noise(p*11.)));
 rgb*=.76+.22*noise(p*1.08)+.18*noise(p*13.46);
 return LandVertex(project(world),haze(rgb,world,d),vec3f(p,(1.-path)*(1.-smoothstep(7.,27.,d))));
}
@fragment fn landFS(i:LandVertex)->@location(0) vec4f {
 let p=i.terrain.xy;
 var rgb=i.rgb;
 if(i.terrain.z>.001){
   let grit=noise(p*51.)*.09+noise(p*14.3)*.11-.1;
   let g=p*5.;
   let j=floor(g);
   let salt=noise(j*7.49);
   let xy=fract(g)-vec2f(.27+.46*noise(j+.7),.26+.49*noise(j+3.4));
   let d=length(xy*vec2f(.85,1.2));
   let stone=(1.-smoothstep(.172,.209,d))*smoothstep(.65,.97,salt);
   rgb+=i.terrain.z*(vec3f(1.,.93,.79)*grit+stone*(xy.y*1.65-.024));
 }
 return vec4f(rgb,1.);
}

fn push(p:vec2f,a:f32)->vec2f {
 let t=v.eye.w*TAU*.1;
 let u=dot(v.wind.xy,p);
 let across=dot(vec2f(-v.wind.y,v.wind.x),p);
 let wave=sin(1.53*u-t*4.+sin(across*.71)*1.63)+sin(.71*u-t*2.+across*.46)*.7;
 let gleam=sin(4.5*u+1.4*across-t*6.+a*2.);
 let swish=.32+.205*wave+.052*gleam;
 return v.wind.xy*v.wind.z*swish+.236*vec2f(sin(a*TAU),cos(a*TAU));
}
fn bent(p:vec3f, length:f32, sideways:vec2f, t:f32)->vec3f {
 let reach=sideways*inverseSqrt(1.+dot(sideways,sideways));
 let lean=dot(reach,reach);
 let b=t*t;
 return p+length*vec3f(reach.x*b,t-.6*lean*t*b,reach.y*b);
}
@vertex fn oakVS(@location(0) offset:vec4f,@location(1) color:vec4f)->ColorVertex{
 var p=vec3f(OAK.x,ground(OAK),OAK.y)+offset.xyz;
 let sway=push(p.xz,.12)*p.y*p.y*(.0017+.0028*offset.w);
 p+=vec3f(sway.x,offset.w*.01*v.wind.z*sin(p.x*4.+v.eye.w*TAU*.5),sway.y);
 let rim=smoothstep(3.,5.1,offset.y+.53*offset.x);
 let rgb=color.rgb*mix(vec3f(1.19,1.,.76),vec3f(.87,1.16,1.),v.front.w)+rim*sunTint()*(.06+color.g*.36);
 return ColorVertex(project(p),haze(rgb,p,distance(p,v.eye.xyz)*.72));
}
@vertex fn bladeVS(@builtin(vertex_index) id:u32,@builtin(instance_index) idx:u32)->ColorVertex{
 let item=blades[idx];
 let root=item.root.xyz;
 let len=item.root.w;
 let a=item.mix.x;
 let tone=item.mix.y;
 let rnd=item.mix.z;
 let lod=item.mix.w;
 let side=f32(id&1u)*2.-1.;
 let t=f32(id>>1u)*.25;
 let dir=push(root.xz,a);
 var world=bent(root,len,dir,t);
 let rot=a*TAU;
 let d=length(root-v.eye.xyz);
 let w=v.size.z*(.54+.85*rnd)*(1.+lod*1.35)*(1.-t*t)*(.71+len*.6);
 let facing=vec3f(cos(rot),0.,sin(rot));
 let signFacing=select(-1.,1.,dot(v.right.xyz,facing)>0.);
 world+=side*w*(.51*facing+v.right.xyz*signFacing*.52);
 let day=v.front.w;
 let weight=smoothstep(.36,.82,tone+.14*rnd);
 let top=mix(mix(vec3f(.38,.61,.217),vec3f(.29,.637,.24),day),mix(vec3f(.96,.78,.265),vec3f(.77,.85,.34),day),weight);
 let bottom=mix(vec3f(.052,.114,.061),vec3f(.174,.26,.052),weight);
 let shine=.5+.5*sin(22.*dir.x+dir.y*12.+a*1.8);
 let litPatch=lightField(root.xz);
 let lum=(.37+.71*litPatch)*(.74+.42*rnd+.09*side);
 var rgb=mix(bottom,top,pow(t,.93))*lum;
 rgb+=sunTint()*(pow(t,3.)*(.06+.27*shine*(.4+weight))+.09*weight*t)*litPatch;
 if(v.style.z>.5){rgb=mix(vec3f(.09,.78,.52),vec3f(1.,.27,.12),lod)*(.4+.6*t);}
 return ColorVertex(project(world),haze(rgb,world,d));
}
@vertex fn flowerVS(@builtin(vertex_index) id:u32,@builtin(instance_index) idx:u32)->ColorVertex{
 let blade=blades[flowers[idx]];
 let root=blade.root.xyz;
 let a=blade.mix.x;
 let rnd=blade.mix.z;
 let dir=push(root.xz,a);
 let tip=bent(root,blade.root.w*1.11,dir,1.);
 let radius=(.023+rnd*.03)*(.8+v.wind.w*.4);
 var world=tip;
 let white=vec3f(1.,.975,.84);
 var petal=select(white,vec3f(1.,.625,.061),rnd<.31);
 if(rnd>.92){petal=vec3f(1.,.29,.107);}
 let q=id%6u;
 let segment=id/6u;
 let corners=array<vec2f,6>(vec2f(-1,0),vec2f(1,0),vec2f(1,1),vec2f(-1,0),vec2f(1,1),vec2f(-1,1));
 let xy=corners[q];
 let right=v.right.xyz;
 let up=normalize(v.up.xyz+vec3f(0.,0.,.75*sin(a*TAU)));
 var c=vec3f(.36,.46,.082);
 if(segment==0u){
  world=mix(bent(root,blade.root.w,dir,.78),tip,xy.y)+.002*xy.x*right;
 }else{
  let rad=f32(segment)*TAU/7.+a*TAU;
  let axis=right*cos(rad)+up*sin(rad);
  let lateral=right*sin(rad)-up*cos(rad);
  if(segment==8u){
   world+=radius*(right*xy.x+up*(xy.y*2.-1.))*.24-.005*v.front.xyz;
   c=vec3f(1.,.592,.036);
  }else{
   let cornersPetal=array<vec2f,6>(vec2f(0,0),vec2f(.35,.61),vec2f(0,1),vec2f(0,0),vec2f(0,1),vec2f(-.35,.61));
   let k=cornersPetal[q];
   world+=radius*(axis*k.y+lateral*k.x);
   c=petal*(.82+.23*k.y);
  }
 }
 return ColorVertex(project(world),haze(c,world,distance(tip,v.eye.xyz)));
}
@fragment fn colorFS(i:ColorVertex)->@location(0) vec4f{return vec4f(i.rgb,1.);}

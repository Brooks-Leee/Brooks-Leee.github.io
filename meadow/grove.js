// A deterministic, low-poly tree. All vertex positions are relative to the root.
// The leaf cards and branches sway in the same field as the meadow.
export function oakGeometry() {
  let seed=2931;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const cos=Math.cos,sin=Math.sin,tau=2*Math.PI, data=[];
  const scale=(v,k)=>v.map(x=>x*k),add=(a,b)=>a.map((x,i)=>x+b[i]);
  const unit=v=>scale(v,1/Math.hypot(...v));
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const vertex=(p,c,s=0)=>data.push(...p,s,...c,1);
  function stick(start,end,r,R){
    const d=unit(add(end,scale(start,-1)));
    const u=unit(cross(d,Math.abs(d[0])>.88?[0,1,0]:[1,0,0])),v=cross(d,u);
    const sides=r>.11?8:5;
    const off=i=>add(scale(u,cos(i*tau/sides)),scale(v,sin(i*tau/sides)));
    for(let i=0;i<sides;i++) {
      const a=off(i),b=off(i+1);
      const color=scale([.25,.152,.092],.53+.28*rnd()+.55*Math.max(0,a[0]*.6+a[2]*.8));
      const x=add(start,scale(a,r)),y=add(start,scale(b,r)),z=add(end,scale(b,R)),w=add(end,scale(a,R));
      for(const p of [x,y,z,z,w,x])vertex(p,color);
    }
  }
  function crown(p,r){
    const phi=rnd()*tau;
    for(let j=0;j<325;j++){
      const t=phi+2.399963*j;
      const y=2*rnd()-1,xz=Math.sqrt(1-y*y);
      const k=r*(.63+.42*rnd());
      const dx=xz*cos(t),dz=xz*sin(t);
      const pos=add(p,[k*dx*1.18,k*y*.73,k*dz]);
      const l=Math.max(0,.46*y+.44*dx+.64*dz+.16);
      const edge=Math.pow(l,2);
      const lit=.72+.36*rnd()+.12*(pos[1]-3.65);
      const col=scale([.092+.26*l+.51*edge,.158+.25*l+.27*edge,.07+.03*l+.017*edge],lit);
      const s=(.055+.12*rnd())*(.58+.48*r);
      const a=rnd()*tau;
      const x=[s*cos(a),s*sin(a),s*(rnd()-.5)],z=[-s*sin(a),s*cos(a),s*(rnd()-.5)];
      for (const v of [x,z,scale(add(x,z),-.88)])vertex(add(pos,v),col,1);
    }
  }
  const A=[0,-.26,0],B=[-.05,.52,.04],C=[.21,1.54,0],D=[.01,2.16,.12];
  stick(A,B,.37,.23);stick(B,C,.23,.184);stick(C,D,.185,.142);
  for(let i=0;i<6;i++)stick([0,.33,0],[.68*cos(i),-.08,.69*sin(i)],.18,.038);
  for(let i=0;i<12;i++){
    const angle=i*2.39996;
    const start=i<4?C:D;
    const r=i>8?.52+rnd()*.59:1.41+.67*rnd();
    const end=[cos(angle)*r,2.75+.15*i+rnd()*.31,sin(angle)*r];
    const elbow=add(scale(add(start,end),.5),[rnd()*.32-.16,-.26,rnd()*.2-.1]);
    stick(start,elbow,.122,.074);stick(elbow,end,.084,.038);
    crown(end,.83+.25*rnd());
    for(let j=0;j<4;j++){
      const a=angle+j*1.57, len=.67+rnd()*.74;
      const tip=add(end,[len*cos(a),rnd()*.85-.21,len*sin(a)]);
      stick(j===0?elbow:end,tip,.039,.013);
      crown(tip,.56+rnd()*.39);
    }
  }
  return new Float32Array(data);
}

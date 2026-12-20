// View-space metres (X right, Y up, Z forward). The viewport is always 16:9.
export const cameras=[
  {eye:[-.3,2.2,-4],yaw:0,pitch:-6.6,fov:52},
  {eye:[-.71,.4,-1.6],yaw:15,pitch:-2,fov:49},
  {eye:[-3.68,6.4,-6.6],yaw:24,pitch:-17,fov:57}
];
export const looks=[
  {wind:.88,direction:80,day:.10,haze:.71},
  {wind:.42,direction:52,day:1,haze:.66},
  {wind:1.86,direction:252,day:.42,haze:1.04}
];
export const defaults={cam:0,...cameras[0],...looks[0],length:56,density:96,flowers:1.19,
  lod:0,seed:1337,width:4.1,path:1.38,paused:0,ms:1230};
// Integer packing avoids locale-specific decimal notation and long URLs.
export const bounds={
  cam:[0,2,1],yaw:[-56,56,10],pitch:[-45,21,10],fov:[30,76,1],
  wind:[0,2,100],direction:[0,360,1],day:[0,1,100],
  density:[0,100,1],length:[12,110,1],width:[1,8,10],
  flowers:[0,2,100],haze:[0,1.8,100],path:[0,3,100],seed:[1,9999,1],
  lod:[0,1,1],paused:[0,1,1],ms:[0,9999,1]
};
export function clamp(key,x){
  const [min,max,scale]=bounds[key];
  return Number.isFinite(x)?Math.round(Math.min(max,Math.max(min,x))*scale)/scale:defaults[key];
}
export function pack(state,t) {
  const s={...state,ms:Math.round(t*1000)%10000};
  return '#v1='+Object.entries(bounds).map(([k,[,,scale]])=>Math.round(clamp(k,s[k])*scale)).join(',');
}
export function unpack(hash){
  if(!hash)return {...defaults};
  const fields=Object.entries(bounds);
  const data=hash.slice(4).split(',');
  if(!hash.startsWith('#v1=')||data.length!==fields.length||!data.every(v=>/^-?\d{1,4}$/.test(v)))return null;
  const s={};
  for(let i=0;i<fields.length;i++){
    const [key,[min,max,scale]]=fields[i];
    const value=Number(data[i])/scale;
    if(value<min||value>max)return null;
    s[key]=value;
  }
  s.eye=cameras[s.cam].eye;
  return s;
}

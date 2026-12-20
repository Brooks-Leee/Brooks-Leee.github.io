const storageKey='brooks:shortcut:v1';
export const threadOK=id=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id||'');
const valid=id=>/^[A-Za-z0-9_-]{15,90}$/.test(id||'');
const keys=['desk','talk','log','book','thread','name'];
function parse(text){
  const params=new URLSearchParams(text);
  return Object.fromEntries(keys.map(k=>[k,params.get(k)])
    .filter(([k,v])=>k==='thread'?threadOK(v):k==='name'?v&&/^[\u3400-\u9fffA-Za-z0-9 _·，。-]{1,48}$/.test(v):valid(v)));
}
export function shortcuts(){
  let values=parse(location.hash.substring(1));
  try{
    if(values.desk)localStorage.setItem(storageKey,new URLSearchParams(values).toString());
    else values=parse(localStorage.getItem(storageKey)||'');
  }catch{/* The private bookmark still works if device storage is unavailable. */}
  return values;
}
export function forget(){
  try{localStorage.removeItem(storageKey);}catch{}
  history.replaceState(null,'',location.pathname);
}
export function personalURL(values){
  const url=new URL('./',location.href);
  if(values.desk)url.hash=new URLSearchParams(values).toString();
  return url.href;
}
export const folderURL=id=>valid(id)?'https://drive.google.com/drive/folders/'+id:'https://drive.google.com/drive/search?q=Brooks%20Studio';
export const itemURL=(id,parent)=>valid(id)?'https://drive.google.com/file/d/'+id+'/view':folderURL(parent);

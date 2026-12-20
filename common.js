const icons=new URL('./assets/ui.svg?rev=20261220224950',import.meta.url);
export const $=id=>document.getElementById(id);
export const icon=id=>`<svg class="ico" aria-hidden="true"><use href="${icons}#${id}"/></svg>`;
export function notice(text){
  const bar=$('toast');
  bar.textContent=text;
  bar.hidden=false;
  clearTimeout(notice.timer);
  notice.timer=setTimeout(()=>bar.hidden=true,3100);
}
function buildDialog(){
  const el=document.createElement('dialog');
  el.id='send';
  el.setAttribute('aria-labelledby','sendTitle');
  el.innerHTML=`<div class="dialogHead"><strong id="sendTitle"></strong>
    <button type="button" class="square" aria-label="关闭" id="dismiss">${icon('close')}</button></div>
    <div id="qrBox"></div><p id="sendNote"></p>
    <input id="shareAddress" readonly aria-label="链接">
    <div class="dialogActions">
      <button class="btn" id="systemShare">${icon('share')} 分享</button>
      <button class="btn bright" id="copyAddress">${icon('link')} 复制链接</button>
    </div><small role="status" id="copyStatus"></small>`;
  document.body.append(el);
  $('dismiss').onclick=()=>el.close();
  el.addEventListener('click',e=>{
    if(e.target!==el)return;
    const b=el.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)el.close();
  });
  const box=$('shareAddress');
  box.onclick=()=>box.select();
  $('copyAddress').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(box.value);
      $('copyStatus').textContent='已复制到剪贴板';
    }catch{
      box.focus();box.select();
      $('copyStatus').textContent=document.execCommand('copy')?'已复制到剪贴板':'请长按或按 Ctrl+C 复制选中的链接';
    }
  };
  $('systemShare').hidden=typeof navigator.share!=='function';
  $('systemShare').onclick=async()=>{
    try{await navigator.share({title:document.title,url:box.value});}
    catch(e){if(e.name!=='AbortError')$('copyStatus').textContent='请改用复制链接';}
  };
  return el;
}
export function share(url,title,note) {
  const el=$('send')||buildDialog();
  $('sendTitle').textContent=title;
  $('sendNote').textContent=note;
  $('copyStatus').textContent='';
  $('shareAddress').value=url;
  const box=$('qrBox');
  box.replaceChildren();
  try {
    const code=window.qrcode(0,'M');
    code.addData(url,'Byte');
    code.make();
    const n=code.getModuleCount(), size=6;
    const cv=document.createElement('canvas');
    cv.width=cv.height=(n+8)*size;
    cv.setAttribute('aria-label','在另一台设备上扫码打开');
    const ctx=cv.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
    ctx.fillStyle='#0a0d08';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)
      if(code.isDark(y,x))ctx.fillRect((x+4)*size,(y+4)*size,size,size);
    box.append(cv);
  } catch {box.textContent='二维码暂不可用，请复制下方链接';}
  el.showModal();
}

// Compare only this site's own revision. Never pass the private bookmark or a
// scene fragment to the server. Do not reload an active experiment automatically.
const build=document.documentElement.dataset.build;
let last=0,checking=false;
async function checkBuild(){
  if(!build || checking || document.hidden || Date.now()-last<45000)return;
  last=Date.now();checking=true;
  try{
    const url=new URL('./version.json',import.meta.url);
    url.searchParams.set('check',Math.floor(last/60000));
    const res=await fetch(url,{cache:'no-store'});
    if(!res.ok)return;
    const {revision}=await res.json();
    if(!/^\d{12,14}$/.test(revision)||revision<=build)return;
    const page=new URL(location.href);
    if(page.searchParams.get('v')===revision)return;
    page.searchParams.set('v',revision);
    if(document.body.classList.contains('home')&&!$('send')?.open)location.replace(page);
    else {
      const link=$('update');
      if(link){
        link.hidden=false;
        link.onclick=()=>{page.hash=location.hash;location.replace(page)};
      }
    }
  }catch{/* An offline or unavailable version endpoint never blocks viewing. */}
  finally{checking=false;}
}
addEventListener('pageshow',checkBuild);
document.addEventListener('visibilitychange',checkBuild);
addEventListener('focus',checkBuild);
setInterval(checkBuild,240000);

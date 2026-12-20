import {$,icon,share,notice} from './common.js?rev=20261220230317';

import {shortcuts,forget,personalURL,folderURL,itemURL} from './profile.js?rev=20261220230317';
let profile;
function setBooks(){
  profile=shortcuts();
  const {desk,talk,log,book,thread}=profile;
  document.querySelectorAll('[data-shelf]').forEach(a=>a.href=folderURL(desk));
  const archive=talk?folderURL(talk):'https://drive.google.com/drive/search?q='+encodeURIComponent('项目对话');
  document.querySelectorAll('[data-talk]').forEach(a=>a.href=archive);
  $('newTalk').href=log?itemURL(log,talk):archive;
  $('book').href=itemURL(book,desk);
  $('resume').href=thread?'resume/#'+thread:'resume/';
  $('resume').hidden=!thread;
  $('topic').textContent=profile.name||'';
  $('featured').hidden=!!thread;
  $('forget').hidden=!desk;
}
setBooks();
addEventListener('hashchange',setBooks);
addEventListener('pageshow',setBooks);
addEventListener('storage',event=>{
  if(event.key!=='brooks:shortcut:v1')return;
  if(location.hash.includes('desk='))history.replaceState(null,'',location.pathname);
  setBooks();
});
$('forget').onclick=()=>{
  forget();
  setBooks();
  notice('已清除当前浏览器的个人入口，云端文件保持原样');
};
$('phone').onclick=()=>{
  share(personalURL(profile),profile.desk?'在手机上打开个人入口':'在手机上打开工作台',
    profile.desk?'仅在自己的设备上扫码。此链接会记住个人入口，查看文档仍需登录有权限的 Google 账号。':'用手机相机扫描二维码，打开后可将工作台添加到主屏幕。');
};

const film=$('film'),motion=$('motion');
let want=!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData
  && !['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);
function display(playing) {
  motion.innerHTML=icon(playing?'pause':'play');
  motion.title=playing?'暂停预览':'播放预览';
  motion.setAttribute('aria-label',motion.title);
}
async function update(manual=false){
  if(!want||document.hidden){film.pause();return;}
  if(!film.hasAttribute('src'))film.src=film.dataset.src;
  try{film.muted=true;await film.play();}
  catch(e){
    if(e.name==='AbortError')return;
    want=false;display(false);
    if(manual)notice('当前无法播放预览，可直接进入实验室');
  }
}
film.onplaying=()=>{display(true);film.classList.add('ready');};
film.onpause=()=>display(false);
motion.onclick=()=>{want=film.paused;update(true)};
const visibility=new IntersectionObserver(([entry])=>entry.isIntersecting?update():film.pause());
visibility.observe(film);
document.addEventListener('visibilitychange',()=>{
  const area=film.getBoundingClientRect();
  if(area.bottom>0&&area.top<innerHeight)update();
});

function menu(open){
  $('nav').classList.toggle('open',open);
  $('menu').setAttribute('aria-expanded',String(open));
  $('menu').setAttribute('aria-label',open?'关闭导航':'打开导航');
  $('menu').innerHTML=icon(open?'close':'menu');
}
$('menu').onclick=()=>menu(!$('nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.composedPath().includes($('menu'))&&$('nav').classList.contains('open'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
const tabs=document.querySelectorAll('#tabs button');
tabs.forEach(tab=>tab.onclick=()=>{
  const kind=tab.dataset.kind;
  tabs.forEach(b=>b.setAttribute('aria-pressed',String(tab===b)));
  const projects=document.querySelector('.gallery');
  projects.dataset.active=kind;
  let n=0;
  projects.querySelectorAll('article').forEach(a=>{
    a.hidden=kind!=='all'&&a.dataset.type!==kind;
    if(!a.hidden)n++;
  });
  $('count').textContent=String(n).padStart(2,'0');
});
import('./particles.js?rev=20261220230317').then(({particles})=>particles($('field'),icon)).catch(()=>{});

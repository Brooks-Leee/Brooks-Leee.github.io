import {$,icon,share,notice} from './common.js?rev=20261220215000';

import {shortcuts,forget,personalURL,folderURL,itemURL} from './profile.js?rev=20261220215000';
let profile;
function setBooks(){
  profile=shortcuts();
  const {desk,talk,log,book,thread}=profile;
  document.querySelectorAll('[data-shelf]').forEach(a=>a.href=folderURL(desk));
  document.querySelectorAll('[data-talk]').forEach(a=>a.href=folderURL(talk||desk));
  $('private').hidden=!(talk&&desk);
  $('newTalk').href=itemURL(log,talk);
  $('book').href=itemURL(book,desk);
  $('resume').href=thread?'resume/#'+thread:'resume/';
  $('resume').hidden=!thread;
  $('listTitle').textContent=talk&&desk?'游戏作品':'游戏与阅读';
  $('shelfNote').textContent=desk?'我的文档 · Google Drive':'登录 Google Drive 查找资料';
  $('forget').hidden=!desk;
}
setBooks();
addEventListener('hashchange',setBooks);
addEventListener('pageshow',setBooks);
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
let want=!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData;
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
document.addEventListener('visibilitychange',()=>{if(film.getBoundingClientRect().bottom>0)update()});

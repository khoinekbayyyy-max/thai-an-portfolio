const select = selector => document.querySelector(selector);
const badge = select('.badge'), rig = select('.suspension');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
// Drag any part of the lanyard, including its ribbon, clasp and card.
const restAngle=3, clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
let grip=null, angle=restAngle, pull=0, targetAngle=restAngle, targetPull=0;
let motion=0, lastTick=0, velAngle=0, velPull=0, suppressClick=false;
function render(a,p){rig.style.setProperty('--angle',a+'deg');rig.style.setProperty('--pull',p+'px');}
function stopMotion(){cancelAnimationFrame(motion);motion=0;lastTick=0;}
function tick(t){
  const dt=Math.min(2.2,Math.max(.65,lastTick?(t-lastTick)/16.67:1));
  lastTick=t;
  if(grip&&grip.dragged){
    if(reduce.matches){angle=targetAngle;pull=targetPull;render(angle,pull);motion=0;return;}
    const follow=1-Math.pow(.18,dt);
    const prevA=angle, prevP=pull;
    angle += (targetAngle-angle)*follow;
    pull += (targetPull-pull)*(1-Math.pow(.14,dt));
    velAngle=(angle-prevA)/dt;
    velPull=(pull-prevP)/dt;
    render(angle,pull);
    if(Math.abs(targetAngle-angle)>.02||Math.abs(targetPull-pull)>.04){motion=requestAnimationFrame(tick);}else{angle=targetAngle;pull=targetPull;render(angle,pull);motion=0;lastTick=0;}
    return;
  }
  if(reduce.matches){angle=restAngle;pull=0;render(angle,pull);motion=0;return;}
  velAngle += (restAngle-angle)*.06*dt;
  velPull += (0-pull)*.092*dt;
  velAngle *= Math.pow(.79,dt);
  velPull *= Math.pow(.72,dt);
  angle += velAngle*dt;
  pull = Math.max(0,pull+velPull*dt);
  render(angle,pull);
  if(Math.abs(angle-restAngle)+Math.abs(velAngle)<.045&&Math.abs(pull)+Math.abs(velPull)<.08){
    angle=restAngle;pull=0;targetAngle=restAngle;targetPull=0;render(angle,pull);motion=0;lastTick=0;return;
  }
  motion=requestAnimationFrame(tick);
}
function startMotion(){if(!motion)motion=requestAnimationFrame(tick);}
function flip(){
  const flipped=badge.getAttribute('aria-pressed')!=='true';
  badge.setAttribute('aria-pressed',String(flipped));
  select('.face').setAttribute('aria-hidden',String(flipped));
  select('.reverse').setAttribute('aria-hidden',String(!flipped));
}
rig.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('.badge,.ribbon,.clasp');
  if(!handle||!e.isPrimary||e.button!==0||grip)return;
  stopMotion();suppressClick=false;
  grip={id:e.pointerId,handle,x:e.clientX,y:e.clientY,a:angle,p:pull,dragged:false};
  targetAngle=angle;targetPull=pull;velAngle=0;velPull=0;
  handle.setPointerCapture(e.pointerId);
});
rig.addEventListener('pointermove',e=>{
  if(!grip||e.pointerId!==grip.id)return;
  const dx=e.clientX-grip.x,dy=e.clientY-grip.y;
  if(Math.hypot(dx,dy)>5)grip.dragged=true;
  if(!grip.dragged)return;
  e.preventDefault();rig.classList.add('dragging');
  const limit=innerWidth<=900?16:24;
  const arm=Math.max(95,grip.y-select('.hero').getBoundingClientRect().top);
  targetAngle=clamp(grip.a-Math.atan2(dx,arm)*180/Math.PI,-limit,limit);
  targetPull=clamp(grip.p+dy*.62,0,84);
  startMotion();
});
function release(e){
  if(!grip||e.pointerId!==grip.id)return;
  const g=grip;grip=null;rig.classList.remove('dragging');
  suppressClick=g.dragged&&g.handle===badge;
  if(g.handle.hasPointerCapture(e.pointerId))g.handle.releasePointerCapture(e.pointerId);
  startMotion();
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])rig.addEventListener(event,release);
rig.addEventListener('dragstart',e=>e.preventDefault());
badge.addEventListener('click',e=>{if(suppressClick&&e.detail!==0){suppressClick=false;return;}suppressClick=false;flip();});
render(angle,pull);
if(!reduce.matches){angle=-4;targetAngle=-4;render(angle,pull);startMotion();}
const volume=select('.folio-volume'), folioStage=select('.folio-stage');
const leaves=[...volume.querySelectorAll('.folio-sheet')].sort((a,b)=>Number(a.dataset.leaf)-Number(b.dataset.leaf));
const prevPage=select('.folio-prev'), nextPage=select('.folio-next'), closeBook=select('.folio-close'), statusPage=select('.folio-status');
const mobileBook=matchMedia('(max-width:780px)');
const artCopy=select('.folio-art img').cloneNode(true);artCopy.removeAttribute('id');select('.folio-mobile-art').append(artCopy);
let currentPage=-1, turning=false, requestedPage=-1;
function showFaces(){
  const mobile=mobileBook.matches;
  leaves.forEach((sheet,i)=>{
    const turned=i<=currentPage;
    sheet.classList.toggle('is-turned',turned);
    sheet.style.zIndex=String(turned?10+i:9-i);
    const front=sheet.querySelector('.folio-front'),back=sheet.querySelector('.folio-back');
    const frontVisible=i===currentPage+1,backVisible=!mobile&&i===currentPage;
    front.inert=!frontVisible;front.setAttribute('aria-hidden',String(!frontVisible));
    back.inert=!backVisible;back.setAttribute('aria-hidden',String(!backVisible));
  });
  const finalFace=select('.folio-right-base .folio-face');finalFace.inert=currentPage!==2;finalFace.setAttribute('aria-hidden',String(currentPage!==2));
  volume.dataset.page=String(currentPage);
  folioStage.classList.toggle('is-closed',currentPage<0);
  prevPage.disabled=turning||currentPage<0;nextPage.disabled=turning||currentPage>=2;
  nextPage.textContent=currentPage<0?'Mở sách →':'Trang sau →';
  statusPage.textContent=currentPage<0?'Bìa sách':`${currentPage+1} / 3`;
  closeBook.hidden=currentPage<0;closeBook.disabled=turning;
}
function stepBook(){
  if(turning||requestedPage===currentPage)return;
  const forward=requestedPage>currentPage;
  const i=forward?currentPage+1:currentPage;
  const sheet=leaves[i];if(!sheet)return;
  if(reduce.matches){currentPage=requestedPage;showFaces();return;}
  turning=true;prevPage.disabled=nextPage.disabled=closeBook.disabled=true;
  folioStage.classList.remove('is-closed');
  sheet.style.zIndex='30';
  sheet.querySelectorAll('.folio-face').forEach(face=>{face.inert=true;face.setAttribute('aria-hidden','true')});
  // Ensure the current physical pose is committed before beginning the turn.
  void sheet.offsetWidth;
  sheet.classList.toggle('is-turned',forward);
  let done=false,timer;
  function finish(e){if(e&&(e.target!==sheet||e.propertyName!=='transform'))return;if(done)return;done=true;clearTimeout(timer);sheet.removeEventListener('transitionend',finish);currentPage+=forward?1:-1;turning=false;showFaces();if(requestedPage!==currentPage)stepBook();}
  sheet.addEventListener('transitionend',finish);timer=setTimeout(finish,1050);
}
function goPage(n){requestedPage=Math.max(-1,Math.min(2,n));stepBook();}
function setBook(open){if(open){if(currentPage<0)goPage(0)}else goPage(-1)}
prevPage.onclick=()=>goPage(currentPage-1);nextPage.onclick=()=>goPage(currentPage+1);closeBook.onclick=()=>goPage(-1);select('.folio-cover-open').onclick=()=>goPage(0);
mobileBook.addEventListener('change',()=>{if(!turning)showFaces()});
folioStage.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();goPage(currentPage+(e.key==='ArrowRight'?1:-1))}});
showFaces();
const reader=select('dialog');
const closeReader=select('#close');
let lastTrigger=null, backSection=null;
const articles=[...reader.querySelectorAll('article')];
function displayRoute(){
 const page=articles.find(el=>'#'+el.id===location.hash);
 if(!page){if(reader.open)reader.close();return;}
 for(const el of articles)el.hidden=el!==page;
 select('#dialogLabel').textContent=page.id==='toan-van'?'Triết lý kiến trúc':page.querySelector('h2')?.textContent || 'Hồ sơ';
 if(!reader.open){reader.showModal();reader.scrollTop=0;closeReader.focus({preventScroll:true});}
}
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]');if(!link||!articles.some(el=>'#'+el.id===link.hash))return;
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 lastTrigger=link;backSection=link.closest('section')?.id||null;
 if(location.hash!==link.hash){try{history.pushState(null,'',link.hash);}catch{location.hash=link.hash;}}
 displayRoute();
});
function dismiss(){
 if(!reader.open)return;
 const section=backSection||(location.hash==='#toan-van'?'triet-ly':'do-an');
 // Close immediately; never depend on browser history navigation to dismiss.
 reader.close();
 try{history.replaceState(null,'','#'+section);}catch{location.hash=section;}
 if(!lastTrigger)document.getElementById(section)?.scrollIntoView({behavior:'instant'});
}
closeReader.addEventListener('click',dismiss);
reader.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
reader.addEventListener('click',e=>{if(e.target===reader){const r=reader.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}});
reader.addEventListener('close',()=>{if(reader.open)return;if(lastTrigger?.isConnected)lastTrigger.focus({preventScroll:true});lastTrigger=null;backSection=null;});
addEventListener('hashchange',displayRoute);addEventListener('popstate',displayRoute);displayRoute();
const sections=[...document.querySelectorAll('main>section')],links=[...document.querySelectorAll('nav a')];
function navState(){select('header').classList.toggle('scrolled',scrollY>30);const active=sections.filter(s=>s.getBoundingClientRect().top<innerHeight*.42).at(-1)||sections[0];links.forEach(a=>{a.classList.toggle('current',a.hash==='#'+active.id);if(a.hash==='#'+active.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}
navState();addEventListener('scroll',navState,{passive:true});

const motionToggle=select('.motion-toggle'),heroSection=select('.hero');
if(motionToggle){motionToggle.addEventListener('click',()=>{const paused=heroSection.classList.toggle('motion-paused');motionToggle.setAttribute('aria-pressed',String(paused));motionToggle.setAttribute('aria-label',paused?'Tiếp tục chuyển động bong bóng':'Tạm dừng chuyển động bong bóng');motionToggle.innerHTML=paused?'▷ <span>Tiếp tục hiệu ứng</span>':'Ⅱ <span>Tạm dừng hiệu ứng</span>';});}
if('IntersectionObserver' in window){new IntersectionObserver(([entry])=>heroSection.classList.toggle('motion-offscreen',!entry.isIntersecting)).observe(heroSection);}

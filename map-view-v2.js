(() => {
 'use strict';
 const steps=[1,1.5,2,3];
 for(const block of document.querySelectorAll('[data-map-view]')){
  const viewport=block.querySelector('.wf-map-viewport'), map=viewport?.firstElementChild;
  const controls=block.querySelector('.wf-map-actions');
  if(!map||!controls) continue;
  const find=id=>controls.querySelector('[data-map-'+id+']');
  const minus=find('minus'),plus=find('plus'),reset=find('reset'),level=find('level');
  let scale=1,x=0,y=0,drag=null,touch=null;
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const available=()=>!map.hidden && !!map.childElementCount;
  function draw(){
   x=clamp(x,-viewport.clientWidth*(scale-1)/2,viewport.clientWidth*(scale-1)/2);
   y=clamp(y,-viewport.clientHeight*(scale-1)/2,viewport.clientHeight*(scale-1)/2);
   map.style.setProperty('--wf-map-transform',scale===1?'none':`translate(${x}px,${y}px) scale(${scale})`);
   viewport.classList.toggle('wf-is-zoomed',scale>1);
   viewport.tabIndex=scale>1||viewport.dataset.geoPan==='1'?0:-1;
   const value=(Math.round(scale*10)/10)+'倍';
   if(level.value!==value) level.value=value;
   minus.setAttribute('aria-disabled',String(scale===1));
   plus.setAttribute('aria-disabled',String(scale===3));
   reset.setAttribute('aria-disabled',String(scale===1));
  }
  function home(){scale=1;x=y=0;touch=drag=null;viewport.classList.remove('wf-map-dragging');draw();}
  function step(direction){
   const next=direction===1?steps.find(v=>v>scale+0.001):steps.slice().reverse().find(v=>v<scale-0.001);
   if(next===undefined)return;
   x*=next/scale;y*=next/scale;scale=next;draw();
  }
  plus.onclick=()=>step(1);minus.onclick=()=>step(-1);reset.onclick=home;
  const center=(a,b)=>{const box=viewport.getBoundingClientRect();return {x:(a.clientX+b.clientX)/2-box.left-box.width/2,y:(a.clientY+b.clientY)/2-box.top-box.height/2};};
  const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  function begin(e){
   const [a,b]=Array.from(e.targetTouches);
   if(a&&b){
    const mid=center(a,b);
    touch={ids:[a.identifier,b.identifier],distance:Math.max(1,distance(a,b)),scale,x,y,mid};
    if(e.cancelable)e.preventDefault();
   }else if(a&&scale>1){
    touch={ids:[a.identifier],left:a.clientX,top:a.clientY,x,y};
    if(e.cancelable)e.preventDefault();
   }else touch=null;
  }
  viewport.addEventListener('touchstart',e=>{if(available())begin(e);},{passive:false});
  viewport.addEventListener('touchmove',e=>{
   if(!touch||!available()||!e.cancelable)return;
   const [a,b]=touch.ids.map(id=>Array.from(e.targetTouches).find(t=>t.identifier===id));
   if(!a||(touch.ids.length===2&&!b))return;
   e.preventDefault();
   if(b){
    const mid=center(a,b);
    scale=clamp(touch.scale*distance(a,b)/touch.distance,1,3);
    const ratio=scale/touch.scale;
    x=mid.x+(touch.x-touch.mid.x)*ratio;y=mid.y+(touch.y-touch.mid.y)*ratio;
   }else{x=touch.x+a.clientX-touch.left;y=touch.y+a.clientY-touch.top;}
   draw();
  },{passive:false});
  viewport.addEventListener('touchend',e=>{if(touch){begin(e);}}, {passive:false});
  viewport.addEventListener('touchcancel',()=>{touch=null;});
  viewport.addEventListener('pointerdown',e=>{
   if(scale===1||e.pointerType==='touch'||!e.isPrimary||e.button!==0)return;
   drag={id:e.pointerId,left:e.clientX,top:e.clientY,x,y};
   viewport.setPointerCapture(e.pointerId);viewport.classList.add('wf-map-dragging');
  });
  viewport.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   x=drag.x+e.clientX-drag.left;y=drag.y+e.clientY-drag.top;draw();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,e=>{
   if(drag?.id===e.pointerId){drag=null;viewport.classList.remove('wf-map-dragging');}
  });
  viewport.addEventListener('keydown',e=>{
   if(scale===1)return;
   const move={ArrowUp:[0,32],ArrowDown:[0,-32],ArrowLeft:[32,0],ArrowRight:[-32,0]}[e.key];
   if(move){e.preventDefault();x+=move[0];y+=move[1];draw();}
  });
  function sync(){controls.hidden=!available();if(controls.hidden&&scale!==1)home();}
  new MutationObserver(sync).observe(map,{childList:true,attributes:true,attributeFilter:['hidden']});
  if('ResizeObserver' in window)new ResizeObserver(draw).observe(viewport);
  else window.addEventListener('resize',draw);
  for(const id of (block.dataset.mapResetOn||'').split(' '))document.getElementById(id)?.addEventListener('change',home);
  block.addEventListener('wf-map-reset',home);
  sync();draw();
 }
})();

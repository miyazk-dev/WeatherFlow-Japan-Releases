(() => {
 'use strict';
 const scales = [1, 1.5, 2, 3];
 for (const block of document.querySelectorAll('[data-map-view]')) {
   const viewport = block.querySelector('.wf-map-viewport');
   const map = viewport?.firstElementChild;
   const tools = block.querySelector('.wf-map-actions');
   if (!map || !tools) continue;
   const minus = tools.querySelector('[data-map-minus]');
   const plus = tools.querySelector('[data-map-plus]');
   const reset = tools.querySelector('[data-map-reset]');
   const level = tools.querySelector('[data-map-level]');
   let step=0, x=0, y=0, drag=null;
   const clamp=(v,r)=>Math.max(-r,Math.min(r,v));
   function redraw(){
     const scale=scales[step];
     x=clamp(x,viewport.clientWidth*(scale-1)/2);
     y=clamp(y,viewport.clientHeight*(scale-1)/2);
     map.style.setProperty('--wf-map-transform',step?`translate(${x}px,${y}px) scale(${scale})`:'none');
     viewport.classList.toggle('wf-is-zoomed',step>0);
     viewport.tabIndex=step?0:-1;
     if(level.textContent!==scale+'倍') level.textContent=scale+'倍';
     minus.setAttribute('aria-disabled',String(step===0));
     plus.setAttribute('aria-disabled',String(step===scales.length-1));
     reset.setAttribute('aria-disabled',String(step===0));
   }
   function zoom(next){
     const prev=scales[step];
     step=Math.max(0,Math.min(scales.length-1,next));
     x*=scales[step]/prev;y*=scales[step]/prev;
     redraw();
   }
   function home(){ x=y=0; step=0; redraw(); }
   minus.addEventListener('click',()=>zoom(step-1));
   plus.addEventListener('click',()=>zoom(step+1));
   reset.addEventListener('click',home);
   viewport.addEventListener('pointerdown',e=>{
     if (!step || !e.isPrimary || e.button!==0) return;
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:x,oy:y};
     viewport.setPointerCapture(e.pointerId);
     viewport.classList.add('wf-map-dragging');
   });
   viewport.addEventListener('pointermove',e=>{
     if (!drag || drag.id!==e.pointerId) return;
     x=drag.ox+e.clientX-drag.x; y=drag.oy+e.clientY-drag.y;
     redraw();
   });
   for (const type of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(type,e=>{
     if(drag?.id!==e.pointerId)return;
     drag=null;viewport.classList.remove('wf-map-dragging');
   });
   viewport.addEventListener('keydown',e=>{
     if(!step) return;
     const delta={ArrowUp:[0,32],ArrowDown:[0,-32],ArrowLeft:[32,0],ArrowRight:[-32,0]}[e.key];
     if(!delta)return;
     e.preventDefault();x+=delta[0];y+=delta[1];redraw();
   });
   function sync(){
     const empty=map.hidden || !map.childElementCount;
     tools.hidden=empty;
     if(empty && step)home();
   }
   new MutationObserver(sync).observe(map,{childList:true,attributes:true,attributeFilter:['hidden']});
   if('ResizeObserver' in window)new ResizeObserver(redraw).observe(viewport);
   else window.addEventListener('resize',redraw);
   for(const id of block.dataset.mapResetOn.split(' ')) document.getElementById(id)?.addEventListener('change',home);
   sync();redraw();
 }
})();

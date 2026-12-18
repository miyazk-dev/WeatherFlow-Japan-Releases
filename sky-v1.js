(() => {
 'use strict';
 for(const shell of document.querySelectorAll('.wf-sky')){
  const stage=shell.querySelector('.sky-stage'), dialog=shell.querySelector('.sky-dialog');
  const expand=stage.querySelector('[data-sky-expand]'),close=dialog.querySelector('[data-sky-close]');
  if(typeof dialog.showModal==='function'){
   expand.hidden=false;
   const marker=document.createComment('radar stage');
   expand.addEventListener('click',()=>{
    stage.before(marker);dialog.append(stage);expand.hidden=true;
    dialog.showModal();close.focus();
   });
   close.onclick=()=>dialog.close();
   dialog.addEventListener('close',()=>{
    marker.replaceWith(stage);expand.hidden=false;
    expand.focus({preventScroll:true});
   });
  }
  const layers=stage.querySelector('[data-sky-layer]');
  layers.onclick=()=>{
   const mapOnly=stage.classList.toggle('sky-base-only');
   layers.setAttribute('aria-pressed',String(mapOnly));
   layers.textContent=mapOnly?'雨雲を重ねる':'地図のみ';
  };
  const select=stage.querySelector('#r-time,#frame');
  const group=stage.querySelector('.sky-shifts'),buttons=[...group.querySelectorAll('button')];
  function jumps(){
   const options=[...select.options].filter(o=>o.dataset.epoch&&Number.isFinite(+o.dataset.epoch));
   const latest=options.filter(o=>o.dataset.kind==='observation').at(-1);
   if(!latest)return [null,null,null];
   return [latest,...[15,30].map(min=>{
    const target=+latest.dataset.epoch+min*60000;
    return options.find(o=>o.dataset.kind==='forecast'&&+o.dataset.epoch===target)||null;
   })];
  }
  function sync(){
   const times=jumps();
   group.hidden=!times[0]||!!select.closest('[hidden]');
   for(let i=0;i<buttons.length;i++){
    buttons[i].disabled=!times[i];
    if(times[i])buttons[i].title=times[i].textContent;
    else buttons[i].removeAttribute('title');
   }
  }
  buttons.forEach((b,i)=>b.onclick=()=>{
   const target=jumps()[i];
   if(!target||select.disabled)return;
   select.value=target.value;select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const observer=new MutationObserver(sync);
  observer.observe(select,{childList:true,attributes:true,attributeFilter:['disabled']});
  const timeline=stage.querySelector('#timeline');
  if(timeline)observer.observe(timeline,{attributes:true,attributeFilter:['hidden']});
  sync();
 }
})();

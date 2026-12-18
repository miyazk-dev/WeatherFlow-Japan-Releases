(() => {
 'use strict';
 const clock=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const day=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'});
 for(const film of document.querySelectorAll('.rain-film')){
  const stage=film.closest('.sky-stage'),select=stage.querySelector('#r-time,#frame');
  const stamp=stage.querySelector('#r-stamp,#radar-status'),timeline=stage.querySelector('#timeline');
  const list=film.querySelector('.rain-film-frames'),now=film.querySelector('.rain-film-now'),empty=film.querySelector('.rain-film-empty');
  const kinds=[...film.querySelectorAll('[data-film-kind]')],steps=[...film.querySelectorAll('[data-film-step]')];
  let group='observation',key='',lastEpoch='';
  const getFrames=()=>[...select.options].filter(o=>o.dataset.epoch&&Number.isFinite(+o.dataset.epoch));
  function activate(o){
   if(!o||select.disabled)return;
   group=o.dataset.kind;select.value=o.value;
   select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function update(){
   const frames=getFrames(),epoch=stamp.dataset.filmEpoch||'';
   const current=frames.find(o=>o.dataset.epoch===epoch);
   if(epoch&&epoch!==lastEpoch&&current)group=current.dataset.kind;
   lastEpoch=epoch;
   film.hidden=!frames.length||!!timeline?.hidden;
   if(film.hidden)return;
   for(const b of kinds)b.setAttribute('aria-pressed',String(group===b.dataset.filmKind));
   const filtered=frames.filter(o=>o.dataset.kind===group);
   empty.hidden=filtered.length>0;
   const newKey=group+':'+filtered.map(o=>o.dataset.epoch).join(',');
   if(newKey!==key){
    key=newKey;
    list.replaceChildren(...filtered.map(o=>{
     const b=document.createElement('button');b.type='button';b.className='rain-film-frame';
     b.dataset.value=o.value;b.dataset.epoch=o.dataset.epoch;
     const time=document.createElement('strong');time.textContent=clock.format(+o.dataset.epoch);
     const badge=document.createElement('small');badge.textContent=day.format(+o.dataset.epoch);badge.dataset.filmBadge='';
     b.setAttribute('aria-label',day.format(+o.dataset.epoch)+' '+time.textContent+' '+(group==='forecast'?'予測':'観測'));
     b.append(time,badge);b.onclick=()=>activate(o);
     return b;
    }));
   }
   const latest=frames.filter(o=>o.dataset.kind==='observation').at(-1);
   const currentIndex=current?frames.indexOf(current):frames.findIndex(o=>o.value===select.value);
   for(const b of steps)b.disabled=select.disabled||!frames[currentIndex+Number(b.dataset.filmStep)];
   for(const b of list.children){
    const shown=b.dataset.epoch===epoch;
    b.setAttribute('aria-pressed',String(shown));b.disabled=select.disabled;
    const badge=b.querySelector('[data-film-badge]');
    const lead=latest?Math.round((Number(b.dataset.epoch)-Number(latest.dataset.epoch))/60000):0;
    const text=shown?'表示中':group==='forecast'&&lead>0?'＋'+lead+'分':b.dataset.epoch===latest?.dataset.epoch?'最新':day.format(+b.dataset.epoch);
    if(badge.textContent!==text)badge.textContent=text;
   }
   const label=current?'表示中 '+clock.format(+epoch)+' '+(current.dataset.kind==='forecast'?'予測':'観測'):'時刻を選べます';
   if(now.textContent!==label)now.textContent=label;
  }
  for(const b of kinds)b.onclick=()=>{group=b.dataset.filmKind;update();};
  for(const b of steps)b.onclick=()=>{
   const frames=getFrames(),index=frames.findIndex(o=>o.dataset.epoch===stamp.dataset.filmEpoch||(!stamp.dataset.filmEpoch&&o.value===select.value));
   activate(frames[index+Number(b.dataset.filmStep)]);
  };
  select.addEventListener('change',()=>{group=select.selectedOptions[0]?.dataset.kind||group;update();});
  const observer=new MutationObserver(update);
  observer.observe(stamp,{attributes:true,attributeFilter:['data-film-epoch']});
  observer.observe(select,{childList:true,attributes:true,attributeFilter:['disabled']});
  if(timeline)observer.observe(timeline,{attributes:true,attributeFilter:['hidden']});
  update();
 }
})();

(() => {
 'use strict';
 const form=document.querySelector('#finder-filter'),grid=document.querySelector('#finder-grid');
 if(!form||!grid)return;
 const search=document.querySelector('#finder-search'),group=document.querySelector('#finder-group'),view=document.querySelector('#finder-view');
 const count=document.querySelector('#finder-count'),empty=document.querySelector('#finder-empty'),clear=document.querySelector('#finder-clear');
 const entries=Array.from(grid.children);
 const keys=new Set(entries.map(el=>el.dataset.key));
 function get(key){
  try{const items=JSON.parse(window.WFStorage.getItem(key));return Array.isArray(items)?[...new Set(items.filter(x=>keys.has(x)))]:[];}catch{return [];}
 }
 function set(key,items){try{window.WFStorage.setItem(key,JSON.stringify(items));}catch{/* Safari private/offline: keep in memory for this visit. */}}
 const SF='wf.index.saved',RC='wf.index.recent';
 let saved=get(SF),recent=get(RC);
 const norm=s=>s.normalize('NFKC').toLocaleLowerCase('ja');
 const catalog=entries.map(el=>({el,key:el.dataset.key,group:el.dataset.group,text:norm(el.innerText+' '+el.dataset.search),button:el.querySelector('.finder-star')}));
 function render(){
  const words=norm(search.value).trim().split(/\s+/u).filter(Boolean);
  let shown=0;
  for(const k of catalog){
   const isSaved=saved.includes(k.key);
   const matches=(!group.value||group.value===k.group)&&words.every(w=>k.text.includes(w))&&(view.value==='all'||(view.value==='saved'?isSaved:recent.includes(k.key)));
   k.el.hidden=!matches;
   if(matches)shown++;
   k.button.textContent=isSaved?'★':'☆';
   k.button.setAttribute('aria-pressed',String(isSaved));
  }
  count.textContent=shown+'件の機能';
  empty.hidden=shown!==0;
  clear.hidden=!saved.length&&!recent.length;
  if(view.value==='recent'){
   const map=new Map(catalog.map(x=>[x.key,x.el]));
   for(const k of recent.slice().reverse())grid.prepend(map.get(k));
  } else for(const e of entries)grid.append(e);
 }
 for(const k of catalog){
  k.button.hidden=false;k.button.addEventListener('click',()=>{
   saved=saved.includes(k.key)?saved.filter(x=>x!==k.key):[...saved,k.key];
   set(SF,saved);render();
   if(k.el.hidden)view.focus();else k.button.focus();
  });
  k.el.querySelector('[data-open]').addEventListener('click',()=>{
   recent=[k.key,...recent.filter(x=>x!==k.key)].slice(0,12);
   set(RC,recent);
  });
 }
 form.hidden=false;form.addEventListener('submit',e=>e.preventDefault());form.addEventListener('input',render);
 form.addEventListener('reset',e=>{ e.preventDefault(); search.value=''; group.value=''; view.value='all'; render(); });
 clear.addEventListener('click',()=>{ saved=[];recent=[];set(SF,saved);set(RC,recent);render();view.focus(); });
 addEventListener('pageshow',()=>{saved=get(SF);recent=get(RC);render();});
 render();
})();

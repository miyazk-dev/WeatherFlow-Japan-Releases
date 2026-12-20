'use strict';
(() => {
 const root='https://www.jma.go.jp/bosai/';
 const layers={
  snowf03h:{name:'3時間降雪量',kind:'snow',legend:'snow/images/legend_normal_snowf03h.svg'},
  snowd:{name:'積雪の深さ',kind:'snow',legend:'snow/images/legend_normal_snowd.svg'},
  thns:{name:'雷の活動度',kind:'nowc',legend:'nowc/images/legend_jp_normal_thns.svg'},
  trns:{name:'竜巻などの激しい突風',kind:'nowc',legend:'nowc/images/legend_jp_normal_trns.svg'}
 };
 const regions={
  japan:[37,137,4],north:[43.1,142.2,6],tohoku:[39.1,140.3,6],kanto:[36.1,140,6],
  chubu:[36.4,137.5,6],kinki:[34.8,135,6],chugoku:[34.7,132.5,6],
  kyushu:[32.6,130.7,6],okinawa:[26.4,127.9,6]
 };
 const stamp=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const toMs=s=> /^\d{14}$/.test(s||'')?Date.parse(s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8)+'T'+s.slice(8,10)+':'+s.slice(10,12)+':'+s.slice(12,14)+'Z'):NaN;
 function times(rows,key,now=Date.now()){
  const maxAge=layers[key].kind==='snow'?3*3600000:90*60000;
  const options=rows.filter(r=>r?.elements?.includes(key)&&Number.isFinite(toMs(r.basetime))&&Number.isFinite(toMs(r.validtime)))
    .filter(r=>toMs(r.basetime)>=now-maxAge&&toMs(r.basetime)<=now+5*60000&&r.validtime>=r.basetime);
  const observed=options.filter(r=>r.basetime===r.validtime).sort((a,b)=>b.validtime.localeCompare(a.validtime))[0];
  const run=options.filter(r=>r.validtime>r.basetime).map(r=>r.basetime).sort().at(-1);
  const predicted=run?options.filter(r=>r.basetime===run&&r.validtime>run&&toMs(r.validtime)>now).sort((a,b)=>a.validtime.localeCompare(b.validtime)):[];
  return [...(observed?[observed]:[]),...new Map(predicted.map(r=>[r.validtime,r])).values()];
 }
 const metaCache=new Map();
 function latest(kind){
  let cached=metaCache.get(kind);
  if(cached&&Date.now()-cached.at<60000)return cached.result;
  const ctrl=new AbortController(), handle=setTimeout(()=>ctrl.abort(),16000);
  const result=fetch(root+'jmatile/data/'+kind+'/'+(kind==='snow'?'targetTimes.json':'targetTimes_N3.json'),
    {cache:'no-cache',credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer'}).then(r=>{
    if(!r.ok)throw Error();return r.json();
  }).then(data=>{if(!Array.isArray(data))throw Error();return data;}).catch(e=>{if(metaCache.get(kind)?.result===result)metaCache.delete(kind);throw e;}).finally(()=>clearTimeout(handle));
  metaCache.set(kind,{at:Date.now(),result});return result;
 }
 function image(url,isOverlay=false,alt=''){
  const node=new Image();node.alt=alt;node.referrerPolicy='no-referrer';
  if(isOverlay)node.dataset.overlay='';
  const loaded=new Promise(resolve=>{
   const finish=ok=>{clearTimeout(timer);node.onload=node.onerror=null;resolve(ok?node:null);};
   const timer=setTimeout(()=>finish(false),15000);node.onload=()=>finish(true);node.onerror=()=>finish(false);node.src=url;
  });
  return loaded;
 }
 function start(panel){
  const select=panel.querySelector('[data-layer]'),region=panel.querySelector('[data-region]'),time=panel.querySelector('[data-time]'),
   status=panel.querySelector('[data-status]'),map=panel.querySelector('[data-map]'),reload=panel.querySelector('[data-reload]'),
   legend=panel.querySelector('[data-legend]');
  let frames=[],id=0,loaded=false;
  const caption=f=>(f.basetime===f.validtime?'解析 ':'予報 ')+stamp.format(toMs(f.validtime))+' JST';
  async function draw(){
   const f=frames[Number(time.value)],key=select.value,lesson=layers[key],center=regions[region.value];
   if(!f||!lesson||!center)return;
   const mine=++id;
   const [lat,lon,z]=center, n=2**z, radians=lat*Math.PI/180;
   const x=Math.floor((lon+180)/360*n),y=Math.floor((1-Math.asinh(Math.tan(radians))/Math.PI)*n/2);
   const url=root+'jmatile/data/'+lesson.kind+'/'+f.basetime+'/none/'+f.validtime+'/surf/'+key+'/';
   map.hidden=true;map.replaceChildren();legend.replaceChildren();
   status.textContent=lesson.name+' · '+caption(f)+' の地図を読み込んでいます。';
   const hits=await Promise.all(Array.from({length:9},(_,i)=>{
    const tile=z+'/'+(x-1+i%3)+'/'+(y-1+Math.floor(i/3))+'.png';
    return Promise.all([image('https://cyberjapandata.gsi.go.jp/xyz/pale/'+tile),image(url+tile,true)]);
   }));
   if(id!==mine)return;
   if(!hits.some(([b,o])=>b&&o)){
    status.textContent='地図を取得できませんでした。「地図を更新」をお試しください。';return;
   }
   let missing=false;
   const nodes=hits.map(([base,overlay])=>{
    const tile=document.createElement('div');tile.className='wf-detail-tile';
    if(base&&overlay)tile.append(base,overlay);else missing=true;
    return tile;
   });
   map.replaceChildren(...nodes);map.hidden=false;
   map.setAttribute('aria-label',region.selectedOptions[0].textContent+'の'+lesson.name+' '+caption(f));
   const legendText=document.createElement('span');legendText.textContent='出典：気象庁 ／ 背景地図：地理院タイル';
   legend.append(legendText);
   const legendImg=await image(root+lesson.legend,false,lesson.name+'の凡例（気象庁）');
   if(id!==mine)return;
   if(legendImg){legendImg.className='wf-detail-legend';legend.prepend(legendImg);}
   status.textContent=lesson.name+' · '+caption(f)+(missing?' ／ 斜線部分は取得できませんでした。':'');
  }
  async function load(force=false){
   const key=select.value,kind=layers[key].kind,mine=++id;
   if(force)metaCache.delete(kind);
   map.hidden=true;map.replaceChildren();legend.replaceChildren();frames=[];time.replaceChildren();time.disabled=true;
   status.textContent='';
   try{
    const data=await latest(kind);if(mine!==id)return;
    frames=times(data,key);
    if(!frames.length)throw Error();
    time.replaceChildren(...frames.map((f,i)=>new Option(caption(f),String(i))));
    time.disabled=false;void draw();
   }catch{if(mine===id)status.textContent='最新の時刻データが取得できません。「地図を更新」をお試しください。';}
  }
  panel.addEventListener('toggle',()=>{if(panel.open&&!loaded){loaded=true;void load();}});
  if(panel.open){loaded=true;void load();}
  select.addEventListener('change',()=>void load());
  region.addEventListener('change',()=>void draw());
  time.addEventListener('change',()=>void draw());
  reload.addEventListener('click',()=>void load(true));
 }
 const panels=document.querySelectorAll('[data-wf-hazard-maps]');
 panels.forEach(start);
 const reveal=()=>{if(location.hash==='#wf-hazard-maps')panels.forEach(panel=>{panel.open=true;});};
 window.addEventListener('hashchange',reveal);reveal();
})();

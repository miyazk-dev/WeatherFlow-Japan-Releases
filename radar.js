'use strict';
(() => {
const $ = id => document.getElementById('r-'+id);
const [city,time,play,refresh,map,stamp,status] = ['city','time','play','refresh','map','stamp','status'].map($);
const root='https://www.jma.go.jp/bosai/jmatile/data/nowc/', z=9, n=2**z;
const cities={札幌:[43.06,141.35],仙台:[38.27,140.87],東京:[35.68,139.76],長野:[36.65,138.18],新潟:[37.92,139.04],名古屋:[35.17,136.91],大阪:[34.69,135.50],広島:[34.39,132.46],高松:[34.34,134.05],福岡:[33.59,130.40],那覇:[26.21,127.68]};
const utc=s=>Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8),+s.slice(8,10),+s.slice(10,12),+s.slice(12,14));
const clock=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const caption=f=>(f.future?'予測 ':'観測 ')+clock.format(utc(f.validtime));
let entries=[], request=0, timer, pending=false;
function stop(){clearInterval(timer);timer=undefined;play.textContent='再生';play.setAttribute('aria-pressed','false');}
async function forecast(id){
  const controller=new AbortController(), t=setTimeout(()=>controller.abort(),8500);
  try {
    const r=await fetch(root+'targetTimes_'+id+'.json',{signal:controller.signal});
    if(!r.ok) throw Error(r.status);
    return (await r.json()).filter(f=>/^\d{14}$/.test(f?.basetime)&&/^\d{14}$/.test(f?.validtime)&&f.elements?.includes('hrpns'));
  } finally {clearTimeout(t);}
}
const cache=new Map();
function img(url,cls){
  if(cache.has(url)) return cache.get(url);
  if(cache.size>=240) cache.delete(cache.keys().next().value);
  const result=new Promise(resolve=>{
    const node=new Image();
    node.alt='';node.className=cls;node.referrerPolicy='no-referrer';
    const guard=setTimeout(()=>finish(null),7500);
    function finish(value){clearTimeout(guard);node.onload=node.onerror=null;resolve(value);}
    node.onload=()=>finish(node);node.onerror=()=>finish(null);node.src=url;
  });
  cache.set(url,result);
  result.then(value=>{if(!value && cache.get(url)===result) cache.delete(url);});
  return result;
}
async function show(index){
  const f=entries[index], name=city.value;
  if(!f) return false;
  const own=++request;
  pending=true;
  if(!timer) status.textContent='雨雲画像を取得中。表示済みの地図はそのままです。';
  const [lat,lon]=cities[name], x=n*(lon+180)/360, y=n*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2;
  const left=Math.floor(x)-1, top=Math.floor(y)-1;
  const layers=await Promise.all(Array.from({length:9},(_,i)=>{
    const tile=z+'/'+(left+i%3)+'/'+(top+Math.floor(i/3))+'.png';
    return Promise.all([img('https://cyberjapandata.gsi.go.jp/xyz/pale/'+tile,'r-base'),img(root+f.basetime+'/none/'+f.validtime+'/surf/hrpns/'+tile,'r-echo')]);
  }));
  if(own!==request) return false;
  pending=false;
  if(layers.some(pair=>pair.some(v=>!v))){
    status.textContent='この時刻の地図または雨雲画像を取得できません。別の時刻を選ぶか更新してください。';return false;
  }
  const grid=document.createElement('div');grid.className='r-grid';
  for(const pair of layers){const tile=document.createElement('div');tile.append(...pair.map(node=>node.cloneNode()));grid.append(tile);}
  const pin=document.createElement('span');pin.className='r-pin';pin.textContent=name;
  pin.style.left=(x-left)/3*100+'%';pin.style.top=(y-top)/3*100+'%';
  map.replaceChildren(grid,pin);
  const label=name+' ／ '+caption(f)+' JST';
  stamp.textContent=label;map.setAttribute('aria-label',label+'の降水レーダー');
  time.value=String(index);status.textContent='観測と予測は地図上部の表示で区別できます。';
  return true;
}
async function update(){
  stop();const own=++request;refresh.disabled=time.disabled=play.disabled=true;
  status.textContent='気象庁の観測・予測時刻を取得中…';
  const [a,b]=await Promise.allSettled([forecast('N1'),forecast('N2')]);
  if(own!==request) return;
  refresh.disabled=false;
  const now=Date.now(), obs=(a.value||[]).filter(f=>utc(f.validtime)>now-7200000 && utc(f.validtime)<=now+300000).sort((a,b)=>a.validtime.localeCompare(b.validtime)).slice(-6);
  const candidates=b.value||[], last=candidates.map(f=>f.basetime).sort().pop();
  entries=[...obs,...candidates.filter(f=>f.basetime===last&&utc(f.validtime)>now&&utc(f.validtime)-utc(f.basetime)<=3600000).sort((a,b)=>a.validtime.localeCompare(b.validtime)).map(f=>({...f,future:true}))];
  time.replaceChildren(...entries.map((f,i)=>new Option(caption(f),i)));
  if(!entries.length){pending=false;status.textContent='新しいレーダーデータを取得できません。時間をおいて更新してください。';return;}
  time.disabled=false;play.disabled=entries.length<2;
  const start=Math.max(0,obs.length-1), guard=request+1;
  time.value=String(start);
  if(!await show(start)&&guard===request&&start>0) await show(start-1);
}
for(const name of Object.keys(cities)) city.add(new Option(name,name));
city.value='長野';
const saveKey='weatherflowRadarCities', largeKey='weatherflowRadarLarge';
function saved(){
  try { const obj=JSON.parse(localStorage.getItem(saveKey)); return obj && typeof obj==='object' ? obj : {}; } catch { return {}; }
}
function favorites(){
  const current=saved(), set=$('favorites');
  set.replaceChildren();
  for(const label of ['自宅','学校','よく行く駅']){
    const name=current[label];
    if(!Object.hasOwn(cities,name)) continue;
    const action=document.createElement('button');action.type='button';action.className='button outline';
    action.textContent=label+'：'+name;
    action.onclick=()=>{city.value=name;if(entries.length) city.onchange();else if(!refresh.disabled) update();};
    set.append(action);
  }
}
$('save').onclick=()=>{
  try {
    const label=$('slot').value;
    localStorage.setItem(saveKey,JSON.stringify({...saved(),[label]:city.value}));
    $('save-status').textContent=label+'に'+city.value+'を保存しました。';
    favorites();
  } catch { $('save-status').textContent='このブラウザーでは地点を保存できません。'; }
};
function textSize(on){
  document.body.classList.toggle('radar-large',on);
  $('large').setAttribute('aria-pressed',String(on));
  $('large').textContent=on?'標準の文字サイズ':'文字を大きく';
}
$('large').onclick=()=>{
  const on=$('large').getAttribute('aria-pressed')!=='true';
  textSize(on);
  try {localStorage.setItem(largeKey,on?'1':'0');} catch {}
};
try {textSize(localStorage.getItem(largeKey)==='1');} catch {}
favorites();
city.onchange=()=>{stop();if(!refresh.disabled&&entries.length) show(+time.value);};
time.onchange=()=>{stop();show(+time.value);};refresh.onclick=update;
play.onclick=()=>{if(timer) return stop();play.textContent='停止';play.setAttribute('aria-pressed','true');let index=+time.value;
 timer=setInterval(async()=>{if(pending) return;index=(index+1)%entries.length;if(!await show(index)) stop();},1600);};
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
if('IntersectionObserver' in window){const observer=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){observer.disconnect();if(!entries.length&&!refresh.disabled) update();}});observer.observe($('stamp'));}
})();

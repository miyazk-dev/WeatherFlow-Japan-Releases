'use strict';
(() => {
const $ = id => document.getElementById('r-'+id);
const [city,time,play,refresh,map,stamp,status] = ['city','time','play','refresh','map','stamp','status'].map($);
const root='https://www.jma.go.jp/bosai/jmatile/data/nowc/';
const palette=new Set([0xf2f2ff,0xa0d2ff,0x218cff,0x0041ff,0xfafa00,0xfaf500,0xff9900,0xff2800,0xb40068]);
const cities={札幌:[43.06,141.35],仙台:[38.27,140.87],東京:[35.68,139.76],長野:[36.65,138.18],新潟:[37.92,139.04],名古屋:[35.17,136.91],大阪:[34.69,135.50],広島:[34.39,132.46],高松:[34.34,134.05],福岡:[33.59,130.40],那覇:[26.21,127.68]};
const utc=s=>Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8),+s.slice(8,10),+s.slice(10,12),+s.slice(12,14));
const clock=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const caption=f=>(f.future?'予測 ':'観測 ')+clock.format(utc(f.validtime));
let entries=[], request=0, timer, playing=false, replayToken=0, shownIndex=-1;
function stop(){
  clearTimeout(timer);timer=undefined;
  ++replayToken;
  if(playing) { ++request; if(shownIndex>=0) time.value=String(shownIndex); }
  playing=false;
  play.textContent='再生';play.setAttribute('aria-pressed','false');
}
async function forecast(id){
  const controller=new AbortController(), t=setTimeout(()=>controller.abort(),8500);
  try {
    const r=await fetch(root+'targetTimes_'+id+'.json',{signal:controller.signal});
    if(!r.ok) throw Error(r.status);
    return (await r.json()).filter(f=>/^\d{14}$/.test(f?.basetime)&&/^\d{14}$/.test(f?.validtime)&&f.elements?.includes('hrpns'));
  } finally {clearTimeout(t);}
}
const cache=new Map();
function img(url,cls,cors=false){
  const key=url+(cors?'#read':'');
  if(cache.has(key)) return cache.get(key);
  if(cache.size>=240) cache.delete(cache.keys().next().value);
  const result=new Promise(resolve=>{
    const node=new Image();
    node.alt='';node.className=cls;node.referrerPolicy='no-referrer';
    if(cors) node.crossOrigin='anonymous';
    const guard=setTimeout(()=>finish(null),7500);
    function finish(value){clearTimeout(guard);node.onload=node.onerror=null;resolve(value);}
    node.onload=()=>finish(node);node.onerror=()=>finish(null);node.src=url;
  });
  cache.set(key,result);
  result.then(value=>{if(!value && cache.get(key)===result) cache.delete(key);});
  return result;
}
const canvas=document.createElement('canvas'); canvas.width=256;canvas.height=256;
const context=canvas.getContext('2d',{willReadFrequently:true});
function counts(image,crop){
  if(!image||image.naturalWidth!==256||image.naturalHeight!==256||image.crossOrigin!=='anonymous'||!context) return null;
  try {
    context.clearRect(0,0,256,256);context.drawImage(image,0,0);
    const data=context.getImageData(...(crop||[0,0,256,256])).data;
    let rain=0,unknown=0;
    for(let i=0;i<data.length;i+=4){
      if(data[i+3]<100) continue;
      if(palette.has((data[i]<<16)|(data[i+1]<<8)|data[i+2])) rain++; else unknown++;
    }
    return {rain,unknown};
  } catch { return null; }
}
function rawOverlay(image,crop){
  const node=image.cloneNode();
  if(!crop) return node;
  const box=document.createElement('div');box.className='r-echo r-cropped';box.setAttribute('aria-hidden','true');
  const [x,y,w,h]=crop;
  node.className='r-crop-image';
  Object.assign(node.style,{width:256/w*100+'%',height:256/h*100+'%',left:-x/w*100+'%',top:-y/h*100+'%'});
  box.append(node); return box;
}
function clearOverlay(image,crop){
  if(image.crossOrigin!=='anonymous' || image.naturalWidth!==256 || image.naturalHeight!==256) return rawOverlay(image,crop);
  const layer=document.createElement('canvas');layer.width=layer.height=256;layer.className='r-echo';layer.setAttribute('aria-hidden','true');
  try {
    const out=layer.getContext('2d',{willReadFrequently:true});
    out.imageSmoothingEnabled=false;
    out.drawImage(image,...(crop||[0,0,256,256]),0,0,256,256);
    const pixels=out.getImageData(0,0,256,256), a=pixels.data;
    for(let i=0;i<a.length;i+=4){
      if(a[i+3]<100) continue;
      const rgb=(a[i]<<16)|(a[i+1]<<8)|a[i+2];
      if(rgb===0xf2f2ff){a[i]=88;a[i+1]=157;a[i+2]=223;}
      else if(rgb===0xa0d2ff){a[i]=43;a[i+1]=128;a[i+2]=207;}
      else if(rgb===0x218cff){a[i]=7;a[i+1]=96;a[i+2]=190;}
    }
    out.putImageData(pixels,0,0);return layer;
  } catch {return rawOverlay(image,crop);}
}
const position=(lat,lon,z)=>{
 const n=2**z;
 return [n*(lon+180)/360,n*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2];
};
const echoUrl=(f,tile)=>root+f.basetime+'/none/'+f.validtime+'/surf/hrpns/'+tile;
const readableEcho=async(f,tile,fallback)=>{
 const url=echoUrl(f,tile), image=await img(url,'r-echo',true);
 return image || (fallback?await img(url,'r-echo'):null);
};
// Use the same overview rain tiles in both wide views. Zoom 7 is the
// exact geographic quarter of a zoom-6 slippy-map tile, not a new dataset.
function overviewTile(z,x,y){
  if(z!==7) return {url:z+'/'+x+'/'+y+'.png',crop:null};
  const parentX=Math.floor(x/2), parentY=Math.floor(y/2);
  return {url:'6/'+parentX+'/'+parentY+'.png',crop:[(x-parentX*2)*128,(y-parentY*2)*128,128,128]};
}
async function show(index){
  const f=entries[index], name=city.value;
  if(!f) return false;
  const own=++request;
  status.textContent=caption(f)+' の画像を取得中。地図上部の時刻は表示済み画像のものです。';
  const z=Number($('zoom').value), [lat,lon]=cities[name], [x,y]=position(lat,lon,z);
  const left=Math.floor(x)-1, top=Math.floor(y)-1;
  const layers=await Promise.all(Array.from({length:9},(_,i)=>{
    const tx=left+i%3, ty=top+Math.floor(i/3);
    const tile=z+'/'+tx+'/'+ty+'.png', overview=overviewTile(z,tx,ty);
    return Promise.all([img('https://cyberjapandata.gsi.go.jp/xyz/pale/'+tile,'r-base'),readableEcho(f,overview.url,true),overview.crop]);
  }));
  if(own!==request) return false;
  const missing=layers.some(([base,echo])=>!base||!echo);
  if(!layers.some(pair=>pair[0])||!layers.some(pair=>pair[1])){
    status.textContent='この時刻の地図または雨雲画像を取得できません。別の時刻を選ぶか更新してください。';return false;
  }
  const grid=document.createElement('div');grid.className='r-grid';
  for(const [base,echo,crop] of layers){const tile=document.createElement('div');if(!base||!echo) tile.className='r-tile-missing';if(base) tile.append(base.cloneNode());if(echo) tile.append(clearOverlay(echo,crop));grid.append(tile);}
  const pin=document.createElement('span');pin.className='r-pin';pin.textContent=name;
  pin.style.left=(x-left)/3*100+'%';pin.style.top=(y-top)/3*100+'%';
  map.replaceChildren(grid,pin);
  const label=name+' ／ '+caption(f)+' JST';
  stamp.textContent=label;map.setAttribute('aria-label',label+'の降水レーダー');
  time.value=String(index);shownIndex=index;
  const evidence=layers.map(([,echo,crop])=>counts(echo,crop));
  $('scale-note').textContent=z===7?'「さらに広域」と同じ降水画像を、今の地図範囲に合わせて拡大しています。表示範囲の外にある降水は見えません。':z===6?'「広域」と同じ降水画像で、より広い範囲を表示しています。':'周辺は別の、細かい範囲の降水画像を使います。';
  $('rain-state').textContent=evidence.some(e=>e?.rain)
    ? '表示範囲内に降水域があります。'
    : evidence.every(e=>e && e.unknown===0)
      ? 'この時刻、表示範囲に降水エコーはありません。雲そのものを表示する地図ではありません。'
      : '地図は表示できましたが、色データの判定はできません。無降水とは限りません。';
  status.textContent=missing?'画像の一部を取得できませんでした。表示が欠けた範囲の降水は確認できません。':'観測と予測は地図上部の表示で区別できます。';
  return true;
}
async function update(){
  stop();shownIndex=-1;const own=++request;refresh.disabled=time.disabled=play.disabled=true;
  status.textContent='気象庁の観測・予測時刻を取得中…';
  const [a,b]=await Promise.allSettled([forecast('N1'),forecast('N2')]);
  if(own!==request) return;
  refresh.disabled=false;
  const now=Date.now(), obs=(a.value||[]).filter(f=>utc(f.validtime)>now-7200000 && utc(f.validtime)<=now+300000).sort((a,b)=>a.validtime.localeCompare(b.validtime)).slice(-6);
  const candidates=b.value||[], last=candidates.map(f=>f.basetime).sort().pop();
  entries=[...obs,...candidates.filter(f=>f.basetime===last&&utc(f.validtime)>now&&utc(f.validtime)-utc(f.basetime)<=3600000).sort((a,b)=>a.validtime.localeCompare(b.validtime)).map(f=>({...f,future:true}))];
  whenChoices();
  time.replaceChildren(...entries.map((f,i)=>new Option(caption(f),i)));
  if(!entries.length){status.textContent='新しいレーダーデータを取得できません。時間をおいて更新してください。';return;}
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
$('zoom').onchange=city.onchange;
time.onchange=()=>{stop();show(+time.value);};refresh.onclick=update;
play.onclick=()=>{
  if(playing){stop();status.textContent='再生を停止しました。地図上部は最後に表示できた時刻です。';return;}
  if(entries.length<2) return;
  const token=++replayToken;
  playing=true;play.textContent='停止';play.setAttribute('aria-pressed','true');
  let index=shownIndex>=0?shownIndex:Number(time.value), missed=0;
  async function next(){
    if(token!==replayToken) return;
    index=(index+1)%entries.length;
    const loaded=await show(index);
    if(token!==replayToken) return;
    if(loaded){
      if(missed) status.textContent='取得できない時刻を飛ばして再生しています。';
      missed=0;
    }else{
      missed++;
      if(missed>=entries.length){stop();status.textContent='再生できる画像が取得できません。「雨雲を更新」で再試行してください。';return;}
      status.textContent='取得できない時刻を飛ばします。地図上部は表示済みの時刻です。';
    }
    timer=setTimeout(next,loaded?1050:300);
  }
  next();
};
const from=$('trip-from'), to=$('trip-to'), when=$('trip-time'), duration=$('trip-duration');
for(const person of Object.keys(cities)){from.add(new Option(person,person));to.add(new Option(person,person));}
from.value=to.value='長野';
function whenChoices(){
 const times=entries.filter(f=>f.future&&utc(f.validtime)>Date.now());
 when.replaceChildren(...times.map(f=>new Option(clock.format(utc(f.validtime))+' JST',f.validtime)));
 $('trip-check').disabled=!times.length;
}
refresh.addEventListener('click',()=>{$('trip-list').replaceChildren();});
async function spot(f,cityName){
 const z=10,[x,y]=position(...cities[cityName],z), a=Math.floor(x), b=Math.floor(y);
 const image=await readableEcho(f,z+'/'+a+'/'+b+'.png',false);
 const px=Math.floor((x-a)*256), py=Math.floor((y-b)*256);
 const left=Math.max(0,px-2), top=Math.max(0,py-2);
 const data=counts(image,[left,top,Math.min(255,px+2)-left+1,Math.min(255,py+2)-top+1]);
 if(data?.rain) return '周辺に降水エコーあり';
 if(data && !data.unknown) return '周辺に目立つ降水エコーなし';
 return 'データを判定できません';
}
$('trip-check').onclick=async()=>{
 const button=$('trip-check'), list=$('trip-list'), message=$('trip-status'), departure=entries.find(f=>f.future&&f.validtime===when.value);
 if(!departure||utc(departure.validtime)<=Date.now()){message.textContent='予測時刻を更新してから、もう一度お試しください。';return;}
 const a=from.value,b=to.value, arriving=utc(departure.validtime)+Number(duration.value)*60000;
 const end=entries.find(f=>f.future&&utc(f.validtime)===arriving);
 button.disabled=true;list.replaceChildren();message.textContent='出発地と到着地の予測を確認中…';
 try{
  const rows=await Promise.all([
   spot(departure,a).then(x=>'出発 '+clock.format(utc(departure.validtime))+' '+a+'：'+x),
   end?spot(end,b).then(x=>'到着 '+clock.format(arriving)+' '+b+'：'+x):'到着 '+clock.format(arriving)+' '+b+'：現在の予測範囲外',
  ]);
  for(const row of rows){const li=document.createElement('li');li.textContent=row;list.append(li);}
  message.textContent='出発地と到着地の都市中心付近のみの目安です。移動経路の予測ではありません。';
 }finally{button.disabled=false;}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
const autoLoad=()=>{if(!entries.length&&!refresh.disabled) update();};
if(['#live-radar','#commute'].includes(location.hash)) autoLoad();
if('IntersectionObserver' in window){const observer=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){observer.disconnect();autoLoad();}});observer.observe($('title'));observer.observe($('trip-check'));}
})();

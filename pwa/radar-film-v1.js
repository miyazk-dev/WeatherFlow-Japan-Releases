const endpoint='https://www.jma.go.jp/bosai/jmatile/data/nowc/';
const mapRoot='https://cyberjapandata.gsi.go.jp/xyz/pale/';
const get=id=>document.getElementById(id);
const label=new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'});
const parse=t=>new Date(t.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/,'$1-$2-$3T$4:$5:$6Z'));
export function radarFrames(observed, predicted) {
 const valid=(list,forecast)=>(Array.isArray(list)?list:[]).filter(x=>
  typeof x?.basetime==='string' && typeof x?.validtime==='string' && /^\d{14}$/.test(x.basetime) &&
  /^\d{14}$/.test(x.validtime) && Number.isFinite(+parse(x.validtime)) && Number.isFinite(+parse(x.basetime)) &&
  (!Array.isArray(x.elements)||x.elements.includes('hrpns')) &&
  (forecast?x.validtime>x.basetime:x.validtime===x.basetime)).map(x=>({...x,forecast}));
 const obs=valid(observed,false).sort((a,b)=>a.validtime.localeCompare(b.validtime)).slice(-5);
 const fc=valid(predicted,true).sort((a,b)=>b.basetime.localeCompare(a.basetime)).filter((x,i,a)=>
   x.basetime===a[0].basetime && +parse(x.validtime)-+parse(x.basetime)<=30*60e3
   && (!obs.length || x.validtime > obs.at(-1).validtime)).sort((a,b)=>a.validtime.localeCompare(b.validtime));
 return [...new Map(obs.map(x=>[x.validtime,x])).values(),...new Map(fc.map(x=>[x.validtime,x])).values()].slice(0,11);
}
export const positionTiles=(lat,lon,z)=>{
 const n=2**z, a=Math.min(85.05112878,Math.max(-85.05112878,lat))*Math.PI/180;
 return {x:(lon+180)/360*n,y:(1-Math.asinh(Math.tan(a))/Math.PI)/2*n,n};
};
const download=async file=>{
 if(window.WFLocation?.fetchJson)return WFLocation.fetchJson(endpoint+file);
 const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),7000);
 try{const r=await fetch(endpoint+file,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();return await r.json();}
 finally{clearTimeout(timer);}
};
export function setupRadar(getPref) {
 let center=null,frames=[],active=0,token=0,frameStamp=0,playTimer=null,gpsVersion=0,pinnedBase='';
 let shownTag='',shownCaption='',playGeneration=0,playing=false,preloadTimer=null,requests=0,preloads=0;
 const tileCache=new Map();
 const map=get('map'), base=get('map-base'), rain=get('map-rain'), frame=get('frame'), status=get('radar-status'), play=get('play');
 const stop=()=>{clearTimeout(playTimer);playTimer=null;++playGeneration;playing=false;play.textContent='再生';play.setAttribute('aria-pressed','false');};
 function getTile(url,preview=false){
  if(tileCache.has(url)){
   const existing=tileCache.get(url);tileCache.delete(url);tileCache.set(url,existing);return existing;
  }
  if(preview&&(preloads>=2||requests>=4))return null;
  const img=new Image();img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
  ++requests;if(preview)++preloads;
  const promise=new Promise(resolve=>{
   let settled=false;
   function done(ok){
    if(settled)return;settled=true;clearTimeout(timer);img.onload=img.onerror=null;
    --requests;if(preview)--preloads;
    if(!ok)img.removeAttribute('src');
    resolve(ok?img:null);
   }
   const timer=setTimeout(()=>done(false),4800);
   img.onload=()=>{
     if(typeof img.decode==='function')img.decode().then(()=>done(true),()=>done(img.naturalWidth>0));
     else done(true);
   };
   img.onerror=()=>done(false);img.src=url;
  });
  tileCache.set(url,promise);
  if(tileCache.size>72)tileCache.delete(tileCache.keys().next().value);
  promise.then(image=>{if(!image&&tileCache.get(url)===promise)tileCache.delete(url);});
  return promise;
 }
 const radarUrl=(r,xx,j)=>endpoint+r.basetime+'/none/'+r.validtime+'/surf/hrpns/6/'+xx+'/'+j+'.png';
 function warmNearby(index,tiles,stamp){
  clearTimeout(preloadTimer);
  if(frames.length<2||document.hidden)return;
  const candidates=[(index+1)%frames.length];
  if(!playing&&frames.length>2)candidates.push((index+frames.length-1)%frames.length);
  const urls=[...new Set(candidates.flatMap(n=>tiles.map(([,j,xx])=>radarUrl(frames[n],xx,j))))].filter(url=>!tileCache.has(url)).slice(0,12);
  async function worker(){
   while(stamp===token&&!document.hidden&&urls.length){
    const cacheEntry=getTile(urls.shift(),true);if(!cacheEntry)return;
    await cacheEntry;
   }
  }
  preloadTimer=setTimeout(()=>{if(stamp===token){void worker();void worker();}},0);
 }
 async function playback(generation,first=false){
  if(generation!==playGeneration||!playing||document.hidden)return;
  if(!first){
   active=(active+1)%frames.length;frame.value=String(active);
   await draw();
  }
  if(generation===playGeneration&&playing)playTimer=setTimeout(()=>void playback(generation),first?1000:1100);
 }
 async function draw() {
  if(!center || !frames.length||map.hidden)return;
  clearTimeout(preloadTimer);
  const record=frames[active],z=+get('radar-zoom').value;
  const {x,y,n}=positionTiles(center.lat,center.lon,z), stamp=++token;
  const w=map.clientWidth,h=map.clientHeight;
  const left=Math.floor(x-w/512),right=Math.floor(x+w/512),top=Math.floor(y-h/512),bottom=Math.floor(y+h/512);
  const tag=[x,y,z,w,h].join(',');
  const image=(url,leftPx,topPx,size=256)=>{
   const img=new Image();img.alt='';img.width=size;img.height=size;img.decoding='async';img.referrerPolicy='no-referrer';
   img.style.left=leftPx+'px';img.style.top=topPx+'px';img.style.width=size+'px';img.style.height=size+'px';img.src=url;return img;
  };
  const layers=[];
  for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++)if(j>=0&&j<n)layers.push([i,j,((i%n)+n)%n]);
  if(tag!==pinnedBase){
   base.replaceChildren(...layers.map(([i,j,xx])=>image(mapRoot+z+'/'+xx+'/'+j+'.png',w/2+(i-x)*256,h/2+(j-y)*256)));pinnedBase=tag;
  }
  // All visual zooms project the same proven native JMA precipitation layer, at z=6.
  const nativeZ=6, scale=2**(z-nativeZ), tileSize=256*scale;
  const rx=x/scale,ry=y/scale,limit=2**nativeZ,echo=[];
  for(let i=Math.floor(rx-w/tileSize/2);i<=Math.floor(rx+w/tileSize/2);i++)
   for(let j=Math.floor(ry-h/tileSize/2);j<=Math.floor(ry+h/tileSize/2);j++)
    if(j>=0&&j<limit)echo.push([i,j,((i%limit)+limit)%limit]);
  const caption=center.title+' ／ '+(frame.options[active]?.textContent??'');
  const requestedIndex=active;
  if(shownTag!==tag){rain.replaceChildren();shownTag='';shownCaption='';delete status.dataset.filmEpoch;}
  const pending=setTimeout(()=>{
   if(stamp===token)status.textContent=shownCaption?
    shownCaption+' ／ 選択した時刻を読み込み中。':caption+' ／ 雨雲の画像を読み込み中。';
  },350);
  const initial=echo.map(([i,j,xx])=>({i,j,load:getTile(radarUrl(record,xx,j))}));
  const loaded=await Promise.all(initial.map(async tile=>({...tile,source:await tile.load})));
  clearTimeout(pending);
  if(stamp!==token)return;
  const pictures=loaded.filter(t=>t.source).map(({i,j,source})=>{
    const img=source.cloneNode();img.alt='';img.width=tileSize;img.height=tileSize;
    Object.assign(img.style,{left:(w/2+(i-rx)*tileSize)+'px',top:(h/2+(j-ry)*tileSize)+'px',
      width:tileSize+'px',height:tileSize+'px'});return img;
  });
  if(!pictures.length){
   status.textContent=shownCaption?
    shownCaption+' ／ 選択した時刻の雨雲データを取得できず、直前の画像を表示中。':
    caption+' ／ この範囲の雨雲データを確認できません。降水なしとは判断できません。';
  }else{
   rain.replaceChildren(...pictures);shownTag=tag;shownCaption=caption;status.dataset.filmEpoch=String(+parse(record.validtime));
   status.textContent=caption+(pictures.length<echo.length?' ／ 一部の雨雲データは未取得です。':'');
  }
  warmNearby(requestedIndex,echo,stamp);
 }

 async function loadCenter(location,refresh=false){
  stop();++token;clearTimeout(preloadTimer);center=location;map.hidden=true;get('timeline').hidden=true;
  rain.replaceChildren();shownTag='';shownCaption='';delete status.dataset.filmEpoch;
  const version=++gpsVersion;
  if(refresh || !frames.length || Date.now()-frameStamp>4*60e3){
    status.textContent='雨雲データの時刻を確認中。';
    const [past,future]=await Promise.allSettled([download('targetTimes_N1.json'),download('targetTimes_N2.json')]);
    if(version!==gpsVersion)return;
    const data=radarFrames(past.value,future.value);
    if(!data.length){status.textContent='雨雲データを取得できません。通信を確認して、場所のボタンをもう一度押してください。';return;}
    frames=data;frameStamp=Date.now();
  }
  if(version!==gpsVersion)return;
  frame.replaceChildren(...frames.map((r,i)=>(()=>{const opt=new Option((r.forecast?'予測 ':'観測 ')+label.format(parse(r.validtime))+' JST',String(i));opt.dataset.epoch=String(+parse(r.validtime));opt.dataset.kind=r.forecast?'forecast':'observation';return opt;})()));
  active=Math.max(0,frames.filter(r=>!r.forecast).length-1);frame.value=String(active);
  map.hidden=false;get('timeline').hidden=false;draw();
 }
 get('radar-region').addEventListener('click',()=>{
  const p=getPref();if(p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon))void loadCenter({...p,title:p.radarTitle||p.name+'庁付近'});
 });
 get('radar-gps').addEventListener('click',()=>{
  if(!navigator.geolocation){status.textContent='このブラウザーでは現在地を取得できません。都道府県を選んでください。';return;}
  stop();
  const version=++gpsVersion;status.textContent='位置情報の許可を確認してください。';
  navigator.geolocation.getCurrentPosition(pos=>{
   if(version!==gpsVersion)return;
   const {latitude:lat,longitude:lon}=pos.coords;
   if(lat<20||lat>47||lon<122||lon>154){status.textContent='日本周辺以外は表示対象外です。';return;}
   void loadCenter({lat,lon,title:'現在地付近'});
  },err=>{if(version!==gpsVersion)return;status.textContent=(err.code===1?'位置情報が許可されていません。':'現在地を取得できませんでした。')+'都道府県を選ぶと雨雲を表示できます。';},{enableHighAccuracy:false,timeout:8000,maximumAge:120000});
 });
 frame.addEventListener('change',()=>{stop();active=+frame.value;draw();});
 get('radar-zoom').addEventListener('change',()=>{stop();draw();});
 get('radar-refresh').addEventListener('click',()=>{if(center)void loadCenter(center,true);});
 play.addEventListener('click',()=>{
  if(playing){stop();return;}if(frames.length<2)return;
  playing=true;play.textContent='停止';play.setAttribute('aria-pressed','true');void playback(++playGeneration,true);
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();clearTimeout(preloadTimer);}});
 if('ResizeObserver' in window)new ResizeObserver(()=>{if(!map.hidden)draw();}).observe(map);
 return ()=>{stop();clearTimeout(preloadTimer);tileCache.clear();++gpsVersion;center=null;++token;frames=[];pinnedBase='';shownTag='';shownCaption='';base.replaceChildren();rain.replaceChildren();delete status.dataset.filmEpoch;map.hidden=true;get('timeline').hidden=true;status.textContent='表示する場所を選んでください。';};
}

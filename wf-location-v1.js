/* WeatherFlow: browser-only location; no coordinate requests or persistent storage. */
(() => {
  'use strict';
  const base='https://www.jma.go.jp/bosai/';
  // Use the script's own origin/path so /radar/, /pwa/ and the add-on sample share one dataset.
  const bundle=new URL('wf-location-areas-v1.json',document.currentScript?.src||location.href).href;
  const localOrigin=document.currentScript?.src||location.href;
  let pending=null, zones=null, stations=null, recentObs=null;
  const municipalZones=new Map();
  const messages={
    denied:'位置情報の許可がありません。ブラウザーの設定で許可するか、地点を選んでください。',
    unavailable:'現在地を確認できません。もう一度試すか、地点を選んでください。',
    timeout:'現在地を確認するのに時間がかかっています。空が見える場所で押し直すか、地域を選んでください。',
    unsupported:'この環境では現在地を使えません。地点を選んでください。',
    range:'気象庁の対応区域を確認できません。地点を選んでください。',
    accuracy:'現在地が大まかすぎるため、地点を選んでください。',
    data:'地域や観測所を確認できません。通信を確認するか、地点を選んでください。'
  };
  const fail=code=>Object.assign(new Error(messages[code]),{locationCode:code});
  const inBounds=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=20&&lat<=47&&lon>=122&&lon<=155;
  function locate(options){
    return new Promise((resolve,reject)=>{
      // Some providers do not call back if the OS permission prompt is left open.
      const guard=setTimeout(()=>reject(fail('timeout')), options.timeout+1000);
      navigator.geolocation.getCurrentPosition(({coords})=>{
        clearTimeout(guard);
        const {latitude:lat,longitude:lon,accuracy}=coords;
        if(!inBounds(lat,lon))return reject(fail('range'));
        if(!Number.isFinite(accuracy)||accuracy>30000)return reject(fail('accuracy'));
        resolve({lat,lon,accuracy});
      },e=>{
        clearTimeout(guard);
        reject(fail(e.code===1?'denied':e.code===3?'timeout':'unavailable'));
      },options);
    });
  }
  function fix(){
    if(!window.isSecureContext||!navigator.geolocation)return Promise.reject(fail('unsupported'));
    if(!pending){
      pending=locate({enableHighAccuracy:false,timeout:15000,maximumAge:120000})
        .catch(e=>{
          if(!['timeout','accuracy','unavailable'].includes(e.locationCode))throw e;
          return locate({enableHighAccuracy:true,timeout:30000,maximumAge:0});
        }).finally(()=>{pending=null;});
    }
    return pending;
  }
  // A bounded retry for transient failures, including a stalled response body.
  async function fetchJson(url,{timeout=20000,cache='default',retries=1}={}){
    for(let attempt=0;attempt<=retries;attempt++){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
      let permanent=false;
      try {
        const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,cache});
        if(!r.ok){
          permanent=r.status>=400&&r.status<500&&![408,429].includes(r.status);
          throw fail('data');
        }
        return await r.json();
      } catch{
        if(attempt===retries||permanent)throw fail('data');
      } finally {clearTimeout(timer);}
      await new Promise(resolve=>setTimeout(resolve,900));
    }
  }
  const json=path=>fetchJson(base+path);
  function ringContains(ring,x,y){
    let hit=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [a,b]=ring[i],[c,d]=ring[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
    }
    return hit;
  }
  async function area(lat,lon){
    if(!inBounds(lat,lon))throw fail('range');
    if(!zones)zones=fetchJson(bundle,{timeout:6500,retries:0}).then(data=>{
      if(!Array.isArray(data.entries) || data.entries.length<100)throw fail('data');
      return data.entries.map(([office,area,name,officeName,polygons])=>({location:{office,area,name,officeName},polygons}));
    }).catch(()=>Promise.all([
      fetchJson(base+'common/const/geojson/class10s.json',{timeout:8500,retries:0}),
      fetchJson(base+'common/const/area.json',{timeout:8500,retries:0})
    ]).then(([g,a])=>{
      if(!Array.isArray(g.features)||!a.offices||!a.class10s)throw fail('data');
      const list=[];
      for(const f of g.features){
        const code=f.properties?.code, info=a.class10s[code], office=info?.parent;
        if(!/^\d{6}$/.test(code)||!a.offices[office])continue;
        const geom=f.geometry;
        const polygons=geom?.type==='Polygon'?[geom.coordinates]:geom?.type==='MultiPolygon'?geom.coordinates:[];
        list.push({location:{office,area:code,name:info.name,officeName:a.offices[office].name},polygons});
      }
      return list;
    })).catch(e=>{zones=null;throw e;});
    for(const {location,polygons} of await zones){
      if(polygons.some(p=>p.length&&ringContains(p[0],lon,lat)&&!p.slice(1).some(hole=>ringContains(hole,lon,lat))))return location;
    }
    throw fail('range');
  }
  function nearest(pos, entries, usable=()=>true){
    let best=null;
    const rad=Math.PI/180,lat=pos.lat*rad;
    for(const [code,v] of entries){
      if(!/^\d{5}$/.test(code)||!usable(code,v))continue;
      const y=Array.isArray(v?.lat)?v.lat[0]+v.lat[1]/60:NaN,x=Array.isArray(v?.lon)?v.lon[0]+v.lon[1]/60:NaN;
      if(!inBounds(y,x))continue;
      const h=Math.sin((y*rad-lat)/2)**2+Math.cos(lat)*Math.cos(y*rad)*Math.sin((x-pos.lon)*rad/2)**2;
      const km=12742*Math.asin(Math.sqrt(Math.min(1,h)));
      if(km<=60&&(!best||km<best.km))best={code,name:v.kjName,km};
    }
    if(!best)throw fail('range');
    return best;
  }
  async function station(pos){
    if(!stations)stations=json('amedas/const/amedastable.json').catch(e=>{stations=null;throw e;});
    return nearest(pos,Object.entries(await stations));
  }
  // The dataset retains the original JMA coordinates, encoded as signed deltas.
  // Decode only candidate bounding boxes; never approximate a city from its centroid.
  function unpack(encoded,scale){
    const bytes=atob(encoded);
    let i=0;
    function read(){
      let n=0,shift=0,b;
      do {
        if(i===bytes.length||shift>28) throw fail('data');
        b=bytes.charCodeAt(i++);n+=(b&127)*2**shift;shift+=7;
      } while(b&128);
      return n%2 ? -(n+1)/2 : n/2;
    }
    const polys=[];
    for(let p=read();p>0;p--){
      const rings=[];
      for(let r=read();r>0;r--){
        const ring=[];let x=0,y=0;
        for(let j=read();j>0;j--){x+=read();y+=read();ring.push([x/scale,y/scale]);}
        rings.push(ring);
      }
      polys.push(rings);
    }
    return polys;
  }
  function contains(polygons,lon,lat){
    return polygons.some(r=>r.length&&ringContains(r[0],lon,lat)&&!r.slice(1).some(h=>ringContains(h,lon,lat)));
  }
  async function municipality(pos){
    const {lat,lon,accuracy}=pos;
    if(!inBounds(lat,lon)||!Number.isFinite(accuracy)||accuracy<0||accuracy>3000)return null;
    // Select one broad public data shard. Neither coordinates nor municipality IDs appear in requests.
    const shard=lon<131?0:lon<137?1:lon<140?2:3;
    if(!municipalZones.has(shard)){
      const url=new URL('wf-location-municipalities-v1-'+shard+'.json',localOrigin).href;
      const dataset=fetchJson(url,{timeout:6500,retries:0}).then(data=>{
        if(data.schema!==1||data.scale!==10000||!Array.isArray(data.entries)||data.entries.length<100)throw fail('data');
        return data.entries;
      }).catch(e=>{municipalZones.delete(shard);throw e;});
      municipalZones.set(shard,dataset);
    }
    let found=null;
    const dy=Math.max(accuracy,15)/111320, dx=dy/Math.cos(lat*Math.PI/180);
    for(const [code,municipality,office,area,name,officeName,box,encoded] of await municipalZones.get(shard)){
      const [left,bottom,right,top]=box;
      if(lon*1e4<left || lon*1e4>right || lat*1e4<bottom || lat*1e4>top)continue;
      const polys=unpack(encoded,10000);
      if(!contains(polys,lon,lat))continue;
      if(found)return null; // overlapping/ambiguous source polygons
      const offsets=[[dx,0],[-dx,0],[0,dy],[0,-dy],[dx*.707,dy*.707],[-dx*.707,dy*.707],[dx*.707,-dy*.707],[-dx*.707,-dy*.707]];
      if(offsets.some(([x,y])=>!contains(polys,lon+x,lat+y)))return null;
      found={code,municipality,office,area,name,officeName};
    }
    return found;
  }
  async function forecastPlace(pos){
    // Regional forecasts can still be shown when the optional detailed map is inaccessible.
    try{
      const city=await municipality(pos);
      if(city)return city;
    }catch{}
    return area(pos.lat,pos.lon);
  }
  function forecastLabel(resolved){
    const area=resolved.officeName===resolved.name ? resolved.officeName : resolved.officeName+'・'+resolved.name;
    return (resolved.municipality?'現在地：'+resolved.municipality+'。':'市区町村等は特定できませんでした。')+' 気象庁の予報区：'+area+'。';
  }
  const obsTime=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const obsValue=(obs,k,key)=>{
    const v=obs?.[k]?.[key];
    return Array.isArray(v)&&v[1]===0&&Number.isFinite(v[0])?v[0]:null;
  };
  async function observationSource(){
    if(recentObs&&Date.now()-recentObs.started<180000)return recentObs.promise;
    const p=(async()=>{
      if(!stations)stations=json('amedas/const/amedastable.json').catch(e=>{stations=null;throw e;});
      const [table,stamp]=await Promise.all([stations,(async()=>{
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
        try{
          const r=await fetch(base+'amedas/data/latest_time.txt',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
          if(!r.ok)throw fail('data');
          return (await r.text()).trim();
        }finally{clearTimeout(timer);}
      })()]);
      const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)\+09:00$/.exec(stamp);
      const time=Date.parse(stamp);
      if(!m||!Number.isFinite(time)||time>Date.now()+300000||Date.now()-time>5400000)throw fail('data');
      const obs=await fetchJson(base+'amedas/data/map/'+m.slice(1).join('')+'.json',{timeout:6500,retries:0});
      return {table,obs,time};
    })();
    const entry={started:Date.now(),promise:p};recentObs=entry;
    p.catch(()=>{if(recentObs===entry)recentObs=null;});
    return p;
  }
  async function showNearbyObservation(pos,node,isCurrent){
    if(!node)return;
    node.hidden=true;
    const parts=[];
    try{
      const {table,obs,time}=await observationSource();
      const entries=Object.entries(table);
      for(const [key,label,unit] of [['temp','気温','℃'],['precipitation1h','1時間雨量','mm']]){
        try{
          const item=nearest(pos,entries,code=>obsValue(obs,code,key)!==null);
          parts.push(label+' '+obsValue(obs,item.code,key).toFixed(1)+' '+unit+'（'+item.name+' 約'+(item.km<.1?'0.1km未満':item.km.toFixed(1)+'km')+'）');
        }catch{}
      }
      if(!isCurrent())return;
      node.textContent=parts.length?'近くのアメダス｜'+obsTime.format(new Date(time))+' JST 観測：'+parts.join(' ／ '):'近くのアメダスでは気温・雨量を確認できません。';
      node.hidden=false;
    }catch{
      if(!isCurrent())return;
      node.textContent='近くのアメダスは取得できません。予報とは別に表示しています。';
      node.hidden=false;
    }
  }
  function wire(button,status,apply,{auto=true}={}){
    let seq=0,hint;
    const cancel=()=>{++seq;clearTimeout(hint);button.removeAttribute('aria-busy');button.disabled=false;status.textContent='';};
    const run=async automatic=>{
      const id=++seq,isCurrent=()=>id===seq;
      clearTimeout(hint);button.disabled=true;button.setAttribute('aria-busy','true');
      status.textContent=automatic?'':'現在地を確認中…';
      hint=setTimeout(()=>{if(isCurrent())status.textContent='確認に時間がかかっています。地域を手動で選ぶこともできます。';},8000);
      try{
        const position=await fix();
        if(!isCurrent())return;
        if(!automatic)status.textContent='現在地を確認しました。周辺のデータを準備中…';
        const label=await apply(position,{isCurrent,automatic});
        if(isCurrent())status.textContent=label||'現在地周辺を表示しています。';
      } catch(e) {
        if(isCurrent())status.textContent=messages[e?.locationCode]||messages.data;
      } finally {if(isCurrent()){clearTimeout(hint);button.removeAttribute('aria-busy');button.disabled=false;}}
    };
    button.addEventListener('click',()=>void run(false));
    if(auto&&navigator.permissions?.query){
      const initial=seq;
      navigator.permissions.query({name:'geolocation'}).then(result=>{
        if(initial===seq&&result.state==='granted')void run(true);
      }).catch(()=>{});
    }
    return cancel;
  }
  window.WFLocation=Object.freeze({fix,area,municipality,forecastPlace,forecastLabel,showNearbyObservation,wire,nearest,station,fetchJson});
})();

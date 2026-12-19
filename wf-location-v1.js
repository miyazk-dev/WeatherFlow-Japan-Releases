/* WeatherFlow: browser-only location; no coordinate requests or persistent storage. */
(() => {
  'use strict';
  const base='https://www.jma.go.jp/bosai/';
  let pending=null, zones=null, stations=null;
  const messages={
    denied:'位置情報の許可がありません。ブラウザーの設定で許可するか、地点を選んでください。',
    unavailable:'現在地を確認できません。もう一度試すか、地点を選んでください。',
    unsupported:'この環境では現在地を使えません。地点を選んでください。',
    range:'気象庁の対応区域を確認できません。地点を選んでください。',
    accuracy:'現在地が大まかすぎるため、地点を選んでください。',
    data:'地域や観測所を確認できません。通信を確認するか、地点を選んでください。'
  };
  const fail=code=>Object.assign(new Error(messages[code]),{locationCode:code});
  const inBounds=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=20&&lat<=47&&lon>=122&&lon<=155;
  function fix(){
    if(!window.isSecureContext||!navigator.geolocation)return Promise.reject(fail('unsupported'));
    if(!pending){
      pending=new Promise((resolve,reject)=>{
        navigator.geolocation.getCurrentPosition(({coords})=>{
          const {latitude:lat,longitude:lon,accuracy}=coords;
          if(!inBounds(lat,lon))return reject(fail('range'));
          if(!Number.isFinite(accuracy)||accuracy>30000)return reject(fail('accuracy'));
          resolve({lat,lon,accuracy});
        },e=>reject(fail(e.code===1?'denied':'unavailable')),{enableHighAccuracy:false,timeout:9500,maximumAge:30000});
      }).finally(()=>{pending=null;});
    }
    return pending;
  }
  async function json(path){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await fetch(base+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)throw fail('data');
      return await response.json();
    } catch {throw fail('data');} finally {clearTimeout(timer);}
  }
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
    if(!zones)zones=Promise.all([json('common/const/geojson/class10s.json'),json('common/const/area.json')]).then(([g,a])=>{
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
    }).catch(e=>{zones=null;throw e;});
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
  function wire(button,status,apply,{auto=true}={}){
    let seq=0;
    const cancel=()=>{++seq;button.disabled=false;status.textContent='';};
    const run=async automatic=>{
      const id=++seq,isCurrent=()=>id===seq;
      button.disabled=true;status.textContent='';
      try{
        const position=await fix();
        if(!isCurrent())return;
        const label=await apply(position,{isCurrent,automatic});
        if(isCurrent())status.textContent=label||'現在地周辺を表示しています。';
      } catch(e) {
        if(isCurrent())status.textContent=messages[e?.locationCode]||messages.data;
      } finally {if(isCurrent())button.disabled=false;}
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
  window.WFLocation=Object.freeze({fix,area,wire,nearest,station});
})();

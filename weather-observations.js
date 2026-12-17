'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const root = $('weather-observations'), office = $('office'), area = $('area');
  if (!root || !office || !area) return;
  const base = 'https://www.jma.go.jp/bosai/';
  const cache = new Map(), MINUTE=60000;
  const aStatus=$('wf-amedas-status'), wStatus=$('wf-warning-status'), aSelect=$('wf-station'), aList=$('wf-observations'), wList=$('wf-warnings');
  const displayed = {};
  const dateJst = new Intl.DateTimeFormat('ja-JP', {timeZone:'Asia/Tokyo', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit',hourCycle:'h23'});
  const stamp = s => Number.isFinite(Date.parse(s)) ? dateJst.format(new Date(s)) : '時刻不明';
  const codes = {
    '33':'レベル5大雨特別警報','43':'レベル4大雨危険警報','03':'レベル3大雨警報','10':'レベル2大雨注意報',
    '39':'レベル5土砂災害特別警報','49':'レベル4土砂災害危険警報','09':'レベル3土砂災害警報','29':'レベル2土砂災害注意報',
    '38':'レベル5高潮特別警報','48':'レベル4高潮危険警報','08':'レベル3高潮警報','19':'レベル2高潮注意報',
    '35':'暴風特別警報','05':'暴風警報','15':'強風注意報','32':'暴風雪特別警報','02':'暴風雪警報','13':'風雪注意報',
    '36':'大雪特別警報','06':'大雪警報','12':'大雪注意報','37':'波浪特別警報','07':'波浪警報','16':'波浪注意報',
    '14':'雷注意報','17':'融雪注意報','20':'濃霧注意報','21':'乾燥注意報','22':'なだれ注意報',
    '23':'低温注意報','24':'霜注意報','25':'着氷注意報','26':'着雪注意報'
  };
  const levels = label => label.includes('特別警報') ? 0 : label.includes('危険警報') ? 1 : label.includes('警報') ? 2 : 3;
  function list(value) { return Array.isArray(value) ? value : []; }
  function putList(node, values) {
    node.replaceChildren(...values.map(value => {
      const li = document.createElement('li');
      li.textContent = value;
      return li;
    }));
  }
  async function get(path, ms, textResponse=false, refresh=false) {
    const prior=cache.get(path);
    if (prior && (prior.pending || (!refresh && Date.now()-prior.at<ms))) return prior.promise;
    const entry={pending:true,at:Date.now()};
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),10000);
    entry.promise=(async () => {
      try {
        const response=await fetch(base+path,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:refresh?'reload':'default'});
        if(!response.ok) throw new Error('HTTP '+response.status);
        return await (textResponse?response.text():response.json());
      } catch(error) {
        if(cache.get(path)===entry) cache.delete(path);
        throw error;
      } finally { entry.pending=false; clearTimeout(timer); }
    })();
    cache.set(path,entry);
    if(cache.size>100) for(const [key, item] of cache) if(!item.pending && Date.now()-item.at>30*MINUTE) cache.delete(key);
    return entry.promise;
  }
  function warningRows(raw, region) {
    if (!Array.isArray(raw)) throw new Error('無効な警報データ');
    const byKind=new Map();
    for(const block of raw) {
      if(!block?.warning || typeof block.dataTypeCode!=='string') continue;
      const key=block.dataTypeCode;
      const n=Date.parse(block.controlDatetime||block.reportDatetime);
      if(Number.isFinite(n) && (!byKind.has(key) || byKind.get(key).n<n)) byKind.set(key,{n,block});
    }
    let recognized=raw.length===0, time=0;
    const active=new Set();
    for (const {block,n} of byKind.values()) {
      const matching=list(block.warning.class10Items).filter(x=>!region || x?.areaCode===region);
      if(matching.length) {
        recognized=true;
        time=Math.max(time,Date.parse(block.reportDatetime)||n);
      }
      if(block.infoType==='取消') continue;
      for(const row of matching) for(const k of list(row.kinds)) {
        const c=String(k?.code||'');
        if(!/^\d{2}$/.test(c) || !k?.status || k.status==='解除' || k.status.includes('はなし')) continue;
        active.add(codes[c] || '気象情報（コード '+c+'）');
      }
    }
    if(!recognized) throw new Error('地域に対応する情報がない');
    return {time,active:[...active].sort((a,b)=>levels(a)-levels(b)||a.localeCompare(b,'ja'))};
  }
  function value(data,key) {
    const v=data?.[key];
    return Array.isArray(v) && v[1]===0 && typeof v[0]==='number' && Number.isFinite(v[0]) ? v[0] : null;
  }
  function drawStation(preferred) {
    if(!displayed.observation) return;
    const {stations,observations,time,scope}=displayed.observation;
    const name = stations[aSelect.value]?.kjName || aSelect.selectedOptions[0]?.textContent || '';
    const reading = observations[aSelect.value];
    const temp=value(reading,'temp'), rain=value(reading,'precipitation1h'), wind=value(reading,'wind'), humidity=value(reading,'humidity'), snow=value(reading,'snow');
    const items=[
      ['気温',temp,'℃'],['1時間降水量',rain,'mm'],['風速',wind,'m/s'],['湿度',humidity,'%'],['積雪深',snow,'cm']
    ];
    aStatus.textContent=scope+'の代表地点'+(name ? '：'+name : '')+' ／ '+stamp(time)+' 観測';
    if (!items.some(([,n])=>n!==null)) aStatus.textContent+='。この時刻に有効な観測値はありません。';
    putList(aList,items.map(([label,n,unit])=>label+'：'+(n===null?'観測値なし':n.toLocaleString('ja-JP',{maximumFractionDigits:1})+' '+unit)));
  }
  let generation=0, queued=false;
  async function load(manual=false) {
    const o=office.value;
    if(!/^\d{6}$/.test(o)) return;
    const region=!area.disabled && /^\d{6}$/.test(area.value) ? area.value : null;
    const scope=region ? area.selectedOptions[0]?.textContent : office.selectedOptions[0]?.textContent;
    const id=++generation;
    const past=aSelect.value;
    const current=()=>generation===id;
    const warningLink=$('wf-warning-source');
    warningLink.href=base+'warning/#area_type=offices&area_code='+o;
    aStatus.textContent='アメダスの観測値を読み込んでいます。';
    wStatus.textContent='気象警報・注意報を読み込んでいます。';
    aSelect.disabled=true; aSelect.replaceChildren(); displayed.observation=null;
    putList(aList,[]); putList(wList,[]);
    const warnings=(async () => {
      try {
        const raw=await get('warning/data/r8/'+o+'.json',5*MINUTE,false,manual);
        if(!current()) return;
        const w=warningRows(raw,region);
        wStatus.textContent=(scope || '選択した予報区')+'の集約情報'+(w.time?' ／ 最終発表 '+dateJst.format(new Date(w.time)):'');
        if(w.active.length) putList(wList,w.active);
        else wStatus.textContent+='。掲載対象の発表中の警報・注意報はありません。';
      } catch {
        if(!current()) return;
        wStatus.textContent='発表状況を確認できません。気象庁の警報ページをご確認ください。';
      }
    })();
    const amedas=(async () => {
      try {
        const [regions,stations,rawTime]=await Promise.all([
          get('forecast/const/forecast_area.json',24*60*MINUTE),
          get('amedas/const/amedastable.json',24*60*MINUTE),
          get('amedas/data/latest_time.txt',5*MINUTE,true,manual)
        ]);
        if(!current()) return;
        const time=rawTime.trim(), m=time.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)\+09:00$/);
        const at=Date.parse(time);
        if(!m || !Number.isFinite(at) || Date.now()-at>90*MINUTE || at-Date.now()>5*MINUTE) throw new Error('観測時刻が不明または古い');
        const rows=list(regions[o]);
        let stationsForArea=[...new Set(rows.filter(r=>!region || r?.class10===region).flatMap(r=>list(r?.amedas)))];
        if(!stationsForArea.length && !region) {
          const point=$('wx-point');
          stationsForArea=point ? [...point.options].map(i=>i.value) : [];
        }
        stationsForArea=stationsForArea.filter(i=>typeof i==='string' && /^\d{5}$/.test(i) && typeof stations[i]?.kjName==='string');
        if(!stationsForArea.length) {
          aStatus.textContent=(scope || '選択した地域')+'に代表観測点が設定されていません。観測点ごとのデータは気象庁で確認できます。';
          return;
        }
        const observations=await get('amedas/data/map/'+m.slice(1).join('')+'.json',60*MINUTE);
        if(!current()) return;
        if(!observations || typeof observations!=='object' || Array.isArray(observations)) throw new Error('無効な観測データ');
        aSelect.replaceChildren(...stationsForArea.map(i=>new Option(stations[i].kjName,i)));
        aSelect.value=stationsForArea.includes(past) ? past : stationsForArea.find(i=>['temp','precipitation1h','wind','humidity','snow'].some(k=>value(observations[i],k)!==null)) || stationsForArea[0];
        aSelect.disabled=false;
        displayed.observation={stations,observations,time,scope:scope||'選択した地域'};
        drawStation();
      } catch {
        if(!current()) return;
        aStatus.textContent='最新の観測値を取得できません。「観測・警報を更新」から再試行できます。';
      }
    })();
    await Promise.all([warnings,amedas]);
  }
  function schedule() {
    if(queued) return;
    queued=true;
    setTimeout(()=>{ queued=false; load(); },30);
  }
  new MutationObserver(schedule).observe(area,{childList:true,attributes:true,attributeFilter:['disabled']});
  office.addEventListener('change',schedule);
  area.addEventListener('change',schedule);
  aSelect.addEventListener('change',drawStation);
  $('wf-observations-refresh').addEventListener('click',()=>load(true));
  schedule();
})();

'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const office = $('office'), area = $('area'), point = $('wx-point');
  const refresh = $('wx-refresh'), status = $('wx-status'), official = $('wx-official');
  const base = 'https://www.jma.go.jp/bosai/';
  const backed = new Map(), known = new Set(['200000']);
  const preference = 'wfWebForecast';
  const dateJapan = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Tokyo', year:'numeric', month:'2-digit',day:'2-digit'});
  let config, data, officeLoaded, requestId = 0;
  function readChoice() { try { return JSON.parse(localStorage.getItem(preference)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(preference, JSON.stringify({office:office.value,area:area.value})); } catch {} }
  async function json(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, {signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  const dayLabel = d => d.slice(5,7).replace(/^0/,'') + '/' + d.slice(8,10).replace(/^0/,'');
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const hasValue = v => typeof v === 'string' && /^-?\d+$/.test(v);
  function forecastSeries(report, field) { return report?.timeSeries?.find(s => s.areas?.some(a => Array.isArray(a[field]))); }
  function rowFor(s, code) { return s?.areas?.find(a => a.area?.code === code); }
  function render() {
    if (!data || officeLoaded !== office.value) return;
    const report = data[0], code = area.value;
    const sky = forecastSeries(report, 'weathers'), row = rowFor(sky, code);
    const today = dateJapan.format(new Date());
    const tomorrow = dateJapan.format(new Date(Date.now() + 86400000));
    const days = [today,tomorrow];
    const daily = $('wx-days'), pops = $('wx-pops');
    const wind=forecastSeries(report,'winds'), windRow=rowFor(wind,code);
    daily.replaceChildren(); pops.replaceChildren();
    for(const [index, date] of days.entries()) {
      const i = sky?.timeDefines?.findIndex(t => t.startsWith(date));
      const value = i >= 0 ? row?.weathers?.[i] : null;
      const card = make('article', '', 'wx-day');
      card.append(make('h2', (index ? '明日' : '今日') + ' · ' + dayLabel(date)), make('p', value?.replace(/\s+/g, ' ').trim() || '発表データなし'));
      const windIndex=wind?.timeDefines?.findIndex(t=>t.startsWith(date));
      const windValue=windIndex>=0 ? windRow?.winds?.[windIndex] : null;
      if(windValue && $('wx-week')) card.append(make('p','風：'+windValue.replace(/\s+/g,' ').trim()));
      daily.append(card);
    }
    const precip = forecastSeries(report,'pops'), pr = rowFor(precip,code);
    precip?.timeDefines?.forEach((t,i) => {
      if (!days.includes(t.slice(0,10))) return;
      const hour = +t.slice(11,13), v = pr?.pops?.[i];
      const item=make('li',dayLabel(t) + ' ' + hour + '〜' + (hour+6) + '時：' + (hasValue(v) ? v + '%' : '発表なし'));
      if($('wx-week') && hasValue(v) && Number(v)>=0 && Number(v)<=100){
        const bar=document.createElement('meter');bar.max=100;bar.value=Number(v);bar.setAttribute('aria-hidden','true');item.append(bar);
      }
      pops.append(item);
    });
    $('wx-rain').hidden = !pops.childElementCount;
    renderTemps(days);
    renderOutdoor(code,today,wind,windRow,precip,pr);
    renderWeek();
  }
  function renderOutdoor(code,today,wind,windRow,precip,pr) {
    const mode=$('wx-outdoor-mode'), summary=$('wx-outdoor-summary');
    if(!mode || !summary) return;
    const chosen=area.selectedOptions[0]?.textContent || '選択地域';
    const idx=wind?.timeDefines?.findIndex(t=>t.startsWith(today));
    const windText=idx>=0 ? windRow?.winds?.[idx] : null;
    const chances=(precip?.timeDefines || []).map((t,i)=>t.startsWith(today)?pr?.pops?.[i]:null).filter(hasValue).map(Number).filter(v=>v>=0&&v<=100);
    const temp=forecastSeries(data?.[0],'temps'), station=rowFor(temp,point.value);
    const highIndex=temp?.timeDefines?.findIndex(t=>t.startsWith(today+'T09'));
    const high=highIndex>=0?station?.temps?.[highIndex]:null;
    summary.textContent=mode.value==='winter'
      ? '今日の最高気温：'+(hasValue(high)?high+'℃（'+station.area.name+'）':'発表データなし')+'。路面の状態は気温だけでは判断できません。'
      : chosen+'の今日：発表済み時間帯の最高降水確率 '+(chances.length?Math.max(...chances)+'%':'未発表')+' ／ 風 '+(windText?.replace(/\s+/g,' ').trim()||'未発表');
  }
  function renderWeek() {
    const section=$('wx-week'), list=$('wx-week-list');
    if(!section || !list) return;
    const weekly=data?.[1], series=forecastSeries(weekly,'weatherCodes');
    const region=rowFor(series,area.value) || (series?.areas?.length===1 ? series.areas[0] : null);
    if (!region) { section.hidden=true; return; }
    $('wx-week-region').textContent='発表地域：'+region.area.name+'。選択中の市町村単位の予報ではありません。';
    const labels={'100':'晴れ','200':'くもり','300':'雨','400':'雪'};
    list.replaceChildren();
    series.timeDefines.forEach((t,i)=>{
      const code=region.weatherCodes?.[i], pop=region.pops?.[i];
      const family=labels[String(code||'')[0]+'00'];
      if(family) list.append(make('li',dayLabel(t)+'：'+family+(code?.endsWith('00')?'':'を含む予報')+(hasValue(pop)?' ／ 降水確率 '+pop+'%':'')));
    });
    section.hidden=!list.childElementCount;
  }
  function renderTemps(days) {
    const temps = forecastSeries(data?.[0],'temps'), station = rowFor(temps,point.value);
    const list = $('wx-temps-list');
    list.replaceChildren();
    if (!station) { $('wx-temps').hidden = true; return; }
    days.forEach((d,i) => {
      const max = temps.timeDefines.findIndex(t => t.startsWith(d+'T09'));
      const min = i ? temps.timeDefines.findIndex(t => t.startsWith(d+'T00')) : -1;
      const low = station.temps[min], high = station.temps[max];
      const parts = [hasValue(high) ? '最高 '+high+'℃' : null,hasValue(low) ? '最低 '+low+'℃' : null].filter(Boolean);
      if (parts.length) list.append(make('li', (i ? '明日' : '今日')+'：'+parts.join(' ／ ')));
    });
    if (!list.childElementCount) list.append(make('li','発表データなし'));
    $('wx-temps').hidden = false;
  }
  function message(report, cached) {
    const time = report.reportDatetime;
    return (cached ? '「予報を更新」を押して再試行。前回の予報 · ' : '') + (report.publishingOffice || '気象庁') + (time ? ' · '+dayLabel(time)+' '+time.slice(11,16)+' 発表（日本時間）' : '');
  }
  function activate(next, code, old, cached) {
    const sky = forecastSeries(next[0],'weathers');
    if (!sky?.areas?.length) throw new Error('Invalid forecast');
    const stationBefore = point.value;
    data = next; officeLoaded = code;
    area.replaceChildren(...sky.areas.map(x => new Option(x.area.name,x.area.code)));
    if (Array.from(area.options).some(o => o.value === old)) area.value = old;
    area.disabled = false;
    const stations = forecastSeries(next[0],'temps')?.areas || [];
    point.replaceChildren(...stations.map(x => new Option(x.area.name,x.area.code)));
    if (Array.from(point.options).some(o => o.value === stationBefore)) point.value = stationBefore;
    status.textContent = message(next[0],cached);
    render(); save();
  }
  const savedReports = 'wfWebLastForecast';
  function storedReport(code) {
    try {
      const snapshot=JSON.parse(localStorage.getItem(savedReports));
      return snapshot?.code===code && Date.now()-snapshot.at<24*3600000 && Array.isArray(snapshot.next) && snapshot.next[0]?.timeSeries ? snapshot.next : null;
    } catch { return null; }
  }
  async function load() {
    const code = office.value, id = ++requestId;
    if (!known.has(code)) return;
    const saved = readChoice();
    const old = officeLoaded === code ? area.value : saved.office === code ? saved.area : undefined;
    area.disabled = true;
    point.disabled = true;
    if (officeLoaded !== code || !data) {
      if($('wx-outdoor-summary')) $('wx-outdoor-summary').textContent='';
      $('wx-days').replaceChildren(); $('wx-rain').hidden = true; $('wx-temps').hidden = true; if($('wx-week')) $('wx-week').hidden=true;
      status.textContent = '';
    }
    official.href = base+'forecast/#area_type=offices&area_code='+code;
    try {
      const next = await json(base+'forecast/data/forecast/'+code+'.json');
      if (id !== requestId) return;
      activate(next,code,old,false);
      backed.set(code,next);
      try { localStorage.setItem(savedReports,JSON.stringify({code,next,at:Date.now()})); } catch {}
    } catch {
      if (id !== requestId) return;
      const prev = backed.get(code) || storedReport(code);
      if (prev) activate(prev,code,old,true);
      else status.textContent = '接続を確認して「予報を更新」を押してください。気象庁の予報ページでも確認できます。';
    } finally {
      if (id === requestId) point.disabled = false;
    }
  }
  office.addEventListener('change',load);
  area.addEventListener('change',() => { render(); save(); });
  point.addEventListener('change',render);
  const outdoor=$('wx-outdoor-mode');
  if(outdoor){
    try {outdoor.value=localStorage.getItem('wfOutdoorMode')==='winter'?'winter':'sport';} catch{}
    outdoor.addEventListener('change',()=>{try{localStorage.setItem('wfOutdoorMode',outdoor.value);}catch{}render();});
  }
  refresh.addEventListener('click',load);
  async function start() {
    try {
      config = await json(base+'common/const/area.json');
      const groups = Object.values(config.centers).map(center => {
        const g = document.createElement('optgroup');
        g.label = center.name;
        (center.children || []).filter(code => /^\d{6}$/.test(code) && config.offices[code]).forEach(code => {
          known.add(code);
          g.append(new Option(config.offices[code].name,code));
        });
        return g;
      });
      if (groups.some(g => g.children.length)) office.replaceChildren(...groups);
      const saved = readChoice().office;
      office.value = known.has(saved) ? saved : '200000';
    } catch {
      if (!office.options.length) office.append(new Option('長野県','200000'));
      const offline=readChoice().office;
      if (/^\d{6}$/.test(offline||'') && offline!=='200000' && storedReport(offline)) {
        known.add(offline);
        office.append(new Option(storedReport(offline)[0].publishingOffice || '保存済みの予報区',offline));
        office.value=offline;
      } else office.value = '200000';
    }
    load();
  }
  start();
})();

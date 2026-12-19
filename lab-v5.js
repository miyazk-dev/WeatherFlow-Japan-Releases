import {buildComparison, get, parseTime, sample} from './lab-api-v1.js';
import {toRomaji} from './lab-wanakana-5.3.1.js';
const fields = [
  ['temp', '気温', '℃', 1],
  ['precipitation1h', '1時間雨量', 'mm', 1],
  ['precipitation24h', '24時間雨量', 'mm', 1],
  ['wind', '風速', 'm/s', 1],
  ['humidity', '湿度', '%', 0],
  ['snow', '積雪深', 'cm', 0]
];
const fmtTime = new Intl.DateTimeFormat('ja-JP', { timeZone:'Asia/Tokyo', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const codeRx = /^\d{5}$/;
const byName = new Intl.Collator('ja', {numeric:true});
const hira = s => s.normalize('NFKC').trim().toLowerCase().replace(/[ぁ-ゖ]/g, c=>String.fromCharCode(c.charCodeAt(0)+96));
const compact = s => hira(s).replace(/[\s\-‐‑–—・'’]/g,'');
const romanKey = s => compact(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function makeSearchIndex(stations) {
  return [...stations].map(([code, station])=>{
    const names=[station.kjName,station.knName || ''].map(compact).filter(Boolean);
    const latinNames=[station.enName || '',toRomaji(hira(station.knName || ''))].map(romanKey).filter(Boolean);
    return {code,station,names,latinNames};
  });
}
function formatNum(v, fraction) {
  return Math.abs(v) < 1e-8 ? '0' : v.toLocaleString('ja-JP', {maximumFractionDigits:fraction, useGrouping:false});
}
export function difference(a,b,fraction,unit) {
  if (a===null || b===null) return '—';
  const factor=10**fraction, n=Math.round((a-b)*factor)/factor;
  return (n>0?'+':'')+formatNum(n,fraction)+' '+unit;
}
function csvRecord(cells) {
  return cells.map(value=>{
    if (typeof value==='number') return String(value);
    let s=String(value ?? '');
    if (/^\s*[=+@-]/.test(s)) s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }).join(',');
}
function app() {
  const $ = s=>document.getElementById('lab-'+s);
  const state={stations:new Map(), searchIndex:[], data:null, time:null, picking:['48156','44132'], busy:false, copy:''};
  const panes=['a','b'];
  const query=new URLSearchParams(location.search);
  const shared=[query.get('baseline'),query.get('comparison')];
  if(shared.every(code=>codeRx.test(code || ''))) state.picking=shared;
  const presets=[...document.querySelectorAll('[data-pair]')];
  const named=code=>state.stations.get(code)?.kjName || '未選択';
  const maxResults=6;
  function choose(s,index,code,fromKeyboard) {
    if(!state.stations.has(code)) return;
    const input=$('search-'+s);
    state.picking[index]=code; input.value='';
    drawSelect(s,index); render();
    if(!$('status').classList.contains('lab-error')&&!state.busy)
      $('status').textContent=state.picking[0]===state.picking[1]?'同じ地点が選ばれています。':'比較地点を変更しました。';
    if(fromKeyboard) input.focus(); else input.blur();
  }
  function drawSelect(s,index) {
    const input=$('search-'+s), list=$('matches-'+s), hint=$('hint-'+s), q=compact(input.value);
    const chosen=state.picking[index], st=state.stations.get(chosen);
    $('picked-'+s).textContent=st?.kjName || '—';
    $('meta-'+s).textContent=st?'観測所番号 '+chosen:'';
    list.replaceChildren(); list.hidden=true;
    if(!q){hint.textContent='地名・かな・ローマ字・番号で検索できます。';return;}
    const latin=romanKey(q);
    const candidates=state.searchIndex.map(({code,station,names,latinNames})=>{
      const exact=names.includes(q)||latinNames.includes(latin);
      const prefix=names.some(n=>n.startsWith(q))||latinNames.some(n=>n.startsWith(latin));
      const contains=names.some(n=>n.includes(q))||latinNames.some(n=>n.includes(latin));
      const rank=code===q?0:exact?1:code.startsWith(q)||prefix?2:contains||code.includes(q)?3:4;
      return {code,station,rank};
    }).filter(x=>x.rank<4).sort((a,b)=>a.rank-b.rank);
    if(!candidates.length){hint.textContent='候補なし。別の地名や観測所番号で検索してください。';return;}
    hint.textContent=candidates.length>maxResults?'上位'+maxResults+'件を表示。地名を足すと絞れます。':candidates.length+'件の候補から選べます。';
    for(const {code,station} of candidates.slice(0,maxResults)){
      const li=document.createElement('li'),button=document.createElement('button');
      const name=document.createElement('strong'),id=document.createElement('small');
      name.textContent=station.kjName; id.textContent=code;
      button.type='button'; button.append(name,id);
      button.addEventListener('click',e=>choose(s,index,code,e.detail===0)); li.append(button); list.append(li);
    }
    list.hidden=false;
  }
  function mobileLabel(text){
    const el=document.createElement('span'); el.className='lab-cell-label'; el.textContent=text; el.setAttribute('aria-hidden','true'); return el;
  }
  function showFreshness() {
    const warning=$('freshness');
    const stale=state.time!==null && Date.now()-state.time>90*60000;
    warning.hidden=!stale;
    const message=stale?'表示中の観測は90分以上前です。観測時刻を確認してください。':'';
    if(warning.textContent!==message) warning.textContent=message;
  }
  function render() {
    showFreshness();
    const result=$('results'), body=$('rows');
    const [a,b]=state.picking;
    result.hidden=!(state.data && a && b);
    $('swap').disabled=!(a&&b) || a===b;
    $('copy-status').hidden=true; $('copy-text').hidden=true; $('dev-status').textContent=''; $('dev-link').hidden=true;
    if(result.hidden) return;
    const time=fmtTime.format(new Date(state.time))+' JST';
    $('time').textContent=time+' 観測';
    const elevation=$('elevation');
    const altitudes=[a,b].map(code=>state.stations.get(code)?.alt);
    elevation.hidden=!altitudes.every(Number.isFinite);
    elevation.textContent=elevation.hidden?'':'観測所の標高：'+named(a)+' '+altitudes[0]+' m ／ '+named(b)+' '+altitudes[1]+' m（差 '+Math.abs(altitudes[0]-altitudes[1])+' m）。気温差には天候や地形なども影響します。';
    $('name-a').textContent=named(a); $('name-b').textContent=named(b);
    $('result-a').textContent=named(a); $('result-b').textContent=named(b);
    const lines=['WeatherFlow 観測ラボ '+time+' 観測','基準地点：'+named(a)+'（'+a+'）／ 比較地点：'+named(b)+'（'+b+'）'];
    const csv=[csvRecord(['観測時刻（日本時間）','基準地点','基準の観測所番号','比較地点','比較の観測所番号','項目','単位','基準値','基準の品質等','比較値','比較の品質等','差（基準−比較）'])];
    const iso=new Date(state.time+9*3600000).toISOString().slice(0,19)+'+09:00';
    const resultRows=fields.map(([key,label,unit,fraction])=>{
      const row=document.createElement('tr'), title=document.createElement('th');
      row.setAttribute('role','row'); title.setAttribute('role','rowheader'); title.scope='row'; title.textContent=label; row.append(title);
      const entries=[sample(state.data[a],key),sample(state.data[b],key)];
      const formatted=entries.map(({value,reason},i)=>{
        const cell=document.createElement('td'), val=document.createElement('strong');
        const out=value===null?'—':formatNum(value,fraction)+' '+unit;
        cell.setAttribute('role','cell'); val.textContent=out;cell.append(mobileLabel(i?named(b):named(a)),val);
        if(reason){const note=document.createElement('small');note.textContent=reason;cell.append(note);}
        row.append(cell);
        return reason?out+'（'+reason+'）':out;
      });
      const delta=difference(entries[0].value,entries[1].value,fraction,unit);
      const cell=document.createElement('td'), deltaValue=document.createElement('strong'); cell.setAttribute('role','cell'); deltaValue.textContent=delta;cell.append(mobileLabel('差'),deltaValue);row.append(cell);
      lines.push(label+'：'+formatted.join(' ／ ')+' ／ 差 '+delta);
      const [x,y]=entries;
      const factor=10**fraction, n=(x.value===null || y.value===null) ? null : Math.round((x.value-y.value)*factor)/factor;
      csv.push(csvRecord([iso,named(a),a,named(b),b,label,unit,x.value,x.reason||'0',y.value,y.reason||'0',n]));
      return row;
    });
    body.replaceChildren(...resultRows);
    if(a===b) lines.push('同じ観測所が選ばれています。');
    state.copy=[...lines,'出典：気象庁 アメダス'].join('\n');
    state.csv='\ufeff'+csv.join('\r\n')+'\r\n';
    state.json=buildComparison(state.stations,state.data,state.time,a,b);
    $('copy').disabled=false;
  }
  async function load() {
    if(state.busy) return;
    state.busy=true; $('refresh').disabled=true; $('status').classList.remove('lab-error');
    $('status').textContent='気象庁から観測値を取得中…';
    try {
      const [stationRaw,timeRaw]=await Promise.all([
        state.stations.size ? Promise.resolve(null) : get('const/amedastable.json'),
        get('data/latest_time.txt',true)
      ]);
      if(stationRaw) {
        const entries=Object.entries(stationRaw).filter(([code,x])=>codeRx.test(code)&&typeof x?.kjName==='string'&&x.kjName.trim());
        if(!entries.length) throw Error('empty station table');
        entries.sort((a,b)=>byName.compare(a[1].knName || a[1].kjName,b[1].knName || b[1].kjName)||a[0].localeCompare(b[0]));
        state.stations=new Map(entries);
        state.searchIndex=makeSearchIndex(state.stations);
        state.picking = state.picking.map((id,i)=>state.stations.has(id)? id : entries[Math.min(i,entries.length-1)][0]);
        panes.forEach((s,i)=>{$('search-'+s).disabled=false; drawSelect(s,i);});
        presets.forEach(b=>{b.disabled=!b.dataset.pair.split(',').every(id=>state.stations.has(id));});
      }
      const {time,file}=parseTime(timeRaw);
      if(time>Date.now()+5*60000) throw Error('future data');
      const data=await get('data/map/'+file+'.json');
      if(!data || typeof data!=='object' || Array.isArray(data) || !Object.keys(data).some(k=>state.stations.has(k))) throw Error('invalid data');
      if(!state.time || time>=state.time){state.data=data;state.time=time;}
      $('status').textContent='表示中のデータを確認しました。'+(state.picking[0]===state.picking[1]?' 同じ地点が選ばれています。':'');
      render();
    } catch {
      $('status').classList.add('lab-error');
      $('status').textContent=state.data?'最新データを取得できません。前に取得した観測値を表示しています。':'観測値を取得できません。「観測を更新」から再試行してください。';
    } finally {showFreshness();state.busy=false;$('refresh').disabled=false;}
  }
  panes.forEach((s,i)=>{
    const input=$('search-'+s), list=$('matches-'+s);
    input.addEventListener('input',()=>drawSelect(s,i));
    input.addEventListener('keydown',e=>{
      if(e.isComposing || e.keyCode===229) return;
      if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';drawSelect(s,i);}
      if((e.key==='ArrowDown'||e.key==='Enter')&&!list.hidden){
        e.preventDefault();list.querySelector('button')?.focus();
      }
    });
    list.addEventListener('keydown',e=>{
      const buttons=[...list.querySelectorAll('button')], at=buttons.indexOf(document.activeElement);
      if(e.key==='Escape'){e.preventDefault();input.value='';drawSelect(s,i);input.focus();}
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();
        if(e.key==='ArrowUp'&&at===0)input.focus();
        else buttons[Math.max(0,Math.min(buttons.length-1,at+(e.key==='ArrowUp'?-1:1)))]?.focus();
      }
    });
  });
  $('refresh').addEventListener('click',load);
  $('swap').addEventListener('click',()=>{
    state.picking.reverse();
    panes.forEach((s,i)=>{$('search-'+s).value='';drawSelect(s,i);});
    render();
  });
  presets.forEach(b=>b.addEventListener('click',()=>{
    const pair=b.dataset.pair.split(',');
    if(pair.length!==2 || !pair.every(id=>state.stations.has(id))) return;
    state.picking=pair;
    panes.forEach((s,i)=>{$('search-'+s).value='';drawSelect(s,i);});
    if(!$('status').classList.contains('lab-error')&&!state.busy) $('status').textContent='比較地点を変更しました。';
    render();
  }));
  function save(name,contents,type){
    const url=URL.createObjectURL(new Blob([contents],{type}));
    const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  $('json').addEventListener('click',()=>{
    if(state.json) save('WeatherFlow-amedas.json',JSON.stringify(state.json,null,2)+'\n','application/json');
  });
  $('share').addEventListener('click',async()=>{
    if(!state.json) return;
    const url=new URL(location.pathname,location.origin);
    url.searchParams.set('baseline',state.picking[0]);url.searchParams.set('comparison',state.picking[1]);
    const field=$('dev-link'), status=$('dev-status');field.hidden=true;
    try {await navigator.clipboard.writeText(url.href);status.textContent='比較リンクをコピーしました。';}
    catch {field.value=url.href;field.hidden=false;field.focus();field.select();status.textContent='表示されたリンクをコピーしてください。';}
  });
  $('csv').addEventListener('click',()=>{
    if(!state.csv) return;
    const url=URL.createObjectURL(new Blob([state.csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download='WeatherFlow-amedas.csv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  $('copy').addEventListener('click',async()=>{
    $('copy-status').hidden=false;
    try {await navigator.clipboard.writeText(state.copy);$('copy-status').textContent='観測結果をコピーしました。';}
    catch {
      const t=$('copy-text');t.value=state.copy;t.hidden=false;t.focus();t.select();
      $('copy-status').textContent='自動コピーが使えません。選択したテキストをコピーしてください。';
    }
  });
  const initial=load();
  if(window.WFLocation&&$('gps')){
    const cancel=WFLocation.wire($('gps'),$('gps-status'),async (pos,{isCurrent})=>{
      await initial;if(!isCurrent())return;
      if(!state.stations.size||!state.data)throw Error('stations');
      let station;
      try {station=WFLocation.nearest(pos,state.stations,code=>fields.some(f=>sample(state.data[code],f[0]).value!==null));}
      catch {station=WFLocation.nearest(pos,state.stations);}
      choose('a',0,station.code,false);
      return station.name+'（現在地から約'+station.km.toFixed(1)+' km）を基準地点にしました。';
    },{auto:!shared.every(code=>codeRx.test(code||''))});
    for(const node of [$('swap'),...presets])node.addEventListener('click',cancel);
    for(const pane of panes){$('search-'+pane).addEventListener('input',cancel);$('search-'+pane).addEventListener('keydown',cancel);$('matches-'+pane).addEventListener('click',cancel);}
  }
  setInterval(showFreshness,60000);
  document.addEventListener('visibilitychange',showFreshness);
}
if(typeof document!=='undefined' && document.getElementById('lab-refresh')) app();

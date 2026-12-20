import {prefectures,officeCodes} from './regions-v3.js';
import {readForecast} from './forecast-v3.js?v=allwx1';
import {setupRadar} from './radar-film-v1.js?v=slow1';
const get=id=>document.getElementById(id), prefix='wf-pwa:v1:';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(prefix+key))??fallback;}catch{return fallback;}};
const remember=(key,value)=>{try{localStorage.setItem(prefix+key,JSON.stringify(value));}catch{}};
const region=get('region'),office=get('office'),area=get('area'),compareRegion=get('compare-region'),plus=get('plus'),theme=get('theme');
const pref=()=>prefectures.find(p=>p.code===region.value)??prefectures[19];
let config={}, mainSerial=0,compareSerial=0,mostRecent=null;
let locationSelection=false, manualRevision=0, fixRevision=0, radarFromGps=false, startForecast=true;
let municipalities=null, municipalLoading=null, detailCenter=null, radarFavorite=null;
const iso=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const dateFmt=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',weekday:'short'});
const dateText=date=>dateFmt.format(new Date(date+'T00:00:00+09:00'));
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const findPref=code=>prefectures.find(p=>p.code===code);
const opts=(list)=>list.map(([name,value])=>new Option(name,value));
function validFaves(){const a=read('favorites',[]);return Array.isArray(a)?a.filter(v=>findPref(v?.pref)&&officeCodes(v.pref).includes(v.office)&&typeof v.area==='string').slice(0,5):[];}
const keyOf=x=>[x.pref,x.office,x.area].join(':');
function selection(){return {pref:pref().code,office:office.value||pref().code,area:area.value||''};}
function fillRegions(sel){
 if(!findPref(sel?.pref))sel={pref:region.value};
 region.value=findPref(sel.pref)?.code??'200000';
 const offices=officeCodes(region.value);
 office.replaceChildren(...opts(offices.map(code=>[config[code]?.name??findPref(code)?.name??code,code])));
 office.value=offices.includes(sel.office)?sel.office:offices[0];
 get('office-wrap').hidden=offices.length===1;
 const children=config[office.value]?.children??[];
 area.replaceChildren(...opts((children.length?children:[{name:'最初の予報区域',code:''}]).map(c=>[c.name,c.code])));
 if(children.some(c=>c.code===sel.area))area.value=sel.area;
}
function syncTuner(){
 get('radar-favorites').querySelectorAll('button[data-pref]').forEach(b=>b.setAttribute('aria-pressed',String(radarFavorite===b.dataset.pref)));
}
function favorites(){
 const list=validFaves(),current=selection();
 const isFavorite=list.some(x=>keyOf(x)===keyOf(current));
 get('star').textContent=isFavorite?'保存を解除':'この地域を保存';
 get('star').setAttribute('aria-pressed',String(isFavorite));
 const saveInRadar=get('radar-save-region');
 saveInRadar.textContent=isFavorite?'地域の保存を解除':'地域を保存';
 saveInRadar.setAttribute('aria-pressed',String(isFavorite));
 const tuner=get('radar-favorites');
 tuner.replaceChildren(...list.map(f=>{
   const p=findPref(f.pref);
   const b=el('button',p.name,'wf-tuner-button');
   b.type='button';b.dataset.pref=p.code;b.setAttribute('aria-pressed',String(radarFavorite===p.code));
   b.setAttribute('aria-label',p.name+'の雨雲を見る');
   b.addEventListener('click',()=>{cancelFix();radarFromGps=false;detailCenter={...p,radarTitle:p.name+'庁付近'};radarFavorite=p.code;syncTuner();get('radar-region').click();});
   return b;
 }).filter((b,i,arr)=>arr.findIndex(other=>other.dataset.pref===b.dataset.pref)===i));
 get('favorites').replaceChildren(...list.map(f=>{
   const title=findPref(f.pref).name+(config[f.office]?.children?.find(a=>a.code===f.area)?.name?'・'+config[f.office].children.find(a=>a.code===f.area).name:'');
   const b=el('button',title,'mini');b.type='button';b.addEventListener('click',()=>{manualSelection();fillRegions(f);void refresh();if(plus.checked)void compare();});return b;
 }));
}
for(const p of prefectures){region.add(new Option(p.name,p.code));compareRegion.add(new Option(p.name,p.code));}
const getInitial=()=>read('selection',{pref:read('region','200000')});
fillRegions(getInitial());
compareRegion.value=findPref(read('compare','150000'))?.code??'150000';
plus.checked=read('plus',false)===true;
get('plus-panel').hidden=!plus.checked;
theme.value=read('theme','light')==='contrast'?'contrast':'light';
document.documentElement.dataset.theme=theme.value;
function cached(sel){
 const data=read('weather:'+sel.office+':'+sel.area,null);
 return data && Array.isArray(data.days)&&Number.isFinite(data.issued)&&Date.now()-data.issued<7*864e5?data:null;
}
async function load(sel,persist=true){
 if(!officeCodes(sel.pref).includes(sel.office))throw Error('予報区が不正です。');
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
 try{
   const url='https://www.jma.go.jp/bosai/forecast/data/forecast/'+sel.office+'.json';
   const payload=window.WFLocation?.fetchJson ? await WFLocation.fetchJson(url,{cache:'no-store'}) : await (async()=>{
     const r=await fetch(url,{credentials:'omit',signal:abort.signal,cache:'no-store',referrerPolicy:'no-referrer'});
     if(!r.ok)throw Error();
     return r.json();
   })();
   const data=readForecast(payload,sel.area);
   if(sel.area && data.areaCode!==sel.area)throw Error();
   if(persist)remember('weather:'+sel.office+':'+sel.area,data);return {...data,saved:false};
 }catch{
   const old=cached(sel);if(old)return {...old,saved:true};
   throw Error('予報を取得できません。通信を確認して、もう一度天気を更新してください。');
 }finally{clearTimeout(timer);}
}
function heading(result,title){
 const panel=el('div','','place');
 panel.append(el('h3',title+'｜'+result.area),el('p',(result.saved?'保存済み・最新ではありません。 ':'')+'気象庁 発表 '+iso.format(result.issued)+' JST','note'));
 return panel;
}
function draw(result,title,limited=false){
 const panel=heading(result,title),list=el('div','','days');
 for(const day of (limited?result.days.slice(0,2):result.days)){
  const c=el('article','','day');c.append(el('p',dateText(day.date),'date'),window.WFWeatherDetail?.markedText('p',day.main)||el('p',day.main));
  if(day.local)c.append(el('p','一部の地域：'+day.local,'note'));
  c.append(el('p',day.pop==null?'降水確率：未発表または取得なし':'降水確率：'+day.pop+'%（時間帯別の最大）','note'));
  list.append(c);
 }
 panel.append(list);
 if(limited){
  const rainy=result.days.filter(day=>day.pop!=null&&day.pop>=50);
  panel.append(el('p',rainy.length?'傘メモ：'+rainy.map(d=>dateText(d.date)+' '+d.pop+'%').join('、'):
    '傘メモ：取得した範囲に50%以上の値はありません。未発表は含みません。','note'));
 }
 return panel;
}
function forecastDetails(result){
 const time=get('periods'),week=get('weekly');
 time.replaceChildren(el('p','時刻は予報対象の時間帯の開始時刻です。','note'));
 for(const p of (result.periods??[]))time.append(el('p',iso.format(new Date(p.time))+' から：'+p.percent+'%'));
 if(!result.periods?.length)time.append(el('p','時間帯別の降水確率がありません。'));
 week.replaceChildren(el('p',result.weeklyArea?'発表区域：'+result.weeklyArea+(result.weekIssued?' ／ '+iso.format(result.weekIssued)+' 発表':'' )+'。細分区域より広い場合があります。':'この区域に対応する週間予報を確認できません。','note'));
 const cards=el('ol','','wf-detail-cards');cards.setAttribute('role','list');
 for(const d of (result.week??[]).slice(0,7)){
  const card=el('li','','wf-detail-card'), t=el('time',dateText(d.date));t.dateTime=d.date;
  const label=WFWeatherDetail.weatherLabel(d.code);
  card.append(t,WFWeatherDetail.markedText('strong',label),el('span','降水確率：'+(d.pop==null?'未発表':d.pop+'%')+(d.confidence?' ／ 信頼度 '+d.confidence:'')));
  if(result.tempArea&&(d.low!=null||d.high!=null))card.append(el('span',result.tempArea+'：'+(d.low??'—')+'℃ / '+(d.high??'—')+'℃'));
  cards.append(card);
 }
 week.append(cards);
}
function outing(){
 const target=get('outing');target.replaceChildren();if(!plus.checked||!mostRecent)return;
 const first=mostRecent.days[0],t=el('section','','day');
 t.append(el('h3','外出前のひと目チェック'),el('p',dateText(first.date)+'：'+(first.pop==null?'降水確率は判断できません。':
  '発表済みの時間帯で最大 '+first.pop+'%。'+(first.pop>=50?'雨具の準備を検討してください。':'出発前に雨雲も確認できます。')),'note'));
 if(mostRecent.saved)t.append(el('p','保存済み。最新の情報ではありません。','note'));
 target.append(t);
}
async function refresh(force=false){
 const id=++mainSerial,sel=selection(),out=get('weather-results'),status=get('weather-status');
 if(!locationSelection)remember('selection',sel);favorites();
 if(sel.area)window.WFWeatherDetail?.threeHour(sel.area,area.selectedOptions[0]?.textContent||'選択地域',force);
 else window.WFWeatherDetail?.threeHour('','');
 mostRecent=null;outing();
 const prev=cached(sel);
 if(prev){out.replaceChildren(draw({...prev,saved:true},pref().name));forecastDetails(prev);}
 else {out.replaceChildren();get('periods').replaceChildren();get('weekly').replaceChildren();}
 status.textContent=prev?'保存済みの予報を表示しています。':'地域を選択できます。';
 try{
  const data=await load(sel,!locationSelection);if(id!==mainSerial)return;
  mostRecent=data;out.replaceChildren(draw(data,pref().name));forecastDetails(data);outing();
  status.textContent=data.saved?'保存済みの予報です。':'気象庁の地域予報です。';
  return true;
 }catch(e){if(id===mainSerial)status.textContent=e.message;return false;}
}
async function compare(){
 if(!plus.checked)return;
 const id=++compareSerial,sel=selection(),other=compareRegion.value,status=get('plus-status'),out=get('compare-results');
 remember('compare',other);out.replaceChildren();
 if(sel.pref===other){status.textContent='比較するには別の都道府県を選んでください。';return;}
 status.textContent='2地域の予報を確認しています。';
 const selections=[sel,{pref:other,office:other,area:config[other]?.children?.[0]?.code??''}];
 const result=await Promise.allSettled(selections.map((selected,index)=>load(selected,index!==0||!locationSelection)));if(id!==compareSerial||!plus.checked)return;
 out.replaceChildren(...result.map((r,i)=>r.status==='fulfilled'?draw(r.value,findPref(selections[i].pref).name,true):el('p',findPref(selections[i].pref).name+'：予報を取得できません。','place')));
 status.textContent='2つの発表区域の比較です。実際の移動経路の予報ではありません。';
}
get('weather-form').addEventListener('submit',e=>{e.preventDefault();cancelFix();startForecast=false;void refresh(true);if(plus.checked)void compare();});
region.addEventListener('change',()=>{manualSelection();detailCenter=null;fillRegions({pref:region.value});void refresh();if(plus.checked){void compare();void loadMunicipalities();}});
office.addEventListener('change',()=>{manualSelection();fillRegions({pref:region.value,office:office.value});void refresh();if(plus.checked)void compare();});
area.addEventListener('change',()=>{manualSelection();void refresh();if(plus.checked)void compare();});
get('star').addEventListener('click',()=>{
 const list=validFaves(),current=selection(),exists=list.some(x=>keyOf(x)===keyOf(current));
 remember('favorites',exists?list.filter(x=>keyOf(x)!==keyOf(current)):[...list.slice(-4),current]);favorites();
});
get('radar-save-region').addEventListener('click',()=>get('star').click());
get('compare-form').addEventListener('submit',e=>{e.preventDefault();void compare();});
plus.addEventListener('change',()=>{remember('plus',plus.checked);get('plus-panel').hidden=!plus.checked;
 if(plus.checked){void compare();outing();void loadMunicipalities();}
 else {++compareSerial;get('compare-results').replaceChildren();get('outing').replaceChildren();if(detailCenter&&!radarFavorite&&!radarFromGps){detailCenter=null;clearRadar();}renderMunicipalities();}
});
theme.addEventListener('change',()=>{document.documentElement.dataset.theme=theme.value;remember('theme',theme.value);});

const sector=get('local-sector'), query=get('local-query'), place=get('local-place');
const localStatus=get('local-status'), localForecast=get('local-forecast'), localRadar=get('local-radar');
const sectorName=n=>n==='中野飯山地域'?'北信（中野・飯山地域）':n;
const normalized=value=>value.normalize('NFKC').trim().toLowerCase();
function forPref(){
 const offices=officeCodes(pref().code);
 return Object.entries(municipalities??{}).filter(([,v])=>offices.includes(v[2]));
}
function renderMunicipalities(resetSector=false){
 const own=plus.checked?forPref():[];
 const groups=[...new Set(own.map(([,v])=>v[4]))].sort((a,b)=>a.localeCompare(b,'ja'));
 const oldSector=resetSector?'':sector.value;
 sector.replaceChildren(new Option('全地区',''),...groups.map(n=>new Option(sectorName(n),n)));
 if(groups.includes(oldSector))sector.value=oldSector;
 const q=normalized(query.value);
 const old=place.value;
 const found=own.filter(([,v])=>(!sector.value||v[4]===sector.value)&&
   (!q||normalized(v[0]+' '+v[1]+' '+sectorName(v[4])).includes(q)))
   .sort(([,a],[,b])=>(a[1]||a[0]).localeCompare(b[1]||b[0],'ja'));
 place.replaceChildren(new Option(found.length?'市町村・地区を選択':'該当なし',''),
   ...found.map(([code,v])=>new Option(v[0],code)));
 if(found.some(x=>x[0]===old))place.value=old;
 if(plus.checked&&municipalities)localStatus.textContent=found.length+'件 ／ 地図は代表点・予報は発表区域単位です。';
 updateLocalButtons();
}
function updateLocalButtons(){
 const entry=municipalities?.[place.value];
 const allowed=plus.checked&&entry&&officeCodes(pref().code).includes(entry[2]);
 localForecast.disabled=!allowed;localRadar.disabled=!allowed;
}
async function loadMunicipalities(){
 if(!plus.checked)return;
 if(!municipalities){
   localStatus.textContent='市町村・地区の一覧を確認しています。';
   if(!municipalLoading)municipalLoading=fetch('./municipalities-v3.json').then(r=>{
     if(!r.ok)throw Error();return r.json();
   }).then(data=>{municipalities=data;}).catch(()=>{
     localStatus.textContent='一覧を取得できませんでした。Plus試験を開き直すか、接続を確認してください。';
   }).finally(()=>{municipalLoading=null;});
   await municipalLoading;
 }
 if(municipalities&&plus.checked){query.value='';renderMunicipalities(true);}
}
sector.addEventListener('change',()=>renderMunicipalities());
query.addEventListener('input',()=>renderMunicipalities());
place.addEventListener('change',updateLocalButtons);
const clearRadar=setupRadar(()=>detailCenter??pref());
get('radar-region').addEventListener('click',e=>{if(e.isTrusted){cancelFix();radarFromGps=false;detailCenter=null;radarFavorite=null;syncTuner();}},{capture:true});
localForecast.addEventListener('click',()=>{
 if(localForecast.disabled)return;
 manualSelection();const cell=municipalities[place.value], name=cell[0];
 fillRegions({pref:pref().code,office:cell[2],area:cell[3]});void refresh();
 localStatus.textContent=name+'に対応する気象庁の予報区を表示しました。市町村独自の予報ではありません。';
 get('forecast').scrollIntoView();
});
localRadar.addEventListener('click',()=>{
 if(localRadar.disabled)return;
 cancelFix();radarFromGps=false;const cell=municipalities[place.value];
 radarFavorite=null;syncTuner();
 detailCenter={lat:cell[5],lon:cell[6],name:cell[0],radarTitle:cell[0]+'周辺（地区の代表点）'};
 get('radar-region').click();
 get('radar').scrollIntoView();
});
get('reset').addEventListener('click',()=>{
 try{Object.keys(localStorage).filter(k=>k.startsWith(prefix)).forEach(k=>localStorage.removeItem(k));}
 catch{get('settings-status').textContent='保存設定へのアクセスがブラウザーで制限されています。';return;}
 manualSelection();clearRadar();++mainSerial;++compareSerial;mostRecent=null;detailCenter=null;radarFavorite=null;
 fillRegions({pref:'200000'});compareRegion.value='150000';plus.checked=false;get('plus-panel').hidden=true;query.value='';renderMunicipalities(true);
 theme.value='light';document.documentElement.dataset.theme='light';favorites();
 for(const id of ['weather-results','periods','weekly','outing','compare-results'])get(id).replaceChildren();
 get('weather-status').textContent='必要な場合は地域の天気を更新してください。';
 get('settings-status').textContent='このPWAの選択・予報データを削除しました。他ページのデータは変更していません。';
});
let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;get('install').hidden=false;});
get('install').addEventListener('click',async()=>{const e=installPrompt;if(!e)return;installPrompt=null;get('install').hidden=true;try{await e.prompt();}catch{}});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
if(/iPhone|iPad/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)get('install-guide').textContent='Safariの共有メニューから「ホーム画面に追加」を選べます。';
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)get('install-guide').hidden=true;
const officeReady=(async()=>{try{
 if(window.WFLocation?.fetchJson){config=await WFLocation.fetchJson('./offices-v3.json');return;}
 const r=await fetch('./offices-v3.json');if(!r.ok)throw Error();config=await r.json();
}catch{}})();
void officeReady.then(()=>{
 if(!startForecast||locationSelection)return;
 fillRegions(getInitial());void refresh();if(plus.checked){void compare();void loadMunicipalities();}
});

let cancelForecastFix=()=>{},cancelRadarFix=()=>{};
function cancelFix(){
 ++manualRevision;++fixRevision;
 cancelForecastFix();cancelRadarFix();
 get('forecast-location-obs').hidden=true;
 for(const id of ['forecast-location-status','radar-location-status']){const n=get(id);if(n)n.textContent='';}
}
function manualSelection(){
 cancelFix();startForecast=false;locationSelection=false;
}
async function applyLocation(position, {isCurrent=()=>true,automatic=false}={},radarOnly=false){
 const {lat,lon}=position;
 if(automatic&&manualRevision)return;
 const revision=++fixRevision, manual=manualRevision;
 const current=()=>revision===fixRevision&&manual===manualRevision&&isCurrent();
 if(radarOnly){
  if(!current())return;
  radarFromGps=true;radarFavorite=null;syncTuner();
  detailCenter={lat,lon,radarTitle:'現在地付近'};
  get('radar-region').click();
  return '雨雲レーダーを現在地周辺に切り替えました。';
 }
 get('forecast-location-obs').hidden=true;
 const resolved=await window.WFLocation.forecastPlace(position);
 await officeReady;
 if(!current())return;
 const match=prefectures.find(p=>officeCodes(p.code).includes(resolved.office));
 if(!match)throw new Error('現在地の予報区域を設定できません。都道府県を選んでください。');
 const entry=config[resolved.office];
 if(!entry?.children?.some(child=>child.code===resolved.area)){
  config[resolved.office]={name:entry?.name??resolved.officeName,
   children:[...(entry?.children??[]),{code:resolved.area,name:resolved.name}]};
 }
 locationSelection=true;
 void window.WFLocation.showNearbyObservation(position,get('forecast-location-obs'),current);
 fillRegions({pref:match.code,office:resolved.office,area:resolved.area});
 radarFromGps=true;radarFavorite=null;syncTuner();
 detailCenter={lat,lon,radarTitle:'現在地付近'};
 get('radar-region').click();
 const shown=await refresh();
 if(!current())return;
 if(plus.checked){void compare();void loadMunicipalities();}
 return window.WFLocation.forecastLabel(resolved)+(shown?'':' 予報データが取得できません。「天気を更新」をお試しください。');
}

// Automatic lookup is used only when browser permission is already granted.
if(get('forecast-location')&&get('radar-location')&&window.WFLocation){
 for(const id of ['forecast-location','radar-location'])get(id).addEventListener('click',cancelFix,{capture:true});
 cancelForecastFix=window.WFLocation.wire(get('forecast-location'),get('forecast-location-status'),applyLocation,{auto:true})??(()=>{});
 cancelRadarFix=window.WFLocation.wire(get('radar-location'),get('radar-location-status'),(pos,options)=>applyLocation(pos,options,true),{auto:false})??(()=>{});
}else{
 for(const id of ['forecast','radar']){
  const button=get(id+'-location'),status=get(id+'-location-status');if(!button||!status)continue;
  button.disabled=true;
  status.textContent='現在地の機能を読み込めませんでした。地域を選んで確認できます。';
 }
}

let autoRadar=false;
function showRadarLink(){
 if(location.hash!=='#radar'||autoRadar||get('radar-status').textContent!=='表示する場所を選んでください。')return;
 autoRadar=true;get('radar-region').click();
}
window.addEventListener('hashchange',showRadarLink);
showRadarLink();

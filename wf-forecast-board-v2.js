'use strict';
const REGION_ROWS = [["01","北海道",[["011000","宗谷地方"],["012000","上川・留萌地方"],["013000","網走・北見・紋別地方"],["014030","十勝地方"],["014100","釧路・根室地方"],["015000","胆振・日高地方"],["016000","石狩・空知・後志地方"],["017000","渡島・檜山地方"]]],["02","青森県",[["020000","青森県"]]],["03","岩手県",[["030000","岩手県"]]],["04","宮城県",[["040000","宮城県"]]],["05","秋田県",[["050000","秋田県"]]],["06","山形県",[["060000","山形県"]]],["07","福島県",[["070000","福島県"]]],["08","茨城県",[["080000","茨城県"]]],["09","栃木県",[["090000","栃木県"]]],["10","群馬県",[["100000","群馬県"]]],["11","埼玉県",[["110000","埼玉県"]]],["12","千葉県",[["120000","千葉県"]]],["13","東京都",[["130000","東京都"]]],["14","神奈川県",[["140000","神奈川県"]]],["15","新潟県",[["150000","新潟県"]]],["16","富山県",[["160000","富山県"]]],["17","石川県",[["170000","石川県"]]],["18","福井県",[["180000","福井県"]]],["19","山梨県",[["190000","山梨県"]]],["20","長野県",[["200000","長野県"]]],["21","岐阜県",[["210000","岐阜県"]]],["22","静岡県",[["220000","静岡県"]]],["23","愛知県",[["230000","愛知県"]]],["24","三重県",[["240000","三重県"]]],["25","滋賀県",[["250000","滋賀県"]]],["26","京都府",[["260000","京都府"]]],["27","大阪府",[["270000","大阪府"]]],["28","兵庫県",[["280000","兵庫県"]]],["29","奈良県",[["290000","奈良県"]]],["30","和歌山県",[["300000","和歌山県"]]],["31","鳥取県",[["310000","鳥取県"]]],["32","島根県",[["320000","島根県"]]],["33","岡山県",[["330000","岡山県"]]],["34","広島県",[["340000","広島県"]]],["35","山口県",[["350000","山口県"]]],["36","徳島県",[["360000","徳島県"]]],["37","香川県",[["370000","香川県"]]],["38","愛媛県",[["380000","愛媛県"]]],["39","高知県",[["390000","高知県"]]],["40","福岡県",[["400000","福岡県"]]],["41","佐賀県",[["410000","佐賀県"]]],["42","長崎県",[["420000","長崎県"]]],["43","熊本県",[["430000","熊本県"]]],["44","大分県",[["440000","大分県"]]],["45","宮崎県",[["450000","宮崎県"]]],["46","鹿児島県",[["460040","奄美地方"],["460100","鹿児島県（奄美地方除く）"]]],["47","沖縄県",[["471000","沖縄本島地方"],["472000","大東島地方"],["473000","宮古島地方"],["474000","八重山地方"]]]];
const API='https://www.jma.go.jp/bosai/forecast/data/forecast/';
const all=new Map(REGION_ROWS.map(row=>[row[0],row]));
const prefix='wf-web-board:v1:';
const multi=new Map(REGION_ROWS.flatMap(row=>row[2]));
const $=id=>document.getElementById(id);
const dformat=new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',weekday:'short',timeZone:'Asia/Tokyo'});
const tformat=new Intl.DateTimeFormat('ja-JP',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Tokyo'});
const stamp=new Intl.DateTimeFormat('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Tokyo'});
const cleanProbability=value=>/^(?:[0-9]|[1-9][0-9]|100)$/.test(String(value??''))?Number(value):null;
const cleanTime=value=>typeof value==='string' && Number.isFinite(Date.parse(value));
const titleDay=value=>dformat.format(new Date(value));
const hPoint=value=>tformat.format(new Date(value));
const dateKey=date=>new Date(date.getTime()+9*3600e3).toISOString().slice(0,10);
const dayLabel=key=>titleDay(key+'T00:00:00+09:00');
const btn=(name,handler)=>{const n=mk('button',name);n.type='button';n.addEventListener('click',handler);return n;};
function mk(tag,str,cls){const n=document.createElement(tag);if(str!=null)n.textContent=str;if(cls)n.className=cls;return n;}
function get(key,fallback){try{return JSON.parse(window.WFStorage.getItem(prefix+key))??fallback;}catch{return fallback;}}
function put(key,val){try{window.WFStorage.setItem(prefix+key,JSON.stringify(val));return true;}catch{return false;}}
function values(el,options,value){el.replaceChildren(...options.map(([code,name])=>new Option(name,code)));if(options.some(opt=>opt[0]===value))el.value=value;el.disabled=!options.length;}
function populatePref(el,val){values(el,REGION_ROWS.map(row=>row.slice(0,2)),val);}
function populateOffice(el,pref,office){values(el,all.get(pref)?.[2]||[],office);}
function series(d,key){return Array.isArray(d?.timeSeries)?d.timeSeries.find(s=>Array.isArray(s?.timeDefines)&&s?.areas?.some(a=>Array.isArray(a?.[key]))):null;}
function dateArray(s,a,key){return Array.isArray(a?.[key])?s.timeDefines.flatMap((time,i)=>cleanTime(time)&&a[key][i]!=null?[{time,value:a[key][i]}]:[]):[];}
function parsePayload(raw){
 const [daily,weekly]=Array.isArray(raw)?raw:[];
 const w=series(daily,'weathers');
 const p=series(daily,'pops');
 const wp=series(weekly,'weatherCodes');
 const tt=series(weekly,'tempsMax');
 if(!cleanTime(daily?.reportDatetime)||!w?.areas?.length)throw Error('気象庁の予報データを確認できませんでした。');
 const areas=w.areas.filter(x=>x?.area?.name&&x?.area?.code).map(a=>({
   name:a.area.name,code:a.area.code,days:dateArray(w,a,'weathers').filter(d=>typeof d.value==='string'&&d.value.trim()),
   rain:dateArray(p,p?.areas.find(x=>x.area?.code===a.area.code),'pops').map(d=>({...d,value:cleanProbability(d.value)})),
   winds:dateArray(w,a,'winds').filter(d=>typeof d.value==='string'&&d.value.trim()),
   waves:dateArray(w,a,'waves').filter(d=>typeof d.value==='string'&&d.value.trim()),
 }));
 if(!areas.some(a=>a.days.length))throw Error('天気が未発表です。');
 return {issued:daily.reportDatetime,weeklyIssued:cleanTime(weekly?.reportDatetime)?weekly.reportDatetime:null,areas,
   week:(wp?.areas??[]).filter(a=>a?.area?.name&&a.area?.code).map(a=>({name:a.area.name,code:a.area.code,days:wp.timeDefines.filter(cleanTime).map(time=>{
      const i=wp.timeDefines.indexOf(time);return {time,code:a.weatherCodes?.[i],pop:cleanProbability(a.pops?.[i]),confidence:['A','B','C'].includes(a.reliabilities?.[i])?a.reliabilities[i]:null};
   })})),
   temperatures:(tt?.areas??[]).filter(a=>a?.area?.name&&a.area?.code).map(a=>({name:a.area.name,code:a.area.code,days:tt.timeDefines.flatMap((time,i)=>cleanTime(time)?[{time,min:temp(a.tempsMin?.[i]),max:temp(a.tempsMax?.[i])}]:[])})),
 };
}
function temp(raw){return /^-?[0-9]{1,2}$/.test(String(raw??''))?Number(raw):null;}
const inFlight=new Map();
async function getData(office,force=false){
 if(!multi.has(office))throw Error('予報区を選択してください。');
 if(inFlight.has(office))return inFlight.get(office);
 const key='forecast:'+office;
 const prior=get(key,null);
 const valid=prior?.data&&Array.isArray(prior.data.areas)&&Number.isFinite(prior.at)&&Date.now()-prior.at<6*3600e3;
 if(!force&&valid&&Date.now()-prior.at<5*60e3)return {...prior.data,cached:false};
 const promise=(async()=>{
 if(window.WFLocation?.fetchJson){
   try{
     const data=parsePayload(await WFLocation.fetchJson(API+office+'.json',{cache:'no-store'}));
     put(key,{at:Date.now(),data});return {...data,cached:false};
   }catch{if(valid)return {...prior.data,cached:true};throw Error('予報を取得できません。通信状態を確認して再試行してください。');}
 }
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6000);
 try{
 const res=await fetch(API+office+'.json',{cache:'no-store',credentials:'omit',signal:controller.signal});
 if(!res.ok)throw Error('取得できません');
 const data=parsePayload(await res.json());put(key,{at:Date.now(),data});return {...data,cached:false};
 }catch{if(valid)return {...prior.data,cached:true};throw Error('予報を取得できません。通信状態を確認して再試行してください。');}
 finally{clearTimeout(timeout);}
 })().finally(()=>inFlight.delete(office));
 inFlight.set(office,promise);return promise;
}
function forecastParts(text){const raw=text.trim().replace(/[\u3000 ]+/g,' ');const parts=raw.split(/\s*(所により|ところにより)\s*/);return[parts[0],parts.length>1?parts.slice(2).join(' ').trim():null];}
function rainWindows(rain,now=new Date()){
 return rain.flatMap((item,i)=>{
   const end=Date.parse(item.time)+6*3600e3;
   return end>now.getTime()?[{...item,end}]:[];
 }).slice(0,8);
}
function bestDay(area,now=new Date()){
 let result=null;
 for(const d of area.days){
  const key=dateKey(new Date(d.time));
  if(key<dateKey(now))continue;
  const rows=area.rain.filter(r=>dateKey(new Date(r.time))===key);
  if(rows.length!==4||rows.some(r=>r.value==null))continue;
  const max=Math.max(...rows.map(r=>r.value));
  if(!result||max<result.max)result={key,max};
 }
 return result;
}
function mainCards(area){
 const cards=mk('div',null,'grid');
 area.days.slice(0,3).forEach(day=>{
 const [headline,local]=forecastParts(day.value);const a=mk('article');
 a.append(mk('h3',dayLabel(dateKey(new Date(day.time)))),mk('p',headline));if(local)a.append(mk('p','一部の地域：'+local,'note'));cards.append(a);
 });return cards;
}
function rainList(asection){
 const list=mk('ul',null,'rain-list');
 rainWindows(asection.rain).forEach(x=>{
  const label=titleDay(x.time)+' '+hPoint(x.time)+'〜'+hPoint(x.end);
  const li=mk('li',null,'rain-row');
  li.append(mk('p',label),mk('strong',x.value==null?'未発表':x.value+'%'));
  if(x.value!=null){const bar=mk('progress');bar.value=x.value;bar.max=100;bar.setAttribute('aria-label',label+'の降水確率');li.append(bar);}
  list.append(li);
 });return list.children.length?list:mk('p','今回の発表に、これからの時間帯別降水確率がありません。','note');
}
function detail(title){const root=mk('details');root.append(mk('summary',title));return root;}
function weeklyPanel(data,area){
 const panel=mk('section',null,'wf-detail-panel');panel.append(mk('h2','週間天気（7日間）'));
 if(!data.week.length){panel.append(mk('p','この予報区の週間データはありません。'));return panel;}
 panel.append(mk('p','週間予報区を選んでください。短期の地域区分とは一致しないことがあります。','note'));
 const label=mk('label','週間予報区 '), sl=mk('select'), output=mk('ol',null,'wf-detail-cards');output.setAttribute('role','list');label.append(sl);
 values(sl,data.week.map(w=>[w.code,w.name]),data.week.find(w=>w.code===area.code)?.code);
 function draw(){
  output.replaceChildren(...data.week.find(w=>w.code===sl.value).days.slice(0,7).map(d=>{
   const li=mk('li',null,'wf-detail-card');
   li.append(mk('time',titleDay(d.time)),WFWeatherDetail.markedText('strong',WFWeatherDetail.weatherLabel(d.code)),
    mk('span','降水確率 '+(d.pop==null?'未発表':d.pop+'%')+(d.confidence?' ／ 信頼度 '+d.confidence:'')));
   return li;
  }));
 }
 sl.addEventListener('change',draw);draw();
 if(data.weeklyIssued)panel.append(mk('p','発表 '+stamp.format(new Date(data.weeklyIssued))+' JST','note'));
 panel.append(label,output,mk('p','信頼度は気象庁の目安（A・B・C）。空欄は推測しません。','note'));return panel;
}
function tempsPanel(data){
 const panel=detail('地点別の週間最低・最高気温');
 if(!data.temperatures.length){panel.append(mk('p','週間の地点別気温は取得できませんでした。'));return panel;}
 const label=mk('label','気温の地点 '), sl=mk('select'), list=mk('ul');label.append(sl);
 values(sl,data.temperatures.map(x=>[x.code,x.name]));
 function draw(){list.replaceChildren(...data.temperatures.find(x=>x.code===sl.value).days.map(d=>mk('li',titleDay(d.time)+'：最低 '+(d.min==null?'未発表':d.min+'℃')+'／最高 '+(d.max==null?'未発表':d.max+'℃'))));}
 sl.addEventListener('change',draw);draw();panel.append(label,list,mk('p','地域全体の気温ではなく、選んだ観測地点の予想です。','note'));return panel;
}
function seaWind(area){
 const p=detail('風・波の予報');const l=mk('ul');
 for(const [key,label] of [['winds','風'],['waves','波']])for(const item of area[key])l.append(mk('li',titleDay(item.time)+' '+label+'：'+item.value));
 p.append(l.children.length?l:mk('p','この地域の風・波データは未取得です。'));return p;
}
function summaryMemo(area){
 const hints=mk('div',null,'hint');
 const wet=rainWindows(area.rain).find(d=>d.value!=null&&d.value>=50);
 hints.append(mk('h3','傘の目安'));
 hints.append(mk('p',wet?titleDay(wet.time)+' '+hPoint(wet.time)+'からの時間帯は'+wet.value+'%。傘を持つ目安に。':
 '取得できた時間帯に50%以上の値はありません。未発表の時間帯は判断できません。'));
 const best=bestDay(area);
 hints.append(mk('p',best?'比較の目安：4つの時間帯がそろう日のうち、'+dayLabel(best.key)+'は時間帯別の最大が'+best.max+'%。':'比較の目安：すべての時間帯がそろった日がないため、日ごとの順位は出していません。','note'));
 return hints;
}
function withIssued(data){return (data.cached?'通信できないため保存済みの予報を表示中。':'')+'気象庁発表 '+stamp.format(new Date(data.issued))+' JST';}
let view,comp,seq=0,seqComp=0;
const threePanel=$('wf-three-hours');
const compareForm=document.querySelector('form#compare'), compareLink=$('compare-link');
function connectComparison(){
 if(!compareLink)return;
 const u=new URL('/WeatherFlow-Japan-Releases/compare/',location.origin);
 u.search=new URLSearchParams({pref:$('pref').value,office:$('office').value,area:$('area').value}).toString();
 compareLink.href=u.href;
}
function chosen(data,sl){return data?.areas.find(a=>a.code===sl.value)||data?.areas[0];}
function showWeather(){
 const target=$('results');connectComparison();if(!target){if(view)$('status').textContent=withIssued(view);return;}if(!view){target.replaceChildren(threePanel);window.WFWeatherDetail?.threeHour('','');return;}
 const a=chosen(view,$('area'));if(!a)return;
 $('status').textContent=withIssued(view);
 target.replaceChildren(mk('h3',multi.get($('office').value)+'｜'+a.name),mainCards(a),threePanel,weeklyPanel(view,a),summaryMemo(a),
 mk('h3','これからの時間帯別降水確率'),rainList(a),tempsPanel(view),seaWind(a));
 window.WFWeatherDetail?.threeHour(a.code,a.name);
 $('fav').disabled=false;
}
function showComparison(){
 if(!compareForm)return;
 const out=$('cmp-results');out.replaceChildren();
 const aa=chosen(view,$('area')),bb=chosen(comp,$('dest-area'));
 if(!aa||!bb)return;
 if($('office').value===$('dest-office').value&&aa.code===bb.code){$('cmp-status').textContent='異なる地域を選ぶと比較できます。';return;}
 $('cmp-status').textContent='場所ごとの予報です。移動ルート全体の予報ではありません。';
 for(const [a,d,id] of [[aa,view,'office'],[bb,comp,'dest-office']]){
 const p=mk('article',null,'card');
 p.append(mk('h3',multi.get($(id).value)+'｜'+a.name),mk('p',withIssued(d),'note'),mainCards(a),summaryMemo(a));out.append(p);
 }
}
async function loadMain(force=false,area){
 const n=++seq, office=$('office').value,priorArea=area||$('area').value;view=null;$('fav').disabled=true;$('status').textContent='選んだ予報区の天気を確認しています。';showWeather();showComparison();
 try{
  const data=await getData(office,force);if(n!==seq)return;
  view=data;values($('area'),view.areas.map(x=>[x.code,x.name]),priorArea);
  showWeather();showComparison();
 }catch(e){if(n!==seq)return;values($('area'),[]);$('status').textContent=e.message;}
}
async function loadDest(){
 const n=++seqComp,office=$('dest-office').value,previous=$('dest-area').value;comp=null;showComparison();$('cmp-status').textContent='目的地の予報を確認しています。';
 try{const d=await getData(office);if(n!==seqComp)return;comp=d;values($('dest-area'),comp.areas.map(a=>[a.code,a.name]),previous);showComparison();}
 catch(e){if(n!==seqComp)return;values($('dest-area'),[]);$('cmp-status').textContent=e.message;}
}
const params=new URLSearchParams(location.search);
const prefId=all.has(params.get('pref'))?params.get('pref'):'20';
let favs=get('favorites',[]);if(!Array.isArray(favs))favs=[];
favs=favs.filter(x=>x&&all.get(x.pref)?.[2].some(o=>o[0]===x.office)&&typeof x.area==='string'&&typeof x.label==='string').slice(0,8);
function pick(pref,office,area){$('pref').value=pref;populateOffice($('office'),pref,office);return loadMain(false,area);}
function paintFav(){
 const out=$('favorites');out.replaceChildren();
 for(const f of favs)out.append(btn(f.label,()=>void pick(f.pref,f.office,f.area)));
 if(!favs.length)out.append(mk('p','お気に入りはまだありません。','note'));
}
function note(t){$('notice').textContent=t;}
populatePref($('pref'),prefId);
if(compareForm){populatePref($('dest'),'15');populateOffice($('dest-office'),'15');}
$('pref').addEventListener('change',()=>void pick($('pref').value));
$('office').addEventListener('change',()=>void loadMain());
$('area').addEventListener('change',()=>{showWeather();showComparison();});
if(compareForm){
$('dest').addEventListener('change',()=>{populateOffice($('dest-office'),$('dest').value);void loadDest();});
$('dest-office').addEventListener('change',()=>void loadDest());
$('dest-area').addEventListener('change',showComparison);
$('compare').addEventListener('submit',e=>{e.preventDefault();void loadDest();});
}
$('weather-form').addEventListener('submit',e=>{e.preventDefault();void loadMain(true);});
$('fav').addEventListener('click',()=>{
 const a=chosen(view,$('area'));if(!a)return;
 const item={pref:$('pref').value,office:$('office').value,area:a.code,label:all.get($('pref').value)[1]+'・'+a.name};
 if(favs.some(x=>x.office===item.office&&x.area===item.area)){note('追加済みです。');return;}
 favs=[item,...favs].slice(0,8);note(put('favorites',favs)?'お気に入りに追加しました。':'このタブだけに追加しました。');paintFav();
});
$('loc-copy').addEventListener('click',()=>{
 const url=new URL(location.pathname,location.origin);url.search=new URLSearchParams({pref:$('pref').value,office:$('office').value,area:$('area').value}).toString();
 $('url').value=url.href;$('url-box').hidden=false;$('url').focus();$('url').select();note('共有URLを選択しました。コピーして使えます。');
});
$('clear').addEventListener('click',()=>{
 try{for(const k of window.WFStorage.keys())if(k.startsWith(prefix))window.WFStorage.removeItem(k);note('このボードのお気に入りと予報の保存を消去しました。');}
 catch{note('ブラウザーに保存されているデータを消去できませんでした。');}
 favs=[];paintFav();
});
paintFav();void pick(prefId,params.get('office'),params.get('area'));
if(window.WFLocation&&!compareForm){
 const cancelLocation=WFLocation.wire($('wx-gps'),$('wx-gps-status'),async (pos,{isCurrent})=>{
  $('wx-gps-obs').hidden=true;
  const found=await WFLocation.forecastPlace(pos);
  if(!isCurrent())return;
  const pref=[...all].find(([,entry])=>entry[2].some(x=>x[0]===found.office))?.[0];
  if(!pref)throw new Error('office');
  void WFLocation.showNearbyObservation(pos,$('wx-gps-obs'),isCurrent);
  await pick(pref,found.office,found.area);
  if(!isCurrent())return;
  return view&&$('area').value===found.area?WFLocation.forecastLabel(found):WFLocation.forecastLabel(found)+' 予報データが取得できません。通信を確認してください。';
 },{auto:!params.has('office')&&!params.has('pref')&&!params.has('area')});
 const cancel=()=>{cancelLocation();$('wx-gps-obs').hidden=true;};
 for(const id of ['pref','office','area','favorites']) $(id).addEventListener(id==='favorites'?'click':'change',cancel);
}

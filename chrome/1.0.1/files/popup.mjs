import {summarizeForecast,labelDate,labelIssue} from './forecast.mjs';
const site='https://miyazk-dev.github.io/WeatherFlow-Japan-Releases/';
const $=id=>document.getElementById(id);
const office=$('office'), area=$('area'), remember=$('remember'), status=$('status'), list=$('forecast'), refresh=$('refresh'), detail=$('detail');
let regions, active, latest=0;
const option=(id,text)=>new Option(text,id);
const storage=globalThis.chrome?.storage?.local;
async function updatePreference(){
  if (!storage) return;
  try{
    if (remember.checked) await storage.set({selectedWeatherRegion:{office:office.value,area:area.value}});
    else await storage.remove('selectedWeatherRegion');
  }catch{}
}
function populateAreas(saved){
  const allowed=regions[office.value]?.children??[];
  area.replaceChildren(...allowed.map(x=>option(x.code,x.name)));
  if(allowed.some(x=>x.code===saved)) area.value=saved;
}
function text(tag,value,cls){
  const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;
}
async function reload(){
  if(!regions?.[office.value]?.children?.some(x=>x.code===area.value)) return;
  const officeCode=office.value, areaCode=area.value;
  const url=new URL(site+'weather-tools-beta/');
  url.search=new URLSearchParams({pref:officeCode.slice(0,2),office:officeCode,area:areaCode}).toString();
  detail.href=url.href;
  active?.abort();
  const controller=new AbortController();active=controller;
  const request=++latest;
  const timeout=setTimeout(()=>controller.abort(),6500);
  list.replaceChildren();refresh.disabled=true;status.textContent='気象庁の予報を取得中…';
  try{
    const response=await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/'+officeCode+'.json',{credentials:'omit',redirect:'error',signal:controller.signal});
    if(!response.ok)throw Error('forecast unavailable');
    const view=summarizeForecast(await response.json(),areaCode);
    if(request!==latest)return;
    if(!view){status.textContent='この地域の予報を表示できません。詳しい天気を確認してください。';return;}
    const nodes=view.days.map(x=>{
      const li=document.createElement('li');
      li.append(text('span',labelDate.format(new Date(x.time))),text('strong',x.weather),text('span',x.rain===null?'降水 ―':'最大 '+x.rain+'%', 'rain'));
      return li;
    });
    list.replaceChildren(...nodes);
    status.textContent=view.issue?'気象庁 '+labelIssue.format(new Date(view.issue))+' 発表・降水は掲載時間帯の最大値':'気象庁の予報';
  }catch{
    if(request===latest)status.textContent='予報を取得できませんでした。通信を確認して更新してください。';
  }finally{clearTimeout(timeout);if(request===latest)refresh.disabled=false;}
}
async function start(){
  refresh.disabled=true;
  try{
    regions=await (await fetch('./regions.json')).json();
    office.replaceChildren(...Object.entries(regions).map(([id,row])=>option(id,row.name)));
    let saved;
    try{saved=(await storage?.get('selectedWeatherRegion'))?.selectedWeatherRegion;}catch{}
    remember.disabled=!storage;
    const valid=saved&&regions[saved.office]?.children.some(x=>x.code===saved.area);
    remember.checked=!!valid;
    office.value=valid?saved.office:'200000';
    populateAreas(valid?saved.area:'200010');
    office.addEventListener('change',()=>{populateAreas();void updatePreference();void reload();});
    area.addEventListener('change',()=>{void updatePreference();void reload();});
    remember.addEventListener('change',()=>void updatePreference());
    refresh.addEventListener('click',()=>void reload());
    await reload();
  }catch{status.textContent='地域一覧を読み込めませんでした。拡張機能を開き直してください。';}
}
void start();

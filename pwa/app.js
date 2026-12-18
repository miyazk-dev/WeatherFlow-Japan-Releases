import {regions,readForecast} from './forecast.js';
const get = id => document.getElementById(id);
const storageKey = 'wf-pwa:v1:';
const stored = (key, fallback) => {
  try {return JSON.parse(localStorage.getItem(storageKey+key)) ?? fallback;}
  catch {return fallback;}
};
const remember = (key,value) => {try {localStorage.setItem(storageKey+key,JSON.stringify(value));} catch {}};
const region = get('region'), comparison = get('compare-region'), plus = get('plus');
const useCode = (storedCode, fallback) => Object.hasOwn(regions,storedCode) ? storedCode : fallback;
for (const [code,name] of Object.entries(regions)) {
  region.add(new Option(name,code)); comparison.add(new Option(name,code));
}
region.value = useCode(stored('region',null),'200000');
comparison.value = useCode(stored('compare',null),'150000');
plus.checked = stored('plus',false) === true;
get('plus-panel').hidden = !plus.checked;
let mainRequest=0, compareRequest=0;
const issuedFormat = new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const dateFormat = new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',weekday:'short'});
const el = (name,text,cls) => {
  const node=document.createElement(name);
  if (text) node.textContent=text;
  if (cls) node.className=cls;
  return node;
};
function checkedCache(code) {
  const entry=stored('cache:'+code,null);
  return entry && typeof entry.area === 'string' && Number.isFinite(entry.issued) && Array.isArray(entry.days) &&
    Date.now()-entry.issued < 7*24*3600e3 ? entry : null;
}
async function load(code) {
  if (!Object.hasOwn(regions,code)) throw new Error('予報区が不明');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6500);
  try {
    const response=await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/'+code+'.json',{
      signal:controller.signal, credentials:'omit', cache:'no-store'
    });
    if (!response.ok) throw new Error('データ取得失敗');
    const result=readForecast(await response.json());
    remember('cache:'+code,result);
    return {...result,cached:false};
  } catch {
    const cached=checkedCache(code);
    if (cached) return {...cached,cached:true};
    throw new Error('天気を取得できません。通信を確認し、もう一度お試しください。');
  } finally {clearTimeout(timer);}
}
function draw(value, title, isPlus=false) {
  const panel=el('div','',isPlus?'place':undefined);
  panel.append(el('h3',title+'｜'+value.area),el('p',(value.cached?'保存済み・最新ではありません。 ':'')+'気象庁 発表 '+issuedFormat.format(value.issued)+' JST','note'));
  const days=el('div','','days');
  for (const day of (isPlus?value.days.slice(0,2):value.days)) {
    const box=el('article','','day');
    box.append(el('p',dateFormat.format(new Date(day.date+'T00:00:00+09:00')),'date'),
      el('p',day.main));
    if (day.local) box.append(el('p','一部の地域：'+day.local,'note'));
    box.append(el('p',day.pop==null?'降水確率：未取得':'降水確率：'+day.pop+'%（時間帯別の最大）','note'));
    days.append(box);
  }
  panel.append(days);
  if (isPlus) {
    const rainy=value.days.filter(day=>day.pop!=null && day.pop>=50);
    panel.append(el('p',rainy.length?'傘メモ：'+rainy.map(d=>d.date.slice(5).replace('-','/')+' '+d.pop+'%').join('、'):
      '傘メモ：取得した予報に50%以上の時間帯なし。未発表は含みません。','note'));
  }
  return panel;
}
async function refreshMain() {
  const id=++mainRequest;
  const code=region.value;
  remember('region',code);
  const status=get('weather-status'), out=get('weather-results');
  const cached=checkedCache(code);
  if (cached) out.replaceChildren(draw({...cached,cached:true},regions[code]));
  else {out.replaceChildren();status.textContent='先に地域を選べます。予報を確認しています。';}
  try {
    const value=await load(code);
    if (id!==mainRequest) return;
    out.replaceChildren(draw(value,regions[code]));
    status.textContent='表示は、この予報区で発表された一つの地域の予報です。';
  } catch (e) {if (id===mainRequest) status.textContent=e.message;}
}
async function compare() {
  if (!plus.checked) return;
  const id=++compareRequest, codes=[region.value,comparison.value];
  remember('compare',codes[1]);
  const status=get('plus-status'), target=get('compare-results');
  if (codes[0]===codes[1]) {target.replaceChildren();status.textContent='別の予報区を選ぶと比較できます。';return;}
  status.textContent='2つの予報を確認しています。';target.replaceChildren();
  const result=await Promise.allSettled(codes.map(load));
  if (id!==compareRequest || !plus.checked) return;
  target.replaceChildren(...result.map((item,i)=>item.status==='fulfilled'?
    draw(item.value,regions[codes[i]],true):el('p',regions[codes[i]]+'：天気を取得できません。','place')));
  status.textContent='予報区の比較です。通学ルートの予報ではありません。';
}
get('weather-form').addEventListener('submit',e=>{e.preventDefault();void refreshMain();});
region.addEventListener('change',()=>{void refreshMain();if(plus.checked)void compare();});
get('compare-form').addEventListener('submit',e=>{e.preventDefault();void compare();});
plus.addEventListener('change',()=>{
  remember('plus',plus.checked);get('plus-panel').hidden=!plus.checked;
  if(plus.checked)void compare();
  else {++compareRequest;get('compare-results').replaceChildren();}
});
let installPrompt;
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPrompt=event;get('install').hidden=false;
});
get('install').addEventListener('click',async ()=>{
  const event=installPrompt;if(!event)return;
  installPrompt=null;get('install').hidden=true;
  try{await event.prompt();}catch{}
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
if (/iPhone|iPad/i.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  get('install-guide').textContent='Safariの共有メニューから「ホーム画面に追加」を選べます。';
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone)
  get('install-guide').hidden=true;
void refreshMain();
if (plus.checked) void compare();

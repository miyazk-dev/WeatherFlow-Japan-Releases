'use strict';
(() => {
// 気象庁の週間天気コードの表示名。
const weatherCodes = {"100":"晴","101":"晴時々くもり","102":"晴一時雨","103":"晴時々雨","104":"晴一時雪","105":"晴時々雪","106":"晴一時雨か雪","107":"晴時々雨か雪","108":"晴一時雨か雷雨","110":"晴後時々くもり","111":"晴後くもり","112":"晴後一時雨","113":"晴後時々雨","114":"晴後雨","115":"晴後一時雪","116":"晴後時々雪","117":"晴後雪","118":"晴後雨か雪","119":"晴後雨か雷雨","120":"晴朝夕一時雨","121":"晴朝の内一時雨","122":"晴夕方一時雨","123":"晴山沿い雷雨","124":"晴山沿い雪","125":"晴午後は雷雨","126":"晴昼頃から雨","127":"晴夕方から雨","128":"晴夜は雨","130":"朝の内霧後晴","131":"晴明け方霧","132":"晴朝夕くもり","140":"晴時々雨で雷を伴う","160":"晴一時雪か雨","170":"晴時々雪か雨","181":"晴後雪か雨","200":"くもり","201":"くもり時々晴","202":"くもり一時雨","203":"くもり時々雨","204":"くもり一時雪","205":"くもり時々雪","206":"くもり一時雨か雪","207":"くもり時々雨か雪","208":"くもり一時雨か雷雨","209":"霧","210":"くもり後時々晴","211":"くもり後晴","212":"くもり後一時雨","213":"くもり後時々雨","214":"くもり後雨","215":"くもり後一時雪","216":"くもり後時々雪","217":"くもり後雪","218":"くもり後雨か雪","219":"くもり後雨か雷雨","220":"くもり朝夕一時雨","221":"くもり朝の内一時雨","222":"くもり夕方一時雨","223":"くもり日中時々晴","224":"くもり昼頃から雨","225":"くもり夕方から雨","226":"くもり夜は雨","228":"くもり昼頃から雪","229":"くもり夕方から雪","230":"くもり夜は雪","231":"くもり海上海岸は霧か霧雨","240":"くもり時々雨で雷を伴う","250":"くもり時々雪で雷を伴う","260":"くもり一時雪か雨","270":"くもり時々雪か雨","281":"くもり後雪か雨","300":"雨","301":"雨時々晴","302":"雨時々止む","303":"雨時々雪","304":"雨か雪","306":"大雨","308":"雨で暴風を伴う","309":"雨一時雪","311":"雨後晴","313":"雨後くもり","314":"雨後時々雪","315":"雨後雪","316":"雨か雪後晴","317":"雨か雪後くもり","320":"朝の内雨後晴","321":"朝の内雨後くもり","322":"雨朝晩一時雪","323":"雨昼頃から晴","324":"雨夕方から晴","325":"雨夜は晴","326":"雨夕方から雪","327":"雨夜は雪","328":"雨一時強く降る","329":"雨一時みぞれ","340":"雪か雨","350":"雨で雷を伴う","361":"雪か雨後晴","371":"雪か雨後くもり","400":"雪","401":"雪時々晴","402":"雪時々止む","403":"雪時々雨","405":"大雪","406":"風雪強い","407":"暴風雪","409":"雪一時雨","411":"雪後晴","413":"雪後くもり","414":"雪後雨","420":"朝の内雪後晴","421":"朝の内雪後くもり","422":"雪昼頃から雨","423":"雪夕方から雨","425":"雪一時強く降る","426":"雪後みぞれ","427":"雪一時みぞれ","450":"雪で雷を伴う"};
const src='https://www.jma.go.jp/bosai/';
const jst=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dayName=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',weekday:'short'});
const hour=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',hourCycle:'h23'});
const dateMs=86400000, threeHours=10800000;
const el=(tag,content,cls)=>{const node=document.createElement(tag);if(content!=null)node.textContent=content;if(cls)node.className=cls;return node;};
const weatherLabel=code=>weatherCodes[String(code)]||'天気データなし';
const clean=x=>typeof x==='string'?x.trim():'';
const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
const icon=(label)=>{
 if (/雷/.test(label)) return '⛈️';
 if (/雨または雪|雨か雪|雨.*雪|雪.*雨|みぞれ/.test(label)) return '🌨️';
 if (/雪/.test(label)) return '❄️';
 if (/雨/.test(label)) return '🌧️';
 if (/霧/.test(label)) return '🌫️';
 if (/晴.*くもり|くもり.*晴/.test(label)) return '🌤️';
 if (/くもり/.test(label)) return '☁️';
 if (/晴/.test(label)) return '☀️';
 return '';
};
function markedText(tag,label,cls){
 const n=el(tag,null,cls),symbol=icon(label);
 if(symbol){const mark=el('span',symbol,'wf-detail-symbol');mark.setAttribute('aria-hidden','true');n.append(mark);}
 n.append(document.createTextNode(label)); return n;
}
function regionalRows(json,code,now=Date.now()){
 if(json?.firstAreaCode!==code) throw Error('予報地域が一致しません。');
 const issued=Date.parse(json.reportDateTime);
 if(!Number.isFinite(issued)||issued<now-24*3600000||issued>now+10*60000)throw Error('最新の発表がありません。');
 const a=json.areaTimeSeries,p=json.pointTimeSeries;
 const temperatures=new Map((p?.timeDefines||[]).map((t,i)=>[Date.parse(t.dateTime),num(p.temperature?.[i])]));
 const rows=(a?.timeDefines||[]).flatMap((t,i)=>{
  const at=Date.parse(t.dateTime);
  if(t.duration!=='PT3H'||!Number.isFinite(at)||at+threeHours<=now||at>=now+2*dateMs)return [];
  return [{at,label:clean(a.weather?.[i])||'天気データなし',temp:temperatures.get(at)??null,
    wind:clean(a.wind?.[i]?.direction), speed:num(a.wind?.[i]?.speed)}];
 }).sort((a,b)=>a.at-b.at);
 return {issued,point:clean(p?.pointNameJP),rows};
}
async function json(url,signal){
 const res=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'});
 if(!res.ok)throw Error(String(res.status));
 return res.json();
}
let seq=0,lastCode='',lastDetail=null, controller=null;
function threeHour(code,region,force=false){
 const out=document.getElementById('wf-three-hours-content');
 if(!out)return;
 if(!/^\d{6}$/.test(code)){++seq;controller?.abort();lastCode='';lastDetail=null;out.replaceChildren(el('p','予報地域を選んでください。'));return;}
 if(!force&&code===lastCode&&lastDetail&&Date.now()-lastDetail.started<2*60000)return;
 controller?.abort();
 const own=++seq, request=new AbortController();
 controller=request;lastCode=code;lastDetail={started:Date.now()};
 out.replaceChildren(el('p',region+'の3時間予報を確認しています。'));
 const timeout=setTimeout(()=>request.abort(),18000);
 json(src+'jmatile/data/wdist/VPFD/'+code+'.json',request.signal).then(data=>{
  if(own!==seq)return;
  const r=regionalRows(data,code);
  const meta=el('p',region+' ｜ 気象庁 '+jst.format(r.issued)+' 発表'+(r.point?' ｜ 気温：'+r.point+'地点':''));
  const list=el('ol',null,'wf-detail-cards');list.setAttribute('role','list');
  for(const d of r.rows){
   const h=Number(hour.formatToParts(d.at).find(p=>p.type==='hour').value);
   const card=el('li',null,'wf-detail-card'),t=el('time',dayName.format(d.at)+' '+h+'〜'+(h+3)+'時');
   t.dateTime=new Date(d.at).toISOString();
   card.append(t,markedText('strong',d.label));
   const measures=[d.temp===null?'':d.temp+'℃',d.wind?d.wind+(d.speed===null?'':' '+d.speed+' m/s'):''].filter(Boolean);
   if(measures.length)card.append(el('span',measures.join(' ／ ')));
   list.append(card);
  }
  out.replaceChildren(meta,r.rows.length?list:el('p','これからの時間帯の予報はありません。'));
 }).catch(()=>{
  if(own!==seq)return;
  lastDetail=null;
  const retry=el('button','もう一度取得');retry.type='button';retry.onclick=()=>threeHour(code,region,true);
  out.replaceChildren(el('p','この地域の3時間予報は取得できませんでした。地域を変えるか、通信を確認してください。'),retry);
 }).finally(()=>clearTimeout(timeout));
}
function weeklyRegion(areas,name){
 if(!Array.isArray(areas))return null;
 if(areas.length===1)return areas[0];
 const exact=areas.filter(a=>a.area?.name===name);
 if(exact.length===1)return exact[0];
 const match=areas.filter(a=>a.area?.name?.split(/[・、]/u).includes(name));
 return match.length===1?match[0]:null;
}
window.WFWeatherDetail=Object.freeze({weatherLabel,markedText,threeHour,regionalRows,weeklyRegion});
})();

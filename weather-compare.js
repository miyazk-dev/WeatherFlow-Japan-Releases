'use strict';
(() => {
  const root=document.getElementById('weather-compare');
  if(!root)return;
  const places={
    nagano:['長野','長野県 北部','200000','200010'],
    tokyo:['東京','東京都 東京地方','130000','130010'],
    osaka:['大阪','大阪府','270000','270000'],
    sapporo:['札幌','石狩・空知・後志地方 石狩地方','016000','016010'],
    fukuoka:['福岡','福岡県 福岡地方','400000','400010'],
    naha:['那覇','沖縄本島地方 本島中南部','471000','471010'],
  };
  const form=root.querySelector('form'),selections=[...root.querySelectorAll('select')],result=root.querySelector('.wf-compare-results'),status=root.querySelector('[role=status]'),btn=form.querySelector('button');
  const KEY='wf-city-compare-v1', defaults=['nagano','tokyo',''];
  const cache=new Map();
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
  const dateLabel=d=>d.slice(5,7).replace(/^0/,'')+'/'+d.slice(8,10).replace(/^0/,'');
  const elem=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;return e;};
  const allowed=id=>typeof id==='string'&&Object.hasOwn(places,id);
  let saved;
  try{saved=JSON.parse(localStorage.getItem(KEY));}catch{}
  selections.forEach((s,i)=>{
    if(i===2)s.append(new Option('比べない',''));
    for(const [key,[label]] of Object.entries(places))s.append(new Option(label,key));
    s.value=Array.isArray(saved)&&allowed(saved[i])?saved[i]:defaults[i];
  });
  async function fetchOffice(code){
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000);
    try{
      const response=await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/'+code+'.json',{credentials:'omit',referrerPolicy:'no-referrer',signal:c.signal});
      if(!response.ok)throw Error('forecast unavailable');
      const report=(await response.json())?.[0];
      if(!Array.isArray(report?.timeSeries))throw Error('invalid forecast');
      cache.set(code,report);return {report,old:false};
    }catch{
      return {report:cache.get(code),old:cache.has(code)};
    }finally{clearTimeout(timer);}
  }
  function card(id,{report,old},days){
    const [label,region,,area]=places[id], box=elem('article');
    box.append(elem('h3',label),elem('small',region));
    if(!report){box.append(elem('p','取得できませんでした。'));return box;}
    const find=field=>report.timeSeries.find(s=>Array.isArray(s?.timeDefines)&&s?.areas?.some(r=>r?.area?.code===area&&Array.isArray(r[field])));
    const sky=find('weathers'),pr=find('pops'), values=(series,field)=>series?.areas.find(r=>r?.area?.code===area)?.[field]??[];
    const weathers=values(sky,'weathers'), probs=values(pr,'pops');
    days.forEach((d,i)=>{
      const at=sky?.timeDefines.findIndex(t=>typeof t==='string'&&t.startsWith(d))??-1;
      const weather=typeof weathers[at]==='string'?weathers[at].replace(/\s+/g,' ').trim():'';
      const rain=(pr?.timeDefines??[]).map((t,j)=>typeof t==='string'&&t.startsWith(d)&&typeof probs[j]==='string'&&/^\d{1,3}$/.test(probs[j])&&Number(probs[j])<=100?Number(probs[j]):null).filter(n=>n!==null);
      const p=elem('p'), date=elem('strong',(i?'明日':'今日')+' '+dateLabel(d));
      p.append(date,document.createElement('br'),document.createTextNode(weather||'予報未発表'),document.createElement('br'),document.createTextNode('最大降水確率：'+(rain.length?Math.max(...rain)+'%':'未発表')));
      box.append(p);
    });
    const issued=typeof report.reportDatetime==='string'?report.reportDatetime:'';
    box.append(elem('small',(old?'再取得できないため取得済みデータ · ':'')+(issued?dateLabel(issued)+' '+issued.slice(11,16)+' 発表（日本時間）':'発表時刻不明')));
    return box;
  }
  let revision=0;
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const list=selections.map(s=>s.value).filter(allowed);
    if(list.length<2||new Set(list).size!==list.length){status.textContent='異なる街を2つ以上選んでください。';return;}
    try{localStorage.setItem(KEY,JSON.stringify(selections.map(s=>s.value)));}catch{}
    const run=++revision;
    btn.disabled=true;result.setAttribute('aria-busy','true');status.textContent='選んだ街の予報を確認しています。';
    const days=[day.format(new Date()),day.format(new Date(Date.now()+86400000))];
    const requests=new Map();
    for(const id of list){const code=places[id][2];if(!requests.has(code))requests.set(code,fetchOffice(code));}
    const loaded=await Promise.all(list.map(id=>requests.get(places[id][2])));
    if(run!==revision)return;
    result.style.setProperty('--places',String(list.length));
    result.replaceChildren(...list.map((id,i)=>card(id,loaded[i],days)));
    result.setAttribute('aria-busy','false');btn.disabled=false;
    status.textContent=loaded.every(x=>!x.report)?'取得できませんでした。通信を確認して再試行してください。':list.length+'か所を並べました。未取得の場合は各欄をご確認ください。';
  });
})();

const dateKey = time => typeof time==='string' && /^\d{4}-\d{2}-\d{2}T/.test(time)?time.slice(0,10):'';
const valueNumber=value=>typeof value==='string' && /^\d{1,3}$/.test(value) && +value<=100?+value:null;
const tempNumber=value=>typeof value==='string' && /^-?\d{1,2}$/.test(value)?+value:null;
export function readForecast(payload, region) {
 const short=payload?.[0], weekly=payload?.[1];
 const weather=short?.timeSeries?.find(s=>s.areas?.[0]?.weathers?.length);
 const area=weather?.areas?.find(a=>a.area?.code===region) ?? weather?.areas?.[0];
 if (!area?.area?.name || !Array.isArray(weather.timeDefines)) throw Error('予報がありません');
 const prob=short.timeSeries.find(s=>s.areas?.some(a=>Array.isArray(a.pops)));
 const popArea=prob?.areas.find(a=>a.area?.code===area.area.code);
 const probability=new Map(), periods=[];
 for (const [i,time] of (prob?.timeDefines||[]).entries()) {
  const day=dateKey(time), val=valueNumber(popArea?.pops[i]); if (!day || val===null) continue;
  probability.set(day,Math.max(val,probability.get(day)??0));
  periods.push({time,percent:val});
 }
 const days=weather.timeDefines.slice(0,3).flatMap((time,i)=>{
  const statement=area.weathers[i]?.trim(), date=dateKey(time);
  if(!statement || !date) return [];
  const [main,...local]=statement.replace(/\u3000+/g,' ').split(/\s*(?:所により|ところにより)\s*/u);
  return [{date,main,local:local.join(' 所により '),pop:probability.get(date)??null}];
 });
 if (!days.length) throw Error('予報がありません');
 const issued=Date.parse(short.reportDatetime);
 if(!Number.isFinite(issued)) throw Error('発表時刻がありません');
 const wk=weekly?.timeSeries?.find(s=>s.areas?.[0]?.weatherCodes?.length), wkTemps=weekly?.timeSeries?.find(s=>s.areas?.[0]?.tempsMax?.length);
 const wkArea=wk?.areas?.find(a=>a.area?.code===area.area.code) ?? globalThis.WFWeatherDetail?.weeklyRegion(wk?.areas,area.area.name) ?? (wk?.areas?.length===1?wk.areas[0]:null);
 const temps=wkTemps?.areas?.length===1?wkTemps.areas[0]:null;
 const tempMap=new Map((wkTemps?.timeDefines||[]).map((time,i)=>[dateKey(time),{low:tempNumber(temps?.tempsMin?.[i]),high:tempNumber(temps?.tempsMax?.[i])}]));
 const week=(wkArea?wk.timeDefines:[]).flatMap((time,i)=>{
   const date=dateKey(time);if(!date)return [];
   return [{date,code:wkArea.weatherCodes?.[i],pop:valueNumber(wkArea.pops?.[i]),confidence:wkArea.reliabilities?.[i]??'',...tempMap.get(date)}];
 });
 return {area:area.area.name,areaCode:area.area.code,days,issued,periods,week,
  weeklyArea:wkArea?.area?.name??'',tempArea:temps?.area?.name??'',weekIssued:Date.parse(weekly?.reportDatetime)||null};
}

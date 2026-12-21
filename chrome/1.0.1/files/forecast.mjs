const jstDate = new Intl.DateTimeFormat('en-CA',{ timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit' });
export const labelDate = new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',weekday:'short'});
export const labelIssue = new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const key = time => {
  const d = new Date(time);
  if (!Number.isFinite(+d)) return null;
  const parts=Object.fromEntries(jstDate.formatToParts(d).map(p=>[p.type,p.value]));
  return [parts.year,parts.month,parts.day].join('-');
};
const prob = v => typeof v === 'string' && /^(?:100|[0-9]{1,2})$/.test(v) ? Number(v) : null;
export function summarizeForecast(raw, area, now=new Date()){
  if (!Array.isArray(raw) || !/^[0-9]{6}$/.test(area)) return null;
  const block = raw.find(x=>Array.isArray(x?.timeSeries) && x.timeSeries.some(s=>s?.areas?.some?.(a=>Array.isArray(a?.weathers))));
  if (!block) return null;
  const rainByDay=new Map(), days=new Map();
  const today=key(now);
  if (!today) return null;
  for(const series of block.timeSeries){
    if (!Array.isArray(series?.areas) || !Array.isArray(series.timeDefines)) continue;
    const row=series.areas.find(a=>a?.area?.code===area);
    if (!row) continue;
    series.timeDefines.forEach((time,index)=>{
      const day=key(time);
      if (!day || day<today) return;
      if(Array.isArray(row.pops)){
        const pop=prob(row.pops[index]);
        if(pop!==null) rainByDay.set(day,Math.max(rainByDay.get(day)??0,pop));
      }
      if(Array.isArray(row.weathers)){
        const rawLabel=row.weathers[index];
        if(typeof rawLabel==='string' && rawLabel.trim()){
          days.set(day,{time,weather:rawLabel.trim().replace(/\s+/g,' ').slice(0,80)});
        }
      }
    });
  }
  if (!days.size) return null;
  return {issue:key(block.reportDatetime)?block.reportDatetime:null, days:[...days].sort(([a],[b])=>a.localeCompare(b)).slice(0,3)
    .map(([day,data])=>({...data,rain:rainByDay.get(day)??null}))};
}

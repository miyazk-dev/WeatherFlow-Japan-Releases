const base = 'https://www.jma.go.jp/bosai/amedas/';
const fields = [
  ['temp', '気温', '℃', 1],
  ['precipitation1h', '1時間雨量', 'mm', 1],
  ['precipitation24h', '24時間雨量', 'mm', 1],
  ['wind', '風速', 'm/s', 1],
  ['humidity', '湿度', '%', 0],
  ['snow', '積雪深', 'cm', 0]
];
const codeRx = /^\d{5}$/;
export function sample(row, key) {
  const v = row?.[key];
  if (v === undefined || v === null) return {value:null, reason:'未観測・欠測'};
  if (!Array.isArray(v) || !Number.isFinite(v[0]) || !Number.isInteger(v[1])) return {value:null, reason:'値を確認できません'};
  if (v[1] !== 0) return {value:null, reason:'品質情報 '+v[1]};
  return {value:v[0], reason:''};
}
export function parseTime(raw) {
  const t = String(raw).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\+09:00$/.exec(t);
  const time = Date.parse(t);
  if (!m || !Number.isFinite(time) || Number(m[4])>23 || Number(m[5])>59 || Number(m[6])>59) throw Error('invalid observation time');
  const isExact = new Date(time + 9*3600000).toISOString().slice(0,19) === t.slice(0,19);
  if (!isExact) throw Error('invalid observation date');
  return {time, file:m.slice(1).join('')};
}
export async function get(path, plain=false) {
  const abort = new AbortController();
  const timer = setTimeout(()=>abort.abort(),11000);
  try {
    const r=await fetch(base+path,{signal:abort.signal, credentials:'omit', referrerPolicy:'no-referrer', cache:'no-cache'});
    if(!r.ok) throw Error(String(r.status));
    return plain ? await r.text() : await r.json();
  } finally {clearTimeout(timer);}
}

/** Build schemaVersion 1 from one synchronized JMA observation snapshot. */
export function buildComparison(stations, data, time, baselineCode, comparisonCode) {
  const location = code => {
    const station = stations.get(code);
    if(!station) throw new RangeError('Unknown observation station: ' + code);
    return {code, name:station.kjName, altitudeM:Number.isFinite(station.alt)?station.alt:null};
  };
  const baseline=location(baselineCode), comparison=location(comparisonCode);
  const measurements={};
  for(const [key,label,unit,fraction] of fields) {
    const x=sample(data[baselineCode],key), y=sample(data[comparisonCode],key);
    const factor=10**fraction;
    const delta=x.value===null||y.value===null?null:Math.round((x.value-y.value)*factor)/factor;
    measurements[key]={label,unit,baseline:x,comparison:y,difference:delta===0?0:delta};
  }
  return {schemaVersion:1,observedAt:new Date(time+9*3600000).toISOString().slice(0,19)+'+09:00',
    source:'気象庁 アメダス',baseline,comparison,measurements};
}
function stationCode(raw) {
  const code=String(raw ?? '').normalize('NFKC').trim();
  if(!codeRx.test(code)) throw new TypeError('Observation station code must contain five digits');
  return code;
}
/** Browser API. Fetches public JMA data directly, with no key or account. */
export async function fetchComparison(baselineCode, comparisonCode) {
  const a=stationCode(baselineCode), b=stationCode(comparisonCode);
  const [raw, timeRaw]=await Promise.all([get('const/amedastable.json'),get('data/latest_time.txt',true)]);
  const entries=Object.entries(raw ?? {}).filter(([code,x])=>codeRx.test(code)&&typeof x?.kjName==='string'&&x.kjName.trim());
  const stations=new Map(entries);
  if(!stations.has(a)||!stations.has(b)) throw new RangeError('Unknown observation station code');
  const {time,file}=parseTime(timeRaw);
  if(time>Date.now()+5*60000) throw new Error('Observation timestamp is in the future');
  const values=await get('data/map/'+file+'.json');
  if(!values||typeof values!=='object'||Array.isArray(values)||!Object.keys(values).some(key=>stations.has(key)))throw new Error('Invalid observation snapshot');
  return buildComparison(stations,values,time,a,b);
}

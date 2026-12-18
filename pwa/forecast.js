export const regions = Object.freeze({
  '200000':'長野県', '130000':'東京都', '150000':'新潟県', '190000':'山梨県',
  '040000':'宮城県', '050000':'秋田県', '016000':'石狩・空知・後志',
  '270000':'大阪府', '400000':'福岡県', '471000':'沖縄本島地方'
});
export function readForecast(payload) {
  const short = Array.isArray(payload) ? payload[0] : null;
  const weather = short?.timeSeries?.find(s => s.areas?.[0]?.weathers?.length);
  const area = weather?.areas?.[0];
  if (!area?.area?.name || !Array.isArray(weather.timeDefines)) throw new Error('予報がありません');
  const prob = short.timeSeries.find(s => s.areas?.some(a => Array.isArray(a.pops)));
  const popArea = prob?.areas.find(a => a.area?.code === area.area.code);
  const probability = new Map();
  for (const [index, time] of (prob?.timeDefines || []).entries()) {
    const value = popArea?.pops[index];
    if (typeof value !== 'string' || !/^\d{1,3}$/.test(value) || Number(value) > 100 ||
      !/^\d{4}-\d{2}-\d{2}T/.test(time)) continue;
    const day = time.slice(0,10);
    probability.set(day, Math.max(Number(value), probability.get(day) ?? 0));
  }
  const days = weather.timeDefines.slice(0,3).flatMap((time,i) => {
    const statement = area.weathers[i]?.trim();
    if (!statement || !/^\d{4}-\d{2}-\d{2}T/.test(time)) return [];
    const date = time.slice(0,10);
    const parts = statement.replace(/\u3000+/g,' ').split(/\s*(?:所により|ところにより)\s*/u);
    return [{date, main:parts[0], local:parts.slice(1).join(' 所により '), pop:probability.get(date) ?? null}];
  });
  if (!days.length) throw new Error('予報がありません');
  const issued = Date.parse(short.reportDatetime);
  if (!Number.isFinite(issued)) throw new Error('発表時刻がありません');
  return {area:area.area.name, days, issued};
}

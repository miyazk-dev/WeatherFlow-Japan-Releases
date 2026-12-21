'use strict';function _slicedToArray(r, e) {return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();}function _nonIterableRest() {throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");}function _unsupportedIterableToArray(r, a) {if (r) {if ("string" == typeof r) return _arrayLikeToArray(r, a);var t = {}.toString.call(r).slice(8, -1);return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;}}function _arrayLikeToArray(r, a) {(null == a || a > r.length) && (a = r.length);for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];return n;}function _iterableToArrayLimit(r, l) {var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r;if (null != t) {var e,n,i,a,o = [],u = !0,f = !1;try {if (i = (t = t.call(r)).next, 0 === l) {if (Object(t) !== t) return;u = !1;} else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0);} catch (r) {f = !0, n = r;} finally {try {if (!u && null != (a = t.return) && (a = a.call(t), Object(a) !== a)) return;} finally {if (f) throw n;}}return o;}}
(() => {
  const root = document.getElementById('weather-compare');
  if (!root) return;
  const places = {
    nagano: ['長野', '長野県 北部', '200000', '200010'],
    tokyo: ['東京', '東京都 東京地方', '130000', '130010'],
    osaka: ['大阪', '大阪府', '270000', '270000'],
    sapporo: ['札幌', '石狩・空知・後志地方 石狩地方', '016000', '016010'],
    fukuoka: ['福岡', '福岡県 福岡地方', '400000', '400010'],
    naha: ['那覇', '沖縄本島地方 本島中南部', '471000', '471010']
  };
  const form = root.querySelector('form'),selections = [...root.querySelectorAll('select')],result = root.querySelector('.wf-compare-results'),status = root.querySelector('[role=status]'),btn = form.querySelector('button');
  const KEY = 'wf-city-compare-v1',defaults = ['nagano', 'tokyo', ''];
  const cache = new Map();
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' });
  const dateLabel = (d) => d.slice(5, 7).replace(/^0/, '') + '/' + d.slice(8, 10).replace(/^0/, '');
  const elem = (tag, value) => {const e = document.createElement(tag);if (value != null) e.textContent = value;return e;};
  const allowed = (id) => typeof id === 'string' && Object.hasOwn(places, id);
  let saved;
  try {saved = JSON.parse(window.WFStorage.getItem(KEY));} catch {}
  selections.forEach((s, i) => {
    if (i === 2) s.append(new Option('比べない', ''));
    for (const _ref of Object.entries(places)) {var _ref2 = _slicedToArray(_ref, 2);const key = _ref2[0];var _ref2$ = _slicedToArray(_ref2[1], 1);const label = _ref2$[0];s.append(new Option(label, key));}
    s.value = Array.isArray(saved) && allowed(saved[i]) ? saved[i] : defaults[i];
  });
  async function fetchOffice(code) {
    const c = new AbortController(),timer = setTimeout(() => c.abort(), 8000);
    try {var _await$response$json;
      const response = await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/' + code + '.json', { credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal });
      if (!response.ok) throw Error('forecast unavailable');
      const report = (_await$response$json = await response.json()) === null || _await$response$json === void 0 ? void 0 : _await$response$json[0];
      if (!Array.isArray(report === null || report === void 0 ? void 0 : report.timeSeries)) throw Error('invalid forecast');
      cache.set(code, report);return { report, old: false };
    } catch {
      return { report: cache.get(code), old: cache.has(code) };
    } finally {clearTimeout(timer);}
  }
  function card(id, _ref3, days) {let report = _ref3.report,old = _ref3.old;
    const _places$id = _slicedToArray(places[id], 4),label = _places$id[0],region = _places$id[1],area = _places$id[3],box = elem('article');
    box.append(elem('h3', label), elem('small', region));
    if (!report) {box.append(elem('p', '取得できませんでした。'));return box;}
    const find = (field) => report.timeSeries.find((s) => {var _s$areas;return Array.isArray(s === null || s === void 0 ? void 0 : s.timeDefines) && (s === null || s === void 0 || (_s$areas = s.areas) === null || _s$areas === void 0 ? void 0 : _s$areas.some((r) => {var _r$area;return (r === null || r === void 0 || (_r$area = r.area) === null || _r$area === void 0 ? void 0 : _r$area.code) === area && Array.isArray(r[field]);}));});
    const sky = find('weathers'),pr = find('pops'),values = (series, field) => {var _series$areas$find$fi, _series$areas$find;return (_series$areas$find$fi = series === null || series === void 0 || (_series$areas$find = series.areas.find((r) => {var _r$area2;return (r === null || r === void 0 || (_r$area2 = r.area) === null || _r$area2 === void 0 ? void 0 : _r$area2.code) === area;})) === null || _series$areas$find === void 0 ? void 0 : _series$areas$find[field]) !== null && _series$areas$find$fi !== void 0 ? _series$areas$find$fi : [];};
    const weathers = values(sky, 'weathers'),probs = values(pr, 'pops');
    days.forEach((d, i) => {var _sky$timeDefines$find, _pr$timeDefines;
      const at = (_sky$timeDefines$find = sky === null || sky === void 0 ? void 0 : sky.timeDefines.findIndex((t) => typeof t === 'string' && t.startsWith(d))) !== null && _sky$timeDefines$find !== void 0 ? _sky$timeDefines$find : -1;
      const weather = typeof weathers[at] === 'string' ? weathers[at].replace(/\s+/g, ' ').trim() : '';
      const rain = ((_pr$timeDefines = pr === null || pr === void 0 ? void 0 : pr.timeDefines) !== null && _pr$timeDefines !== void 0 ? _pr$timeDefines : []).map((t, j) => typeof t === 'string' && t.startsWith(d) && typeof probs[j] === 'string' && /^\d{1,3}$/.test(probs[j]) && Number(probs[j]) <= 100 ? Number(probs[j]) : null).filter((n) => n !== null);
      const p = elem('p'),date = elem('strong', (i ? '明日' : '今日') + ' ' + dateLabel(d));
      const localAt = weather.indexOf('所により');
      const general = localAt < 0 ? weather : weather.slice(0, localAt).trim();
      const local = localAt < 0 ? '' : weather.slice(localAt + '所により'.length).trim();
      p.append(date);
      if (general || !local) p.append(document.createElement('br'), document.createTextNode(general || '予報未発表'));
      if (local) p.append(document.createElement('br'), document.createTextNode('一部の地域：' + local.replace(/ +(?=まで|から)/g, '')));
      p.append(document.createElement('br'), document.createTextNode('最大降水確率：' + (rain.length ? Math.max(...rain) + '%' : '未発表')));
      box.append(p);
    });
    const issued = typeof report.reportDatetime === 'string' ? report.reportDatetime : '';
    box.append(elem('small', (old ? '再取得できないため取得済みデータ · ' : '') + (issued ? dateLabel(issued) + ' ' + issued.slice(11, 16) + ' 発表（日本時間）' : '発表時刻不明')));
    return box;
  }
  let revision = 0;
  if(window.WFLocation){
    const button=root.querySelector('#wf-compare-gps'), geoStatus=root.querySelector('#wf-compare-gps-status');
    if(button&&geoStatus){
      const cancel=WFLocation.wire(button,geoStatus,async (pos,{isCurrent})=>{
        const p=await WFLocation.area(pos.lat,pos.lon);if(!isCurrent())return;
        places.__gps=['現在地',p.officeName+'・'+p.name,p.office,p.area];
        if(!Array.from(selections[0].options).some(o=>o.value==='__gps'))selections[0].add(new Option('現在地','__gps'));
        selections[0].value='__gps';form.requestSubmit();return '現在地を街1に設定しました。';
      },{auto:location.hash==='#weather-compare'});
      for(const s of selections)s.addEventListener('change',cancel);
    }
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const list = selections.map((s) => s.value).filter(allowed);
    if (list.length < 2 || new Set(list).size !== list.length) {status.textContent = '異なる街を2つ以上選んでください。';return;}
    try {window.WFStorage.setItem(KEY, JSON.stringify(selections.map((s,i) => s.value==="__gps"?(saved?.[i]||defaults[i]):s.value)));} catch {}
    const run = ++revision;
    btn.disabled = true;result.setAttribute('aria-busy', 'true');status.textContent = '選んだ街の予報を確認しています。';
    const days = [day.format(new Date()), day.format(new Date(Date.now() + 86400000))];
    const requests = new Map();
    for (const id of list) {const code = places[id][2];if (!requests.has(code)) requests.set(code, fetchOffice(code));}
    const loaded = await Promise.all(list.map((id) => requests.get(places[id][2])));
    if (run !== revision) return;
    result.style.setProperty('--places', String(list.length));
    result.replaceChildren(...list.map((id, i) => card(id, loaded[i], days)));
    result.setAttribute('aria-busy', 'false');btn.disabled = false;
    status.textContent = loaded.every((x) => !x.report) ? '取得できませんでした。通信を確認して再試行してください。' : list.length + 'か所を並べました。未取得の場合は各欄をご確認ください。';
  });
})();

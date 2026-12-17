'use strict';function _slicedToArray(r, e) {return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();}function _nonIterableRest() {throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");}function _unsupportedIterableToArray(r, a) {if (r) {if ("string" == typeof r) return _arrayLikeToArray(r, a);var t = {}.toString.call(r).slice(8, -1);return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;}}function _arrayLikeToArray(r, a) {(null == a || a > r.length) && (a = r.length);for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];return n;}function _iterableToArrayLimit(r, l) {var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r;if (null != t) {var e,n,i,a,o = [],u = !0,f = !1;try {if (i = (t = t.call(r)).next, 0 === l) {if (Object(t) !== t) return;u = !1;} else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0);} catch (r) {f = !0, n = r;} finally {try {if (!u && null != (a = t.return) && (a = a.call(t), Object(a) !== a)) return;} finally {if (f) throw n;}}return o;}}
(() => {
  const $ = (id) => document.getElementById(id);
  const office = $('office'),area = $('area'),point = $('wx-point');
  const refresh = $('wx-refresh'),status = $('wx-status'),official = $('wx-official');
  const base = 'https://www.jma.go.jp/bosai/';
  const backed = new Map(),known = new Set(['200000']);
  const preference = 'wfWebForecast';
  const dateJapan = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' });
  let config,data,officeLoaded,requestId = 0;
  function readChoice() {try {return JSON.parse(localStorage.getItem(preference)) || {};} catch {return {};}}
  function save() {try {localStorage.setItem(preference, JSON.stringify({ office: office.value, area: area.value }));} catch {}}
  async function json(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } finally {clearTimeout(timer);}
  }
  const dayLabel = (d) => d.slice(5, 7).replace(/^0/, '') + '/' + d.slice(8, 10).replace(/^0/, '');
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const hasValue = (v) => typeof v === 'string' && /^-?\d+$/.test(v);
  function forecastSeries(report, field) {var _report$timeSeries;return report === null || report === void 0 || (_report$timeSeries = report.timeSeries) === null || _report$timeSeries === void 0 ? void 0 : _report$timeSeries.find((s) => {var _s$areas;return (_s$areas = s.areas) === null || _s$areas === void 0 ? void 0 : _s$areas.some((a) => Array.isArray(a[field]));});}
  function rowFor(s, code) {var _s$areas2;return s === null || s === void 0 || (_s$areas2 = s.areas) === null || _s$areas2 === void 0 ? void 0 : _s$areas2.find((a) => {var _a$area;return ((_a$area = a.area) === null || _a$area === void 0 ? void 0 : _a$area.code) === code;});}
  function render() {var _precip$timeDefines;
    if (!data || officeLoaded !== office.value) return;
    const report = data[0],code = area.value;
    const sky = forecastSeries(report, 'weathers'),row = rowFor(sky, code);
    const today = dateJapan.format(new Date());
    const tomorrow = dateJapan.format(new Date(Date.now() + 86400000));
    const days = [today, tomorrow];
    const daily = $('wx-days'),pops = $('wx-pops');
    const wind = forecastSeries(report, 'winds'),windRow = rowFor(wind, code);
    daily.replaceChildren();pops.replaceChildren();
    for (const _ref of days.entries()) {var _sky$timeDefines, _row$weathers, _wind$timeDefines, _windRow$winds;var _ref2 = _slicedToArray(_ref, 2);const index = _ref2[0];const date = _ref2[1];
      const i = sky === null || sky === void 0 || (_sky$timeDefines = sky.timeDefines) === null || _sky$timeDefines === void 0 ? void 0 : _sky$timeDefines.findIndex((t) => t.startsWith(date));
      const value = i >= 0 ? row === null || row === void 0 || (_row$weathers = row.weathers) === null || _row$weathers === void 0 ? void 0 : _row$weathers[i] : null;
      const card = make('article', '', 'wx-day');
      card.append(make('h2', (index ? '明日' : '今日') + ' · ' + dayLabel(date)), make('p', (value === null || value === void 0 ? void 0 : value.replace(/\s+/g, ' ').trim()) || '発表データなし'));
      const windIndex = wind === null || wind === void 0 || (_wind$timeDefines = wind.timeDefines) === null || _wind$timeDefines === void 0 ? void 0 : _wind$timeDefines.findIndex((t) => t.startsWith(date));
      const windValue = windIndex >= 0 ? windRow === null || windRow === void 0 || (_windRow$winds = windRow.winds) === null || _windRow$winds === void 0 ? void 0 : _windRow$winds[windIndex] : null;
      if (windValue && $('wx-week')) card.append(make('p', '風：' + windValue.replace(/\s+/g, ' ').trim()));
      daily.append(card);
    }
    const precip = forecastSeries(report, 'pops'),pr = rowFor(precip, code);
    precip === null || precip === void 0 || (_precip$timeDefines = precip.timeDefines) === null || _precip$timeDefines === void 0 || _precip$timeDefines.forEach((t, i) => {var _pr$pops;
      if (!days.includes(t.slice(0, 10))) return;
      const hour = +t.slice(11, 13),v = pr === null || pr === void 0 || (_pr$pops = pr.pops) === null || _pr$pops === void 0 ? void 0 : _pr$pops[i];
      const item = make('li', dayLabel(t) + ' ' + hour + '〜' + (hour + 6) + '時：' + (hasValue(v) ? v + '%' : '発表なし'));
      if ($('wx-week') && hasValue(v) && Number(v) >= 0 && Number(v) <= 100) {
        const bar = document.createElement('meter');bar.max = 100;bar.value = Number(v);bar.setAttribute('aria-hidden', 'true');item.append(bar);
      }
      pops.append(item);
    });
    $('wx-rain').hidden = !pops.childElementCount;
    renderTemps(days);
    renderOutdoor(code, today, wind, windRow, precip, pr);
    renderWeek();
  }
  function renderOutdoor(code, today, wind, windRow, precip, pr) {var _area$selectedOptions, _wind$timeDefines2, _windRow$winds2, _temp$timeDefines, _station$temps;
    const mode = $('wx-outdoor-mode'),summary = $('wx-outdoor-summary');
    if (!mode || !summary) return;
    const chosen = ((_area$selectedOptions = area.selectedOptions[0]) === null || _area$selectedOptions === void 0 ? void 0 : _area$selectedOptions.textContent) || '選択地域';
    const idx = wind === null || wind === void 0 || (_wind$timeDefines2 = wind.timeDefines) === null || _wind$timeDefines2 === void 0 ? void 0 : _wind$timeDefines2.findIndex((t) => t.startsWith(today));
    const windText = idx >= 0 ? windRow === null || windRow === void 0 || (_windRow$winds2 = windRow.winds) === null || _windRow$winds2 === void 0 ? void 0 : _windRow$winds2[idx] : null;
    const chances = ((precip === null || precip === void 0 ? void 0 : precip.timeDefines) || []).map((t, i) => {var _pr$pops2;return t.startsWith(today) ? pr === null || pr === void 0 || (_pr$pops2 = pr.pops) === null || _pr$pops2 === void 0 ? void 0 : _pr$pops2[i] : null;}).filter(hasValue).map(Number).filter((v) => v >= 0 && v <= 100);
    const temp = forecastSeries(data === null || data === void 0 ? void 0 : data[0], 'temps'),station = rowFor(temp, point.value);
    const highIndex = temp === null || temp === void 0 || (_temp$timeDefines = temp.timeDefines) === null || _temp$timeDefines === void 0 ? void 0 : _temp$timeDefines.findIndex((t) => t.startsWith(today + 'T09'));
    const high = highIndex >= 0 ? station === null || station === void 0 || (_station$temps = station.temps) === null || _station$temps === void 0 ? void 0 : _station$temps[highIndex] : null;
    summary.textContent = mode.value === 'winter' ?
    '今日の最高気温：' + (hasValue(high) ? high + '℃（' + station.area.name + '）' : '発表データなし') + '。路面の状態は気温だけでは判断できません。' :
    chosen + 'の今日：発表済み時間帯の最高降水確率 ' + (chances.length ? Math.max(...chances) + '%' : '未発表') + ' ／ 風 ' + ((windText === null || windText === void 0 ? void 0 : windText.replace(/\s+/g, ' ').trim()) || '未発表');
  }
  function renderWeek() {var _series$areas;
    const section = $('wx-week'),list = $('wx-week-list');
    if (!section || !list) return;
    const weekly = data === null || data === void 0 ? void 0 : data[1],series = forecastSeries(weekly, 'weatherCodes');
    const region = rowFor(series, area.value) || ((series === null || series === void 0 || (_series$areas = series.areas) === null || _series$areas === void 0 ? void 0 : _series$areas.length) === 1 ? series.areas[0] : null);
    if (!region) {section.hidden = true;return;}
    $('wx-week-region').textContent = '発表地域：' + region.area.name + '。選択中の市町村単位の予報ではありません。';
    const labels = { '100': '晴れ', '200': 'くもり', '300': '雨', '400': '雪' };
    list.replaceChildren();
    series.timeDefines.forEach((t, i) => {var _region$weatherCodes, _region$pops;
      const code = (_region$weatherCodes = region.weatherCodes) === null || _region$weatherCodes === void 0 ? void 0 : _region$weatherCodes[i],pop = (_region$pops = region.pops) === null || _region$pops === void 0 ? void 0 : _region$pops[i];
      const family = labels[String(code || '')[0] + '00'];
      if (family) list.append(make('li', dayLabel(t) + '：' + family + (code !== null && code !== void 0 && code.endsWith('00') ? '' : 'を含む予報') + (hasValue(pop) ? ' ／ 降水確率 ' + pop + '%' : '')));
    });
    section.hidden = !list.childElementCount;
  }
  function renderTemps(days) {
    const temps = forecastSeries(data === null || data === void 0 ? void 0 : data[0], 'temps'),station = rowFor(temps, point.value);
    const list = $('wx-temps-list');
    list.replaceChildren();
    if (!station) {$('wx-temps').hidden = true;return;}
    days.forEach((d, i) => {
      const max = temps.timeDefines.findIndex((t) => t.startsWith(d + 'T09'));
      const min = i ? temps.timeDefines.findIndex((t) => t.startsWith(d + 'T00')) : -1;
      const low = station.temps[min],high = station.temps[max];
      const parts = [hasValue(high) ? '最高 ' + high + '℃' : null, hasValue(low) ? '最低 ' + low + '℃' : null].filter(Boolean);
      if (parts.length) list.append(make('li', (i ? '明日' : '今日') + '：' + parts.join(' ／ ')));
    });
    if (!list.childElementCount) list.append(make('li', '発表データなし'));
    $('wx-temps').hidden = false;
  }
  function message(report, cached) {
    const time = report.reportDatetime;
    return (cached ? '「予報を更新」を押して再試行。前回の予報 · ' : '') + (report.publishingOffice || '気象庁') + (time ? ' · ' + dayLabel(time) + ' ' + time.slice(11, 16) + ' 発表（日本時間）' : '');
  }
  function activate(next, code, old, cached) {var _sky$areas, _forecastSeries;
    const sky = forecastSeries(next[0], 'weathers');
    if (!(sky !== null && sky !== void 0 && (_sky$areas = sky.areas) !== null && _sky$areas !== void 0 && _sky$areas.length)) throw new Error('Invalid forecast');
    const stationBefore = point.value;
    data = next;officeLoaded = code;
    area.replaceChildren(...sky.areas.map((x) => new Option(x.area.name, x.area.code)));
    if (Array.from(area.options).some((o) => o.value === old)) area.value = old;
    area.disabled = false;
    const stations = ((_forecastSeries = forecastSeries(next[0], 'temps')) === null || _forecastSeries === void 0 ? void 0 : _forecastSeries.areas) || [];
    point.replaceChildren(...stations.map((x) => new Option(x.area.name, x.area.code)));
    if (Array.from(point.options).some((o) => o.value === stationBefore)) point.value = stationBefore;
    status.textContent = message(next[0], cached);
    render();save();
  }
  const savedReports = 'wfWebLastForecast';
  function storedReport(code) {
    try {var _snapshot$next$;
      const snapshot = JSON.parse(localStorage.getItem(savedReports));
      return (snapshot === null || snapshot === void 0 ? void 0 : snapshot.code) === code && Date.now() - snapshot.at < 24 * 3600000 && Array.isArray(snapshot.next) && (_snapshot$next$ = snapshot.next[0]) !== null && _snapshot$next$ !== void 0 && _snapshot$next$.timeSeries ? snapshot.next : null;
    } catch {return null;}
  }
  async function load() {
    const code = office.value,id = ++requestId;
    if (!known.has(code)) return;
    const saved = readChoice();
    const old = officeLoaded === code ? area.value : saved.office === code ? saved.area : undefined;
    area.disabled = true;
    point.disabled = true;
    if (officeLoaded !== code || !data) {
      if ($('wx-outdoor-summary')) $('wx-outdoor-summary').textContent = '';
      $('wx-days').replaceChildren();$('wx-rain').hidden = true;$('wx-temps').hidden = true;if ($('wx-week')) $('wx-week').hidden = true;
      status.textContent = '';
    }
    official.href = base + 'forecast/#area_type=offices&area_code=' + code;
    try {
      const next = await json(base + 'forecast/data/forecast/' + code + '.json');
      if (id !== requestId) return;
      activate(next, code, old, false);
      backed.set(code, next);
      try {localStorage.setItem(savedReports, JSON.stringify({ code, next, at: Date.now() }));} catch {}
    } catch {
      if (id !== requestId) return;
      const prev = backed.get(code) || storedReport(code);
      if (prev) activate(prev, code, old, true);else
      status.textContent = '接続を確認して「予報を更新」を押してください。気象庁の予報ページでも確認できます。';
    } finally {
      if (id === requestId) point.disabled = false;
    }
  }
  office.addEventListener('change', load);
  area.addEventListener('change', () => {render();save();});
  point.addEventListener('change', render);
  const outdoor = $('wx-outdoor-mode');
  if (outdoor) {
    try {outdoor.value = localStorage.getItem('wfOutdoorMode') === 'winter' ? 'winter' : 'sport';} catch {}
    outdoor.addEventListener('change', () => {try {localStorage.setItem('wfOutdoorMode', outdoor.value);} catch {}render();});
  }
  refresh.addEventListener('click', load);
  async function start() {
    try {
      config = await json(base + 'common/const/area.json');
      const groups = Object.values(config.centers).map((center) => {
        const g = document.createElement('optgroup');
        g.label = center.name;
        (center.children || []).filter((code) => /^\d{6}$/.test(code) && config.offices[code]).forEach((code) => {
          known.add(code);
          g.append(new Option(config.offices[code].name, code));
        });
        return g;
      });
      if (groups.some((g) => g.children.length)) office.replaceChildren(...groups);
      const saved = readChoice().office;
      office.value = known.has(saved) ? saved : '200000';
    } catch {
      if (!office.options.length) office.append(new Option('長野県', '200000'));
      const offline = readChoice().office;
      if (/^\d{6}$/.test(offline || '') && offline !== '200000' && storedReport(offline)) {
        known.add(offline);
        office.append(new Option(storedReport(offline)[0].publishingOffice || '保存済みの予報区', offline));
        office.value = offline;
      } else office.value = '200000';
    }
    load();
  }
  start();
})();

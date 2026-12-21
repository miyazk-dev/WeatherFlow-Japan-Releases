(function () {
  'use strict';
  var form = document.getElementById('sky-city-form');
  if (!form || !window.XMLHttpRequest) return;
  var city = document.getElementById('sky-city');
  var weather = document.getElementById('sky-weather');
  var pops = document.getElementById('sky-pops');
  var updated = document.getElementById('sky-time');
  var areaCodes = {'200000':'200010','130000':'130010','270000':'270000','016000':'016010','400000':'400010'};
  var active;
  try { var saved = window.WFStorage.getItem('wfHomeCity'); if (areaCodes[saved]) city.value = saved; } catch (e) {}
  function list(value) { return Array.isArray(value) ? value : []; }
  function matching(series, code, field) {
    var all = list(series);
    for (var i = 0; i < all.length; i++) {
      var rows = list(all[i] && all[i].areas);
      for (var j = 0; j < rows.length; j++) {
        if (rows[j].area && rows[j].area.code === code && Array.isArray(rows[j][field])) return {times:list(all[i].timeDefines),values:rows[j][field]};
      }
    }
    return {times:[],values:[]};
  }
  function load() {
    var id = city.value;
    if (!areaCodes[id]) return;
    if (active) { var previous=active; active = null; previous.abort(); }
    try { window.WFStorage.setItem('wfHomeCity', id); } catch (e) {}
    var req = new XMLHttpRequest(); active = req;
    function unavailable() {
      if (req !== active) return;
      weather.textContent = 'いまは予報を表示できません。「更新」か週間予報をお試しください。';
      pops.textContent = ''; updated.textContent = '';
    }
    req.onload = function () {
      if (req !== active) return;
      try {
        if (req.status < 200 || req.status >= 300) return unavailable();
        var report = JSON.parse(req.responseText)[0];
        var skies = matching(report.timeSeries,areaCodes[id],'weathers');
        var rain = matching(report.timeSeries,areaCodes[id],'pops');
        // Japan has no DST. Derive the current local calendar date without relying on a modern Intl API.
        var now = new Date(Date.now() + 9 * 3600000).toISOString().slice(0,10);
        var sky, max = -1, i, v;
        for (i = 0; i < skies.times.length; i++) if (String(skies.times[i]).slice(0,10) === now && skies.values[i]) { sky = skies.values[i]; break; }
        for (i = 0; i < rain.times.length; i++) {
          v = rain.values[i];
          if (String(rain.times[i]).slice(0,10) === now && /^\d{1,3}$/.test(String(v)) && +v <= 100) max = Math.max(max,+v);
        }
        if (!sky && max < 0) return unavailable();
        weather.textContent = sky ? String(sky).replace(/\s+/g,' ').trim() : '今日の天気：発表データなし';
        pops.textContent = max < 0 ? '降水確率：未発表' : '今日の発表済み時間帯：降水確率 最大 ' + max + '%';
        var stamp = String(report.reportDatetime || '');
        updated.textContent = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(stamp) ? stamp.slice(5,10).replace('-','/')+' '+stamp.slice(11,16)+' 発表（日本時間）' : '';
      } catch (e) { unavailable(); }
    };
    req.onerror = req.ontimeout = unavailable;
    weather.textContent = '今日の予報を確認中';
    pops.textContent = ''; updated.textContent = '';
    try {
      req.open('GET','https://www.jma.go.jp/bosai/forecast/data/forecast/'+id+'.json',true);
      req.timeout = 8000; req.send();
    } catch (e) { unavailable(); }
  }
  form.onsubmit = function (event) { event.preventDefault(); load(); };
  city.onchange = load;
  form.hidden = false;
  load();
}());

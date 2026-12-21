'use strict';function _slicedToArray(r, e) {return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();}function _nonIterableRest() {throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");}function _unsupportedIterableToArray(r, a) {if (r) {if ("string" == typeof r) return _arrayLikeToArray(r, a);var t = {}.toString.call(r).slice(8, -1);return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;}}function _arrayLikeToArray(r, a) {(null == a || a > r.length) && (a = r.length);for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];return n;}function _iterableToArrayLimit(r, l) {var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r;if (null != t) {var e,n,i,a,o = [],u = !0,f = !1;try {if (i = (t = t.call(r)).next, 0 === l) {if (Object(t) !== t) return;u = !1;} else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0);} catch (r) {f = !0, n = r;} finally {try {if (!u && null != (a = t.return) && (a = a.call(t), Object(a) !== a)) return;} finally {if (f) throw n;}}return o;}}
(() => {
  const $ = (id) => document.getElementById('r-' + id);
  const _map = ['city', 'time', 'play', 'refresh', 'map', 'stamp', 'status'].map($),_map2 = _slicedToArray(_map, 7),city = _map2[0],time = _map2[1],play = _map2[2],refresh = _map2[3],map = _map2[4],stamp = _map2[5],status = _map2[6];
  const root = 'https://www.jma.go.jp/bosai/jmatile/data/nowc/';
  const palette = new Set([0xf2f2ff, 0xa0d2ff, 0x218cff, 0x0041ff, 0xfafa00, 0xfaf500, 0xff9900, 0xff2800, 0xb40068]);
  const cities = { 札幌: [43.06, 141.35], 仙台: [38.27, 140.87], 東京: [35.68, 139.76], 長野: [36.65, 138.18], 新潟: [37.92, 139.04], 名古屋: [35.17, 136.91], 大阪: [34.69, 135.50], 広島: [34.39, 132.46], 高松: [34.34, 134.05], 福岡: [33.59, 130.40], 那覇: [26.21, 127.68] };
  const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14));
  const clock = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const caption = (f) => (f.future ? '予測 ' : '観測 ') + clock.format(utc(f.validtime));
  const _map3 = ['seek', 'prev', 'latest', 'next', 'mode', 'speed'].map($),_map4 = _slicedToArray(_map3, 6),seek = _map4[0],prev = _map4[1],latest = _map4[2],nextTime = _map4[3],mode = _map4[4],speed = _map4[5];
  let newestObservation = -1;
  let entries = [],request = 0,timer,playing = false,replayToken = 0,shownIndex = -1;
  function playbackIndices() {
    return entries.reduce((indices, f, i) => {
      if (mode.value === 'all' || (mode.value === 'future' ? !!f.future : !f.future)) indices.push(i);
      return indices;
    }, []);
  }
  function syncTimeline(index) {
    seek.max = String(Math.max(0, entries.length - 1));
    seek.value = String(Math.max(0, index));
    seek.setAttribute('aria-valuetext', entries[index] ? caption(entries[index]) + ' JST' : '時刻なし');
    seek.disabled = entries.length < 2;
    prev.disabled = index <= 0;
    nextTime.disabled = index < 0 || index >= entries.length - 1;
    latest.disabled = newestObservation < 0 || index === newestObservation;
    play.disabled = playbackIndices().length < 2;
  }
  function stop() {
    clearTimeout(timer);timer = undefined;
    ++replayToken;
    if (playing) {++request;if (shownIndex >= 0) {time.value = String(shownIndex);syncTimeline(shownIndex);}}
    playing = false;
    play.textContent = '再生';play.setAttribute('aria-pressed', 'false');
  }
  async function forecast(id) {
    const controller = new AbortController(),t = setTimeout(() => controller.abort(), 8500);
    try {
      const r = await fetch(root + 'targetTimes_' + id + '.json', { signal: controller.signal });
      if (!r.ok) throw Error(r.status);
      return (await r.json()).filter((f) => {var _f$elements;return /^\d{14}$/.test(f === null || f === void 0 ? void 0 : f.basetime) && /^\d{14}$/.test(f === null || f === void 0 ? void 0 : f.validtime) && ((_f$elements = f.elements) === null || _f$elements === void 0 ? void 0 : _f$elements.includes('hrpns'));});
    } finally {clearTimeout(t);}
  }
  const cache = new Map();
  function img(url, cls) {let cors = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : false;
    const key = url + (cors ? '#read' : '');
    if (cache.has(key)) return cache.get(key);
    if (cache.size >= 240) cache.delete(cache.keys().next().value);
    const result = new Promise((resolve) => {
      const node = new Image();
      node.alt = '';node.className = cls;node.referrerPolicy = 'no-referrer';
      if (cors) node.crossOrigin = 'anonymous';
      const guard = setTimeout(() => finish(null), 7500);
      function finish(value) {clearTimeout(guard);node.onload = node.onerror = null;resolve(value);}
      node.onload = () => finish(node);node.onerror = () => finish(null);node.src = url;
    });
    cache.set(key, result);
    result.then((value) => {if (!value && cache.get(key) === result) cache.delete(key);});
    return result;
  }
  const canvas = document.createElement('canvas');canvas.width = 256;canvas.height = 256;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  function counts(image, crop) {
    if (!image || image.naturalWidth !== 256 || image.naturalHeight !== 256 || image.crossOrigin !== 'anonymous' || !context) return null;
    try {
      context.clearRect(0, 0, 256, 256);context.drawImage(image, 0, 0);
      const data = context.getImageData(...(crop || [0, 0, 256, 256])).data;
      let rain = 0,unknown = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 100) continue;
        if (palette.has(data[i] << 16 | data[i + 1] << 8 | data[i + 2])) rain++;else unknown++;
      }
      return { rain, unknown };
    } catch {return null;}
  }
  function rawOverlay(image, crop) {
    const node = image.cloneNode();
    if (!crop) return node;
    const box = document.createElement('div');box.className = 'r-echo r-cropped';box.setAttribute('aria-hidden', 'true');
    const _crop = _slicedToArray(crop, 4),x = _crop[0],y = _crop[1],w = _crop[2],h = _crop[3];
    node.className = 'r-crop-image';
    Object.assign(node.style, { width: 256 / w * 100 + '%', height: 256 / h * 100 + '%', left: -x / w * 100 + '%', top: -y / h * 100 + '%' });
    box.append(node);return box;
  }
  function clearOverlay(image, crop) {
    if (image.crossOrigin !== 'anonymous' || image.naturalWidth !== 256 || image.naturalHeight !== 256) return rawOverlay(image, crop);
    const layer = document.createElement('canvas');layer.width = layer.height = 256;layer.className = 'r-echo';layer.setAttribute('aria-hidden', 'true');
    try {
      const out = layer.getContext('2d', { willReadFrequently: true });
      out.imageSmoothingEnabled = false;
      out.drawImage(image, ...(crop || [0, 0, 256, 256]), 0, 0, 256, 256);
      const pixels = out.getImageData(0, 0, 256, 256),a = pixels.data;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] < 100) continue;
        const rgb = a[i] << 16 | a[i + 1] << 8 | a[i + 2];
        if (rgb === 0xf2f2ff) {a[i] = 88;a[i + 1] = 157;a[i + 2] = 223;} else
        if (rgb === 0xa0d2ff) {a[i] = 43;a[i + 1] = 128;a[i + 2] = 207;} else
        if (rgb === 0x218cff) {a[i] = 7;a[i + 1] = 96;a[i + 2] = 190;}
      }
      out.putImageData(pixels, 0, 0);return layer;
    } catch {return rawOverlay(image, crop);}
  }
  const position = (lat, lon, z) => {
    const n = 2 ** z;
    return [n * (lon + 180) / 360, n * (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2];
  };
  const echoUrl = (f, tile) => root + f.basetime + '/none/' + f.validtime + '/surf/hrpns/' + tile;
  const readableEcho = async (f, tile, fallback) => {
    const url = echoUrl(f, tile),image = await img(url, 'r-echo', true);
    return image || (fallback ? await img(url, 'r-echo') : null);
  };
  // All three map ranges share one JMA precipitation layer at the same time.
  // Higher zooms crop the corresponding parent tile in geographic coordinates.
  const precipitationZoom = 6;
  function overviewTile(z, x, y) {
    const factor = 2 ** (z - precipitationZoom);
    const parentX = Math.floor(x / factor),parentY = Math.floor(y / factor);
    const size = 256 / factor;
    return {
      url: precipitationZoom + '/' + parentX + '/' + parentY + '.png',
      crop: factor === 1 ? null : [(x - parentX * factor) * size, (y - parentY * factor) * size, size, size]
    };
  }
  const loc=$('locate'), unpin=$('unpin'), geoStatus=$('geo-status');
  const opacity=$('opacity'), opacityLabel=$('opacity-label');
  const localKey='__position';
  let fix=null, placeOption=null, locateAttempt=0, lastCity='長野';
  function forgetPin() {
    const wasCurrent=city.value===localKey;
    fix=null;
    if(placeOption){placeOption.remove();placeOption=null;}
    if(wasCurrent||!Object.hasOwn(cities,city.value)) city.value=lastCity;
    unpin.hidden=true;syncFavorites();
    $('save').disabled=false;
  }
  function redraw() {
    stop();
    if (!refresh.disabled) {
      if(entries.length) show(shownIndex>=0?shownIndex:Number(time.value));
      else update();
    }
  }
  loc.onclick=()=>{
    if(!navigator.geolocation||!window.isSecureContext){
      geoStatus.textContent='このブラウザーでは現在地を使えません。地点を選んでご利用ください。';return;
    }
    const ask=++locateAttempt;
    loc.disabled=true;geoStatus.textContent='現在地を確認しています。';
    function finish(){if(ask!==locateAttempt)return false;loc.disabled=false;return true;}
    navigator.geolocation.getCurrentPosition((result)=>{
      if(!finish()) return;
      const lat=result.coords.latitude,lon=result.coords.longitude;
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<20||lat>47||lon<122||lon>155){
        geoStatus.textContent='日本周辺の位置を確認できませんでした。地点を選んでご利用ください。';return;
      }
      if(Object.hasOwn(cities,city.value)) lastCity=city.value;
      fix=[lat,lon];
      if(!placeOption){placeOption=new Option('現在地',localKey);city.add(placeOption,0);}
      city.value=localKey;syncFavorites();map.closest('[data-map-view]').dispatchEvent(new Event('wf-map-reset'));unpin.hidden=false;$('save').disabled=true;
      $('save-status').textContent='';
      geoStatus.textContent=result.coords.accuracy>1500?'おおよその現在地を表示しています。':'現在地を表示しています。';
      redraw();
    },(error)=>{
      if(!finish())return;
      geoStatus.textContent=error.code===1?'位置情報が許可されていません。ブラウザーの設定で許可するか、地点を選んでください。':'現在地を確認できません。少し待って再試行するか、地点を選んでください。';
    },{enableHighAccuracy:false,timeout:8500,maximumAge:30000});
  };
  unpin.onclick=()=>{
    ++locateAttempt;loc.disabled=false;forgetPin();
    geoStatus.textContent='現在地ピンを解除しました。';
    redraw();
  };
  opacity.oninput=()=>{
    const percent=Number(opacity.value);
    map.style.setProperty('--radar-opacity',String(percent/100));
    opacityLabel.textContent=percent===0?'非表示':percent+'%';
  };
  async function show(index) {
    const f = entries[index],selected=city.value, isLocal=selected===localKey, name=isLocal?'現在地':selected;
    if (!f || !(isLocal?fix:cities[selected])) return false;
    const own = ++request;
    const z = Number($('zoom').value),_cities$name = _slicedToArray(isLocal?fix:cities[selected], 2),lat = _cities$name[0],lon = _cities$name[1],_position = position(lat, lon, z),_position2 = _slicedToArray(_position, 2),x = _position2[0],y = _position2[1];
    const left = Math.floor(x) - 1,top = Math.floor(y) - 1;
    const layers = await Promise.all(Array.from({ length: 9 }, (_, i) => {
      const tx = left + i % 3,ty = top + Math.floor(i / 3);
      const tile = z + '/' + tx + '/' + ty + '.png',overview = overviewTile(z, tx, ty);
      return Promise.all([img('https://cyberjapandata.gsi.go.jp/xyz/pale/' + tile, 'r-base'), readableEcho(f, overview.url, true), overview.crop]);
    }));
    if (own !== request) return false;
    const missing = layers.some((_ref) => {let _ref2 = _slicedToArray(_ref, 2),base = _ref2[0],echo = _ref2[1];return !base || !echo;});
    if (!layers.some((pair) => pair[0]) || !layers.some((pair) => pair[1])) {
      status.textContent = '別の時刻・範囲を選ぶか「更新」を押してください。この時刻の地図または雨雲がありません。';return false;
    }
    const grid = document.createElement('div');grid.className = 'r-grid';
    for (const _ref3 of layers) {var _ref4 = _slicedToArray(_ref3, 3);const base = _ref4[0];const echo = _ref4[1];const crop = _ref4[2];const tile = document.createElement('div');if (!base || !echo) tile.className = 'r-tile-missing';if (base) tile.append(base.cloneNode());if (echo) tile.append(clearOverlay(echo, crop));grid.append(tile);}
    const pin = document.createElement('span');pin.className = isLocal?'r-pin r-pin-current':'r-pin';pin.textContent = name;
    pin.style.left = (x - left) / 3 * 100 + '%';pin.style.top = (y - top) / 3 * 100 + '%';
    map.replaceChildren(grid, pin);
    const label = name + ' ／ ' + caption(f) + ' JST';
    stamp.textContent = label;map.setAttribute('aria-label', label + 'の降水レーダー');
    time.value = String(index);shownIndex = index;syncTimeline(index);
    const evidence = layers.map((_ref5) => {let _ref6 = _slicedToArray(_ref5, 3),echo = _ref6[1],crop = _ref6[2];return counts(echo, crop);});
    $('scale-note').textContent = 'どの範囲も、同じ時刻の降水画像を使います。降水が地図の外にある場合は「広域」や「さらに広域」で確認できます。';
    $('rain-state').textContent = evidence.some((e) => e === null || e === void 0 ? void 0 : e.rain) ?
    '地図の範囲に降水あり' :
    !missing && evidence.every((e) => e && e.unknown === 0) ?
    'この地図の範囲に降水エコーなし' :
    '一部の降水は判定できません';
    status.textContent = missing ? '「更新」または別の範囲をお試しください。斜線部分の降水は不明です。' : '';
    return true;
  }
  async function update() {
    stop();shownIndex = -1;const own = ++request;refresh.disabled = time.disabled = play.disabled = true;
    seek.disabled = prev.disabled = nextTime.disabled = latest.disabled = true;
    const _await$Promise$allSet = await Promise.allSettled([forecast('N1'), forecast('N2')]),_await$Promise$allSet2 = _slicedToArray(_await$Promise$allSet, 2),a = _await$Promise$allSet2[0],b = _await$Promise$allSet2[1];
    if (own !== request) return;
    refresh.disabled = false;
    const now = Date.now(),obs = (a.value || []).filter((f) => utc(f.validtime) > now - 7200000 && utc(f.validtime) <= now + 300000).sort((a, b) => a.validtime.localeCompare(b.validtime)).slice(-6);
    const candidates = b.value || [],last = candidates.map((f) => f.basetime).sort().pop();
    entries = [...obs, ...candidates.filter((f) => f.basetime === last && utc(f.validtime) > now && utc(f.validtime) - utc(f.basetime) <= 3600000).sort((a, b) => a.validtime.localeCompare(b.validtime)).map((f) => ({ ...f, future: true }))];
    newestObservation = obs.length - 1;
    whenChoices();
    time.replaceChildren(...entries.map((f, i) => (()=>{const opt=new Option(caption(f),i);opt.dataset.epoch=String(utc(f.validtime));opt.dataset.kind=f.future?'forecast':'observation';return opt;})()));
    if (!entries.length) {status.textContent = '接続を確認し、少し待って「更新」を押してください。新しい雨雲データがありません。';return;}
    time.disabled = false;
    const start = Math.max(0, obs.length - 1),guard = request + 1;
    time.value = String(start);syncTimeline(start);
    if (!(await show(start)) && guard === request && start > 0) await show(start - 1);
  }
  for (const name of Object.keys(cities)) city.add(new Option(name, name));
  city.value = '長野';
  const saveKey = 'weatherflowRadarCities',largeKey = 'weatherflowRadarLarge';
  function saved() {
    try {const obj = JSON.parse(window.WFStorage.getItem(saveKey));return obj && typeof obj === 'object' ? obj : {};} catch {return {};}
  }
  function syncFavorites(){
    $('favorites').querySelectorAll('button[data-city]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.city===city.value)));
  }
  function favorites() {
    const current = saved(),set = $('favorites');
    set.replaceChildren();
    for (const label of ['自宅', '学校', 'よく行く駅']) {
      const name = current[label];
      if (!Object.hasOwn(cities, name)) continue;
      const action = document.createElement('button');action.type = 'button';action.className = 'wf-tuner-button';action.dataset.city=name;
      action.setAttribute('aria-pressed',String(city.value===name));
      action.textContent = label + '：' + name;
      action.onclick = () => {city.value = name;city.dispatchEvent(new Event('change',{bubbles:true}));};
      set.append(action);
    }
  }
  $('save').onclick = () => {
    if(!Object.hasOwn(cities,city.value)) return;
    try {
      const label = $('slot').value;
      window.WFStorage.setItem(saveKey, JSON.stringify({ ...saved(), [label]: city.value }));
      $('save-status').textContent = label + 'に' + city.value + 'を保存しました。';
      favorites();
    } catch {$('save-status').textContent = 'このブラウザーでは地点を保存できません。';}
  };
  function textSize(on) {
    document.body.classList.toggle('radar-large', on);
    $('large').setAttribute('aria-pressed', String(on));
    $('large').textContent = on ? '標準の文字サイズ' : '文字を大きく';
  }
  $('large').onclick = () => {
    const on = $('large').getAttribute('aria-pressed') !== 'true';
    textSize(on);
    try {window.WFStorage.setItem(largeKey, on ? '1' : '0');} catch {}
  };
  try {textSize(window.WFStorage.getItem(largeKey) === '1');} catch {}
  favorites();
  city.onchange = () => {
    ++locateAttempt;loc.disabled=false;
    if(city.value!==localKey){lastCity=city.value;forgetPin();geoStatus.textContent='';}
    syncFavorites();redraw();
  };
  $('zoom').onchange = redraw;
  async function goTo(index) {
    if (!entries[index] || refresh.disabled) return;
    stop();
    // Keep the requested position for rapid stepping, even while its tiles arrive.
    time.value = String(index);syncTimeline(index);
    const pending = show(index),own = request;
    if (!(await pending) && request === own && shownIndex >= 0) {
      time.value = String(shownIndex);syncTimeline(shownIndex);
    }
  }
  time.onchange = () => goTo(+time.value);
  seek.oninput = () => {
    const frame = entries[Number(seek.value)];
    if (frame) seek.setAttribute('aria-valuetext', caption(frame) + ' JST');
  };
  seek.onchange = () => goTo(+seek.value);
  prev.onclick = () => goTo(+time.value - 1);
  nextTime.onclick = () => goTo(+time.value + 1);
  latest.onclick = () => goTo(newestObservation);
  mode.onchange = () => {if (refresh.disabled) return;stop();play.disabled = playbackIndices().length < 2;};
  refresh.onclick = update;
  play.onclick = () => {
    if (playing) {stop();return;}
    const indices = playbackIndices();
    if (indices.length < 2) return;
    const token = ++replayToken;
    playing = true;play.textContent = '停止';play.setAttribute('aria-pressed', 'true');
    let cursor = indices.indexOf(shownIndex >= 0 ? shownIndex : Number(time.value)),missed = 0;
    async function next() {
      if (token !== replayToken) return;
      cursor = (cursor + 1) % indices.length;
      const loaded = await show(indices[cursor]);
      if (token !== replayToken) return;
      if (loaded) {
        missed = 0;
      } else {
        missed++;
        if (missed >= indices.length) {stop();status.textContent = '「更新」を押すか、別の地点・範囲を選んでください。再生できる画像がありません。';return;}
        status.textContent = '一部の時刻をスキップします。別の範囲や「更新」も試せます。';
      }
      timer = setTimeout(next, loaded ? Number(speed.value) : 300);
    }
    next();
  };
  const from = $('trip-from'),to = $('trip-to'),when = $('trip-time'),duration = $('trip-duration');
  for (const person of Object.keys(cities)) {from.add(new Option(person, person));to.add(new Option(person, person));}
  from.value = to.value = '長野';
  function whenChoices() {
    const times = entries.filter((f) => f.future && utc(f.validtime) > Date.now());
    when.replaceChildren(...times.map((f) => new Option(clock.format(utc(f.validtime)) + ' JST', f.validtime)));
    $('trip-check').disabled = !times.length;
  }
  refresh.addEventListener('click', () => {$('trip-list').replaceChildren();});
  async function spot(f, cityName) {
    const z = 10,_position3 = position(...cities[cityName], z),_position4 = _slicedToArray(_position3, 2),x = _position4[0],y = _position4[1],a = Math.floor(x),b = Math.floor(y);
    const image = await readableEcho(f, z + '/' + a + '/' + b + '.png', false);
    const px = Math.floor((x - a) * 256),py = Math.floor((y - b) * 256);
    const left = Math.max(0, px - 2),top = Math.max(0, py - 2);
    const data = counts(image, [left, top, Math.min(255, px + 2) - left + 1, Math.min(255, py + 2) - top + 1]);
    if (data !== null && data !== void 0 && data.rain) return '周辺に降水エコーあり';
    if (data && !data.unknown) return '周辺に目立つ降水エコーなし';
    return 'データを判定できません';
  }
  $('trip-check').onclick = async () => {
    const button = $('trip-check'),list = $('trip-list'),message = $('trip-status'),departure = entries.find((f) => f.future && f.validtime === when.value);
    if (!departure || utc(departure.validtime) <= Date.now()) {message.textContent = '予測時刻を更新してから、もう一度お試しください。';return;}
    const a = from.value,b = to.value,arriving = utc(departure.validtime) + Number(duration.value) * 60000;
    const end = entries.find((f) => f.future && utc(f.validtime) === arriving);
    button.disabled = true;list.replaceChildren();message.textContent = '出発地と到着地の予測を確認中…';
    try {
      const rows = await Promise.all([
      spot(departure, a).then((x) => '出発 ' + clock.format(utc(departure.validtime)) + ' ' + a + '：' + x),
      end ? spot(end, b).then((x) => '到着 ' + clock.format(arriving) + ' ' + b + '：' + x) : '到着 ' + clock.format(arriving) + ' ' + b + '：現在の予測範囲外']
      );
      for (const row of rows) {const li = document.createElement('li');li.textContent = row;list.append(li);}
      message.textContent = '出発地と到着地の都市中心付近のみの目安です。移動経路の予測ではありません。';
    } finally {button.disabled = false;}
  };
  document.addEventListener('visibilitychange', () => {if (document.hidden) stop();});
  const autoLoad = () => {if (!entries.length && !refresh.disabled) update();};
  if (document.querySelector('[data-radar-page]') || ['#live-radar', '#commute'].includes(location.hash)) autoLoad();
  if ('IntersectionObserver' in window) {const observer = new IntersectionObserver((e) => {if (e.some((x) => x.isIntersecting)) {observer.disconnect();autoLoad();}});observer.observe($('title'));observer.observe($('trip-check'));}
})();

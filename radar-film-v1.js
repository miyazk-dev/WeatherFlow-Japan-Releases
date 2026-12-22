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
  const mode=$('mode'),speed=$('speed');
  let newestObservation = -1;
  let entries = [],request = 0,timer,playing = false,replayToken = 0,shownIndex = -1;
  function playbackIndices() {
    return entries.reduce((indices, f, i) => {
      if (mode.value === 'all' || (mode.value === 'future' ? !!f.future : !f.future)) indices.push(i);
      return indices;
    }, []);
  }
  function syncTimeline() {
    play.disabled=playbackIndices().length<2;
  }
  function stop() {
    clearTimeout(timer);timer = undefined;
    ++replayToken;
    if (playing) {++request;if (shownIndex >= 0) {time.value = String(shownIndex);syncTimeline(shownIndex);}}
    playing = false;
    play.textContent = '再生';play.setAttribute('aria-pressed', 'false');
  }
  async function forecast(id) {
    const url=root + 'targetTimes_' + id + '.json';
    const controller = new AbortController(),t = setTimeout(() => controller.abort(), 20000);
    try {
      const data=window.WFLocation?.fetchJson?await WFLocation.fetchJson(url):await (async()=>{
        const r=await fetch(url,{signal:controller.signal});
        if(!r.ok)throw Error(r.status);
        return r.json();
      })();
      return data.filter((f) => {var _f$elements;return /^\d{14}$/.test(f === null || f === void 0 ? void 0 : f.basetime) && /^\d{14}$/.test(f === null || f === void 0 ? void 0 : f.validtime) && ((_f$elements = f.elements) === null || _f$elements === void 0 ? void 0 : _f$elements.includes('hrpns'));});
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
  // A viewport spans three geographic tiles; load the fourth edge tile when needed.
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const mapBounds = (cx,cy,z) => {
    const n=2**z, edgeX=clamp(cx-1.5,0,n-3), edgeY=clamp(cy-1.5,0,n-3);
    const left=Math.floor(edgeX), top=Math.floor(edgeY);
    const cols=Math.ceil(edgeX+3-1e-9)-left, rows=Math.ceil(edgeY+3-1e-9)-top;
    return {edgeX,edgeY,left,top,cols,rows};
  };
  const mapPoint = (x,y,z) => {
    const n=2**z;
    return [Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI,x/n*360-180];
  };
  function visibleCrop(crop,tx,ty,b) {
    const [sx,sy,w,h]=crop||[0,0,256,256];
    const x0=Math.max(0,b.edgeX-tx), y0=Math.max(0,b.edgeY-ty);
    const x1=Math.min(1,b.edgeX+3-tx), y1=Math.min(1,b.edgeY+3-ty);
    const left=Math.floor(sx+w*x0), top=Math.floor(sy+h*y0);
    const right=Math.ceil(sx+w*x1), bottom=Math.ceil(sy+h*y1);
    return [left,top,Math.max(1,right-left),Math.max(1,bottom-top)];
  }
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
  let fix=null, placeOption=null, cancelLocate=()=>{}, lastCity='長野', panCenter=null;
  const viewport=map.closest('.wf-map-viewport'), controls=map.closest('[data-map-view]')?.querySelector('.wf-map-actions');
  const recenter=document.createElement('button');recenter.type='button';recenter.textContent='選んだ地点に戻る';recenter.hidden=true;
  if(controls){controls.append(recenter);const help=controls.querySelector('small');if(help)help.textContent='ドラッグで地図を移動・2本指で拡大';}
  function resetCenter(){panCenter=null;recenter.hidden=true;}
  recenter.onclick=()=>{resetCenter();map.closest('[data-map-view]')?.dispatchEvent(new Event('wf-map-reset'));redraw();};
  function pan(dx,dy) {
    const selected=city.value, point=panCenter||(selected===localKey?fix:cities[selected]);
    if(!point||!entries.length||refresh.disabled||!map.clientWidth||!map.clientHeight)return;
    const z=Number($('zoom').value),n=2**z,[x,y]=position(...point,z);
    panCenter=mapPoint(clamp(x-dx*3/map.clientWidth,1.5,n-1.5),clamp(y-dy*3/map.clientHeight,1.5,n-1.5),z);
    recenter.hidden=false;
    redraw();
    status.textContent='移動先の地図を読み込み中…';
  }
  if(viewport){
    viewport.style.touchAction='none';viewport.style.cursor='grab';viewport.style.userSelect='none';
    viewport.dataset.geoPan='1';viewport.setAttribute('aria-label','雨雲レーダー地図：ドラッグまたは矢印キーで移動。2本指で拡大できます。');
    let drag=null;
    const pointers=new Set();
    const clear=()=>{drag=null;map.style.translate='';viewport.style.cursor='grab';};
    const canPan=()=>!viewport.classList.contains('wf-is-zoomed')&&map.childElementCount>0&&!refresh.disabled;
    viewport.addEventListener('pointerdown',e=>{
      pointers.add(e.pointerId);
      if(pointers.size>1){clear();return;}
      if(!e.isPrimary||e.button!==0||!canPan())return;
      stop();drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      viewport.setPointerCapture(e.pointerId);viewport.style.cursor='grabbing';
    });
    viewport.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(!canPan()){clear();return;}
      const dx=clamp(e.clientX-drag.x,-map.clientWidth/2,map.clientWidth/2);
      const dy=clamp(e.clientY-drag.y,-map.clientHeight/2,map.clientHeight/2);
      map.style.translate=dx+'px '+dy+'px';
      if(e.cancelable)e.preventDefault();
    });
    const release=(e,commit)=>{
      pointers.delete(e.pointerId);
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;clear();
      if(commit&&canPan()&&Math.hypot(dx,dy)>5)pan(dx,dy);
    };
    viewport.addEventListener('pointerup',e=>release(e,true));
    viewport.addEventListener('pointercancel',e=>release(e,false));
    viewport.addEventListener('lostpointercapture',e=>release(e,false));
    viewport.addEventListener('keydown',e=>{
      if(!canPan())return;
      const delta={ArrowUp:[0,64],ArrowDown:[0,-64],ArrowLeft:[64,0],ArrowRight:[-64,0]}[e.key];
      if(delta){e.preventDefault();pan(...delta);}
    });
  }
  function forgetPin() {
    const wasCurrent=city.value===localKey;
    fix=null;resetCenter();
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
  if(window.WFLocation){
    const query=new URLSearchParams(location.search);
    const dedicated=Boolean(document.querySelector('[data-radar-page]'));
    cancelLocate=WFLocation.wire(loc,geoStatus,async ({lat,lon,accuracy},{isCurrent})=>{
      if(!isCurrent())return;
      if(Object.hasOwn(cities,city.value))lastCity=city.value;
      fix=[lat,lon];resetCenter();
      if(!placeOption){placeOption=new Option('現在地',localKey);city.add(placeOption,0);}
      city.value=localKey;syncFavorites();map.closest('[data-map-view]').dispatchEvent(new Event('wf-map-reset'));unpin.hidden=false;$('save').disabled=true;
      $('save-status').textContent='';redraw();
      return accuracy>1500?'おおよその現在地周辺を表示しています。':'現在地周辺の雨雲を表示しています。';
    },{auto:(dedicated||location.hash==='#live-radar')&&!query.has('place')});
    if(dedicated&&query.get('gps')==='1'){
      loc.focus({preventScroll:true});
      geoStatus.textContent='「現在地」を押すと周辺の雨雲を表示します。';
    }
  } else loc.hidden=true;
  unpin.onclick=()=>{
    cancelLocate();forgetPin();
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
    const [cx,cy]=panCenter?position(...panCenter,z):[x,y];
    const bounds=mapBounds(cx,cy,z),{edgeX,edgeY,left,top,cols,rows}=bounds;
    const layers = await Promise.all(Array.from({ length: cols*rows }, (_, i) => {
      const tx = left + i % cols,ty = top + Math.floor(i / cols);
      const tile = z + '/' + tx + '/' + ty + '.png',overview = overviewTile(z, tx, ty);
      return Promise.all([img('https://cyberjapandata.gsi.go.jp/xyz/pale/' + tile, 'r-base'), readableEcho(f, overview.url, true), overview.crop,visibleCrop(overview.crop,tx,ty,bounds)]);
    }));
    if (own !== request) return false;
    const missing = layers.some((_ref) => {let _ref2 = _slicedToArray(_ref, 2),base = _ref2[0],echo = _ref2[1];return !base || !echo;});
    if (!layers.some((pair) => pair[0]) || !layers.some((pair) => pair[1])) {
      status.textContent = '別の時刻・範囲を選ぶか「更新」を押してください。この時刻の地図または雨雲がありません。';return false;
    }
    const grid = document.createElement('div');grid.className = 'r-grid';
    Object.assign(grid.style,{position:'absolute',width:(cols/3*100)+'%',height:(rows/3*100)+'%',left:((left-edgeX)/3*100)+'%',top:((top-edgeY)/3*100)+'%',gridTemplateColumns:'repeat('+cols+',minmax(0,1fr))'});
    for (const _ref3 of layers) {var _ref4 = _slicedToArray(_ref3, 3);const base = _ref4[0];const echo = _ref4[1];const crop = _ref4[2];const tile = document.createElement('div');if (!base || !echo) tile.className = 'r-tile-missing';if (base) tile.append(base.cloneNode());if (echo) tile.append(clearOverlay(echo, crop));grid.append(tile);}
    const pin = document.createElement('span');pin.className = isLocal?'r-pin r-pin-current':'r-pin';pin.textContent = name;
    pin.style.left = (x - edgeX) / 3 * 100 + '%';pin.style.top = (y - edgeY) / 3 * 100 + '%';
    pin.hidden=x<edgeX||x>edgeX+3||y<edgeY||y>edgeY+3;
    map.replaceChildren(grid, pin);
    if(viewport)viewport.tabIndex=0;
    const label = (panCenter?'移動した範囲（基準：'+name+'）':name) + ' ／ ' + caption(f) + ' JST';
    stamp.dataset.filmEpoch=String(utc(f.validtime));stamp.textContent = label;map.setAttribute('aria-label', label + 'の降水レーダー');
    time.value = String(index);shownIndex = index;syncTimeline(index);
    const evidence = layers.map((layer) => counts(layer[1], layer[3]));
    $('scale-note').textContent = 'ドラッグで地図を移動できます。どの範囲も同じ時刻の降水画像です。';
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
    cancelLocate();resetCenter();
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
  let tripFix=null,tripSeq=0;
  const tripPoint=k=>k==='__gps'?tripFix:cities[k];
  const tripName=k=>k==='__gps'?'現在地':k;
  function clearTrip(){++tripSeq;$('trip-list').replaceChildren();$('trip-check').disabled=!when.value;}
  for(const field of [from,to,when,duration])field.addEventListener('change',clearTrip);
  if(window.WFLocation&&$('trip-gps')){
    const cancelTrip=WFLocation.wire($('trip-gps'),$('trip-gps-status'),async ({lat,lon},{isCurrent})=>{
      if(!isCurrent())return;
      tripFix=[lat,lon];
      for(const field of [from,to]) if(!Array.from(field.options).some(o=>o.value==='__gps')) field.add(new Option('現在地','__gps'));
      from.value='__gps';clearTrip();return '出発地を現在地にしました。';
    },{auto:location.hash==='#commute'});
    for(const field of [from,to])field.addEventListener('change',cancelTrip);
  }
  function whenChoices() {
    const times = entries.filter((f) => f.future && utc(f.validtime) > Date.now());
    when.replaceChildren(...times.map((f) => new Option(clock.format(utc(f.validtime)) + ' JST', f.validtime)));
    $('trip-check').disabled = !times.length;
  }
  refresh.addEventListener('click', () => {$('trip-list').replaceChildren();});
  async function spot(f, cityName) {
    const origin=tripPoint(cityName);if(!origin)return '地点を確認できません';
    const z = 10,_position3 = position(...origin, z),_position4 = _slicedToArray(_position3, 2),x = _position4[0],y = _position4[1],a = Math.floor(x),b = Math.floor(y);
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
    const run=++tripSeq;button.disabled = true;list.replaceChildren();message.textContent = '出発地と到着地の予測を確認中…';
    try {
      const rows = await Promise.all([
      spot(departure, a).then((x) => '出発 ' + clock.format(utc(departure.validtime)) + ' ' + tripName(a) + '：' + x),
      end ? spot(end, b).then((x) => '到着 ' + clock.format(arriving) + ' ' + tripName(b) + '：' + x) : '到着 ' + clock.format(arriving) + ' ' + tripName(b) + '：現在の予測範囲外']
      );
      if(run!==tripSeq)return;
      for (const row of rows) {const li = document.createElement('li');li.textContent = row;list.append(li);}
      message.textContent = '出発地と到着地の指定地点周辺の目安です。移動経路の予測ではありません。';
    } finally {if(run===tripSeq)button.disabled = false;}
  };
  document.addEventListener('visibilitychange', () => {if (document.hidden) stop();});
  const autoLoad = () => {if (!entries.length && !refresh.disabled) update();};
  if (document.querySelector('[data-radar-page]') || ['#live-radar', '#commute'].includes(location.hash)) autoLoad();
  if ('IntersectionObserver' in window) {const observer = new IntersectionObserver((e) => {if (e.some((x) => x.isIntersecting)) {observer.disconnect();autoLoad();}});observer.observe($('title'));observer.observe($('trip-check'));}
})();

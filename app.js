'use strict';
// Small compatibility helpers for the weather and download pages on older mobile WebKit.
function _slicedToArray(r, e) {return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();}function _nonIterableRest() {throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");}function _unsupportedIterableToArray(r, a) {if (r) {if ("string" == typeof r) return _arrayLikeToArray(r, a);var t = {}.toString.call(r).slice(8, -1);return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;}}function _arrayLikeToArray(r, a) {(null == a || a > r.length) && (a = r.length);for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];return n;}function _iterableToArrayLimit(r, l) {var t = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];if (Array.isArray(r) && (null == t || t === ("undefined" != typeof Symbol && [][Symbol.iterator]) || t === []["@@iterator"])) return r;if (null != t) {var e,n,i,a,o = [],u = !0,f = !1;try {if (i = (t = t.call(r)).next, 0 === l) {if (Object(t) !== t) return;u = !1;} else for (; !(u = (e = i.call(t)).done) && (o.push(e.value), o.length !== l); u = !0);} catch (r) {f = !0, n = r;} finally {try {if (!u && null != (a = t.return) && (a = a.call(t), Object(a) !== a)) return;} finally {if (f) throw n;}}return o;}}(function () {
  if (!Object.hasOwn) Object.hasOwn = function (o, k) {return Object.prototype.hasOwnProperty.call(o, k);};
  if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () {
    while (this.firstChild) this.removeChild(this.firstChild);
    for (var i = 0; i < arguments.length; i++) {
      var item = arguments[i];this.appendChild(item && item.nodeType ? item : document.createTextNode(String(item)));
    }
  };
  if (!Array.prototype.flatMap) Object.defineProperty(Array.prototype, 'flatMap', { configurable: true, writable: true, value: function (fn, owner) {
      return Array.prototype.concat.apply([], this.map(fn, owner));
    } });
  if (window.Promise && !Promise.allSettled) Promise.allSettled = function (items) {
    return Promise.all(Array.from(items, function (p) {return Promise.resolve(p).then(
        function (value) {return { status: 'fulfilled', value: value };},
        function (reason) {return { status: 'rejected', reason: reason };}
      );}));
  };
})();

const menu = document.querySelector('#site-menu');
const trigger = menu && menu.querySelector('summary');
if (trigger) {
  menu.addEventListener('click', event => {
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    setTimeout(() => { if (!event.defaultPrevented) menu.open = false; }, 0);
  });
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && menu.open) {
      menu.open = false;
      trigger.focus();
    }
  });
}
const auto = document.querySelector('#auto');
const controls = document.querySelector('#radar-controls');
if (controls) {
  const frames = [...controls.querySelectorAll('[data-frame]')];
  const labels = ['いま：雨雲は西側', '15分後：雨雲は中央付近へ', '30分後：雨雲は東側へ'];
  const rain = document.querySelector('#rain');
  let index = 0;
  let timer = null;
  function show(i) {
    index = i;
    rain.style.setProperty('--x', index * 155 + 'px');
    frames.forEach((frame, j) => frame.setAttribute('aria-pressed', String(j === index)));
    document.querySelector('#frame-text').textContent = labels[index];
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    auto.textContent = '再生';
    auto.setAttribute('aria-pressed', 'false');
  }
  auto.addEventListener('click', () => {
    if (timer !== null) return stop();
    auto.textContent = '停止';
    auto.setAttribute('aria-pressed', 'true');
    show((index + 1) % 3);
    timer = setInterval(() => show((index + 1) % 3), 1400);
  });
  frames.forEach((button, i) => button.addEventListener('click', () => {stop();show(i);}));
  document.addEventListener('visibilitychange', () => {if (document.hidden) stop();});
  controls.hidden = false;
}

// The detection is only a local compatibility hint. This page neither collects
// device identifiers nor replaces the Android installer's security checks.
function osFamily() {var _agent$userAgentData;let agent = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : navigator;
  const ua = agent.userAgent || '';
  const platform = ((_agent$userAgentData = agent.userAgentData) === null || _agent$userAgentData === void 0 ? void 0 : _agent$userAgentData.platform) || agent.platform || '';
  if (/iPad|iPhone|iPod/i.test(ua) ||
  /Mac/i.test(platform + ua) && agent.maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(ua + ' ' + platform)) {
    const old = /Android\s+([0-9]+)/i.exec(ua);
    return old && Number(old[1]) < 8 ? 'old-android' : 'android';
  }
  return 'other';
}
let forecastLoaded = Boolean(document.querySelector('script[src^="weather.js"]'));
let noticesLoaded = false;
function fillNotices(panel) {
  if (noticesLoaded) return;
  noticesLoaded = true;
  const feed = panel.querySelector('[data-notice-feed]');
  fetch('app-notices.json', { cache: 'no-cache' }).then((res) => {
    if (!res.ok) throw new Error('notices unavailable');
    return res.json();
  }).then((data) => {
    if (data.schema !== 1 || !Array.isArray(data.notices)) return;
    for (const row of data.notices.slice(0, 12)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row === null || row === void 0 ? void 0 : row.date) || typeof row.title !== 'string' || typeof row.body !== 'string') continue;
      const item = document.createElement('article');
      const date = document.createElement('time');
      const heading = document.createElement('h3');
      const body = document.createElement('p');
      date.className = 'label';
      date.dateTime = row.date;
      date.textContent = row.date.replace(/-/g, '/');
      heading.textContent = row.title;
      body.textContent = row.body;
      item.append(date, heading, body);
      feed.append(item);
    }
  }).catch(() => {noticesLoaded = false;});
}
function loadForecast() {
  if (forecastLoaded) return;
  forecastLoaded = true;
  const script = document.createElement('script');
  script.src = 'weather.js?v=sky1';
  script.addEventListener('error', () => {
    forecastLoaded = false;
    document.querySelector('#wx-status').textContent = '予報を読み込めませんでした。「ブラウザーで天気を見る」を押すと再試行できます。';
  });
  document.head.append(script);
}
function openInfo(key) {var _target$querySelector;
  if (key !== 'weather') return false;
  const panel = document.getElementById('info-weather');
  const target = panel || document.querySelector('.browser-weather');
  if (!target) return false;
  if (panel) {
    panel.hidden = false;
    loadForecast();
  }
  (_target$querySelector = target.querySelector('select')) === null || _target$querySelector === void 0 || _target$querySelector.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
  return true;
}
const notices = document.querySelector('[data-notice-feed]');
if (notices) fillNotices(notices.parentElement);
function openDeepLink() {
  if (location.hash === '#info-weather') openInfo('weather');
}
window.addEventListener('hashchange', openDeepLink);
openDeepLink();
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-info]');
  if (!link || event.button !== 0 || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
  if (openInfo(link.dataset.info)) event.preventDefault();
});

(() => {
  const panels = [...document.querySelectorAll('.download-entry')];
  if (!panels.length) return;
  const family = osFamily();
  if (family === 'android') {
    const hero = document.querySelector('.hero .actions');
    const android = hero === null || hero === void 0 ? void 0 : hero.querySelector('[data-android-download]');
    const web = hero === null || hero === void 0 ? void 0 : hero.querySelector('[data-info="weather"]');
    if (android && web) {
      hero.prepend(android);
      android.classList.replace('outline', 'primary');
      web.classList.replace('primary', 'outline');
    }
  }
  const dialog = document.createElement('dialog');
  const modal = typeof dialog.showModal === 'function';
  let invoker;
  let targetAfterClose;
  const make = (tag, cls, str) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (str) el.textContent = str;
    return el;
  };
  const heading = make('h2', '', 'Android 版のダウンロード');
  heading.id = 'android-dialog-title';
  const liveStatus = make('p', 'download-start-status');
  liveStatus.setAttribute('role', 'status');
  liveStatus.setAttribute('aria-atomic', 'true');
  const close = make('button', 'button outline', '閉じる');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  if (modal) {
    dialog.className = 'download-dialog';
    dialog.setAttribute('aria-labelledby', heading.id);
    const header = make('div', 'download-dialog-head');
    header.append(heading, close, liveStatus);
    dialog.append(header);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      if (targetAfterClose) {
        openInfo(targetAfterClose);
        targetAfterClose = undefined;
      } else if (invoker !== null && invoker !== void 0 && invoker.getClientRects().length) invoker.focus({ preventScroll: true });else
      trigger === null || trigger === void 0 || trigger.focus({ preventScroll: true });
    });
  }
  function forecastAction(isModal) {
    const button = make('button', 'button primary', 'このページで天気を見る');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (isModal) {
        targetAfterClose = 'weather';
        dialog.close();
      } else openInfo('weather');
    });
    return button;
  }
  function configure(body, isModal) {
    const apk = body.querySelector('[data-apk]');
    const url = apk === null || apk === void 0 ? void 0 : apk.dataset.apk;
    if (!url || body.dataset.ready) return;
    body.dataset.ready = '1';
    const help = body.querySelector('.download-help');
    if (family !== 'android') {
      const status = family === 'ios' ? 'iPad・iPhone は Android アプリの対象外です' :
      family === 'old-android' ? 'この Android のバージョンには対応していません' :
      'この端末は Android アプリに対応していません';
      const note = family === 'old-android' ? 'Android 8.0 以上が必要です。ブラウザー版はインストール不要です。' :
      'Androidアプリはインストールできません。今日・明日の天気は、このページでそのまま使えます。';
      body.replaceChildren(make('p', 'device-status', status), make('p', '', note), forecastAction(isModal));
      if (family === 'ios') {
        const how = make('div', 'home-screen-guide');
        how.append(make('h3', '', 'iPad・iPhone のホーム画面に追加する方法'),
        make('p', '', 'Safari の共有メニューから「ホーム画面に追加」を選んでください。追加されるのはブラウザー版へのショートカットです。Android アプリやネイティブのウィジェットはインストールされません。'));
        body.append(how);
      }
      return;
    }
    body.prepend(make('p', 'device-status', 'Android 端末を確認しました。対応：Android 8.0 以上'));
    if (help) help.textContent = 'インストールファイルの保存後は Android の確認画面でインストールします。自動でインストールされません。';
    const actions = apk.parentElement;
    const instructions = [...body.children].filter((el) => el.matches('p:not(.label):not(.device-status):not(.download-help), ol'));
    for (const item of instructions) body.insertBefore(item, help || null);
    const docs = make('div', 'download-docs');
    docs.setAttribute('aria-label', 'ダウンロード前に確認する文書');
    for (const _ref of [['terms.html', '利用規約'], ['privacy.html', 'プライバシーポリシー'], ['sources.html', '著作権・ライセンス']]) {var _ref2 = _slicedToArray(_ref, 2);const page = _ref2[0];const label = _ref2[1];{
        const link = make('a', '', label + '（別タブ）');
        link.href = page;
        link.target = '_blank';
        link.rel = 'noopener';
        docs.append(link);
      }}
    const consent = make('label', 'download-consent');
    const check = make('input');
    check.type = 'checkbox';
    check.autocomplete = 'off';
    consent.append(check, document.createTextNode('利用規約に同意し、プライバシーポリシーを確認しました。'));
    actions.before(docs, consent);
    const status = isModal ? liveStatus : make('p', 'download-start-status');
    if (!isModal) {
      status.setAttribute('role', 'status');
      status.setAttribute('aria-atomic', 'true');
      actions.before(status);
    }
    const installGuide = make('section', 'download-install-guide');
    installGuide.hidden = true;
    const installHeading = make('h3', '', '端末にインストールする');
    installHeading.tabIndex = -1;
    const steps = make('ol');
    for (const step of [
    '保存が終わったら、ダウンロード通知か Chrome の「ダウンロード」一覧を開きます。',
    '保存したインストールファイルを開き、Android の確認画面でインストールを選びます。'])
    steps.append(make('li', '', step));
    const installNote = make('p', 'download-help', 'このページから自動でインストールはできません。保存が始まらない場合は、Android の Chrome でこのページを開き直してください。');
    installGuide.append(installHeading, steps, installNote);
    actions.after(installGuide);
    const packages = new Set(['WeatherFlow-Japan-v1.1.1.apk', 'WeatherFlow-Japan-v1.1.0.apk', 'WeatherFlow-Japan-v1.0.9.apk', 'WeatherFlow-Japan-v1.0.7-lightweight-preview.apk', 'WeatherFlow-Japan-v1.0.5-plus-beta.apk', 'WeatherFlow-Japan-v1.0.4-widgets-preview.apk', 'WeatherFlow-Japan-v1.0.3-preview.apk', 'WeatherFlow-Japan-v1.0.2-radar-preview.apk', 'WeatherFlow-Japan-v1.0.1-preview.apk', 'WeatherFlow-Japan-v1.0.0-debug.apk']);
    const link = make('a', 'button primary', '同意してインストールファイルをダウンロード');
    if (packages.has(url)) {
      link.href = new URL(url, document.baseURI).href;
      link.download = url;
    }
    // Use a direct user tap on a native download link, not a synthetic click.
    // Before consent, no actionable download link is in the rendered page.
    check.addEventListener('change', () => {
      if (check.checked && link.hasAttribute('href')) apk.replaceWith(link);else
      {
        link.replaceWith(apk);
        status.textContent = '';
        installGuide.hidden = true;
        if (isModal) heading.textContent = 'Android 版のダウンロード';
      }
    });
    link.addEventListener('click', (event) => {
      if (!check.checked || !packages.has(url)) {
        event.preventDefault();
        return;
      }
      status.textContent = 'インストールファイルの保存をリクエストしました。完了は端末の通知で確認してください。';
      installGuide.hidden = false;
      if (isModal) heading.textContent = 'ダウンロード後のインストール';
      requestAnimationFrame(() => {
        installHeading.focus({ preventScroll: true });
        // The notice is always visible under the consent control even on short screens.
        installGuide.scrollIntoView({ block: 'nearest' });
      });
    });
  }
  function templateFor(id) {var _document$getElementB;
    return (_document$getElementB = document.getElementById(id)) === null || _document$getElementB === void 0 || (_document$getElementB = _document$getElementB.querySelector('[data-download-template]')) === null || _document$getElementB === void 0 || (_document$getElementB = _document$getElementB.content) === null || _document$getElementB === void 0 ? void 0 : _document$getElementB.querySelector('.download-body');
  }
  document.querySelectorAll('a[data-android-download]').forEach((link) => {
    if (modal) link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {var _dialog$querySelector;
      if (event.button !== 0 || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
      const id = link.hash.slice(1);
      const template = templateFor(id);
      if (!template || dialog.open) return;
      event.preventDefault();
      if (!modal) {
        const panel = document.getElementById(id);
        if (!panel.querySelector('.download-body')) {
          const body = template.cloneNode(true);
          configure(body, false);
          panel.append(body);
        }
        panel.scrollIntoView({ block: 'start' });
        return;
      }
      invoker = link;
      liveStatus.textContent = '';
      (_dialog$querySelector = dialog.querySelector('.download-body')) === null || _dialog$querySelector === void 0 || _dialog$querySelector.remove();
      const body = template.cloneNode(true);
      configure(body, true);
      heading.textContent = family === 'android' ? 'Android 版のダウンロード' : 'お使いの端末について';
      dialog.append(body);
      document.documentElement.dataset.repeat = '';
      dialog.showModal();
      close.focus({ preventScroll: true });
    });
  });
})();

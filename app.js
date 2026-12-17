'use strict';
const menu = document.querySelector('#site-menu');
const trigger = menu.querySelector('summary');
menu.addEventListener('click', event => { if (event.target.closest('a')) menu.open = false; });
document.addEventListener('click', event => { if (menu.open && !menu.contains(event.target)) menu.open = false; });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu.open) { menu.open = false; trigger.focus(); } });
const auto = document.querySelector('#auto');
const controls = document.querySelector('#radar-controls');
if (controls) {
const frames = [...controls.querySelectorAll('[data-frame]')];
const labels = ['いま：雨雲は西側','15分後：雨雲は中央付近へ','30分後：雨雲は東側へ'];
const rain = document.querySelector('#rain');
let index = 0;
let timer = null;
function show(i) {
  index = i;
  rain.style.setProperty('--x', (index * 155) + 'px');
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
frames.forEach((button, i) => button.addEventListener('click', () => { stop(); show(i); }));
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
controls.hidden = false;
}

document.querySelectorAll('[data-changelog]').forEach(link => {
  link.addEventListener('click', () => {
    const history = document.getElementById('changelog');
    if (history) history.open = true;
  });
});
if (location.hash === '#changelog') {
  const history = document.getElementById('changelog');
  if (history) history.open = true;
}

// The detection is only a local compatibility hint. This page neither collects
// device identifiers nor replaces the Android installer's security checks.
function osFamily(agent = navigator) {
  const ua = agent.userAgent || '';
  const platform = agent.userAgentData?.platform || agent.platform || '';
  if (/iPad|iPhone|iPod/i.test(ua) ||
      (/Mac/i.test(platform + ua) && agent.maxTouchPoints > 1)) return 'ios';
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
  fetch('app-notices.json', {cache:'no-cache'}).then(res => {
    if (!res.ok) throw new Error('notices unavailable');
    return res.json();
  }).then(data => {
    if (data.schema !== 1 || !Array.isArray(data.notices)) return;
    for (const row of data.notices.slice(0,12)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row?.date) || typeof row.title !== 'string' || typeof row.body !== 'string') continue;
      const item = document.createElement('article');
      const date = document.createElement('time');
      const heading = document.createElement('h3');
      const body = document.createElement('p');
      date.className = 'label';
      date.dateTime = row.date;
      date.textContent = row.date.replaceAll('-','/');
      heading.textContent = row.title;
      body.textContent = row.body;
      item.append(date,heading,body);
      feed.append(item);
    }
  }).catch(() => { noticesLoaded = false; });
}
function loadForecast() {
  if (forecastLoaded) return;
  forecastLoaded = true;
  const script = document.createElement('script');
  script.src = 'weather.js?v=2';
  script.addEventListener('error', () => {
    forecastLoaded = false;
    document.querySelector('#wx-status').textContent = '予報を読み込めませんでした。案内をいったん閉じて開き直してください。';
  });
  document.head.append(script);
}
function openInfo(key) {
  const panel = document.getElementById('info-' + key);
  const target = panel || (key === 'weather' ? document.querySelector('.browser-weather') : null);
  if (!target) return false;
  if (panel) panel.open = true;
  const focus = panel?.querySelector('summary') || target.querySelector('select');
  focus?.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
  return true;
}
function updateInfo(panel) {
  if (!panel.open) return;
  if (panel.id === 'info-weather') loadForecast();
  if (panel.id === 'info-notices') fillNotices(panel);
}
document.querySelectorAll('.info-panel[id]').forEach(panel => panel.addEventListener('toggle', () => updateInfo(panel)));
function openDeepLink() {
  const panel = /^#info-(weather|notices|terms|privacy|licenses)$/.exec(location.hash);
  if (panel) openInfo(panel[1]);
}
window.addEventListener('hashchange', openDeepLink);
openDeepLink();
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-info]');
  if (!link || event.button !== 0 || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
  if (openInfo(link.dataset.info)) event.preventDefault();
});

(() => {
  const panels = [...document.querySelectorAll('.download-panel')];
  if (!panels.length) return;
  const family = osFamily();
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
  const close = make('button', 'button outline', '閉じる');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  if (modal) {
    dialog.className = 'download-dialog';
    dialog.setAttribute('aria-labelledby', heading.id);
    const header = make('div', 'download-dialog-head');
    header.append(heading,close);
    dialog.append(header);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      if (targetAfterClose) {
        openInfo(targetAfterClose);
        targetAfterClose = undefined;
      } else if (invoker?.getClientRects().length) invoker.focus({preventScroll:true});
      else trigger?.focus({preventScroll:true});
    });
  }
  function forecastAction(isModal) {
    const button = make('button','button primary','このページで天気を見る');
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
    const url = apk?.dataset.apk;
    if (!url || body.dataset.ready) return;
    body.dataset.ready = '1';
    const help = body.querySelector('.download-help');
    if (family !== 'android') {
      const status = family === 'ios' ? 'iPad・iPhone は Android アプリの対象外です' :
        family === 'old-android' ? 'この Android のバージョンには対応していません' :
        'この端末は Android アプリに対応していません';
      const note = family === 'old-android' ? 'Android 8.0 以上が必要です。ブラウザー版はインストール不要です。' :
        'Android 用の APK はインストールできません。今日・明日の天気は、このページでそのまま使えます。';
      body.replaceChildren(make('p','device-status',status), make('p','',note),forecastAction(isModal));
      if (family === 'ios') {
        const how = make('details','info-panel');
        how.append(make('summary','','iPad・iPhone のホーム画面に追加する方法'),
          make('p','info-content','Safari でこのサイトを開き、共有メニューから「ホーム画面に追加」を選んでください。これはブラウザー版へのショートカットで、Android アプリやネイティブのウィジェットはインストールされません。'));
        body.append(how);
      }
      return;
    }
    body.prepend(make('p','device-status','Android 端末を確認しました。対応：Android 8.0 以上'));
    if (help) help.textContent = 'APK の保存後は Android の確認画面でインストールします。自動でインストールされません。';
    const actions = apk.parentElement;
    const docs = make('div','download-docs');
    for (const [key,label] of [['terms','利用規約を読む'],['privacy','プライバシーポリシーを読む'],['licenses','著作権・ライセンスを読む']]) {
      const panel = make('details','info-panel');
      panel.append(make('summary','',label));
      const copy = document.getElementById('info-' + key)?.querySelector('.info-content')?.cloneNode(true);
      if (copy) panel.append(copy);
      docs.append(panel);
    }
    const consent = make('label','download-consent');
    const check = make('input');
    check.type = 'checkbox';
    check.autocomplete = 'off';
    consent.append(check,document.createTextNode('利用規約に同意し、プライバシーポリシーを確認しました。'));
    actions.before(docs,consent);
    const feedback = make('p','download-help');
    feedback.setAttribute('role','status');
    actions.after(feedback);
    check.addEventListener('change', () => { apk.disabled = !check.checked; });
    apk.addEventListener('click', () => {
      if (!check.checked || !/^https:\/\/github\.com\/miyazk-dev\/WeatherFlow-Japan-Releases\/releases\/download\/[\w.-]+\/[\w.-]+\.apk$/.test(url)) return;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = url.split('/').at(-1);
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      feedback.textContent = '保存の操作を開始しました。完了したら端末の「ダウンロード」から APK を開いてください。';
    });
  }
  const templates = new Map(panels.map(panel => [panel.id, panel.querySelector('.download-body').cloneNode(true)]));
  for (const panel of panels) configure(panel.querySelector('.download-body'),false);
  document.querySelectorAll('a[data-android-download]').forEach(link => {
    if (modal) link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
      const id = link.hash.slice(1);
      if (!modal) {
        const panel = document.getElementById(id);
        if (panel) panel.open = true;
        return;
      }
      const template = templates.get(id);
      if (!template || dialog.open) return;
      event.preventDefault();
      invoker = link;
      dialog.querySelector('.download-body')?.remove();
      const body = template.cloneNode(true);
      configure(body,true);
      heading.textContent = family === 'android' ? 'Android 版のダウンロード' : 'お使いの端末について';
      dialog.append(body);
      dialog.showModal();
      close.focus();
    });
  });
})();

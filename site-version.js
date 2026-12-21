/* Static-site refresh. Independent of the Android APK update channel. */
(() => {
  const current = Number(document.querySelector('meta[name="wf-site-revision"]')?.content);
  if (!Number.isSafeInteger(current) || current < 1) return;
  const main = document.querySelector('main');
  if (!main) return;
  const notice = document.createElement('aside');
  notice.className = 'wrap wf-site-update'; notice.hidden = true;
  const text = document.createElement('span'); text.setAttribute('role', 'status');
  const action = document.createElement('button'); action.type = 'button'; action.textContent = '最新版を表示';
  notice.append(text, action); main.before(notice);
  let next = null, checking = false, lastCheck = 0;
  const blocked = () => !!document.querySelector('dialog[open], #r-play:checked') ||
    !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
  const refresh = () => {
    if (!next || blocked()) return;
    const url = new URL(location.href);
    if (url.searchParams.get('wf_rev') === String(next.revision)) return;
    url.searchParams.set('wf_rev', String(next.revision));
    location.replace(url.href);
  };
  action.addEventListener('click', refresh);
  const check = async (allowAuto) => {
    if (document.hidden || checking) return;
    if (Date.now() - lastCheck < 12000) {
      if (allowAuto && next?.minimumRevision > current) refresh();
      return;
    }
    checking = true; lastCheck = Date.now();
    try {
      const url = new URL('/WeatherFlow-Japan-Releases/site-version.json', location.origin);
      url.searchParams.set('t', String(Math.floor(Date.now() / 30000)));
      const res = await fetch(url.href, {cache:'no-store', credentials:'same-origin'});
      if (!res.ok) return;
      const n = await res.json();
      if (!Number.isSafeInteger(n.revision) || !Number.isSafeInteger(n.minimumRevision) ||
          n.minimumRevision < 1 || n.minimumRevision > n.revision || n.revision <= current) return;
      next = n;
      if (new URL(location.href).searchParams.get('wf_rev') === String(n.revision)) return;
      text.textContent = n.minimumRevision > current ? 'このページの更新が必要です。' : '新しいページがあります。';
      notice.hidden = false;
      if (allowAuto && n.minimumRevision > current) refresh();
    } catch { /* The page must still work when offline. */ }
    finally { checking = false; }
  };
  check(true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(true); });
  addEventListener('pageshow', e => { if (e.persisted) check(true); });
  setInterval(() => check(false), 300000);
})();

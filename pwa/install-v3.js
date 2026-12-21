/* Native installation when offered; platform instructions never force a particular browser. */
(() => {
  'use strict';
  let offer = null, added = false;
  const modes = ['standalone','minimal-ui','window-controls-overlay','fullscreen']
    .map(mode => matchMedia('(display-mode: '+mode+')'));
  const installed = () => added || navigator.standalone === true || modes.some(mode => mode.matches);
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const initialDevice = apple ? 'apple' : /Android/i.test(ua) ? 'android' : 'desktop';
  const devices = ['apple','android','desktop'];
  const $ = id => document.getElementById(id);
  const render = () => {
    const help = $('app-help'), select = $('install-device');
    if (!help || !select) return;
    help.hidden = installed();
    $('install').hidden = !offer;
    for (const device of devices) $('install-'+device).hidden = device !== select.value;
  };
  addEventListener('beforeinstallprompt', event => {
    if (installed()) return;
    event.preventDefault();
    offer = event;
    render();
  });
  addEventListener('appinstalled', () => {
    added = true;
    offer = null;
    render();
  });
  function start() {
    const help = $('app-help');
    if (!help) return;
    const select = $('install-device'), btn = $('install'), status = $('install-status');
    select.value = initialDevice;
    $('install-platform').hidden = false;
    $('install-copy').hidden = !navigator.clipboard?.writeText;
    const payload = {title:'WeatherFlow Japan',url:new URL('./', location.href).href};
    const canShare = typeof navigator.share === 'function' &&
      (typeof navigator.canShare !== 'function' || navigator.canShare(payload));
    $('install-share').hidden = !canShare;
    render();
    if (new URLSearchParams(location.search).get('install') === '1' || location.hash === '#app-help')
      help.open = true;
    for (const mode of modes) mode.addEventListener?.('change', render);
    select.addEventListener('change', () => { status.textContent = ''; render(); });
    btn.addEventListener('click', async () => {
      const next = offer;
      if (!next || installed()) return;
      btn.disabled = true;
      status.textContent = '';
      try {
        const result = await next.prompt();
        const choice = result?.outcome ? result : await next.userChoice;
        status.textContent = choice?.outcome === 'dismissed'
          ? 'キャンセルしました。もう一度追加する場合は、ブラウザのメニューをご利用ください。'
          : '追加されたか、ホーム画面をご確認ください。';
      } catch {
        status.textContent = '追加画面を開けませんでした。上の端末別の手順をご確認ください。';
      } finally {
        if (offer === next) offer = null;
        btn.disabled = false;
        render();
      }
    });
    $('install-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(payload.url);
        status.textContent = 'Webアプリのリンクをコピーしました。';
      } catch { status.textContent = 'コピーできませんでした。アドレスバーからリンクをコピーしてください。'; }
    });
    $('install-share').addEventListener('click', async () => {
      try { await navigator.share(payload); }
      catch (error) { if (error?.name !== 'AbortError') status.textContent = '共有できませんでした。「リンクをコピー」をお試しください。'; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();

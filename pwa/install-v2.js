/* Show browser-specific instructions even when no native prompt is offered. */
(() => {
  'use strict';
  let offer = null, added = false;
  const modes = ['standalone', 'minimal-ui', 'window-controls-overlay', 'fullscreen']
    .map(mode => matchMedia('(display-mode: '+mode+')'));
  const installed = () => added || navigator.standalone === true || modes.some(mode => mode.matches);
  const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);
  const $ = id => document.getElementById(id);
  function render() {
    const help = $('app-help');
    if (!help) return;
    help.hidden = installed();
    $('install').hidden = !offer;
    $('install-apple').hidden = android || !!offer;
    $('install-android').hidden = apple || !!offer;
    $('install-copy').hidden = !navigator.clipboard?.writeText || !!offer;
    $('install-guide').textContent = offer
      ? 'このページをホーム画面に追加できます。'
      : apple ? 'アプリ内ブラウザで開いている場合は、Safariでこのページを開き直してください。'
      : android ? 'インストールが表示されない場合は、Chromeでこのページを開き直してください。「ショートカットを作成」はブラウザで開く方式です。'
      : 'ブラウザが対応していれば、アドレスバーかメニューからこのサイトをアプリとしてインストールできます。';
  }
  addEventListener('beforeinstallprompt', event => {
    if (installed()) return;
    event.preventDefault();
    offer = event;
    render();
  });
  addEventListener('appinstalled', () => { added = true; offer = null; render(); });
  function start() {
    const help = $('app-help');
    if (!help) return;
    render();
    if (new URLSearchParams(location.search).get('install') === '1' || location.hash === '#app-help')
      help.open = true;
    for (const mode of modes) mode.addEventListener?.('change', render);
    const btn = $('install'), status = $('install-status');
    btn.addEventListener('click', async () => {
      const next = offer;
      if (!next || installed()) return;
      btn.disabled = true;
      status.textContent = '';
      try {
        const result = await next.prompt();
        const choice = result?.outcome ? result : await next.userChoice;
        const declined = choice?.outcome === 'dismissed';
        status.textContent = declined
          ? 'インストールをキャンセルしました。ブラウザのメニューからやり直せます。'
          : 'ブラウザがインストールを処理しています。ホーム画面をご確認ください。';
      } catch {
        status.textContent = 'インストール画面を開けませんでした。ブラウザのメニューをご確認ください。';
      } finally {
        if (offer === next) offer = null;
        btn.disabled = false;
        render();
      }
    });
    $('install-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(new URL('./', location.href).href);
        status.textContent = 'WebアプリのURLをコピーしました。';
      } catch { status.textContent = 'コピーできませんでした。ブラウザの共有メニューをご利用ください。'; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();

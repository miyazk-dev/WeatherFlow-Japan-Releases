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

(() => {
  const triggers = document.querySelectorAll('a[data-android-download]');
  if (!triggers.length) return;
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') {
    triggers.forEach(link => link.addEventListener('click', () => {
      const fallback = document.getElementById(link.hash.slice(1));
      if (fallback) fallback.open = true;
    }));
    return;
  }
  dialog.className = 'download-dialog';
  dialog.setAttribute('aria-labelledby', 'android-dialog-title');
  const header = document.createElement('div');
  header.className = 'download-dialog-head';
  const title = document.createElement('h2');
  title.id = 'android-dialog-title';
  title.textContent = 'Android 版のダウンロード';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '閉じる';
  close.className = 'button outline';
  close.autofocus = true;
  close.addEventListener('click', () => dialog.close());
  header.append(title, close);
  dialog.append(header);
  document.body.append(dialog);
  let invoker;
  dialog.addEventListener('close', () => {
    if (invoker && invoker.getClientRects().length) invoker.focus({preventScroll:true});
    else document.querySelector('#site-menu summary')?.focus({preventScroll:true});
  });
  triggers.forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
      const template = document.getElementById(link.hash.slice(1))?.querySelector('.download-body');
      if (!template || dialog.open) return;
      event.preventDefault();
      invoker = link;
      dialog.querySelector('.download-body')?.remove();
      dialog.append(template.cloneNode(true));
      dialog.showModal();
      close.focus();
    });
  });
})();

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

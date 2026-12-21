(() => {
  'use strict';
  const fields = {
    eyebrow: [document.querySelector('[data-home-info="eyebrow"]'), 35],
    title: [document.querySelector('[data-home-info="title"]'), 60],
    text: [document.querySelector('[data-home-info="text"]'), 160],
    action: [document.querySelector('[data-home-info="action"]'), 28]
  };
  const test = document.querySelector('[data-home-test]');
  if (!test || Object.values(fields).some(([node]) => !node)) return;
  const testLink = test.querySelector('a');
  const testNote = test.querySelector('span');
  if (!testLink || !testNote) return;
  const valid = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  let inFlight = false;
  let last = 0;
  async function refresh() {
    if (inFlight || document.hidden || Date.now() - last < 15_000) return;
    inFlight = true;
    last = Date.now();
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 4500);
    try {
      const response = await fetch('/WeatherFlow-Japan-Releases/home-content.json', {
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal: stop.signal
      });
      if (!response.ok) return;
      const content = await response.json();
      if (content?.schema !== 1 || !content.info || !content.test) return;
      if (!Object.entries(fields).every(([name, [, max]]) => valid(content.info[name], max))) return;
      if (typeof content.test.visible !== 'boolean' ||
          !valid(content.test.label, 45) || !valid(content.test.note, 85)) return;
      for (const [name, [node]] of Object.entries(fields)) node.textContent = content.info[name];
      testLink.textContent = content.test.label;
      testNote.textContent = content.test.note;
      test.hidden = !content.test.visible;
    } catch {
      // The already visible HTML remains usable when offline or if data cannot be read.
    } finally {
      clearTimeout(timer);
      inFlight = false;
    }
  }
  refresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(refresh, 300_000);
})();

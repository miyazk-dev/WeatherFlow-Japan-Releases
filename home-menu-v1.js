(() => {
  const menu = document.getElementById('site-menu');
  const trigger = menu?.querySelector('summary');
  if (!trigger) return;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !menu.open) return;
    const restoreFocus = menu.contains(document.activeElement) || document.activeElement === document.body;
    menu.open = false;
    if (restoreFocus) trigger.focus();
  });
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('click', event => {
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    // Don't hide a clicked link before the browser has followed it.
    const href = link.getAttribute('href');
    setTimeout(() => {
      if (event.defaultPrevented) return;
      menu.open = false;
      if (!href.startsWith('#')) return;
      const target = document.getElementById(link.hash.slice(1));
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({preventScroll:true});
      }
    },0);
  });
})();

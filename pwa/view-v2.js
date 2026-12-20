(() => {
  'use strict';
  const panels=[...document.querySelectorAll('[data-launch-panel]')];
  const tabs=[...document.querySelectorAll('.pwa-atlas-nav a[href^="#"]')];
  const keys=new Set(tabs.map(a=>a.hash.slice(1)));
  function show(){
    const hash=location.hash.slice(1);
    const target=document.getElementById(hash);
    const key=keys.has(hash)?hash:(target?.closest('[data-launch-panel]')?.dataset.launchPanel||'forecast');
    for(const panel of panels)panel.hidden=panel.dataset.launchPanel!==key;
    for(const tab of tabs){
      if(tab.hash==='#'+key)tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    document.querySelector('[data-launch-intro]').hidden=key!=='forecast';
  }
  addEventListener('hashchange',show);
  show();
})();

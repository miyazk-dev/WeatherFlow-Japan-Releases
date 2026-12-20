/* Install affordance only; update checks are shared with other PWA pages. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const modes=['standalone','minimal-ui','window-controls-overlay','fullscreen'].map(m=>matchMedia('(display-mode: '+m+')'));
  let offer, added=false;
  const installed=()=>added||navigator.standalone===true||modes.some(m=>m.matches);
  const apple=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function render(){
    const help=$('app-help');
    if(!help)return;
    help.hidden=installed()||!(offer||apple());
    $('install').hidden=installed()||!offer;
    $('install-guide').textContent=offer?'この天気Webアプリをホーム画面に追加できます。':'Safariの共有メニューで「ホーム画面に追加」を選びます。';
    if(!help.hidden&&location.hash==='#app-help')help.open=true;
  }
  window.addEventListener('beforeinstallprompt',event=>{
    if(installed())return;
    event.preventDefault();offer=event;render();
  });
  window.addEventListener('appinstalled',()=>{added=true;offer=null;render();});
  function start(){
    render();
    window.addEventListener('hashchange',render);
    for(const m of modes)m.addEventListener?.('change',render);
    $('install').addEventListener('click',async()=>{
      const next=offer;if(!next||installed())return;
      $('install').disabled=true;
      try{const choice=await next.prompt();if(!choice?.outcome)await next.userChoice;}
      catch{/* The browser can withdraw an install prompt. */}
      finally{if(offer===next)offer=null;$('install').disabled=false;render();}
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();

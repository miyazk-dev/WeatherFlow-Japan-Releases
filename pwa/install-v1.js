(() => {
  'use strict';

  const $=id=>document.getElementById(id);
  const displayModes=['standalone','minimal-ui','window-controls-overlay','fullscreen']
    .map(mode=>matchMedia('(display-mode: '+mode+')'));
  let promptEvent=null, registration=null, savedInstall=false, activating=false;
  let lastCheck=0, activationTimer, checking=false;
  const standalone=()=>savedInstall||navigator.standalone===true||displayModes.some(query=>query.matches);
  const apple=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const hasUpdate=()=>!!(registration?.waiting&&navigator.serviceWorker?.controller);
  function setStatus(id,text){const el=$(id);if(el)el.textContent=text;}
  function openLinkedHelp(){
    if(location.hash==='#app-help'&&!$('app-help').hidden)$('app-help').open=true;
  }
  function render(){
    const help=$('app-help');
    if(!help)return;
    const canInstall=!standalone()&&!!(promptEvent||apple());
    const canUpdate=hasUpdate()||activating;
    $('pwa-install-controls').hidden=!canInstall;
    $('pwa-update-controls').hidden=!canUpdate;
    $('install').hidden=!canInstall||!promptEvent;
    $('pwa-update-apply').disabled=activating;
    $('install-guide').textContent=promptEvent
      ?'この天気Webアプリをホーム画面に追加できます。'
      :'Safariの共有メニューで「ホーム画面に追加」を選びます。';
    if(!canInstall)setStatus('install-status','');
    if(!canUpdate)setStatus('pwa-update-status','');
    $('pwa-help-label').textContent=canUpdate
      ?'新しい版があります'
      :'ホーム画面に追加';
    const justShown=help.hidden&&(canInstall||canUpdate);
    help.hidden=!canInstall&&!canUpdate;
    if(justShown)openLinkedHelp();
  }
  window.addEventListener('beforeinstallprompt',event=>{
    if(standalone())return;
    event.preventDefault();
    promptEvent=event;
    render();
  });
  window.addEventListener('appinstalled',()=>{
    savedInstall=true;
    promptEvent=null;
    render();
  });
  for(const query of displayModes)query.addEventListener?.('change',render);

  const observed=new WeakSet();
  function watch(worker){
    if(!worker||observed.has(worker))return;
    observed.add(worker);
    worker.addEventListener('statechange',render);
  }
  async function checkInBackground(){
    if(!registration||checking||activating||hasUpdate()||navigator.onLine===false||
      document.visibilityState==='hidden'||Date.now()-lastCheck<30000)return;
    checking=true;
    lastCheck=Date.now();
    try{await registration.update();}catch{/* Keep the current version available. */}
    finally{
      checking=false;
      watch(registration.installing);
      render();
    }
  }
  function apply(){
    const worker=registration?.waiting;
    if(!worker||!hasUpdate()||activating)return;
    if(navigator.onLine===false){
      setStatus('pwa-update-status','通信につないでから、もう一度お試しください。');
      return;
    }
    activating=true;
    render();
    setStatus('pwa-update-status','新しい版へ切り替えています…');
    function failed(){
      activating=false;
      clearTimeout(activationTimer);
      render();
      if(hasUpdate())setStatus('pwa-update-status','切り替えられませんでした。今の版は引き続き使えます。');
    }
    activationTimer=setTimeout(failed,14000);
    try{worker.postMessage({type:'WF_APPLY_UPDATE'});}catch{failed();}
  }
  async function start(){
    render();
    openLinkedHelp();
    window.addEventListener('hashchange',openLinkedHelp);
    $('install').addEventListener('click',async()=>{
      const chosen=promptEvent;
      if(!chosen||standalone())return;
      $('install').disabled=true;
      try{
        const result=await chosen.prompt();
        await (result?.outcome?result:chosen.userChoice);
      }catch{/* A browser may withdraw the prompt after it is issued. */}
      finally{
        if(promptEvent===chosen)promptEvent=null;
        $('install').disabled=false;
        render();
      }
    });
    $('pwa-update-apply').addEventListener('click',apply);
    if(!('serviceWorker' in navigator))return;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(activating){
        clearTimeout(activationTimer);
        location.reload();
      }else render();
    });
    document.addEventListener('visibilitychange',checkInBackground);
    window.addEventListener('pageshow',checkInBackground);
    window.addEventListener('online',()=>{
      lastCheck=0;
      void checkInBackground();
    });
    try{
      const appScope=new URL('./',location.href).href;
      const existing=await navigator.serviceWorker.getRegistration(appScope);
      if(existing?.scope===appScope)registration=existing;
      if(navigator.onLine!==false||!registration){
        try{registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});}
        catch(e){if(!registration)throw e;}
      }
      registration.addEventListener('updatefound',()=>{watch(registration.installing);render();});
      watch(registration.installing);
      render();
      if(registration.active&&!registration.installing)void checkInBackground();
    }catch{/* The forecast still works without a service worker. */}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else void start();
})();

(() => {
  'use strict';

  // Subscribe before the weather module graph loads. A forecast/network failure
  // must not suppress the browser's install control.
  let promptEvent=null, registration=null, updateRequested=false, activating=false, savedInstall=false;
  let activationTimer;
  const $=id=>document.getElementById(id);
  const standalone=()=>savedInstall || matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
  const apple=()=>/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  const showInstall=()=>{
    const button=$('install'), guide=$('install-guide');
    if(!button||!guide)return;
    button.hidden=!promptEvent||standalone();
    if($('pwa-help-label'))$('pwa-help-label').textContent=promptEvent&&!standalone()?'ホーム画面への追加・更新（追加できます）':'ホーム画面への追加・更新';
    if(standalone())guide.textContent='ホーム画面から開いたWebアプリです。APKは不要です。';
    else if(promptEvent)guide.textContent='この天気Webアプリだけをホーム画面に追加できます。';
    else if(apple())guide.textContent='Safariで共有 →「ホーム画面に追加」。この天気Webアプリだけを追加できます。';
    else guide.textContent='Chromeで右上のメニュー →「インストールとショートカットを作成」→「インストール」。メニュー名は端末で異なります。表示されないときは、このままブラウザーで使えます。';
  };

  window.addEventListener('beforeinstallprompt',event=>{
    if(standalone())return;
    event.preventDefault();
    promptEvent=event;
    showInstall();
  });
  window.addEventListener('appinstalled',()=>{
    savedInstall=true;
    promptEvent=null;
    showInstall();
    if($('install-status'))$('install-status').textContent='ホーム画面に追加しました。';
  });

  function updateStatus(text){if($('pwa-update-status'))$('pwa-update-status').textContent=text;}
  function readyState(){
    const ready=$('pwa-update-apply');
    const available=!!registration?.waiting&&!!navigator.serviceWorker.controller;
    if(ready){ready.hidden=!available;ready.disabled=activating;}
    if(available&&!activating)updateStatus('新しい版の準備ができました。切り替えるとこの画面を読み込み直します。');
    return available;
  }
  function trackWorker(worker){
    if(!worker)return;
    const done=()=>{
      if(worker.state==='installed'){
        if(!readyState()&&!navigator.serviceWorker.controller)updateStatus('Webアプリを準備しました。');
      } else if(worker.state==='redundant'&&updateRequested){
        updateStatus('新しい版の準備ができませんでした。今の版は引き続き使えます。');
      }
    };
    worker.addEventListener('statechange',done);
    done();
  }
  async function checkUpdate(){
    const btn=$('pwa-update-check');
    if(navigator.onLine===false){
      updateStatus('オフラインです。通信につないでから更新を確認してください。');
      return;
    }
    if(!registration){
      updateStatus('更新機能を準備できません。通信を確認し、このページを開き直してください。');
      return;
    }
    if(readyState())return;
    if(activating)return;
    btn.disabled=true;updateRequested=true;
    updateStatus('新しい版を確認しています…');
    try{
      await registration.update();
      if(readyState())return;
      if(registration.installing){
        updateStatus('新しい版をダウンロードしています…');
        trackWorker(registration.installing);
      }else if(navigator.serviceWorker.controller)updateStatus('新しい版は見つかりませんでした。');
      else updateStatus('初回の準備に時間がかかっています。少し待ってもう一度確認してください。');
    }catch{
      updateStatus('更新を確認できませんでした。今の版は引き続き使えます。');
    }finally{btn.disabled=activating;}
  }
  function activateUpdate(){
    if(!readyState()||activating)return;
    if(navigator.onLine===false){
      updateStatus('オフラインのため切り替えません。通信につないでからお試しください。');
      return;
    }
    activating=true;
    $('pwa-update-check').disabled=true;
    $('pwa-update-apply').disabled=true;
    updateStatus('新しい版へ切り替えています…');
    activationTimer=setTimeout(()=>{
      activating=false;
      $('pwa-update-check').disabled=false;
      $('pwa-update-apply').disabled=false;
      updateStatus('切り替えを確認できませんでした。今の画面は開いたままです。');
    },14000);
    registration.waiting.postMessage({type:'WF_APPLY_UPDATE'});
  }
  async function start(){
    const openHelp=()=>{if(location.hash==='#app-help'&&$('app-help'))$('app-help').open=true;};
    openHelp();
    window.addEventListener('hashchange',openHelp);
    showInstall();
    $('install').addEventListener('click',async()=>{
      const chosen=promptEvent;
      if(!chosen)return;
      promptEvent=null;
      $('install').hidden=true;
      try{
        const result=await chosen.prompt();
        const choice=result?.outcome?result:await chosen.userChoice;
        if(choice?.outcome==='dismissed')$('install-status').textContent='追加は保留しました。必要なときはブラウザーのメニューから追加できます。';
        else if(!savedInstall)$('install-status').textContent='端末側で追加が完了すると、ホーム画面から開けます。';
      }catch{
        $('install-status').textContent='このブラウザーでは追加画面を開けませんでした。上の手順をお試しください。';
      }
      showInstall();
    });
    $('pwa-update-check').addEventListener('click',checkUpdate);
    $('pwa-update-apply').addEventListener('click',activateUpdate);
    if(!('serviceWorker' in navigator)){
      updateStatus('このブラウザーはWebアプリの更新機能に対応していません。天気はブラウザーで利用できます。');
      return;
    }
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(!activating)return;
      activating=false;
      clearTimeout(activationTimer);
      location.reload();
    });
    try{
      const appScope=new URL('./',location.href).href;
      const existing=await navigator.serviceWorker.getRegistration(appScope);
      if(existing?.scope===appScope)registration=existing;
      if(navigator.onLine!==false||!registration){
        try {registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});}
        catch(e){if(!registration)throw e;}
      }
      registration.addEventListener('updatefound',()=>trackWorker(registration.installing));
      if(!readyState())trackWorker(registration.installing);
      if(!registration.active&&!registration.installing)updateStatus('初回は通信につないでページを開き直してください。');
    }catch{
      updateStatus('Webアプリの準備ができませんでした。通信を確認し、ページを開き直してください。');
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else void start();
})();

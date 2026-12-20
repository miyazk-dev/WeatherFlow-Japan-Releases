/* A shared, confirmation-based update gate. The normal website does not register a service worker. */
(() => {
  'use strict';
  const script=document.currentScript;
  const base=new URL('.',script.src);
  const isApp=script.hasAttribute('data-wf-pwa');
  const current=Number(document.querySelector('meta[name="wf-web-build"]')?.content);
  let reg, dialog, button, status, applying=false, pending, timer;
  let checking=false,lastCheck=0;
  const seen=new WeakSet();
  const scoped=()=>reg?.scope===new URL('pwa/',base).href;
  const waiting=()=>scoped()&&navigator.serviceWorker.controller&&reg.waiting;
  const pause=()=>{checking=false;};
  function gate(task){
    pending=task;
    if(dialog?.open)return;
    if(!dialog){
      const css=document.createElement('style');
      css.textContent=`
        #wf-required-update{box-sizing:border-box;position:fixed;inset:0;margin:auto;z-index:2147483647;
          width:min(27rem,calc(100% - 1.75rem));max-height:calc(100% - 2rem);overflow:auto;
          padding:clamp(.9rem,5vw,1.6rem);border:1px solid #9db5cf;border-radius:1.1rem;
          background:#f8fcff;color:#153653;box-shadow:0 12px 45px #12284455;overflow-wrap:break-word}
        #wf-required-update::backdrop{background:#12253aa8}
        #wf-required-update h2{margin:0 0 .65rem;font-size:clamp(1.3rem,5vw,1.7rem);line-height:1.35;color:#153653}
        #wf-required-update p{margin:.5rem 0;color:#153653;line-height:1.55}
        #wf-required-update button{display:block;width:100%;min-height:44px;margin-top:.9rem;padding:.55rem;
          border:0;border-radius:.65rem;background:#174a7d;color:#fff;font:inherit;font-weight:700;cursor:pointer}
        #wf-required-update button:disabled{opacity:.8;cursor:wait}
        #wf-required-update button:focus-visible{outline:3px solid #935312;outline-offset:3px}
        #wf-required-update [role=status]:empty{display:none}
        html.wf-update-locked{overflow:hidden}`;
      document.head.append(css);
      dialog=document.createElement('dialog');
      dialog.id='wf-required-update'; dialog.setAttribute('aria-labelledby','wf-update-title');
      dialog.setAttribute('aria-describedby','wf-update-description');
      dialog.innerHTML='<h2 id="wf-update-title">更新があります</h2><p id="wf-update-description">続けるには、最新版に切り替えてください。このページを開き直します。</p><button type="button" autofocus>更新する</button><p role="status" aria-live="polite"></p>';
      button=dialog.querySelector('button');
      status=dialog.querySelector('[role=status]');
      dialog.addEventListener('cancel',event=>event.preventDefault());
      dialog.addEventListener('keydown',event=>{
        if(event.key==='Tab'){event.preventDefault();button.focus();}
      });
      button.addEventListener('click',async()=>{
        if(applying)return;
        applying=true;button.disabled=true;
        status.textContent='最新版に切り替えています…';
        clearTimeout(timer);
        timer=setTimeout(fail,12000);
        try{await pending();}catch{fail();}
      });
      document.body.prepend(dialog);
    }
    if(typeof dialog.showModal!=='function')return; // Old browsers keep the site usable.
    dialog.showModal();
    document.documentElement.classList.add('wf-update-locked');
  }
  function fail(){
    clearTimeout(timer);applying=false;button.disabled=false;
    status.textContent='切り替えられませんでした。もう一度「更新する」を押してください。';
    button.focus();
  }
  function showAppUpdate(){
    if(!waiting()||document.hidden)return;
    gate(()=>{
      const next=waiting();
      if(!next){location.reload();return;}
      next.postMessage({type:'WF_APPLY_UPDATE'});
    });
  }
  function watch(worker){
    if(!worker||seen.has(worker))return;
    seen.add(worker);
    worker.addEventListener('statechange',showAppUpdate);
  }
  async function checkApp(){
    showAppUpdate();
    if(!scoped()||waiting()||reg.installing||document.hidden||navigator.onLine===false||
       checking||Date.now()-lastCheck<30000)return;
    checking=true;lastCheck=Date.now();
    try {await reg.update();}
    catch {/* The active version is still usable if preparation fails. */}
    finally {pause();watch(reg.installing);showAppUpdate();}
  }
  async function startApp(){
    if(!('serviceWorker'in navigator))return;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(dialog?.open){
        clearTimeout(timer);
        location.reload();
      }else showAppUpdate();
    });
    const scope=new URL('pwa/',base);
    try{
      const old=await navigator.serviceWorker.getRegistration(scope.href);
      if(old?.scope===scope.href)reg=old;
      if(navigator.onLine!==false||!reg){
        try{reg=await navigator.serviceWorker.register(new URL('sw.js',scope).href,{scope:scope.href,updateViaCache:'none'});}
        catch(e){if(!reg)throw e;}
      }
      if(!scoped())return;
      reg.addEventListener('updatefound',()=>{watch(reg.installing);showAppUpdate();});
      watch(reg.installing);
      showAppUpdate();
      void checkApp();
    }catch {/* Keep the forecast available without service-worker support. */}
  }
  async function get(url,accept404=false){
    const abort=new AbortController();
    const timeout=setTimeout(()=>abort.abort(),6000);
    try {
      const response=await fetch(url,{cache:'no-store',credentials:'same-origin',signal:abort.signal});
      if((!response.ok&&!(accept404&&response.status===404))||new URL(response.url).origin!==base.origin)throw Error('Unavailable');
      return await response.text();
    }finally{clearTimeout(timeout);}
  }
  function destination(build){
    const url=new URL(location.href);
    url.searchParams.set('wf_rev',String(build));
    return url;
  }
  async function webReady(target,build){
    // A stale edge might already have the release manifest but not the page.
    // Open the mandatory prompt only after the target page itself is available.
    const probe=new URL(target);probe.hash='';
    const html=await get(probe,true);
    const n=Number(html.match(/<meta name="wf-web-build" content="(\d+)">/)?.[1]);
    return Number.isSafeInteger(n)&&n>=build;
  }
  async function checkWeb(){
    if(current<1||!Number.isSafeInteger(current)||document.hidden||dialog?.open||
       navigator.onLine===false||checking||Date.now()-lastCheck<30000)return;
    checking=true;lastCheck=Date.now();
    try {
      const url=new URL('wf-web-release.json',base);
      url.searchParams.set('check',String(Math.floor(Date.now()/30000)));
      const build=JSON.parse(await get(url)).build;
      if(!Number.isSafeInteger(build)||build<=current)return;
      const target=destination(build);
      if(await webReady(target,build)&&!document.hidden){
        gate(async()=>{
          if(!await webReady(target,build))throw Error('Unavailable');
          clearTimeout(timer);
          location.replace(target.href);
        });
      }
    }catch {/* No screen lock on offline or incomplete releases. */}
    finally{pause();}
  }
  const check=isApp?checkApp:checkWeb;
  document.addEventListener('visibilitychange',check);
  addEventListener('pageshow',check);
  addEventListener('online',()=>{lastCheck=0;void check();});
  setInterval(check,60000);
  if(isApp)void startApp();
  else void checkWeb();
})();

// Canonical public host: redirect only legacy WeatherFlow Pages browser visits.
(() => {
  if (location.hostname !== 'miyazk-dev.github.io' || !/^\/WeatherFlow-Japan-Releases(?:\/|$)/.test(location.pathname)) return;
  const destination = new URL(location.href);
  destination.protocol = 'https:';
  destination.hostname = 'knotlayer.pages.dev';
  destination.port = '';
  location.replace(destination.href);
})();
(() => {
  'use strict';
  const base='/WeatherFlow-Japan-Releases/', consentKey='wf_pref_consent_v1', seenKey='wf_web_notice_seen_v1';
  const readCookie=name=>{try{return document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';}catch{return '';}};
  // Keep the short /pwa/ route and the original app scope in sync on the official domain.
  const cookiePath=location.hostname==='knotlayer.pages.dev'?'/':base;
  const cookie=(name,value,age)=>{try{
    const suffix='; Max-Age='+age+'; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');
    document.cookie=name+'='+value+'; Path='+cookiePath+suffix;
    // Match any legacy cookie so its more specific path cannot mask the updated choice.
    if(cookiePath!==base)document.cookie=name+'='+value+'; Path='+base+suffix;
    return readCookie(name)===value;
  }catch{return false;}};
  let policyAck='';
  let choice=readCookie(consentKey);
  if (choice!=='yes'&&choice!=='no') choice='';
  let pref=null, currentNotice=null, announced=false;
  function withStore(action,fallback,strict=false){
    if(choice!=='yes'){if(strict)throw Error('Storage not allowed');return fallback;}
    try{return action(window.localStorage);}catch(e){if(strict)throw e;return fallback;}
  }
  window.WFStorage=Object.freeze({
    allowed:()=>choice==='yes',
    getItem:key=>withStore(s=>s.getItem(key),null),
    setItem:(key,value)=>withStore(s=>s.setItem(key,value),null,true),
    removeItem:key=>withStore(s=>s.removeItem(key),null),
    keys:()=>withStore(s=>Object.keys(s),[]),
    settings:()=>openPrefs()
  });
  const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  function button(text,action){const b=el('button',text);b.type='button';b.addEventListener('click',action);return b;}
  function dialog(id,title,body){
    const d=el('dialog');d.className='wf-dlg';d.setAttribute('aria-labelledby',id+'-title');d.setAttribute('aria-describedby',id+'-body');
    const h=el('h2',title);h.id=id+'-title';const p=el('p',body);p.id=id+'-body';d.append(h,p);document.body.append(d);return d;
  }
  function openPrefs(){
    if(!document.body||pref?.open)return;
    if(document.querySelector('dialog[open]'))return;
    const first=!choice;
    pref=dialog('wf-storage','端末に設定を保存しますか？','許可すると、地域のお気に入りや天気メモ、表示設定をこの端末に保存します。許可しなくても天気は使えます。');
    const more=el('p');more.className='wf-dlg-more';
    more.append('選択とお知らせの確認済み状態だけは、再表示を防ぐために記録します。');
    const a=el('a','プライバシー');a.href=base+'privacy/';more.append(' ',a);pref.append(more);
    const row=el('div');row.className='wf-dlg-buttons';
    function decide(next){
      const old=choice;choice=next;const persisted=cookie(consentKey,next,15552000);
      const d=pref;pref=null;d.close();d.remove();
      if(persisted&&old!==next&&(old==='yes'||next==='yes')){location.reload();return;}
      document.dispatchEvent(new Event('wf-preferences-change'));showNotice();
    }
    row.append(button('保存しない',()=>decide('no')),button('保存を許可',()=>decide('yes')));
    if(!first){const same=button('変更せず閉じる',()=>{const d=pref;pref=null;d.close();d.remove();showNotice();});row.append(same);}
    pref.append(row);
    pref.addEventListener('cancel',e=>{e.preventDefault();if(first)decide('no');else{const d=pref;pref=null;d.close();d.remove();showNotice();}});
    pref.showModal();
  }
  function showNotice(){
    if(pref?.open||announced||!currentNotice||document.querySelector('dialog[open]'))return false;
    const n=currentNotice;
    if((!choice&&n.priority!=='first')||readCookie(seenKey)===n.id)return false;
    announced=true;
    const d=dialog('wf-web-notice',n.title,n.body), row=el('div');row.className='wf-dlg-buttons';
    function close(after){
      cookie(seenKey,n.id,Math.max(60,Math.min((n.priority==='first'||n.priority==='policy')?1209600:86400,Math.ceil((Date.parse(n.expires)-Date.now())/1000))));
      d.close();d.remove();if(after)after();if(!choice&&!document.querySelector('dialog[open]'))openPrefs();
    }
    if(n.priority==='first'){
      const more=el('p'), news=el('a','お知らせを読む'), web=el('a','APKなしでWeb版を使う');
      news.href=base+'notices/';web.href=base+'pwa/';
      for(const a of [news,web])a.addEventListener('click',()=>close());
      more.append(news,' ／ ',web);d.append(more);
      row.append(button('読みました',()=>close()));
    }else if(n.priority==='policy')row.append(button('あとで',()=>close()),button('規約を確認する',()=>close(openPolicy)));else row.append(button('確認した',()=>close()),button('規約・ポリシーを見る',()=>close(openPolicy)));
    d.append(row);
    d.addEventListener('cancel',e=>{e.preventDefault();close();});
    d.showModal();return true;
  }

  function openPolicy(){
    if(document.querySelector('dialog[open]'))return;
    const version='20261222-2', key='wf_policy_ack_v1';
    const d=dialog('wf-policy','利用規約・プライバシーポリシー','公式サイトのドメイン変更とお問い合わせ窓口の開設、配信方法に関する内容を更新しました。利用規約とプライバシーポリシーを読み、同意するか選んでください。');
    const links=el('p');
    for(const [path,label] of [['terms/','利用規約を読む'],['privacy/','プライバシーポリシーを読む']]){
      const a=el('a',label);a.href=base+path;a.target='_blank';a.rel='noopener noreferrer';if(links.childNodes.length)links.append(' ／ ');links.append(a);
    }
    d.append(links);
    const acknowledged=()=>policyAck===version||readCookie(key)===version||withStore(s=>s.getItem(key),'')===version;
    const status=el('p',acknowledged()?'この版の利用規約とプライバシーポリシーに同意済みです。':'');status.setAttribute('role','status');d.append(status);
    const row=el('div');row.className='wf-dlg-buttons';
    const agree=button('両方に同意する',()=>{
      policyAck=version;
      const savedCookie=cookie(key,version,15552000);
      // Only fall back to optional device storage when the user has already permitted it.
      const saved=savedCookie||withStore(s=>{s.setItem(key,version);return s.getItem(key)===version;},false);
      d.close();d.remove();
      const feedback=el('p',saved?'利用規約とプライバシーポリシーに同意しました。':'このページでは同意を確認しました。ブラウザーの設定により、次回も確認が表示される場合があります。');
      feedback.className='wf-pref-region';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
      (document.querySelector('footer')||document.body).append(feedback);
      setTimeout(()=>feedback.remove(),8000);
    });
    if(acknowledged())agree.disabled=true;
    row.append(button('閉じる',()=>{d.close();d.remove();}),agree);d.append(row);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
  }
  function initNote(){
    const node=document.querySelector('[data-wf-web-memo]');
    if(!node)return;
    const key='wf-weather-local-memo-v1';
    const area=node.querySelector('textarea'),list=node.querySelector('ul'),status=node.querySelector('[role=status]');
    const search=node.querySelector('[data-memo-search]'),sort=node.querySelector('[data-memo-sort]'),tag=node.querySelector('[data-memo-tag]'); const tags=new Set(['天気','服装','外出']);
    let notes=[];
    try{const parsed=JSON.parse(window.WFStorage.getItem(key));if(Array.isArray(parsed))notes=parsed.filter(x=>x&&typeof x.id==='string'&&typeof x.text==='string'&&typeof x.at==='number').slice(0,30);}catch{}
    function render(){
      list.replaceChildren();
      const term=search.value.trim().toLocaleLowerCase('ja');
      const shown=notes.filter(n=>!term||(n.text+' '+(n.tag||'')).toLocaleLowerCase('ja').includes(term));
      if(sort.value==='old')shown.reverse();
      node.querySelector('[data-memo-count]').textContent=term?shown.length+'件見つかりました':notes.length+'件 / 30件';
      for(const item of shown){
        const li=el('li'),date=el('time',new Date(item.at).toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'})),p=el('p',item.text);
        p.className='wf-memo-body';
        li.append(date);if(tags.has(item.tag)){const badge=el('span',item.tag);badge.className='wf-memo-tag';li.append(badge);}li.append(p,button('このメモを削除',()=>{
          if(!window.confirm('このメモを削除しますか？'))return;
          const next=notes.filter(x=>x.id!==item.id);
          try{window.WFStorage.setItem(key,JSON.stringify(next));notes=next;render();status.textContent='メモを削除しました。';}catch{status.textContent='削除できませんでした。端末への保存設定をご確認ください。';}
        }));
        list.append(li);
      }
    }
    search.addEventListener('input',render);sort.addEventListener('change',render);
    node.querySelector('[data-memo-export]').addEventListener('click',()=>{
      if(!window.WFStorage.allowed()||!notes.length){status.textContent='書き出せる保存済みメモはありません。';return;}
      const data=notes.map(n=>new Date(n.at).toLocaleString('ja-JP')+(tags.has(n.tag)?' ['+n.tag+']':'')+'\n'+n.text).join('\n\n');
      const url=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));const a=el('a');a.href=url;a.download='WeatherFlow-天気メモ.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    node.querySelector('[data-memo-settings]').addEventListener('click',openPrefs);
    node.querySelector('[data-memo-save]').addEventListener('click',()=>{
      const text=area.value.trim().slice(0,240);
      if(!text){status.textContent='メモを入力してください。';area.focus();return;}
      if(!window.WFStorage.allowed()){status.textContent='端末への保存を許可すると、メモを残せます。';return;}
      if(notes.length>=30){status.textContent='30件まで保存できます。不要なメモを削除してから追加してください。';return;}
      const next=[{id:Date.now()+'-'+Math.random().toString(36).slice(2,9),at:Date.now(),text,tag:tags.has(tag.value)?tag.value:''},...notes];
      try{window.WFStorage.setItem(key,JSON.stringify(next));notes=next;area.value='';render();status.textContent='この端末にメモを保存しました。';}catch{status.textContent='この端末に保存できませんでした。';}
    });
    render();
  }
  function init(){
    const wrap=el('div');wrap.className='wf-pref-region';
    const b=button('端末への保存設定',openPrefs);b.className='wf-pref-link';const policies=button('規約・プライバシーの確認',openPolicy);policies.className='wf-pref-link';wrap.append(b,policies);
    (document.querySelector('footer')||document.body).append(wrap);
    initNote();
    function begin(){if(!showNotice()&&!choice)openPrefs();}
    const fallback=setTimeout(begin,1800);
    document.addEventListener('close',()=>setTimeout(begin,0),true);
    fetch(base+'web-notice.json',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():null).then(n=>{
      if(!n||n.active!==true||typeof n.id!=='string'||!/^[a-z0-9_-]{1,80}$/.test(n.id)||typeof n.title!=='string'||n.title.length>80||typeof n.body!=='string'||n.body.length>500||!Number.isFinite(Date.parse(n.expires))||Date.parse(n.expires)<=Date.now())return;
      currentNotice=n;
    }).catch(()=>{}).finally(()=>{clearTimeout(fallback);begin();});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

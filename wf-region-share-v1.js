(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  if (!$('wf-region-share')) return;
  const canonical = 'https://miyazk-dev.github.io/WeatherFlow-Japan-Releases/weather-tools-beta/';
  const pref = $('pref'), office = $('office'), area = $('area');
  const input = $('wf-share-link'), label = $('wf-share-region'), status = $('wf-share-status'), box = $('wf-share-qrbox');
  const selected = () => {
    if (!/^\d{2}$/.test(pref.value) || !/^\d{6}$/.test(office.value) || !/^\d{6}$/.test(area.value) ||
        [pref, office, area].some(el => el.disabled || !el.selectedOptions?.length)) return null;
    const url = new URL(canonical);
    url.search = new URLSearchParams({ pref: pref.value, office: office.value, area: area.value }).toString();
    return { href: url.href, name: [pref, area].map(el => el.selectedOptions[0].textContent).join('・') };
  };
  const report = (s) => { status.textContent = s; };
  function refresh() {
    const region = selected();
    input.value = region?.href || '';
    label.textContent = region ? region.name : '先に予報地域を選択してください。';
    for(const id of ['wf-share-native','wf-share-copy','wf-share-qr']) $(id).disabled = !region;
    box.hidden = true;
    report('');
    return region;
  }
  $('wf-region-share').addEventListener('toggle', () => { if ($('wf-region-share').open) refresh(); });
  for(const el of [pref,office,area]) el.addEventListener('change',refresh);
  $('weather-form').addEventListener('submit',refresh);
  const observer=new MutationObserver(()=>{if($('wf-region-share').open)refresh();});
  observer.observe(area,{childList:true});
  async function copy(region) {
    try {
      if (!navigator.clipboard?.writeText) throw Error('clipboard unavailable');
      await navigator.clipboard.writeText(region.href); report('共有リンクをコピーしました。');
    } catch {
      input.focus();input.select();report('URLを選択しました。端末のコピー操作で保存してください。');
    }
  }
  $('wf-share-copy').addEventListener('click',()=>{const r=refresh();if(r)void copy(r);});
  $('wf-share-native').addEventListener('click',async()=>{
    const r=refresh();if(!r)return;
    if (typeof navigator.share !== 'function') {await copy(r);return;}
    try {await navigator.share({title:'WeatherFlow Japan',text:r.name+'の天気予報',url:r.href});report('共有画面を開きました。');}
    catch(e){if(e?.name!=='AbortError')report('共有できませんでした。リンクをコピーできます。');}
  });
  $('wf-share-qr').addEventListener('click',()=>{
    const r=refresh();if(!r)return;
    try {
      const qr=window.qrcode(0,'M');qr.addData(r.href);qr.make();
      const n=qr.getModuleCount(),size=Math.max(4,Math.floor(288/(n+8))),wh=(n+8)*size;
      const canvas=$('wf-share-canvas');canvas.width=canvas.height=wh;
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,wh,wh);ctx.fillStyle='#111';
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*size,(y+4)*size,size,size);
      box.hidden=false;report('QRコードを端末内で作成しました。');
    } catch {report('QRコードを作成できません。共有リンクをコピーしてください。');}
  });
  const checks=[...$('wf-outing-items').querySelectorAll('input[type=checkbox]')];
  const tally=()=>{$('wf-outing-status').textContent=checks.filter(x=>x.checked).length+' / '+checks.length+' 確認済み';};
  for(const c of checks)c.addEventListener('change',tally);
  $('wf-outing-reset').addEventListener('click',()=>{for(const c of checks)c.checked=false;tally();});
  refresh();
})();

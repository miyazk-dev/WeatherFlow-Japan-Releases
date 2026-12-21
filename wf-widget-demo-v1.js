(()=>{'use strict';const root=document.querySelector('.wf-widget-demo');if(!root)return;
const q=s=>root.querySelector(s),mode=q('[data-ww-mode]'),city=q('[data-ww-city]'),size=q('[data-ww-size]'),theme=q('[data-ww-theme]'),grid=q('.ww-grid');
const data={nagano:['長野','晴れ',7,9,['15時 晴れ 7℃／降水 10%','18時 晴れ 4℃／降水 10%','21時 くもり 2℃／降水 20%']],tokyo:['東京','くもり',12,13,['15時 くもり 12℃／降水 20%','18時 くもり 10℃／降水 30%','21時 雨 8℃／降水 60%']]};
function render(){
 const [n,w,t,hi,hours]=data[city.value]||data.nagano;
 grid.dataset.size=size.value;grid.dataset.theme=theme.value;
 q('[data-ww-now]').textContent=n+' · '+w+' · '+t+'℃';q('[data-ww-tomorrow]').textContent='明日 最高 '+hi+'℃';
 q('[data-ww-locked]').hidden=mode.value==='plus';q('[data-ww-extra]').hidden=mode.value!=='plus';
 q('[data-ww-detail]').textContent=n+' · 3時間ごとの天気';
 q('[data-ww-hours]').replaceChildren(...hours.map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));
}
for(const c of [mode,city,size,theme])c.addEventListener('change',render);
render();
})();

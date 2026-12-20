(() => {
  const menu=document.querySelector('[data-wf-public-header] .wf-public-menu');
  if (!menu) return;
  const summary=menu.querySelector('summary');
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu.open) return;
    const restore=menu.contains(document.activeElement) || document.activeElement===document.body;
    menu.open=false;
    if (restore) summary.focus();
  });
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open=false;
  });
  menu.addEventListener('click',event=>{
    if (event.target.closest('a')) menu.open=false;
  });
})();

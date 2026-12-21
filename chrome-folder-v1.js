(() => {
  'use strict';
  const button = document.getElementById('chrome-folder');
  const status = document.getElementById('chrome-status');
  if (!button || !status || !window.isSecureContext || !crypto.subtle || typeof showDirectoryPicker !== 'function') return;
  const list = [["manifest.json",541,"74b118831aa259c7b530c745718593a31d65756f9b0df383a4d9211133f64b66"],["popup.html",1497,"824719f085a69a6079ca8e4691973a820ba12ad96ede6e7291b6bad665fe3736"],["popup.mjs",3811,"7428596635977540b86b3495353fcd41f58b367be71f35e5b05de298fcf6a18f"],["popup.css",2437,"21500a59b6c7e1bd5fc08928096bacc5b524f3ed08f8cf60cc30e365611c8221"],["forecast.mjs",2101,"eaf99b5249f3a16851ad3a6e23af704607637c41c2bd98ca3bad4be55a4c6060"],["regions.json",7902,"f99b2364742e7445b34cb23e5b7920451bf966068769cc6c17b6770b058306b6"],["icon16.png",500,"9b71f7bf077128fb658f088495bd38099140edc37356c4fb170449333b1a7c36"],["icon32.png",1001,"44ca45d89c4052e713d751c6f07e64270f221a1da638f963fac15805616aeab2"],["icon48.png",1401,"07fbd62a6aa04bcc19e0810508004aef6a20bb1db019edee9b677bb85121ba7c"],["icon128.png",3174,"61e0e60d57f34ffd3a9b7fdb041e930e2dd9253b4c328fd9da08fceb0bfe09e0"]];
  const name = 'WeatherFlow-Chrome-1.0.1';
  const base = new URL('/WeatherFlow-Japan-Releases/chrome/1.0.1/files/', location.origin);
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    let phase = 'pick';
    try {
      const parent = await showDirectoryPicker({ mode: 'readwrite', startIn: 'downloads', id: 'weatherflow-extension' });
      phase = 'read';
      const noOverwrite = async (dir, item) => {
        try { await dir.getFileHandle(item); } catch (err) {
          if (err.name === 'NotFoundError') return;
          throw err;
        }
        throw new Error('exists');
      };
      try {
        await parent.getDirectoryHandle(name);
        status.textContent = '同じ名前のフォルダーがあります。上書きしないので、別の保存先を選んでください。';
        return;
      } catch (err) { if (err.name !== 'NotFoundError') throw err; }
      status.textContent = '公式ファイルを確認しています…';
      const items = await Promise.all(list.map(async ([file, size, sha]) => {
        const r = await fetch(new URL(file, base), {redirect:'error', credentials:'omit', signal:AbortSignal.timeout(12000)});
        if (!r.ok) throw new Error('network');
        const bytes = await r.arrayBuffer();
        if (bytes.byteLength !== size) throw new Error('length');
        const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2,'0')).join('');
        if (actual !== sha) throw new Error('digest');
        return [file, bytes];
      }));
      phase = 'write';
      const dir = await parent.getDirectoryHandle(name, { create: true });
      // Write the manifest last so an incomplete folder is never loadable.
      for (const [file, bytes] of [...items.slice(1),items[0]]) {
        await noOverwrite(dir, file);
        const handle = await dir.getFileHandle(file, { create: true });
        const stream = await handle.createWritable();
        try { await stream.write(bytes); await stream.close(); }
        catch (err) { await stream.abort().catch(() => {}); throw err; }
      }
      status.textContent = '保存しました。Chromeで「' + name + '」を読み込んでください。';
    } catch (err) {
      status.textContent = (phase === 'pick' && err.name === 'AbortError') ? '保存をキャンセルしました。' :
        phase === 'write' ? '保存を完了できませんでした。別の保存先でお試しください。' :
        '保存先の許可や通信を確認して、もう一度お試しください。';
    } finally { button.disabled = false; }
  });
})();

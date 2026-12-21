(() => {
  'use strict';
  // Official 1.2.8 APK, verified against the publicly released file and SHA-256.
  const FILENAME = 'WeatherFlow-Japan-1.2.8.apk';
  const SIZE = 2105670;
  const DIGEST = '054a04c82dfd0059af2b89167b86ea64e05b10c1442ce157290f3ef8243d6910';
  const consent = document.getElementById('apk-acknowledged');
  const check = document.getElementById('apk-check');
  const save = document.getElementById('apk-save');
  const result = document.getElementById('apk-check-status');
  const device = document.getElementById('apk-device');
  if (!consent || !check || !save || !result || !device) return;

  const ua = navigator.userAgent || '';
  const platform = navigator.userAgentData?.platform || '';
  const android = /^android$/i.test(platform) || /\bandroid\b/i.test(ua);
  // Reduced Chromium UA commonly advertises "Android 10; K", not the real OS.
  // Read only coarse platform and a clearly reported legacy Android major.
  const reportedMajor = /\bAndroid\s+(\d{1,2})(?:[.;\s)]|$)/i.exec(ua)?.[1];
  const older = android && reportedMajor !== undefined && Number(reportedMajor) < 8;
  if (older) {
    device.textContent = 'ブラウザー情報ではAndroid 8.0未満です。この端末にはインストールできません。端末の設定でOSを確認してください。';
  } else if (android) {
    device.textContent = 'Android端末として認識しました。ブラウザーでは正確なOSの版を確認できない場合があります。端末の設定でAndroid 8.0以上か確認してください。';
  } else {
    device.textContent = 'このブラウザーではAndroid端末と判定できません。Android端末へ転送するための保存はできます。';
    save.firstChild.textContent = '確認済みファイルを転送用に保存';
  }

  const supported = window.isSecureContext && window.crypto?.subtle &&
    typeof window.fetch === 'function' && typeof window.AbortController === 'function' &&
    typeof URL.createObjectURL === 'function' && 'download' in save;
  const idle = '「端末とファイルを確認する」を押すと、公開ファイルと一致するか確認します。';
  let active = null;
  let objectURL = '';
  let requestNumber = 0;
  result.textContent = older ? 'この端末でのインストールは対象外です。Web版をご利用ください。' :
    supported ? idle : 'このブラウザーではファイルを確認できないため、ダウンロードを開始できません。最新版のブラウザーで公式HTTPSページを開いてください。';

  function clearSave() {
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = '';
    save.removeAttribute('href');
    save.hidden = true;
  }
  function reset() {
    requestNumber++;
    if (active) active.abort();
    active = null;
    clearSave();
    check.textContent = '端末とファイルを確認する';
    check.disabled = !supported || older || !consent.checked;
    if (supported && !older) result.textContent = idle;
  }

  async function readOfficial(signal) {
    const url = new URL('/WeatherFlow-Japan-Releases/' + FILENAME, location.origin);
    const response = await fetch(url, {signal, cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer'});
    if (!response.ok || !response.body || typeof response.body.getReader !== 'function') throw Error('network');
    const data = new Uint8Array(SIZE);
    const reader = response.body.getReader();
    let offset = 0;
    try {
      while (true) {
        let chunk;
        try {chunk = await reader.read();}
        catch (err) {
          if (signal.aborted) throw err;
          // A connection ending before the response body completes can reject
          // before the byte counter reports a short file.
          throw Error('length');
        }
        const {done, value} = chunk;
        if (done) break;
        if (!value || offset + value.byteLength > SIZE) {
          void reader.cancel().catch(() => {});
          throw Error('length');
        }
        data.set(value, offset);
        offset += value.byteLength;
      }
    } finally {reader.releaseLock();}
    if (offset !== SIZE) throw Error('length');
    return data;
  }

  consent.addEventListener('change', reset);
  window.addEventListener('pagehide', reset);
  check.addEventListener('click', async () => {
    if (check.disabled || !consent.checked || !supported || older) return;
    clearSave();
    const attempt = ++requestNumber;
    const controller = new AbortController();
    active = controller;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 60_000);
    check.disabled = true;
    result.textContent = '公式ファイルを取得して、破損していないか確認しています…';
    try {
      let verified = null;
      let retried = false;
      for (let read = 0; read < 2; read++) {
        try {
          const data = await readOfficial(controller.signal);
          const hash = await crypto.subtle.digest('SHA-256', data);
          const text = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
          if (timedOut) throw Error('timeout');
          if (text !== DIGEST) throw Error('digest');
          verified = data;
          break;
        } catch (err) {
          if (attempt !== requestNumber || !consent.checked) return;
          if (read !== 0 || timedOut || (err.message !== 'length' && err.message !== 'digest')) throw err;
          // The failed buffer is discarded. Re-request the same official URL with no-store
          // and independently recheck both byte length and digest.
          retried = true;
          result.textContent = 'ファイルが一致しなかったため、公式ファイルをもう一度取得しています…';
        }
      }
      if (attempt !== requestNumber || !consent.checked || !verified) return;
      objectURL = URL.createObjectURL(new Blob([verified], {type:'application/vnd.android.package-archive'}));
      save.href = objectURL;
      save.hidden = false;
      result.textContent = (retried ? '再取得で復旧しました。' : '') +
        'ファイル容量とSHA-256が公式配布版と一致しました。確認済みの同じファイルを保存できます。';
      check.textContent = 'もう一度確認する';
    } catch (err) {
      if (attempt !== requestNumber) return;
      if (err.message === 'length' || err.message === 'digest') {
        result.textContent = '再取得しても公開ファイルと一致しません。保存を停止しました。配布中の正式版やアプリの更新設定は変更していません。';
      } else {
        result.textContent = (timedOut ? 'ファイルの確認が時間内に終わりませんでした。' : 'ファイルを確認できませんでした。') + 'ネット接続を確認して、もう一度お試しください。';
      }
      check.textContent = '再確認する';
    } finally {
      clearTimeout(timeout);
      if (attempt === requestNumber) {
        active = null;
        check.disabled = !consent.checked;
        if (check.textContent === 'もう一度確認する') save.focus({preventScroll:false});
      }
    }
  });
  check.disabled = !supported || older || !consent.checked;
})();

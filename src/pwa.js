// PWA：註冊 Service Worker、安裝按鈕、離線提示
export function setupPWA(ui) {
  const btn = document.querySelector('#btnInstall');
  let deferred = null;

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const register = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((e) => console.warn('Service Worker 註冊失敗', e));
    // 本函式在資料載入後才呼叫，load 事件可能早已觸發
    if (document.readyState === 'complete') register();
    else addEventListener('load', register, { once: true });
  }

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) document.documentElement.classList.add('standalone');

  // Chrome / Edge / Android：攔截安裝提示，改由按鈕觸發
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      btn.hidden = true;
      if (outcome === 'accepted') ui.toast('已安裝到裝置，可從主畫面開啟');
    } else {
      ui.toast('iPhone／iPad：點 Safari 的「分享」→「加入主畫面」', 5000);
    }
  });
  addEventListener('appinstalled', () => { btn.hidden = true; });

  // iOS Safari 沒有安裝事件：顯示按鈕並提供說明
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !standalone) btn.hidden = false;

  const net = () => document.documentElement.classList.toggle('offline', !navigator.onLine);
  addEventListener('offline', () => { net(); ui.toast('目前離線：3D 場景仍可使用，雲端 PDF 需連線才能閱讀', 4500); });
  addEventListener('online', () => { net(); ui.toast('已恢復連線'); });
  net();
}

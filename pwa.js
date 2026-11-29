// Install-as-app support (Android Chrome / Edge / Samsung Internet). Shows an "Install app" button on the start screen.
(function () {
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  let ev = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
  function button() {
    let b = document.getElementById('btnInstall');
    if (!b) {
      b = document.createElement('button'); b.id = 'btnInstall'; b.textContent = 'Install app';
      b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:60;padding:10px 16px;border-radius:12px;border:3px solid #0b0d10;background:#2f8a4a;color:#fff;font:800 15px Nunito,sans-serif;box-shadow:0 4px 0 #0b0d10';
      b.onclick = async () => { if (!ev) return; ev.prompt(); try { await ev.userChoice; } catch (e) { /* ignore */ } ev = null; b.remove(); };
      document.body.appendChild(b);
    }
    // only on the start screen
    const menu = document.getElementById('menu'); b.style.display = menu && !menu.classList.contains('hidden') ? '' : 'none';
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e; if (!standalone()) { button(); setInterval(() => ev && button(), 1000); } });
  addEventListener('appinstalled', () => { const b = document.getElementById('btnInstall'); if (b) b.remove(); });
})();

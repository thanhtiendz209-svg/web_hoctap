(() => {
  'use strict';

  const button = document.getElementById('install');
  let installRequest;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installRequest = event;
    if (button) button.hidden = false;
  });

  if (button) {
    button.addEventListener('click', async () => {
      const request = installRequest;
      if (!request) return;
      installRequest = undefined;
      button.hidden = true;
      try { await request.prompt(); }
      catch (error) { console.warn('Ink Study could not open the installation prompt.', error); }
    });
  }

  window.addEventListener('appinstalled', () => {
    installRequest = undefined;
    if (button) button.hidden = true;
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(async (reg) => {
        try { await reg.update(); } catch (_) {}
      })
      .catch((error) => console.warn('Ink Study offline setup failed.', error));
  }
})();

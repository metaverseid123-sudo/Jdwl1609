const SPLASH_DURATION_MS = 2000;
const splash = document.getElementById('splashScreen');
const roleScreen = document.getElementById('roleScreen');
const appContent = document.getElementById('appContent');
const installButton = document.getElementById('installBtn');
let deferredInstallPrompt = null;

// Register the PWA worker from the GitHub Pages app scope.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch((error) => console.warn('Service worker gagal didaftarkan:', error));
  });
}

// Show the branded splash for two seconds, then let the user choose a view.
window.setTimeout(() => {
  splash.hidden = true;
  roleScreen.hidden = false;
}, SPLASH_DURATION_MS);

document.querySelectorAll('[data-role-choice]').forEach((button) => {
  button.addEventListener('click', () => {
    const role = button.dataset.roleChoice;
    document.body.dataset.role = role;
    roleScreen.hidden = true;
    appContent.hidden = false;
    window.dispatchEvent(new CustomEvent('app-role-selected', { detail: { role } }));
  });
});

document.getElementById('changeRoleBtn').addEventListener('click', () => {
  appContent.hidden = true;
  roleScreen.hidden = false;
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.classList.add('show');
});
installButton.addEventListener('click', async () => {
  if (!deferredInstallPrompt) {
    alert('Untuk memasang aplikasi di Chrome: buka menu ⋮ lalu pilih “Install app” atau “Tambahkan ke layar utama”.');
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.classList.remove('show');
});
window.addEventListener('appinstalled', () => installButton.classList.remove('show'));

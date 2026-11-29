const SPLASH_DURATION_MS = 2000;
const ADMIN_PIN = '12345';
const splash = document.getElementById('splashScreen');
const roleScreen = document.getElementById('roleScreen');
const appContent = document.getElementById('appContent');
const installButton = document.getElementById('installBtn');
const pinForm = document.getElementById('adminPinForm');
const pinInput = document.getElementById('adminPin');
const pinError = document.getElementById('pinError');
let deferredInstallPrompt = null;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch((error) => console.warn('Service worker gagal didaftarkan:', error));
  });
}

window.setTimeout(() => {
  splash.hidden = true;
  roleScreen.hidden = false;
}, SPLASH_DURATION_MS);

function openDashboard(role) {
  document.body.dataset.role = role;
  roleScreen.hidden = true;
  appContent.hidden = false;
  pinForm.hidden = true;
  pinInput.value = '';
  pinError.hidden = true;
  window.dispatchEvent(new CustomEvent('app-role-selected', { detail: { role } }));
}

document.querySelector('[data-role-choice="admin"]').addEventListener('click', () => {
  pinForm.hidden = false;
  pinError.hidden = true;
  pinInput.focus();
});
document.querySelector('[data-role-choice="user"]').addEventListener('click', () => openDashboard('user'));
pinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (pinInput.value !== ADMIN_PIN) {
    pinError.textContent = 'PIN Admin salah. Periksa kembali lalu coba lagi.';
    pinError.hidden = false;
    pinInput.select();
    return;
  }
  openDashboard('admin');
});
document.getElementById('changeRoleBtn').addEventListener('click', () => {
  appContent.hidden = true;
  document.body.removeAttribute('data-role');
  pinForm.hidden = true;
  pinInput.value = '';
  pinError.hidden = true;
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

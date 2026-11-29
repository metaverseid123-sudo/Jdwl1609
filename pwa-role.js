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

// A User sees only the schedule and its print/filter controls. Admin controls are
// revealed after the PIN check; this is a UI distinction, not server authorization.
const roleStyles = document.createElement('style');
roleStyles.textContent = `
  body[data-role="user"] [data-tab="tambah"],
  body[data-role="user"] [data-tab="personel"],
  body[data-role="user"] #view-tambah,
  body[data-role="user"] #view-personel,
  body[data-role="user"] #importBtn,
  body[data-role="user"] .table-actions,
  body[data-role="user"] .person-editor { display: none !important; }
`;
document.head.append(roleStyles);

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

  // Always start on Jadwal, including when switching from an Admin screen.
  document.querySelector('[data-tab="jadwal"]')?.click();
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

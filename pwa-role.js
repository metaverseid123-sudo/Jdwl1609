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

const roleStyles = document.createElement('style');
roleStyles.textContent = `
  body[data-role="user"] [data-tab="tambah"],
  body[data-role="user"] [data-tab="personel"],
  body[data-role="user"] #view-tambah,
  body[data-role="user"] #view-personel,
  body[data-role="user"] #importBtn,
  body[data-role="user"] #filterTgl,
  body[data-role="user"] #resetFilterBtn,
  body[data-role="user"] .table-actions,
  body[data-role="user"] .person-editor { display: none !important; }
  #userMonthControl { display: none; align-items: center; gap: 8px; }
  #userMonthControl label { margin: 0; white-space: nowrap; }
  #userMonthControl input { width: auto; min-width: 175px; }
  body[data-role="user"] #userMonthControl { display: flex; }
`;
document.head.append(roleStyles);

function currentMonthValue(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function ensureUserMonthPicker() {
  let control = document.getElementById('userMonthControl');
  if (control) return control;
  const toolbar = document.querySelector('#view-jadwal .toolbar .row');
  const dateFilter = document.getElementById('filterTgl');
  if (!toolbar || !dateFilter) return null;
  control = document.createElement('div');
  control.id = 'userMonthControl';
  const label = document.createElement('label');
  label.htmlFor = 'userMonthPicker';
  label.textContent = 'Bulan jadwal';
  const picker = document.createElement('input');
  picker.type = 'month';
  picker.id = 'userMonthPicker';
  picker.value = currentMonthValue();
  picker.setAttribute('aria-label', 'Pilih bulan jadwal');
  picker.addEventListener('change', () => {
    if (/^\d{4}-\d{2}$/.test(picker.value)) {
      window.dispatchEvent(new CustomEvent('user-month-changed', { detail: { month: picker.value } }));
    }
  });
  control.append(label, picker);
  toolbar.insertBefore(control, dateFilter);
  return control;
}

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
  const picker = ensureUserMonthPicker()?.querySelector('#userMonthPicker');
  if (role === 'user' && picker) picker.value = currentMonthValue();
  document.querySelector('[data-tab="jadwal"]')?.click();
  window.dispatchEvent(new CustomEvent('app-role-selected', {
    detail: { role, month: role === 'user' && picker ? picker.value : undefined }
  }));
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

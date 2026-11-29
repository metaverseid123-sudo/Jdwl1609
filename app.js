import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyyQuIGx_TVP3K8fCDlGTvj_pUA_Pw0dtit3nqne-e9rMVqiYkAjuxBrA9LKY08DlIySA/exec';
const $ = (id) => document.getElementById(id);
let currentUser = null;
let isAdmin = false;
let isActive = false;
let personnel = [];
let scheduleRows = [];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
function showMessage(id, text, isError = false) {
  const el = $(id);
  el.textContent = text;
  el.hidden = !text;
  el.classList.toggle('error', isError);
}
function formatDate(value) {
  if (!value) return 'Tanggal tidak tersedia';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}
function api(action, extra = {}) {
  return fetch(WEB_APP_URL, {
    method: 'POST',
    body: JSON.stringify({ action, ...extra }),
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow'
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Apps Script mengembalikan HTTP ${response.status}`);
    return response.json();
  });
}

function setAuthUi() {
  const signedIn = Boolean(currentUser);
  $('authForm').hidden = signedIn;
  $('signedInPanel').hidden = !signedIn;
  $('appContent').hidden = !(signedIn && isActive);
  if (signedIn) {
    $('authStatus').textContent = isActive
      ? `Masuk sebagai ${currentUser.email}${isAdmin ? ' • Admin' : ''}`
      : `Akun ${currentUser.email} menunggu aktivasi admin.`;
  }
  $('importBtn').hidden = !isAdmin;
}
async function loadProfileAndStart(user) {
  currentUser = user;
  isAdmin = false;
  isActive = false;
  if (!user) {
    setAuthUi();
    showMessage('authMessage', '');
    return;
  }
  setAuthUi();
  const { data: profile, error } = await supabase.from('profiles').select('role, active').eq('id', user.id).maybeSingle();
  if (error) {
    showMessage('authMessage', `Gagal membaca profil: ${error.message}`, true);
    return;
  }
  isAdmin = profile?.role === 'admin';
  isActive = Boolean(profile?.active || isAdmin);
  setAuthUi();
  if (!isActive) {
    showMessage('authMessage', 'Akun berhasil masuk, tetapi perlu diaktifkan admin. Hubungi pengelola aplikasi.');
    return;
  }
  showMessage('authMessage', '');
  $('importBtn').hidden = !isAdmin;
  await Promise.all([loadJadwal(), loadPersonel()]);
}

$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  showMessage('authMessage', 'Sedang masuk...');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: $('authEmail').value.trim(), password: $('authPassword').value
  });
  if (error) return showMessage('authMessage', error.message, true);
  await loadProfileAndStart(data.user);
});
$('signupBtn').addEventListener('click', async () => {
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  if (!email || password.length < 6) return showMessage('authMessage', 'Masukkan email dan kata sandi minimal 6 karakter.', true);
  showMessage('authMessage', 'Membuat akun...');
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return showMessage('authMessage', error.message, true);
  if (data.session) await loadProfileAndStart(data.user);
  else showMessage('authMessage', 'Akun dibuat. Periksa email untuk konfirmasi, lalu tunggu aktivasi admin.');
});
$('signoutBtn').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) showMessage('authMessage', error.message, true);
  else { currentUser = null; isAdmin = false; isActive = false; setAuthUi(); }
});
supabase.auth.onAuthStateChange((_event, session) => {
  // Defer Supabase calls outside the auth callback to avoid locking its session mutex.
  setTimeout(() => loadProfileAndStart(session?.user ?? null), 0);
});

function switchTab(name) {
  document.querySelectorAll('.tabs button').forEach((button) => button.classList.toggle('active', button.dataset.tab === name));
  document.querySelectorAll('.view').forEach((view) => { view.hidden = view.id !== `view-${name}`; });
  if (name === 'jadwal') loadJadwal();
  if (name === 'personel') loadPersonel();
}
document.querySelectorAll('.tabs button').forEach((button) => button.addEventListener('click', () => switchTab(button.dataset.tab)));

async function loadPersonel() {
  try {
    const result = await api('getPersonel');
    if (!result.ok) throw new Error(result.error || 'Gagal memuat personel.');
    personnel = result.data || [];
    const select = $('personelJadwal');
    select.innerHTML = personnel.map((person) => {
      const id = String(person.ID ?? '');
      return id ? `<option value="${escapeHtml(id)}">${escapeHtml(person.Nama || 'Tanpa nama')} — ${escapeHtml(person.Koramil || '-')}</option>` : '';
    }).join('');
    renderPersonel();
  } catch (error) {
    showMessage('appMessage', `Data personel gagal dimuat: ${error.message}`, true);
  }
}
function renderPersonel() {
  const container = $('listPersonel');
  if (!personnel.length) {
    container.innerHTML = '<p class="muted">Belum ada personel.</p>';
    return;
  }
  container.innerHTML = personnel.map((person) => `
    <div class="person-row">
      <div><strong>${escapeHtml(person.Nama || '-')}</strong><small>${escapeHtml(person.Pangkat || '-')} · Koramil ${escapeHtml(person.Koramil || '-')} · ${escapeHtml(person.Email || '-')}</small></div>
      ${isAdmin ? `<div class="person-actions"><button type="button" data-edit-person="${escapeHtml(person.ID)}">Edit</button><button type="button" class="danger" data-delete-person="${escapeHtml(person.ID)}">Hapus</button></div>` : ''}
    </div>`).join('');
}
$('listPersonel').addEventListener('click', async (event) => {
  const editId = event.target.dataset.editPerson;
  const deleteId = event.target.dataset.deletePerson;
  if (editId) {
    const person = personnel.find((item) => String(item.ID) === editId);
    if (!person) return;
    $('pEditId').value = person.ID || '';
    $('pNama').value = person.Nama || '';
    $('pPangkat').value = person.Pangkat || '';
    $('pKoramil').value = person.Koramil || 'Buleleng';
    $('pRole').value = person.Role || 'user';
    $('pEmail').value = person.Email || '';
    return;
  }
  if (deleteId && isAdmin && confirm('Hapus personel ini? Jadwal lama yang terkait tetap tersimpan.')) {
    try {
      const result = await api('hapusPersonel', { id: deleteId });
      if (!result.ok) throw new Error(result.error || 'Gagal menghapus personel.');
      await loadPersonel();
      showMessage('appMessage', 'Personel dihapus.');
    } catch (error) { showMessage('appMessage', error.message, true); }
  }
});
$('savePersonelBtn').addEventListener('click', async () => {
  if (!isAdmin) return showMessage('appMessage', 'Hanya admin yang dapat mengubah data personel.', true);
  const data = {
    ID: $('pEditId').value || '', Nama: $('pNama').value.trim(),
    Pangkat: $('pPangkat').value.trim(), Koramil: $('pKoramil').value,
    Role: $('pRole').value, Email: $('pEmail').value.trim()
  };
  if (!data.Nama) return showMessage('appMessage', 'Nama personel wajib diisi.', true);
  try {
    const result = await api('simpanPersonel', { data });
    if (!result.ok) throw new Error(result.error || 'Gagal menyimpan personel.');
    $('pEditId').value = ''; $('pNama').value = ''; $('pPangkat').value = ''; $('pEmail').value = '';
    await loadPersonel();
    showMessage('appMessage', 'Personel tersimpan.');
  } catch (error) { showMessage('appMessage', error.message, true); }
});

function renderJadwal(rows) {
  const container = $('listJadwal');
  const grouped = new Map();
  rows.forEach((row) => {
    const key = String(row.tanggal).slice(0, 10);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  });
  if (!grouped.size) {
    container.innerHTML = '<p class="muted">Belum ada jadwal pada tanggal ini.</p>';
    return;
  }
  container.innerHTML = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, people]) => `
    <section class="date-group">
      <h3>${escapeHtml(formatDate(date))}</h3>
      ${people.map((row) => `
        <div class="person-row">
          <div><strong>${escapeHtml(row.nama || '-')}</strong><small>Koramil ${escapeHtml(row.koramil || '-')} ${row.keterangan ? `· ${escapeHtml(row.keterangan)}` : ''}</small></div>
          ${isAdmin ? `<div class="person-actions"><button type="button" data-edit-schedule="${escapeHtml(row.id)}">Edit</button><button type="button" class="danger" data-delete-schedule="${escapeHtml(row.id)}">Hapus</button></div>` : ''}
        </div>`).join('')}
    </section>`).join('');
}
async function loadJadwal() {
  if (!isActive) return;
  $('listJadwal').innerHTML = '<p class="muted">Memuat jadwal...</p>';
  let query = supabase.from('jadwal_piket').select('*').order('tanggal').order('nama');
  const filter = $('filterTgl').value;
  if (filter) query = query.eq('tanggal', filter);
  const { data, error } = await query;
  if (error) {
    $('listJadwal').innerHTML = `<p class="muted">Jadwal gagal dimuat: ${escapeHtml(error.message)}</p>`;
    return;
  }
  scheduleRows = data || [];
  renderJadwal(scheduleRows);
}
$('filterTgl').addEventListener('change', loadJadwal);
$('resetFilterBtn').addEventListener('click', () => { $('filterTgl').value = ''; loadJadwal(); });
$('printBtn').addEventListener('click', () => {
  if (!scheduleRows.length) return showMessage('appMessage', 'Tidak ada jadwal untuk dicetak.', true);
  $('printDate').textContent = $('filterTgl').value ? formatDate($('filterTgl').value) : 'Semua tanggal';
  window.print();
});

function resetJadwalForm() {
  $('editId').value = ''; $('tgl').value = ''; $('ket').value = '';
  Array.from($('personelJadwal').options).forEach((option) => { option.selected = false; });
  $('jadwalFormTitle').textContent = 'Tambah jadwal';
  $('saveJadwalBtn').textContent = 'Simpan jadwal';
  $('cancelEditBtn').hidden = true;
  $('personelHint').textContent = 'Gunakan Ctrl (Windows) atau ⌘ (Mac) untuk memilih beberapa nama.';
}
$('cancelEditBtn').addEventListener('click', resetJadwalForm);
$('saveJadwalBtn').addEventListener('click', async () => {
  if (!isAdmin) return showMessage('appMessage', 'Hanya admin yang dapat menambah atau mengubah jadwal.', true);
  const tanggal = $('tgl').value;
  const ids = Array.from($('personelJadwal').selectedOptions).map((option) => option.value);
  if (!tanggal || !ids.length) return showMessage('appMessage', 'Isi tanggal dan pilih minimal satu personel.', true);
  const editId = $('editId').value;
  if (editId && ids.length !== 1) return showMessage('appMessage', 'Saat mengedit satu baris, pilih tepat satu personel.', true);
  const records = ids.map((id) => {
    const person = personnel.find((item) => String(item.ID) === id);
    return {
      tanggal,
      id_personel: id,
      nama: person?.Nama || 'Tanpa nama',
      koramil: person?.Koramil || '',
      keterangan: $('ket').value.trim(),
      created_by: currentUser.id
    };
  });
  try {
    if (editId) {
      const { error } = await supabase.from('jadwal_piket').update(records[0]).eq('id', editId);
      if (error) throw error;
    } else {
      const { data: existing, error: existingError } = await supabase.from('jadwal_piket').select('id_personel').eq('tanggal', tanggal).in('id_personel', ids);
      if (existingError) throw existingError;
      const existingIds = new Set((existing || []).map((row) => String(row.id_personel)));
      const newRecords = records.filter((row) => !existingIds.has(row.id_personel));
      if (!newRecords.length) return showMessage('appMessage', 'Semua personel yang dipilih sudah terjadwal pada tanggal tersebut.', true);
      const { error } = await supabase.from('jadwal_piket').insert(newRecords);
      if (error) throw error;
      if (newRecords.length !== records.length) showMessage('appMessage', 'Jadwal baru tersimpan; personel yang sudah terdaftar pada tanggal itu dilewati.');
    }
    resetJadwalForm();
    await loadJadwal();
    if (!$('appMessage').textContent) showMessage('appMessage', 'Jadwal tersimpan.');
    switchTab('jadwal');
  } catch (error) {
    showMessage('appMessage', `Gagal menyimpan jadwal: ${error.message}`, true);
  }
});
$('listJadwal').addEventListener('click', async (event) => {
  const editId = event.target.dataset.editSchedule;
  const deleteId = event.target.dataset.deleteSchedule;
  if (editId) {
    const row = scheduleRows.find((item) => String(item.id) === editId);
    if (!row) return;
    $('editId').value = row.id;
    $('tgl').value = String(row.tanggal).slice(0, 10);
    $('ket').value = row.keterangan || '';
    Array.from($('personelJadwal').options).forEach((option) => { option.selected = option.value === String(row.id_personel); });
    $('jadwalFormTitle').textContent = 'Ubah jadwal personel';
    $('saveJadwalBtn').textContent = 'Simpan perubahan';
    $('cancelEditBtn').hidden = false;
    $('personelHint').textContent = 'Edit satu baris jadwal pada satu waktu.';
    switchTab('tambah');
  }
  if (deleteId && isAdmin && confirm('Hapus jadwal personel ini?')) {
    const { error } = await supabase.from('jadwal_piket').delete().eq('id', deleteId);
    if (error) showMessage('appMessage', `Gagal menghapus jadwal: ${error.message}`, true);
    else { showMessage('appMessage', 'Jadwal dihapus.'); await loadJadwal(); }
  }
});

$('importBtn').addEventListener('click', async () => {
  if (!isAdmin || !confirm('Impor jadwal lama dari Apps Script ke Supabase? Data yang sudah ada tidak akan ditimpa.')) return;
  showMessage('appMessage', 'Mengambil jadwal lama...');
  try {
    const result = await api('getJadwal');
    if (!result.ok) throw new Error(result.error || 'Gagal membaca jadwal lama.');
    const records = (result.data || []).map((row) => ({
      tanggal: String(row.Tanggal || '').slice(0, 10),
      id_personel: String(row.ID_Personel || ''),
      nama: String(row.Nama || ''),
      koramil: String(row.Koramil || ''),
      keterangan: String(row.Keterangan || ''),
      created_by: currentUser.id
    })).filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.tanggal) && row.id_personel);
    if (!records.length) throw new Error('Tidak ada baris lama yang valid untuk diimpor.');
    const { error } = await supabase.from('jadwal_piket').upsert(records, { onConflict: 'tanggal,id_personel', ignoreDuplicates: true });
    if (error) throw error;
    showMessage('appMessage', `${records.length} baris diproses. Jadwal yang sudah ada dilewati.`);
    await loadJadwal();
  } catch (error) { showMessage('appMessage', `Impor gagal: ${error.message}`, true); }
});

$('savePersonelBtn').hidden = !isAdmin;
$('pNama').disabled = !isAdmin;
$('pPangkat').disabled = !isAdmin;
$('pKoramil').disabled = !isAdmin;
$('pRole').disabled = !isAdmin;
$('pEmail').disabled = !isAdmin;
$('saveJadwalBtn').disabled = !isAdmin;
$('personelJadwal').disabled = !isAdmin;
$('tgl').disabled = !isAdmin;
$('ket').disabled = !isAdmin;

const { data: sessionData } = await supabase.auth.getSession();
await loadProfileAndStart(sessionData.session?.user ?? null);

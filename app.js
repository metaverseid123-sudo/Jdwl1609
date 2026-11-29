import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyyQuIGx_TVP3K8fCDlGTvj_pUA_Pw0dtit3nqne-e9rMVqiYkAjuxBrA9LKY08DlIySA/exec';
const $ = (id) => document.getElementById(id);
let personnel = [];
let scheduleRows = [];
let currentRole = null;
let selectedUserMonth = currentMonthValue();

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
function currentMonthValue(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function dateParts(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return { iso: `${year}-${month}-${day}` };
}
function formatDate(value) {
  if (!value) return '-';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('id-ID', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });
}
function monthRange(monthValue = selectedUserMonth) {
  const [year, month] = monthValue.split('-').map(Number);
  const first = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);
  return {
    start: dateParts(first).iso,
    endExclusive: dateParts(next).iso,
    label: first.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  };
}
function api(action, extra = {}) {
  return fetch(WEB_APP_URL, {
    method: 'POST', body: JSON.stringify({ action, ...extra }),
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow'
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Apps Script mengembalikan HTTP ${response.status}`);
    return response.json();
  });
}
function isAdmin() { return currentRole === 'admin'; }
function switchTab(name) {
  if (!isAdmin() && name !== 'jadwal') name = 'jadwal';
  document.querySelectorAll('.tabs button').forEach((button) => button.classList.toggle('active', button.dataset.tab === name));
  document.querySelectorAll('.view').forEach((view) => { view.hidden = view.id !== `view-${name}`; });
  if (name === 'jadwal') loadJadwal();
  if (name === 'personel' && isAdmin()) loadPersonel();
}
document.querySelectorAll('.tabs button').forEach((button) => button.addEventListener('click', () => switchTab(button.dataset.tab)));
window.addEventListener('app-role-selected', async (event) => {
  currentRole = event.detail.role;
  if (event.detail.month) selectedUserMonth = event.detail.month;
  $('filterTgl').value = '';
  switchTab('jadwal');
  if (isAdmin()) await loadPersonel();
});
window.addEventListener('user-month-changed', (event) => {
  if (!isAdmin() && /^\d{4}-\d{2}$/.test(event.detail.month || '')) {
    selectedUserMonth = event.detail.month;
    loadJadwal();
  }
});

async function loadPersonel() {
  if (!isAdmin()) return;
  try {
    const result = await api('getPersonel');
    if (!result.ok) throw new Error(result.error || 'Gagal memuat personel.');
    personnel = result.data || [];
    $('personelJadwal').innerHTML = personnel.map((person) => {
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
  container.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Nama</th><th>Pangkat</th><th>Koramil</th><th>Email</th><th>Aksi</th></tr></thead><tbody>${personnel.map((person) => `
    <tr><td>${escapeHtml(person.Nama || '-')}</td><td>${escapeHtml(person.Pangkat || '-')}</td><td>${escapeHtml(person.Koramil || '-')}</td><td>${escapeHtml(person.Email || '-')}</td>
    <td><div class="table-actions"><button type="button" data-edit-person="${escapeHtml(person.ID)}">Edit</button><button type="button" class="danger" data-delete-person="${escapeHtml(person.ID)}">Hapus</button></div></td></tr>`).join('')}</tbody></table></div>`;
}
$('listPersonel').addEventListener('click', async (event) => {
  if (!isAdmin()) return;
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
  if (deleteId && confirm('Hapus personel ini? Jadwal lama yang terkait tetap tersimpan.')) {
    try {
      const result = await api('hapusPersonel', { id: deleteId });
      if (!result.ok) throw new Error(result.error || 'Gagal menghapus personel.');
      await loadPersonel();
      showMessage('appMessage', 'Personel dihapus.');
    } catch (error) { showMessage('appMessage', error.message, true); }
  }
});
$('savePersonelBtn').addEventListener('click', async () => {
  if (!isAdmin()) return;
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
  if (!rows.length) {
    container.innerHTML = '<p class="muted">Tidak ada jadwal untuk bulan/periode ini.</p>';
    return;
  }
  container.innerHTML = `<div class="table-wrap"><table><thead><tr><th>No.</th><th>Tanggal</th><th>Nama Personel</th><th>Koramil</th><th>Keterangan</th>${isAdmin() ? '<th>Aksi</th>' : ''}</tr></thead><tbody>${rows.map((row, index) => `
    <tr><td>${index + 1}</td><td>${escapeHtml(formatDate(row.tanggal))}</td><td>${escapeHtml(row.nama || '-')}</td><td>${escapeHtml(row.koramil || '-')}</td><td>${escapeHtml(row.keterangan || '-')}</td>
    ${isAdmin() ? `<td><div class="table-actions"><button type="button" data-edit-schedule="${escapeHtml(row.id)}">Edit</button><button type="button" class="danger" data-delete-schedule="${escapeHtml(row.id)}">Hapus</button></div></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
async function loadJadwal() {
  if (!currentRole) return;
  $('listJadwal').innerHTML = '<p class="muted">Memuat jadwal...</p>';
  let query = supabase.from('jadwal_piket').select('*').order('tanggal').order('nama');
  if (isAdmin()) {
    const filter = $('filterTgl').value;
    if (filter) query = query.eq('tanggal', filter);
  } else {
    const range = monthRange(selectedUserMonth);
    query = query.gte('tanggal', range.start).lt('tanggal', range.endExclusive);
  }
  const { data, error } = await query;
  if (error) {
    $('listJadwal').innerHTML = `<p class="muted">Jadwal gagal dimuat: ${escapeHtml(error.message)}</p>`;
    return;
  }
  scheduleRows = data || [];
  renderJadwal(scheduleRows);
  if (!isAdmin()) $('printDate').textContent = `Jadwal bulan ${monthRange(selectedUserMonth).label}`;
}
$('filterTgl').addEventListener('change', () => { if (isAdmin()) loadJadwal(); });
$('resetFilterBtn').addEventListener('click', () => { $('filterTgl').value = ''; loadJadwal(); });
$('printBtn').addEventListener('click', () => {
  if (!scheduleRows.length) return showMessage('appMessage', 'Tidak ada jadwal untuk dicetak.', true);
  $('printDate').textContent = isAdmin()
    ? ($('filterTgl').value ? `Tanggal ${formatDate($('filterTgl').value)}` : 'Seluruh jadwal')
    : `Jadwal bulan ${monthRange(selectedUserMonth).label}`;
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
  if (!isAdmin()) return showMessage('appMessage', 'Fitur ini khusus Admin.', true);
  const tanggal = $('tgl').value;
  const ids = Array.from($('personelJadwal').selectedOptions).map((option) => option.value);
  if (!tanggal || !ids.length) return showMessage('appMessage', 'Isi tanggal dan pilih minimal satu personel.', true);
  const editId = $('editId').value;
  if (editId && ids.length !== 1) return showMessage('appMessage', 'Saat mengedit satu baris, pilih tepat satu personel.', true);
  const records = ids.map((id) => {
    const person = personnel.find((item) => String(item.ID) === id);
    return { tanggal, id_personel: id, nama: person?.Nama || 'Tanpa nama', koramil: person?.Koramil || '', keterangan: $('ket').value.trim() };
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
      if (newRecords.length !== records.length) showMessage('appMessage', 'Personel yang sudah tercatat pada tanggal tersebut dilewati.');
    }
    resetJadwalForm();
    await loadJadwal();
    if (!$('appMessage').textContent) showMessage('appMessage', 'Jadwal tersimpan.');
    switchTab('jadwal');
  } catch (error) { showMessage('appMessage', `Gagal menyimpan jadwal: ${error.message}`, true); }
});
$('listJadwal').addEventListener('click', async (event) => {
  if (!isAdmin()) return;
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
  if (deleteId && confirm('Hapus jadwal personel ini?')) {
    const { error } = await supabase.from('jadwal_piket').delete().eq('id', deleteId);
    if (error) showMessage('appMessage', `Gagal menghapus jadwal: ${error.message}`, true);
    else { showMessage('appMessage', 'Jadwal dihapus.'); await loadJadwal(); }
  }
});
$('importBtn').addEventListener('click', async () => {
  if (!isAdmin() || !confirm('Impor jadwal lama dari Apps Script ke Supabase? Jadwal yang sudah ada tidak ditimpa.')) return;
  showMessage('appMessage', 'Mengambil jadwal lama...');
  try {
    const result = await api('getJadwal');
    if (!result.ok) throw new Error(result.error || 'Gagal membaca jadwal lama.');
    const records = (result.data || []).map((row) => ({
      tanggal: String(row.Tanggal || '').slice(0, 10), id_personel: String(row.ID_Personel || ''),
      nama: String(row.Nama || ''), koramil: String(row.Koramil || ''), keterangan: String(row.Keterangan || '')
    })).filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.tanggal) && row.id_personel);
    if (!records.length) throw new Error('Tidak ada baris lama yang valid untuk diimpor.');
    const { error } = await supabase.from('jadwal_piket').upsert(records, { onConflict: 'tanggal,id_personel', ignoreDuplicates: true });
    if (error) throw error;
    showMessage('appMessage', `${records.length} jadwal diproses. Baris yang sudah ada dilewati.`);
    await loadJadwal();
  } catch (error) { showMessage('appMessage', `Impor gagal: ${error.message}`, true); }
});

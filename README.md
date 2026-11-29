# Jadwal Piket Kodim 1609/Buleleng

Aplikasi statis HTML untuk GitHub Pages dengan pilihan tampilan Admin/User, splash screen 2 detik, dan dukungan PWA untuk Chrome.

## PWA / instalasi Chrome

Aplikasi memakai `manifest.json` dan `sw.js`. Buka situs melalui HTTPS, misalnya `https://metaverseid123-sudo.github.io/Jdwl1609/`. Chrome akan menampilkan tombol **Install** bila aplikasi memenuhi syarat install; bila tombol tidak tersedia, pilih menu Chrome **⋮ → Install app** atau **Tambahkan ke layar utama**. Service worker menyimpan shell aplikasi untuk membantu pembukaan offline; data Supabase/Apps Script memerlukan koneksi internet.

## Peran Admin dan User

Saat halaman dibuka, splash tampil selama 2 detik, lalu muncul pilihan Admin/User. User hanya melihat jadwal dan daftar personel; Admin melihat fungsi edit. Tanpa login, pilihan ini hanya mengatur tampilan dan bukan pengamanan: siapa pun bisa memilih Admin. Supabase saat ini juga memberi akses anonim untuk operasi jadwal sesuai `supabase-schema.sql`; jangan simpan data sensitif dengan konfigurasi tersebut.

# Gemilang Printing Cloud — Starter v0.2

Ini adalah starter aplikasi web responsif untuk HP dan komputer. Backend menggunakan Supabase (Postgres + Auth). Aplikasi belum terhubung ke akun cloud sampai pemilik membuat proyek Supabase dan mengisi kunci publik proyek.

## Fitur starter
- Login email/password melalui Supabase Auth.
- Profil dan role: owner, admin, employee.
- Input produksi Outdoor / Indoor / DTF.
- Luas m² dihitung oleh database.
- Nomor laporan + tanggal unik.
- Dashboard ringkasan dan arsip laporan.
- Row Level Security (RLS) sebagai pembatas akses database.

## Cara memasang
1. Buat proyek di https://supabase.com/ dan simpan Project URL serta anon/public key.
2. Di Supabase > SQL Editor, jalankan seluruh isi `supabase/schema.sql`.
3. Di Supabase > Authentication > Users, buat akun pertama untuk pemilik.
4. Salin UUID akun tersebut, lalu jalankan SQL promosi owner yang ada di bagian akhir `schema.sql` dengan UUID tadi.
5. Salin `.env.example` menjadi `.env`, lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
6. Pasang Node.js, lalu dari folder proyek jalankan:
   - `npm install`
   - `npm run dev` untuk uji lokal
   - `npm run build` untuk membuat hasil produksi di folder `dist`
7. Deploy folder `dist` ke layanan hosting web HTTPS seperti Vercel atau Netlify.

## Membuat akun karyawan
Untuk tahap awal, pemilik/admin dapat membuat akun melalui Supabase Dashboard > Authentication > Users. Profil baru otomatis mendapat role `employee`. Ubah role dari tabel `profiles` sesuai kebutuhan. Jangan pernah menaruh `service_role` key di aplikasi browser.

## Backup otomatis — penting
Pilihan cloud dan backup otomatis sudah ditetapkan, tetapi backup harian belum aktif hanya dengan starter ini. Aktifkan backup terjadwal/database backup pada proyek Supabase sesuai paket yang dipilih, dan uji prosedur restore. Ketersediaan retensi dan frekuensi backup bergantung pada paket Supabase. Jangan menganggap sinkronisasi cloud sebagai backup.

## Catatan sebelum operasional
- Ini fondasi versi awal, belum mencakup PDF A4, rekap bahan lengkap, DTF roll length 60 cm, pengelolaan user dari aplikasi, audit log, dan pemulihan backup otomatis.
- Sebelum dipakai produksi, perlu pengujian RLS, prosedur backup/restore, serta migrasi dan verifikasi data dari file Excel lama.

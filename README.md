# VOLT. — Elektronik, lebih dekat.

Aplikasi IMK berbasis React, Vite, Tailwind dan Supabase. Pembayaran serta pengiriman hanya simulasi. Gunakan alamat dan nomor telepon contoh.

## Menjalankan
Gunakan Node 22.12+ dan npm. Di PowerShell, jalankan `npm.cmd ci` untuk instalasi baru, lalu `npm.cmd run dev`. Buka http://localhost:3000. Gunakan port tersebut untuk tautan verifikasi Supabase. Untuk build, jalankan `npm.cmd run build`.

Project Supabase VOLT sudah dikonfigurasi di .env.local. File ini diabaikan Git. Di komputer lain, salin .env.example menjadi .env.local dan isi URL project serta publishable key dari Supabase. Jangan memasukkan secret key atau service_role. Bila dihosting, tambahkan domain ke Auth URL Configuration dan set kedua variabel sebelum build.

## Demo
1. Buka /#/daftar dan daftar dengan email admin yang disepakati. Verifikasi email, masuk, lalu buka Akun → Dashboard admin. Jika browser verifikasi berbeda, kembali ke aplikasi dan masuk manual.
2. Tambah atau edit produk. Foto dapat berupa URL HTTPS atau nama file yang diletakkan di public seperti /StudioHeadphones.png. Satu produk berbagi stok antarvarian. Arsipkan untuk menghapus dari etalase dan Pulihkan untuk menampilkannya kembali.
3. Buat lelang satu menit. Satu unit langsung dicadangkan. Gunakan dua akun pembeli terverifikasi di profil browser berbeda. Buka lot yang sama, ajukan bid bergantian. Harga dan pemenang ditentukan database. Jika tak ada bid saat berakhir, admin bisa mengembalikan stok.
4. Pemenang membuka Akun → Lelang saya → lot → Checkout. Untuk pembelian biasa pilih varian dan tambah ke keranjang. Beli sekarang menyertakan seluruh keranjang.
5. Isi alamat contoh, buat pesanan dan pilih simulasi bayar. Jika keluar sebelum bayar, lanjutkan dari Akun. Admin bisa mengubah status dari Dibayar hingga Selesai. Belum ada pembatalan otomatis pesanan tertunda.
6. Empat produk awal mengikuti Figma. Kategori Smartphone dan Aksesori dapat diisi admin. Halaman bantuan dan informasi menggunakan contoh konten. Buletin hanya menyimpan pendaftaran.

## Database dan pengujian
Jangan jalankan migrasi ulang di VOLT. Untuk project Supabase **kosong** lain, jalankan supabase/volt.sql lalu supabase/release.sql sekali. Sebelum mendaftarkan admin, jalankan di SQL Editor dengan alamat sendiri

```sql
insert into volt_private.admins(email) values (lower('admin@example.com')) on conflict do nothing;
```

Aktifkan konfirmasi email. Hanya trigger akun terverifikasi yang memberi hak admin. Keranjang dan pesanan dilindungi RLS. Total dan stok dihitung di database. Tabel bid dan lelang dapat dibaca publik termasuk UUID peserta, sehingga gunakan akun demo. Jangan gunakan aplikasi ini untuk transaksi sungguhan.

- `npm.cmd test` menguji fungsi dan kebijakan di PostgreSQL lokal PGlite, tanpa mengubah project online.
- `node tests/ui.mjs` saat dev server berjalan memeriksa Chrome desktop dan mobile.
- `node --env-file=.env.local tests/live.mjs` membuka dua koneksi selama maksimal 90 detik. Saat keduanya SUBSCRIBED, buat lelang atau ajukan bid dari aplikasi.

### Tes lelang dua browser
Jalankan `node tests/auction.mjs` dengan server lokal aktif dan Chrome terpasang. Tes ini menulis bid dan pesanan simulasi ke database. Gunakan hanya lot uji baru yang berlabel varian persis `VOLT QA 2 akun · unit simulasi`, harga awal Rp500.000, kenaikan Rp50.000, sisa waktu 60–150 detik. Sediakan VOLT_LOT berisi ID lot dan VOLT_TEST berupa array JSON dua akun pembeli uji dengan field email dan pw lewat environment proses. Jangan simpan kredensial dalam kode. Hasil tangkapan layar ada di .local/auction-ID. Skrip tidak menghapus data otomatis.

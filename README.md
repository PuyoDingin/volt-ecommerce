# VOLT.

VOLT adalah toko elektronik yang kami buat untuk tugas mata kuliah Interaksi Manusia dan Komputer (IMK). Desain awalnya kami susun di Figma, lalu kami buat versi webnya dengan React, Vite, Tailwind CSS, dan Supabase.

Ada dua cara belanja di VOLT. Kalau mau langsung beli, pilih varian produk lalu masukkan ke keranjang. Kalau ikut lelang, kamu bisa lihat tawaran peserta lain tanpa perlu refresh halaman. Setelah waktu habis, hanya penawar tertinggi yang bisa checkout.

Pembayaran dan pengiriman masih simulasi. Pakai data contoh saat mencoba checkout.

## Menjalankan VOLT di laptop

Siapkan Node.js 22.12 atau lebih baru dan npm.

```sh
git clone https://github.com/PuyoDingin/volt-ecommerce.git
cd volt-ecommerce
npm ci
```

Salin `.env.example` menjadi `.env.local`, lalu isi kedua variabel ini dari project Supabase kamu.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_KEY=
```

Gunakan **publishable key** untuk `VITE_SUPABASE_KEY`. Jangan pakai `service_role` atau secret key karena nilai variabel `VITE_` bisa dilihat di browser.

Kalau mulai dari database kosong, jalankan [volt.sql](supabase/volt.sql) lalu [release.sql](supabase/release.sql) di SQL Editor Supabase. Cukup sekali. Kalau database sudah disiapkan teman satu kelompok, langsung jalankan aplikasi.

```sh
npm run dev
```

Buka [localhost:3000](http://localhost:3000), daftar, lalu cek email untuk verifikasi.

## Mencoba lelang

Cara paling gampang buat lihat perubahan harga secara langsung adalah buka VOLT di dua jendela browser, satu biasa dan satu incognito. Masuk dengan akun berbeda, buka lelang yang sama, lalu pasang tawaran bergantian.

Kalau semua lelang contoh sudah berakhir, admin bisa buka lelang baru dengan durasi satu menit. Pemenangnya bisa lanjut ke **Akun → Lelang saya → Checkout**.

<details>
<summary>Menyiapkan akun admin di project Supabase sendiri</summary>

Aktifkan konfirmasi email di Supabase Auth. Sebelum mendaftar di VOLT, ganti alamat contoh di bawah dengan email kamu dan jalankan perintah ini di SQL Editor.

```sql
insert into volt_private.admins (email)
values (lower('admin@example.com'))
on conflict do nothing;
```

Setelah verifikasi email, buka **Akun → Dashboard admin** untuk mengatur produk, stok, lelang, dan status pesanan.

</details>

Petunjuk untuk menjalankan tes ada di [tests/README.md](tests/README.md).

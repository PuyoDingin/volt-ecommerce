# Pengujian VOLT

Jalankan perintah dari folder utama proyek. Untuk tes browser, pasang Chrome dan jalankan `npm run dev` di terminal lain. Screenshot tersimpan di `.local/`.

- `npm test` menguji aturan database di PGlite tanpa mengubah data Supabase.
- `node tests/ui.mjs` memeriksa tampilan desktop dan HP.
- `node --env-file=.env.local tests/live.mjs` membuka dua koneksi Realtime selama 90 detik. Setelah keduanya berstatus `SUBSCRIBED`, buat lelang atau pasang tawaran dari aplikasi.

## Tes transaksi

Gunakan project dan akun khusus tes. Kedua skrip berikut membuat transaksi di database dan tidak menghapusnya otomatis. Riwayat bid menampilkan ID peserta. Simpan kredensial di environment proses dan jangan commit data akun.

### Lelang

Jalankan `node tests/auction.mjs` dengan `VOLT_LOT` berisi ID lot dan `VOLT_TEST` berisi array JSON dua akun pembeli, masing-masing dengan properti `email` dan `pw`.

Pakai lot baru dengan varian `VOLT QA 2 akun · unit simulasi`, harga awal Rp500.000, kenaikan Rp50.000, dan sisa waktu 60–150 detik.

### Pembelian biasa

Jalankan `node tests/shop.mjs` dengan `VOLT_SHOP_TEST` berupa objek JSON berisi `product` (ID produk), `buyer` dan `manager`. Kedua akun harus memiliki properti `email` dan `pw` serta mengikuti pola email tes di skrip. Akun manager perlu hak admin.

Siapkan produk `VOLT QA · Headphone` seharga Rp275.000 dengan varian `Hitam QA` dan stok minimal dua unit. Skrip memeriksa keranjang, ongkir, pembayaran simulasi, dan perubahan status pesanan sampai selesai.

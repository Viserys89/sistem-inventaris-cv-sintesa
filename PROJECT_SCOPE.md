# Keputusan Scope dan Aturan Sistem

Berlaku sebagai acuan implementasi CV Sintesa Mandiri Karya. Dokumen ini merangkum keputusan yang sudah diberikan pemilik project dan kebutuhan mitra; perubahan scope berikutnya perlu dicatat di sini.

## Tujuan dan batasan

- Website berfokus pada pencatatan inventaris internal untuk satu gudang/lokasi.
- Tujuan utama: mengetahui stok, mencatat pergerakan barang, mengaitkan pemakaian dengan proyek, dan menyediakan laporan inventaris.
- Katalog produk publik dan pemesanan pelanggan tidak termasuk scope.
- Tabel `products` masih ada di database, tetapi tidak dikembangkan atau dihapus sebagai bagian project inventaris ini.
- Spreadsheet stok mitra menjadi contoh/acuan format impor. Isinya perlu divalidasi sebelum digunakan sebagai stok awal.
- Data awal dimasukkan sebagai transaksi `OPENING_BALANCE` agar sumber perubahan stok tetap tercatat.

## Role dan kewenangan

Semua pengguna masuk melalui halaman login yang sama. Setelah login, role dari akun menentukan menu dan tindakan yang tersedia. Backend wajib memeriksa role pada endpoint; menyembunyikan tombol saja bukan pembatasan akses.

| Kemampuan | Admin | Pengguna |
| --- | :---: | :---: |
| Melihat dashboard, barang, dan riwayat transaksi | Ya | Ya |
| Mencatat barang masuk, keluar, dan penyesuaian stok | Ya | Ya |
| Mengelola data master barang (tambah/edit/nonaktifkan) | Ya | Tidak |
| Mengelola kategori dan subkategori | Ya | Tidak |
| Mengelola proyek dan pemasok | Ya | Tidak |
| Mengelola akun pengguna dan role | Ya | Tidak |
| Mengakses seluruh endpoint admin | Ya | Tidak |

### Penyesuaian dari role yang sudah ada

Database yang dipakai saat ini berisi role `owner` (id 1) dan `staff_admin` (id 2). Saat implementasi, keduanya dipetakan menjadi `admin` dan `pengguna` dengan mempertahankan hubungan akun ke role. Migrasi disediakan di `backend/database/migrations/001_normalize_roles.sql`; seed akun admin dan pemeriksaan role di backend juga memakai nama baru. Middleware menerima alias lama selama transisi agar token yang masih berlaku tidak langsung terputus.

### Aturan operasional

- Admin juga dapat menjalankan semua kegiatan operasional pengguna.
- Pengguna mencatat perubahan kuantitas melalui transaksi masuk, keluar, atau penyesuaian stok. Perubahan stok harus memiliki catatan transaksi, bukan mengedit angka stok langsung.
- Transaksi yang sudah tersimpan tidak dihapus atau diubah diam-diam. Kesalahan dikoreksi dengan transaksi penyesuaian agar riwayat stok dapat ditelusuri.
- Pengguna boleh memilih proyek dan pemasok yang sudah tersedia, tetapi tidak membuat atau mengubah data master tersebut.
- Akun pengguna hanya dapat dikelola admin.

## Aturan data inventaris

- Setiap barang mendapat kode otomatis yang unik dan stabil, dengan format `BRG-000001` (nomor berurutan). Kode tidak bergantung pada kategori agar tetap sama ketika barang dipindah kategori. Untuk database yang sudah ada, sequence disiapkan di `backend/database/migrations/002_auto_item_codes.sql`.
- Nama, kategori/subkategori, satuan, kualitas bila relevan, stok minimum, harga, dan deskripsi disimpan pada data barang sesuai kebutuhan form.
- Stok dan stok minimum mendukung angka desimal hingga tiga digit pecahan, mengikuti presisi database.
- Stok tidak boleh negatif. Barang keluar harus ditolak jika stok tidak cukup.
- Barang yang tidak lagi digunakan dinonaktifkan, bukan dihapus, agar transaksi historis tetap utuh.

## Prioritas produk

1. Alur inti yang aman dan sederhana: login berbasis role, data barang, transaksi, stok, proyek, dan pemasok.
2. Impor data stok awal dari spreadsheet contoh dengan validasi dan pratinjau; stok awal tercatat sebagai `OPENING_BALANCE`.
3. Laporan inventaris dan ekspor Excel dengan filter yang dibutuhkan.
4. Penyempurnaan pengalaman penggunaan, termasuk form ringkas, kontras, dan tampilan HP.

Katalog publik, pemesanan pelanggan, multi-gudang, dan fitur di luar pencatatan inventaris internal ditunda agar scope tetap fokus.

## Definisi selesai untuk Tahap 1

- Batas scope dan role disepakati serta terdokumentasi.
- Hak akses admin/pengguna punya satu matriks yang menjadi acuan backend dan frontend.
- Format kode barang otomatis dan aturan stok terdokumentasi.

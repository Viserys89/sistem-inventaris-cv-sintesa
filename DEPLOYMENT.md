# Trial Deployment (7 hari)

Rencana hosting: Cloudflare Pages (frontend), Render (API), Neon PostgreSQL (database).
Simpan kredensial hanya di dashboard provider; jangan commit file `.env` atau URL database.

## 1. Siapkan database Neon

1. Buat project PostgreSQL baru dan pilih region AWS Singapore (`ap-southeast-1`).
2. Salin connection string PostgreSQL dari Neon. Gunakan connection string pooled bila tersedia dan pastikan `sslmode=require` ada.
3. Pilih salah satu cara menyiapkan database:
   - **Mulai kosong:** buka SQL Editor Neon dan jalankan `backend/database/schema.sql`. File ini sudah memuat role `admin` dan `pengguna`, sequence kode barang, serta tabel stock opname. Jangan jalankan migrasi lama lagi setelah schema ini. Buat akun admin dengan script `node src/seed/create-owner.js` dari folder `backend` menggunakan `DATABASE_URL`, `ADMIN_NAME`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD` yang mengarah ke Neon.
   - **Salin database lokal:** di pgAdmin buat backup database lokal dengan format **Custom**, lalu pulihkan ke database Neon yang masih kosong. Untuk backup jangan sertakan owner/privileges lokal. Cara ini ikut menyalin akun dan data demo yang sudah ada, jadi jangan jalankan schema atau seed lagi setelah restore.
4. Jangan masukkan data operasional rahasia mitra ke environment demo.

## 2. Deploy backend di Render

1. Push perubahan yang akan dipakai ke branch GitHub yang ingin dijadikan sumber deployment.
2. Di Render pilih **New → Blueprint**, hubungkan repository, lalu pilih `render.yaml` di root repository.
3. Isi environment variable yang diminta:
   - `DATABASE_URL`: connection string Neon.
   - `CORS_ORIGINS`: sementara boleh diisi `http://localhost:5173`; setelah Cloudflare selesai, ubah menjadi domain `*.pages.dev` aplikasi.
   - `JWT_SECRET`: buat nilai acak panjang yang baru khusus deployment.
4. Tunggu deploy berhasil. Catat URL API Render, lalu buka `/api/health`; hasil harus menunjukkan backend online dan database connected.

## 3. Deploy frontend di Cloudflare Pages

Hubungkan repository GitHub sebagai Pages project, lalu gunakan:

- Root directory: `frontend`
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable saat build: `VITE_API_URL=https://<URL-API-RENDER>/api`

Setelah deploy, catat URL `https://<nama-project>.pages.dev`.

## 4. Kunci CORS dan cek alur

1. Di Render ubah `CORS_ORIGINS` menjadi URL Cloudflare Pages persis (tanpa path atau slash akhir), lalu redeploy.
2. Buka halaman login dan cek login, dashboard, daftar barang, transaksi, proyek, pemasok, laporan, ekspor, serta logout.
3. Uji langsung URL halaman selain `/` (misalnya `/inventory`) setelah refresh. File `frontend/public/_redirects` menjaga routing React berjalan di Pages.
4. Karena Render Free tidur setelah idle, lakukan satu request ke `/api/health` beberapa menit sebelum demo agar backend sudah aktif.
5. Buat backup database Neon sebelum trial dan sebelum menghapus project demo.

## Catatan

- Setiap perubahan `VITE_API_URL` di Cloudflare perlu build frontend baru.
- Perubahan backend memicu deploy Render jika auto-deploy aktif.
- Deployment ulang kode tidak mereset database Neon.
- Jangan gunakan Render Free PostgreSQL untuk database ini: layanan demo ini memakai Neon sebagai database utama.

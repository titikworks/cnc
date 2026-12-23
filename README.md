# Cangga Quiz

Quiz gaya Kahoot untuk staff. Staff memilih nama, main quiz, nilai tersimpan per orang,
ada grafik perkembangan, dan layar host untuk proyektor. Nanti nilainya bisa jadi satu poin di Appraisal.

## Struktur

```
index.html            kerangka halaman
css/style.css         desain (teal, coral, gold, Poppins, krem)
js/config.js          pengaturan: URL backend, nilai lulus, detik per soal
js/api.js             panggilan ke Apps Script (mode lokal kalau URL kosong)
js/chart.js           grafik garis nilai (SVG)
js/host.js            layar host / leaderboard live (#host)
js/app.js             pilih nama, home, quiz, hasil
data/quizzes.json     bank soal (tambah quiz baru di sini)
data/staff.json       daftar nama staff
backend/Code.gs       backend Google Sheet + Apps Script
```

## 1. Daftar nama staff

Isi `data/staff.json`:

```json
{ "staff": [ { "name": "Budi Santoso" }, { "name": "Ayu Lestari" } ] }
```

Kalau dikosongkan, staff mengetik namanya sendiri. Lebih rapi pakai daftar, supaya tidak ada nama ganda
karena salah ketik.

## 2. Backend (supaya nilai tersimpan permanen)

1. Buat Google Sheet baru, misal "Cangga Quiz Scores".
2. Extensions > Apps Script. Tempel isi `backend/Code.gs`. Ganti `HOST_KEY` dengan kunci rahasia kamu.
3. Deploy > New deployment > tipe Web app. Execute as: Me. Who has access: Anyone. Deploy lalu izinkan akses.
4. Salin URL Web App, tempel ke `API_URL` di `js/config.js`.
5. Tiap percobaan masuk sebagai satu baris di sheet `QuizResults` (dibuat otomatis).

Setiap kali kamu mengubah `Code.gs`, deploy ulang sebagai New version.

## 3. Hosting

GitHub Pages: upload ke repo, Settings > Pages > main / root. Atau Vercel/Netlify/Cloudflare Pages.

## Cara pakai di training

- Staff scan QR ke link utama, pilih nama, main.
- Trainer membuka `link-utama#host` di laptop dan memproyeksikannya. Leaderboard menyegarkan diri tiap 5 detik.

## Aturan nilai

- Nilai = persen jawaban benar (0 sampai 100). Poin kecepatan hanya untuk seru-seruan.
- Lulus kalau minimal `PASS_MARK` (default 80). Boleh mengulang, semua percobaan tersimpan.
- Appraisal nanti: `quizMonthlyAverage_(nama, "2026-12")` memberi rata-rata nilai terbaik per quiz di bulan itu.
  Saat data HR sudah ada, hubungkan lewat nama atau ID staff.

## Catatan

- Staff dikenali dari nama, tanpa PIN. Siapa pun bisa memilih nama orang lain. Untuk latihan internal ini cukup;
  kalau nilai mulai dipakai untuk keputusan, tambahkan PIN per orang.
- Kunci jawaban ada di `data/quizzes.json`, jadi bisa diintip lewat browser. Sama alasannya: aman untuk latihan,
  tapi pindahkan penilaian ke server kalau nilai dipakai untuk keputusan.


## Versi 2: PIN, daftar mandiri, panel admin, Quiz Manager

**Staff**
- Nama ada di daftar: ketik nama, pilih, lalu buat PIN 4 angka (pertama kali) atau masukkan PIN. Salah 5 kali = terkunci 5 menit.
- Nama belum ada: tombol "Namaku tidak ada di daftar", isi nama, department, posisi dan PIN. Status "Menunggu persetujuan" sampai admin menyetujui.

**Admin (Rohendi Frinsen)**
- Login seperti staff (nama + PIN). Pertama kali, isi juga kolom Kunci admin (isi HOST_KEY di Code.gs). Setelah itu cukup PIN.
- Di beranda muncul kartu "Menu admin" yang membuka panel: Leaderboard, Persetujuan, Staff (tambah, edit, reset PIN, hapus) dan Quiz (Quiz Manager).
- Admin tambahan: ubah kolom IsAdmin di tab Staff menjadi TRUE.
- `#host` tetap bisa dipakai dengan kunci host (cadangan).

**Quiz Manager**
- Soal disimpan di Sheet (tab Quizzes dan Questions). Pertama kali: tekan "Kirim soal bawaan ke server".
- Tambah, edit, hapus, urutkan soal. Status Draft menyembunyikan quiz dari staff. Tombol Tes memainkan quiz tanpa menyimpan nilai.
- Export CSV atau JSON per quiz atau semua. Import CSV atau JSON: quiz dengan id yang sama ditimpa, id baru ditambah. Pakai "Template CSV" sebagai contoh isi (kolom correct diisi A sampai D).

**Pasang ulang backend** setiap `backend/Code.gs` berubah: paste di Apps Script, isi HOST_KEY, lalu Deploy, Manage deployments, Edit, New version.
Tab "Pins" dan "Staff" jangan dibagikan. `js/config.js` (berisi API_URL) jangan ditimpa saat upload.

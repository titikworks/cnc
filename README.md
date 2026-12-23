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


## PIN staff
- Pertama kali masuk: ketik nama, pilih, lalu buat PIN 4 angka sendiri (diketik dua kali).
- Berikutnya: ketik nama, pilih, masukkan PIN. Salah 5 kali = terkunci 5 menit.
- PIN disimpan sebagai hash di tab "Pins" pada Google Sheet. Jangan bagikan tab itu.
- Lupa PIN: buka `#host`, kartu "Reset PIN staff", pilih nama, klik Reset. Orangnya membuat PIN baru saat masuk.
- Setelah mengubah `backend/Code.gs`: Deploy, Manage deployments, Edit, New version.

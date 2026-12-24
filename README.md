# Jenderal

Game kartu Jenderal untuk 3 sampai 8 pemain lewat jaringan lokal (Wi-Fi atau hotspot yang sama). Satu komputer menjadi tuan rumah, pemain lain cukup membuka browser di laptop atau HP. Kursi kosong diisi bot.

Game ini tidak butuh internet saat dimainkan dan tidak butuh `npm install`.

## Menjadi tuan rumah

1. Pasang [Node.js](https://nodejs.org) versi 18 atau lebih baru.
2. Ambil game ini:

   ```sh
   git clone https://github.com/adnanwafeeq/jenderal-game.git
   ```

   Tanpa Git, klik **Code**, lalu **Download ZIP**, dan ekstrak.
3. Sambungkan komputer ke Wi-Fi yang akan dipakai bersama.
4. Jalankan game:
   - **Windows:** klik dua kali `Mulai Game.bat`
   - **Mac atau Linux:** jalankan `sh mulai.sh`
5. Isi nama, buat meja, lalu tunjukkan kode QR di lobi kepada pemain lain.

Biarkan jendela server tetap terbuka selama bermain.

## Bergabung ke meja teman

Pemain yang bergabung tidak perlu memasang apa pun.

1. Sambungkan perangkat ke **Wi-Fi yang sama** dengan tuan rumah.
2. Pindai kode QR di lobi, atau ketik alamatnya di browser, misalnya `http://192.168.1.10:3030`.

Kalau kamu juga menjalankan game ini di komputermu sendiri, pilih **Gabung ke komputer teman** di halaman awal dan isi alamat tuan rumah. Meja di komputer lain tidak muncul otomatis.

## Kalau tidak bisa tersambung

- **Nama Wi-Fi harus persis sama.** Jaringan tamu biasanya terpisah. Di HP, matikan data seluler dan VPN.
- **Firewall Windows:** saat diminta, izinkan Node.js untuk jenis jaringan yang dipakai (Private atau Public).
- **Wi-Fi kantor, kampus, atau kafe** sering memblokir hubungan antarperangkat. Pakai hotspot HP.
- **Alamat memakai `http`**, bukan `https`, dan nomor port ikut ditulis.

Panduan yang sama ada di dalam game.

## Memasang versi online

Repo ini juga bisa dijalankan sebagai server publik di [Render](https://render.com), sehingga pemain tidak perlu satu Wi-Fi.

1. Di dashboard Render, pilih **New**, lalu **Blueprint**, dan hubungkan repo ini. Pengaturannya dibaca dari `render.yaml`.
2. Setelah selesai, buka alamat yang diberikan Render.

Di mode online, meja baru hanya bisa dimasuki dengan kode atau tautan. Tuan meja bisa mengubahnya menjadi terbuka di lobi. Meja disimpan di memori, jadi meja yang sedang berjalan hilang kalau server dimulai ulang. Paket gratis Render tidur setelah 15 menit sepi dan butuh sekitar satu menit untuk bangun.

## Aturan singkat

- Urutan kartu: 3 terendah, lalu 4 sampai A, dan 2 tertinggi. Pemegang 3 Clover membuka permainan.
- Ikuti bunga yang sama dengan angka lebih tinggi. Kartu 2 bisa dilawan kartu 2 berbunga lebih tinggi: Clover, Diamond, Sekop, Love.
- Susunan (minimal tiga kartu berurutan sebunga) dan kartu jadi (tiga kartu sama, boleh dengan sepasang pengikut) hanya turun saat membuka putaran.
- Joker tertinggi untuk warnanya, tetapi bisa ditangkap dengan empat kartu berangka sama.

Aturan lengkap ada di tombol **?** di dalam game.

## Untuk pengembang

| Berkas | Isi |
|---|---|
| `server.js`, `ws.js` | Server HTTP dan WebSocket, meja, giliran |
| `game.js`, `public/rules.js` | Mesin permainan dan aturan |
| `bot.js` | Lawan komputer |
| `public/` | Tampilan, animasi, suara |

Jalankan tes dengan `npm test`. Port bawaan 3030 dan bisa diganti lewat variabel `PORT`. Isi `ONLINE=1` untuk mode online.

Di mode lokal, siapa pun di jaringan yang sama bisa melihat dan memasuki meja, kecuali tuan meja memilih **Pakai kode**.

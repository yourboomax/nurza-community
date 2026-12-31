# Menggunakan NURZA

[English](README.md) · **Bahasa Indonesia** · [Buka NURZA](https://nurza.ai.id/chat) · [Berkontribusi](kontribusi.md)

## Pasang aplikasi

Pilih **Pasang aplikasi** di beranda atau di atas profil pada sidebar chat. [Pasang di perangkat ini](https://nurza.ai.id/pasang) atau [lihat langkah sesuai browser](pasang.md). Aplikasi web terbuka di jendela tersendiri pada perangkat yang mendukung. [Desktop Beta](desktop.md) dapat membuka satu folder proyek, mengedit beberapa berkas dan menjalankan tes dari aplikasi yang dibangun dari kode sumber.

## Menjelajahi fitur dan panduan

Di **Beranda**, tulis pertanyaan atau pilih salah satu contoh. Klik **Otomatis** di dekat klip kertas untuk memilih mode jawaban. Lewat menu **Cerita**, kamu bisa memutar film Angso Duo atau memilih bab untuk dibaca. Pilih **Tentang** untuk melihat kampus Universitas Nurdin Hamzah.

Buka **Fitur** (`/fitur`) untuk melihat contoh percakapan. Pilih **Coba di chat** untuk menyunting contoh sebelum mengirimnya. Jika ada draf atau lampiran, pilih **Salin contoh** agar pekerjaanmu tetap utuh.

Di **Panduan** (`/docs`), gunakan tombol pencarian atau tekan Ctrl dan K (⌘ dan K di Mac). Pilih hasil dengan tombol panah lalu tekan Enter. Tekan Esc untuk menutup pencarian. Tombol **ID** dan **EN** mengganti bahasa di Beranda, Fitur, dan Panduan. Browser mengingat pilihanmu.

[Beranda di ponsel](assets/beranda-ponsel.png) · [Panduan di desktop](assets/panduan.png)

## Ikut mengembangkan NURZA

Buka **Pengaturan → Bantuan → NURZA Community**, menu **NURZA → NURZA Community di GitHub** di desktop, atau perintah **NURZA: Buka NURZA Community di GitHub** di VS Code. Ketiganya menuju [repo yang sama](https://github.com/yourboomax/nurza-community). Tautan tidak menyertakan pertanyaan, kode pilihan atau informasi akun. Gunakan data rekaan untuk laporan publik.

## Memulai percakapan

Buka **Obrolan baru** dan jelaskan hasil yang kamu inginkan. Sebutkan tanggal, versi atau batas panjang jika perlu. Lanjutkan topik yang sama di percakapan itu. Mulai chat baru untuk topik lain.

Pilih **Otomatis** untuk pertanyaan sehari-hari, **Coding** untuk membahas kode, **Reasoning** untuk soal bertahap, dan **Riset** untuk menelusuri rujukan. Fitur **Buat gambar** tersedia bila diaktifkan.

## Memeriksa rujukan

Buka tautan di bawah jawaban dan cocokkan pernyataan dengan bagian, versi, dan tanggal sumber. Coba pertanyaan pembanding dengan asumsi berbeda. Lihat [contoh soal pensil](../examples/id/jumlah-pensil.json). Jika sumbernya tidak sesuai, tekan ikon bendera dan jelaskan koreksi yang diperlukan.

## Lampiran dan berkas akun

Pilih ikon klip kertas **Lampiran dan alat** untuk menambahkan foto, dokumen, potongan kode atau entri ZIP tertentu. Periksa isinya sebelum mengirim. Cocokkan kembali angka dan nama dari PDF pindaian dengan halaman asli.

Pada versi dengan **Berkas akun**, masuk lalu pilih **Lampiran dan alat → Berkas akun → Pilih berkas → Simpan ke akun**. Kuota 200 MB digunakan bersama di semua perangkat dalam satu akun. Hapus berkas lewat ikon tempat sampah untuk mengembalikan ruang. Menghapus percakapan tidak menghapus berkas yang disimpan terpisah.

## Pengaturan profil

Buka menu pengguna di chat, lalu pilih **Profil**. Ganti nama tampilan, nama pengguna, foto, atau warna inisial. Mengganti nama pengguna profil tidak mengubah nama untuk masuk. Tamu dapat mengatur sapaan yang tersimpan di browser ini.

Di halaman **Pengaturan**, tekan `/` atau klik kolom pencarian. Coba ketik “ganti nama”, lalu tekan Enter. Di ponsel, buka menu di kiri atas untuk memilih bagian lain. Pilih **Kembali ke chat** untuk melanjutkan draf yang belum dikirim.

[Akun di desktop](assets/pengaturan-akun.png) · [Menu di ponsel](assets/pengaturan-ponsel.png)

Buka **Pengaturan → Personalisasi** untuk mengisi nama panggilan, pekerjaan, dan instruksi khusus. Nyalakan **Gunakan personalisasi** agar pilihan tersebut digunakan untuk chat teks biasa. Chat sementara, riset, gambar, dan lampiran dikecualikan.

## Penggunaan dan keamanan

Buka **Pengaturan → Penggunaan** untuk memeriksa jumlah chat tersimpan dan penggunaan ruang. Jika layanan mendukung ringkasan akun, kamu juga dapat membandingkan permintaan hari ini dengan 30 hari terakhir, termasuk hari ini, dalam WIB. Token yang dilaporkan, estimasi, dan permintaan tanpa data token dihitung terpisah. Pilih baris di **Rincian 30 hari** untuk melihat aktivitas tiap aplikasi dan tingkat penalaran.

Di **Keamanan dan login**, periksa perangkat aktif. Jika kamu masuk dengan kata sandi, **Ubah kata sandi** akan mengakhiri sesi di perangkat lain dan memutus akses editor. Simpan kata sandi baru di tempat aman.

## Memori

Pilih **Pengaturan → Personalisasi → Memori & akses offline**. Mode **Tanya dulu** meminta persetujuan, **Simpan otomatis** menyimpan preferensi yang dikenali, dan **Nonaktif** menghentikan pemakaian memori. Gunakan **Chat sementara** untuk mengobrol tanpa riwayat akun dan memori.

## Data dan tampilan

Pilih **Pengaturan → Kontrol data** untuk mengarsipkan chat atau mengunduh salinan JSON. Buka **Chat diarsipkan** untuk memulihkan percakapan. Arsip tetap tersimpan dan dapat dihapus. Ekspor dapat memuat informasi pribadi. Simpan di perangkat pribadi.

Untuk mengganti tampilan, buka **Pengaturan → Tampilan**. Pilihan bahasa ada di **Umum**. Kolom pencarian pengaturan mengenali istilah Indonesia dan Inggris. Saat memakai perangkat bersama, periksa **Kontrol keluarga**. Pengaturan itu hanya berlaku di browser tersebut. Alamat **Kontak tepercaya** tersimpan selama tab terbuka. Tombol **Tulis email** membuka aplikasi email agar kamu bisa meninjau dan mengirim sendiri pesannya.

## VS Code

### Agen di panel samping

Pasang [NURZA CLI](../cli/README.md), lalu buka folder proyek dan pilih ikon NURZA di bilah kiri. Tulis tugas, pilih mode dan klik **Kirim**. Saat pertama kali, klik **Masuk**, cocokkan kode di browser dan klik **Izinkan**. Agen menampilkan setiap perubahan dan meminta izin sesuai mode. **Hentikan** menghentikan langkah, **Undo** mengembalikan sesi terakhir. [Mode dan batas akses](../extensions/vscode/README.md#let-the-agent-work-on-a-project).

### Kode pilihan

Pratinjau ekstensi mewajibkan akun terdaftar. Jalankan **NURZA: Masuk** dari palet perintah. Di web, masuk ke akunmu lalu pilih **Pengaturan → VS Code dan CLI**. Ketik hanya kode dari perangkat sendiri. Bila menu belum muncul di situs resmi, penyambungan belum tersedia di sana.

Pilih **NURZA: Ubah kode pilihan** untuk meninjau perubahan. Klik **Terapkan** hanya jika sudah sesuai. Undo mengembalikan kode sebelumnya.

## Terminal

[Pasang CLI](../cli/README.md#install) dengan satu perintah, lalu ketik `nurza` di folder proyek. Tekan Enter di layar masuk untuk membuka browser. Cocokkan kodenya dan klik **Izinkan**. Gunakan `nurza ask --preview` untuk memeriksa teks tanpa mengirimnya.

### Layar dan bahasa terminal

`nurza` dan `nurza chat` membuka layar tersendiri. Ketik `/` lalu tekan Enter untuk melihat pemakaian akun. Tombol panah memilih perintah lain, Tab melengkapi nama dan Esc menutup menu atau panel. Anda tetap bisa memeriksa pemakaian saat agen bekerja. Gunakan Ctrl+J untuk baris baru dan `/exit` untuk kembali ke terminal. Pakai `nurza --plain` atau `nurza chat --plain` untuk tampilan lama.

Wilayah Indonesia memakai bahasa Indonesia. Wilayah lain memakai bahasa Inggris. Pendeteksian hanya menggunakan pengaturan perangkat, tanpa IP atau GPS. Ketik `nurza lang` untuk memeriksa bahasa, `nurza lang en` atau `nurza lang id` untuk menyimpan pilihan, dan `nurza lang auto` untuk kembali mengikuti wilayah. `nurza --lang en chat` hanya berlaku sekali. Ini mengubah antarmuka CLI, bukan isi kode atau bahasa jawaban AI.

### Agen di proyek

Buka folder proyek lalu jalankan `nurza agent`. Tulis tugasnya, periksa perbedaan yang ditampilkan, lalu pilih **Izinkan** dengan panah dan Enter untuk menerapkan. Saat meninjau perubahan berkas, pilih **1** untuk mengizinkan sekali, **2** untuk **Izinkan semua edit tugas ini**, atau **3** maupun **Esc** untuk menolak. Pilihan kedua mencakup membuat, mengubah dan menghapus berkas teks di dalam proyek. Izin berakhir saat tugas selesai, gagal atau dihentikan. Tugas dalam antrean meminta izin lagi. Perintah, penerapan hasil perintah dan MCP tetap meminta persetujuan terpisah. Di `--plain`, ketik `k` untuk tugas ini atau `s` untuk sesi ini.

Gunakan `/edit` untuk mengizinkan edit sepanjang sesi. Di macOS dengan salinan uji, `nurza agent --auto "tugas"` juga dapat menjalankan pengujian di salinan sementara tanpa internet. Perintah dengan akses penuh selalu perlu izin. `nurza agent --plan` hanya membaca dan menyusun rencana.

`nurza undo` mengembalikan perubahan sesi terakhir. Simpan pekerjaan di Git lebih dulu, karena berkas besar dan berkas yang diabaikan Git tidak ikut dipulihkan. Agen mengirim bagian kode yang dibacanya ke layanan NURZA dan penyedia modelnya. Berkas `.env` dan kunci dilewati, tetapi penyaring tidak sempurna. Pakai hanya untuk kode yang boleh dibagikan. [Batas akses lengkap](../cli/README.md#what-it-can-access).

### Perintah sesi dan penggunaan akun

Mulai dari versi 0.6.0, ketik `/folder ~/Projects/shop` di layar penuh atau `/folder C:\Projects\shop` di Windows. Ganti jalur dengan direktori proyek tanpa tanda kutip. Sesi baru dimulai dalam mode tanya dulu, tanpa membawa percakapan dan izin otomatis sebelumnya. Di folder pengguna, `nurza` membuka chat saja. Untuk terminal lama jalankan `cd` ke proyek, lalu `nurza`.

| Perintah | Kegunaan |
| --- | --- |
| `/status` dan `/permissions` | Lihat versi, folder, mode, effort dan batas perintah. |
| `/preview` dan `/preview stop` | Jalankan dan hentikan pratinjau lokal. CLI 0.8 Beta juga mendukung Laravel, React dan framework lain. |
| Sejak 0.7.0, `/resume` atau `nurza --resume` dari shell | Cari dan lanjutkan percakapan lama di folder ini. `nurza --continue` membuka yang terakhir. |
| `/rename nama` | Beri nama percakapan ini. |
| `/compact`, `/context` | Ringkas percakapan panjang, atau lihat seberapa penuh riwayatnya. |
| `/diff`, `/export` | Lihat perubahan sesi ini, atau simpan percakapan ke Markdown. |
| `/review`, `/init` | Minta agen meninjau perubahan, atau menulis `AGENTS.md`. Keduanya memakai langkah agen. |
| `/usage` atau `nurza usage` dari shell | Lihat langkah terpakai, sisa, waktu reset dan token akun. |
| `/effort low`, `/effort medium`, `/effort high` | Minta penalaran ringan, sedang atau mendalam untuk giliran berikutnya. Chat mulai dari low, agen dari medium. Dukungan model bervariasi. Tidak menambah izin. |
| `/rencana`, `/tanya`, `/edit`, `/auto` | Hanya baca, minta izin, terapkan edit otomatis, atau jalankan juga perintah dalam sandbox macOS. Di Windows dan Linux setiap perintah tetap perlu izin. |
| `/baru`, `/salin`, `/undo`, `/exit` | Bersihkan percakapan, tampilkan untuk disalin, pulihkan sesi terakhir, atau keluar. |

Percakapan agen tersimpan di `~/.nurza/sessions` di komputermu, maksimal 30 per folder selama 30 hari. Isinya pesan, jawaban, serta potongan berkas dan keluaran perintah yang dipakai agen. Hapus semuanya dengan `nurza sessions clear`, atau setel `NURZA_NO_HISTORY=1` agar tidak disimpan. `nurza logout` juga menghapusnya. Riwayat terikat pada sambungan di perangkat ini, jadi login baru dimulai dengan daftar kosong meski akunnya sama. Riwayat sambungan yang kedaluwarsa atau dicabut lewat web terhapus paling lama setelah 30 hari.

Buka [Pengaturan → Penggunaan](https://nurza.ai.id/settings/usage). Batas agen adalah 300 permintaan per jam dan 1.200 per 24 jam per akun, bukan jumlah percakapan. Setiap periode dimulai dari permintaan pertama setelah reset. Satu tugas bisa memerlukan beberapa langkah. Ringkasan harian mencakup hari ini dan 29 hari sebelumnya (WIB), mulai sejak fitur diaktifkan. Token yang dilaporkan, estimasi, dan permintaan tanpa laporan dipisahkan. Ini bukan tagihan. Pemilik dan pengelola berwenang bisa melihat ringkasan, tanpa isi percakapan, kode, atau nama berkas.

### Jalankan aplikasi di komputer sendiri

Pada CLI 0.8 Beta, buka `nurza` di folder aplikasi. Ketik **jalankan lokal saya mau lihat** atau `/preview`. Periksa perintah yang muncul dan izinkan jika Anda memercayai proyek tersebut. Buka alamat `http://127.0.0.1` beserta port yang diberikan. Anda bisa langsung melanjutkan percakapan.

- **Laravel** menjalankan PHP melalui Artisan. Jika proyek memakai `laravel-vite-plugin`, NURZA juga menjalankan Vite untuk aset React, Vue atau JavaScript. Buka alamat Laravel. Jika aset sudah dibangun dan Vite belum terpasang, NURZA bisa memakai `public/build/manifest.json`.
- **React, Vue dan Svelte** dapat memakai Vite. NURZA juga mengenali Next.js, Astro, Angular dan Create React App.
- **Django** memakai `manage.py` dan Python dari `.venv` atau `venv` jika tersedia. Untuk PHP biasa, letakkan titik masuk di `public/index.php`.
- **HTML statis** memakai salinan `index.html` dan aset web hingga 64 MiB. Jalankan `/preview` lagi setelah mengedit, lalu muat ulang halaman. Gunakan `/preview static` untuk memilih mode ini secara langsung.

Pasang dependensi proyek terlebih dahulu. Untuk Laravel, siapkan juga konfigurasi lokal, kunci aplikasi dan basis data yang diperlukan. NURZA tidak memasang paket atau menjalankan migrasi secara otomatis. Jika `public/hot` sudah ada, periksa apakah Vite sedang berjalan. NURZA memilih port lain jika port bawaan sedang dipakai.

Untuk memeriksa hasil build yang sudah ada, minta agen menjalankan `vite preview`, `astro preview` atau `next start`. NURZA juga mengenali `npm run preview` dan `npm start` jika skripnya memanggil perintah tersebut. Perintah `/preview` sendiri memakai mode pengembangan.

Ketik `/preview status` untuk melihat alamat, `/preview logs` untuk membaca keluaran server di perangkat, atau `/preview stop` untuk berhenti. Pindah folder dan keluar dari sesi juga menutup server. Tekan Esc untuk membatalkan proses mulai di layar penuh. NURZA menghentikan server yang belum membuka port dalam 20 detik.

Server pengembangan berjalan di folder asli dengan hak akses akun Anda. Kode proyek bisa membaca `.env`, menulis berkas sementara, atau mengakses basis data. Aplikasi lain di komputer ini juga bisa membuka alamat lokal. Tinjau log sebelum membagikannya. Mode otomatis tetap meminta izin dan mode rencana tidak dapat memulai server.

### Alat MCP lokal

Opsional: buat `~/.nurza/mcp.json` di direktori pengguna, bukan di proyek. Ganti jalur contoh dengan program stdio yang tepercaya dan terpasang di luar proyek. Di Windows, gunakan jalur lengkap seperti `C:\\Tools\\docs.exe` dalam string JSON.

```json
{"mcpServers":{"docs":{"command":"/absolute/path/to/docs-server","args":[]}}}
```

Buka ulang agen lalu ketik `/mcp`. Nama yang terlihat adalah konfigurasi, bukan proses aktif. Setiap pencarian dan panggilan alat meminta izin, juga di `/auto`. Mode rencana tidak menjalankan MCP. Program berjalan di luar sandbox dengan akses akun sistem Anda. Nama server, skema alat dan hasil teks dapat dikirim ke model. Jangan masukkan kredensial. Belum mendukung HTTP jarak jauh, OAuth, sesi persisten, resource atau prompt MCP.

Lihat [panduan interaktif](https://nurza.ai.id/docs/terminal) dan [catatan pembaruan](https://nurza.ai.id/pembaruan). Jika perintah tidak ditemukan, buka terminal baru, jalankan `nurza --version`, lalu `nurza update` bila perlu.

## Melaporkan masalah

Gunakan ikon bendera untuk laporan privat dari aplikasi. Periksa cuplikan yang hendak kamu sertakan. Untuk GitHub, gunakan contoh rekaan tanpa data pribadi.

[Privasi](https://nurza.ai.id/privasi.html) · [Keamanan](../SECURITY.md)

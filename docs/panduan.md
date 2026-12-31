# Menggunakan NURZA

[English](README.md) · **Bahasa Indonesia** · [Buka NURZA](https://nurza.ai.id/chat) · [Berkontribusi](kontribusi.md)

## Menjelajahi fitur dan panduan

Di **Beranda**, tulis pertanyaan atau pilih salah satu contoh. Klik **Otomatis** di dekat klip kertas untuk memilih mode jawaban. Lewat menu **Cerita**, kamu bisa memutar film Angso Duo atau memilih bab untuk dibaca. Pilih **Tentang** untuk melihat kampus Universitas Nurdin Hamzah.

Buka **Fitur** (`/fitur`) untuk melihat contoh percakapan. Pilih **Coba di chat** untuk menyunting contoh sebelum mengirimnya. Jika ada draf atau lampiran, pilih **Salin contoh** agar pekerjaanmu tetap utuh.

Di **Panduan** (`/docs`), gunakan tombol pencarian atau tekan Ctrl dan K (⌘ dan K di Mac). Pilih hasil dengan tombol panah lalu tekan Enter. Tekan Esc untuk menutup pencarian. Tombol **ID** dan **EN** mengganti bahasa di Beranda, Fitur, dan Panduan. Browser mengingat pilihanmu.

[Beranda di ponsel](assets/beranda-ponsel.png) · [Panduan di desktop](assets/panduan.png)

## Ikut mengembangkan NURZA

Buka **Pengaturan → NURZA Community**, menu **NURZA → NURZA Community di GitHub** di desktop, atau perintah **NURZA: Buka NURZA Community di GitHub** di VS Code. Ketiganya menuju [repo yang sama](https://github.com/yourboomax/nurza-community). Tautan tidak menyertakan pertanyaan, kode pilihan atau informasi akun. Gunakan data rekaan untuk laporan publik.

## Memulai percakapan

Buka **Obrolan baru** dan jelaskan hasil yang kamu inginkan. Sebutkan tanggal, versi atau batas panjang jika perlu. Lanjutkan topik yang sama di percakapan itu. Mulai chat baru untuk topik lain.

Pilih **Otomatis** untuk pertanyaan sehari-hari, **Coding** untuk membahas kode, **Reasoning** untuk soal bertahap, dan **Riset** untuk menelusuri rujukan. Fitur **Buat gambar** tersedia bila diaktifkan.

## Memeriksa rujukan

Buka tautan di bawah jawaban dan cocokkan pernyataan dengan bagian, versi, dan tanggal sumber. Coba pertanyaan pembanding dengan asumsi berbeda. Lihat [contoh soal pensil](../examples/id/jumlah-pensil.json). Jika sumbernya tidak sesuai, tekan ikon bendera dan jelaskan koreksi yang diperlukan.

## Lampiran dan berkas akun

Pilih ikon klip kertas **Lampiran dan alat** untuk menambahkan foto, dokumen, potongan kode atau entri ZIP tertentu. Periksa isinya sebelum mengirim. Cocokkan kembali angka dan nama dari PDF pindaian dengan halaman asli.

Pada versi dengan **Berkas akun**, masuk lalu pilih **Lampiran dan alat → Berkas akun → Pilih berkas → Simpan ke akun**. Kuota 200 MB digunakan bersama di semua perangkat dalam satu akun. Hapus berkas lewat ikon tempat sampah untuk mengembalikan ruang. Menghapus percakapan tidak menghapus berkas yang disimpan terpisah.

## Memori

Pilih **Pengaturan → Memori & akses offline**. Mode **Tanya dulu** meminta persetujuan, **Simpan otomatis** menyimpan preferensi yang dikenali, dan **Nonaktif** menghentikan pemakaian memori. Gunakan **Chat sementara** untuk mengobrol tanpa riwayat akun dan memori.

## VS Code

### Agen di panel samping

Pasang [NURZA CLI](../cli/README.md), lalu buka folder proyek dan pilih ikon NURZA di bilah kiri. Tulis tugas, pilih mode dan klik **Kirim**. Saat pertama kali, klik **Masuk**, cocokkan kode di browser dan klik **Izinkan**. Agen menampilkan setiap perubahan dan meminta izin sesuai mode. **Hentikan** menghentikan langkah, **Undo** mengembalikan sesi terakhir. [Mode dan batas akses](../extensions/vscode/README.md#let-the-agent-work-on-a-project).

### Kode pilihan

Pratinjau ekstensi mewajibkan akun terdaftar. Jalankan **NURZA: Masuk** dari palet perintah. Di web, masuk ke akunmu lalu pilih **Pengaturan → VS Code dan CLI**. Ketik hanya kode dari perangkat sendiri. Bila menu belum muncul di situs resmi, penyambungan belum tersedia di sana.

Pilih **NURZA: Ubah kode pilihan** untuk meninjau perubahan. Klik **Terapkan** hanya jika sudah sesuai. Undo mengembalikan kode sebelumnya.

## Terminal

[Pasang CLI](../cli/README.md#install) dengan satu perintah, lalu ketik `nurza` di folder proyek. Tekan Enter di layar masuk untuk membuka browser. Cocokkan kodenya dan klik **Izinkan**. Gunakan `nurza ask --preview` untuk memeriksa teks tanpa mengirimnya.

### Layar dan bahasa terminal

`nurza` dan `nurza chat` membuka layar tersendiri. Ketik `/` untuk daftar perintah, Ctrl+J untuk baris baru, Esc untuk berhenti, dan `/exit` untuk kembali ke terminal. Pakai `nurza --plain` atau `nurza chat --plain` untuk tampilan lama.

Wilayah Indonesia memakai bahasa Indonesia. Wilayah lain memakai bahasa Inggris. Pendeteksian hanya menggunakan pengaturan perangkat, tanpa IP atau GPS. Ketik `nurza lang` untuk memeriksa bahasa, `nurza lang en` atau `nurza lang id` untuk menyimpan pilihan, dan `nurza lang auto` untuk kembali mengikuti wilayah. `nurza --lang en chat` hanya berlaku sekali. Ini mengubah antarmuka CLI, bukan isi kode atau bahasa jawaban AI.

### Agen di proyek

Buka folder proyek lalu jalankan `nurza agent`. Tulis tugasnya, periksa perbedaan yang ditampilkan, lalu jawab `y` untuk menerapkan. `nurza agent --auto "tugas"` mengedit dan menguji tanpa bertanya. Di macOS, perintahnya berjalan di salinan sementara tanpa internet. `nurza agent --plan` hanya membaca dan menyusun rencana.

`nurza undo` mengembalikan perubahan sesi terakhir. Simpan pekerjaan di Git lebih dulu, karena berkas besar dan berkas yang diabaikan Git tidak ikut dipulihkan. Agen mengirim bagian kode yang dibacanya ke layanan NURZA dan penyedia modelnya. Berkas `.env` dan kunci dilewati, tetapi penyaring tidak sempurna. Pakai hanya untuk kode yang boleh dibagikan. [Batas akses lengkap](../cli/README.md#what-it-can-access).

## Melaporkan masalah

Gunakan ikon bendera untuk laporan privat dari aplikasi. Periksa cuplikan yang hendak kamu sertakan. Untuk GitHub, gunakan contoh rekaan tanpa data pribadi.

[Privasi](https://nurza.ai.id/privasi.html) · [Keamanan](../SECURITY.md)

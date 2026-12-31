# NURZA Desktop Beta

**0.2.0-beta.1 masih dalam tahap pengembangan.** Kode sumber tersedia untuk diuji di Mac dengan Apple Silicon. Penginstal native belum tersedia untuk umum. [Aplikasi web](https://nurza.ai.id/pasang) bisa dipasang lewat browser dan tidak mendapat akses ke folder proyek.

[Panduan web](https://nurza.ai.id/docs/desktop) · [Build dan pengujian](../desktop/README.md) · [Panduan CLI](panduan.md)

![Contoh proyek terbuka di Ruang kode](assets/desktop-workspace.png)

## Bangun dari kode sumber

Siapkan Node.js 24, Rust stabil dan [prasyarat Tauri](https://v2.tauri.app/start/prerequisites/). Gunakan salinan lengkap repositori. Dari folder utama, jalankan perintah berikut.

```sh
npm ci
npm --prefix desktop ci
npm --prefix desktop run dev
```

Aplikasi menggunakan pustaka agen dari folder `cli/`. Anda tidak perlu memasang program terminal secara terpisah. Buka [petunjuk paket lokal](../desktop/README.md#test-a-local-bundle) untuk membuat berkas aplikasi di Mac sendiri.

## Coba dengan proyek kecil

1. Simpan pekerjaan Anda di Git. Di **Ruang kode**, klik **Pilih folder proyek** atau tekan ⌘O. Periksa jalur sebelum memilih **Izinkan folder**.
2. Pilih **Hubungkan akun**. Jika CLI sudah masuk, Desktop memakai sesi perangkat yang sama. Jika belum, buka browser, masuk dengan akun NURZA, cocokkan kodenya, lalu izinkan perangkat. Jangan bagikan kode ini.
3. Cari berkas di panel kiri, buka pratinjau dan pilih **Sebut di tugas** untuk menambahkan jalur relatif ke draf.
4. Coba tugas seperti “Perbaiki fungsi penjumlahan, buat berkas tes untuk angka negatif, lalu jalankan tes dan jelaskan hasilnya.”
5. Tinjau perbedaan dan pilih izin. Periksa panel **Perubahan** dan hasil `git diff` setelah tugas selesai.

![Contoh izin edit satu tugas](../src/assets/desktop-beta.png)

## Pilih izin

- **Baca saja** untuk membaca dan menyusun rencana tanpa mengubah berkas, menjalankan perintah atau memanggil MCP.
- **Tanya dulu** menjadi mode awal setiap folder. Pilih **Izinkan sekali**, **Izinkan semua edit tugas ini**, atau **Tolak**. Izin satu tugas mencakup membuat, mengubah dan menghapus berkas teks di proyek. Izin habis saat tugas selesai, gagal atau dihentikan. Perintah, penerapan hasil salinan uji dan MCP perlu izin terpisah.
- **Edit langsung** menyimpan perubahan berkas selama mode ini dipilih dan meminta izin untuk menjalankan perintah.
- **Otomatis** dapat menjalankan perintah di salinan uji jika tersedia. Perintah dengan akses penuh selalu meminta izin.

## Kendali dan pemulihan

| Tindakan | Cara |
| --- | --- |
| Buka atau ganti folder | ⌘O atau `/folder` |
| Percakapan baru | ⌘N atau `/new` |
| Periksa pemakaian saat agen bekerja | `/usage` |
| Lihat izin dan atur alat lokal | `/permissions`, `/status`, `/mcp` |
| Atur penalaran tanpa mengubah izin | `/effort low`, `/effort medium`, `/effort high` |
| Jalankan aplikasi lokal atau buka situs statis | `/preview`, lalu pilih **Mulai pratinjau** |
| Periksa alamat, lihat log atau hentikan pratinjau | `/preview status`, `/preview logs`, `/preview stop` |
| Buka obrolan web terpisah atau kembali ke Ruang kode | ⌘⇧C atau ⌘⇧P |

Esc menutup panel Pemakaian lebih dulu, termasuk saat datanya masih dimuat. Jika ada dialog izin yang terlihat, Esc menolak tindakan itu. Ketika menu dan dialog tertutup, Esc atau tombol persegi menghentikan tugas. Perubahan yang sudah tersimpan tetap ada.

Gunakan `/undo` untuk memeriksa daftar berkas dan mengembalikan perubahan sesi terakhir. Satu sesi bisa mencakup beberapa tugas. Berkas yang Anda edit lagi akan dilewati. Perubahan di luar proyek, berkas besar, berkas yang diabaikan dan efek perintah lain belum tentu bisa dipulihkan.

## Pratinjau aplikasi lokal

Pilih folder aplikasi dan pastikan dependensinya sudah terpasang. Untuk Laravel dengan Vite, periksa [kedua perintah di dialog izin](assets/desktop-preview-approval.png). Beri izin hanya untuk proyek tepercaya. Server berjalan di folder asli dengan akses akun Anda dan bisa membaca `.env` atau menghubungi basis data.

Setelah alamat muncul, pilih **Buka di browser**. Anda bisa langsung melanjutkan tugas. Pilih **Lihat log** jika halaman tidak tampil sesuai harapan. Untuk HTML statis, pilih **Perbarui** setelah mengedit, lalu muat ulang browser. Menutup proyek juga menghentikan pratinjau.

![Panel Laravel dan Vite dengan alamat lokal serta pilihan untuk menghentikan pratinjau, melihat log, dan membuka browser](assets/desktop-preview-ready.png)

Lihat [proyek yang didukung dan persiapannya](panduan.md#jalankan-aplikasi-di-komputer-sendiri).

## Data yang digunakan

Saat tugas dikirim, nama folder, daftar berkas, petunjuk proyek, cuplikan kode dan keluaran alat dapat diteruskan ke layanan NURZA dan penyedia model. Penyaring rahasia memiliki keterbatasan. Pilih proyek yang boleh Anda bagikan. Pratinjau situs menggunakan alamat lokal dan dapat dibaca oleh program lain di komputer ini.

MCP awalnya nonaktif dan memakai [konfigurasi pengguna CLI](../cli/README.md). Setiap akses alat perlu persetujuan. Alat MCP dan perintah dengan akses penuh dapat bekerja di luar folder proyek. Periksa program dan perintahnya sebelum menyetujui.

**Lepas dari ruang kode** membersihkan percakapan, draf dan izin otomatis. Sesi CLI tetap tersimpan sampai Anda keluar atau mencabut perangkat di Pengaturan. Desktop tidak menulis riwayat percakapan CLI. Cadangan lokal untuk pemulihan berkas disimpan terpisah.

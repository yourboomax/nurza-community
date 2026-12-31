<p align="center">
  <a href="https://nurza.ai.id/chat"><img src="docs/assets/nurza.webp" width="100%" alt="NURZA · Asisten AI dari Universitas Nurdin Hamzah · Inisiatif UNH IT Center"></a>
</p>

<p align="center">
  <strong>NURZA Beta · Masih dalam tahap pengembangan</strong><br>
  Fitur dapat berubah dan sebagian alat masih diuji. Lihat <a href="https://nurza.ai.id/pembaruan">Pembaruan</a> untuk mengetahui fitur yang sudah bisa kamu pakai.
</p>

<p align="center"><a href="README.md" lang="en">English</a> · <strong>Bahasa Indonesia</strong></p>
<p align="center">
  <strong><a href="https://nurza.ai.id/chat">Buka NURZA</a></strong> &nbsp;·&nbsp;
  <a href="#jalankan-di-komputer-sendiri">Coba lokal</a> &nbsp;·&nbsp;
  <a href="docs/panduan.md">Panduan</a> &nbsp;·&nbsp;
  <a href="docs/kontribusi.md">Kontribusi</a> &nbsp;·&nbsp;
  <a href="https://github.com/yourboomax/nurza-community/discussions">Diskusi</a>
</p>

**NURZA** membantu kamu mengurai pertanyaan, memeriksa sumber jawaban, dan memahami kode. NURZA dikembangkan di [Universitas Nurdin Hamzah](https://unh.ac.id/), Jambi, sebagai inisiatif UNH IT Center.

[![Contoh tanya jawab Rust di layar komputer dan beranda ponsel](docs/assets/workspace.webp)](https://nurza.ai.id/chat)

*Tampilan web di komputer dan ponsel dengan percakapan rekaan.*

**Kembangkan fitur langsung di sini.** Kode [web React dan TypeScript](src/App.tsx), [desktop Rust](desktop/src-tauri/src/main.rs), [CLI Rust](cli/src/main.rs), serta [ekstensi VS Code TypeScript](extensions/vscode/src/extension.ts) berada di repo ini. Buat fork, lalu ajukan [pull request](docs/kontribusi.md) ke `main` di NURZA Community.

[Pasang NURZA](https://nurza.ai.id/pasang) · [Cara memasang](docs/pasang.md) · [Panduan terminal dan VS Code](https://nurza.ai.id/docs/terminal) · [Pembaruan](https://nurza.ai.id/pembaruan) · [Penggunaan akun](https://nurza.ai.id/settings/usage) · [MCP dan izin](docs/panduan.md#alat-mcp-lokal)

## Pilih aplikasi

| Aplikasi | Kegunaan | Mulai |
| --- | --- | --- |
| [Web](src/) | Melanjutkan pertanyaan, menelusuri rujukan, membaca dokumen dan mengelola preferensi. | [Buka web](https://nurza.ai.id/chat) · [Panduan pengembangan](docs/development.md) |
| [Desktop Beta](desktop/) | Pilih folder proyek, tinjau edit beberapa berkas, jalankan tes dan urungkan perubahan dari aplikasi native. | [Bangun di Mac](docs/desktop.md) · [Panduan Ruang kode](https://nurza.ai.id/docs/desktop) |
| [Terminal](cli/) | Minta agen mengubah berkas dan menjalankan tes di proyekmu, atau ajukan pertanyaan lewat terminal. | [Pasang CLI](cli/README.md#install) |
| [VS Code](extensions/vscode/) | Beri tugas ke agen di panel samping, tinjau perubahannya dan batalkan dengan Undo. Bisa juga untuk satu potongan kode. | [Bangun ekstensi](extensions/vscode/README.md) |

Web sudah dapat digunakan. CLI dan ekstensi VS Code tersedia sebagai [rilis pratinjau](https://github.com/yourboomax/nurza-community/releases). Desktop Beta tersedia dalam bentuk kode sumber untuk diuji di Mac dengan Apple Silicon. Penginstal native belum tersedia untuk umum. **Permintaan AI di Ruang kode, VS Code dan CLI wajib memakai akun NURZA terdaftar.**

## Dari terminal

**macOS dan Linux**

```sh
curl -fsSL https://nurza.ai.id/install.sh | sh
```

**Windows PowerShell**

```powershell
irm https://nurza.ai.id/install.ps1 | iex
```

Buka folder proyek lalu ketik `nurza`. Saat pertama kali, browser terbuka untuk masuk. Agen menampilkan setiap perubahan, meminta izin sebelum menerapkannya, dan bisa dibatalkan dengan `nurza undo`. [Mode dan batas akses](cli/README.md#let-the-agent-work-on-a-project).

Pasang ekstensi lalu sorot kode di VS Code. Jalankan `nurza edit` dari terminal atau pilih **NURZA: Ubah kode pilihan** di editor. Tulis instruksi di VS Code. Periksa perbandingan lalu klik **Terapkan**. Gunakan Undo bila ingin kembali.

## Coba fiturnya

### Periksa sumber

Minta rujukan yang spesifik. Buka bagian terkait dan uji jawaban dengan mengubah salah satu asumsi.

> Bagaimana buku resmi Rust menjelaskan peminjaman data? Tunjukkan bagian yang relevan dan beri contoh baru.
>
> Bagaimana jika fungsi perlu mengubah isi data itu?

[Panduan](docs/panduan.md) · [Contoh Rust](examples/en/rust-borrowing.json) · [Contoh dalam dua bahasa](examples/README.md)

### Kelola berkas dan tinjau kode

<table>
  <tr><th align="left" width="50%">Berkas akun · pratinjau</th><th align="left" width="50%">VS Code · pratinjau</th></tr>
  <tr>
    <td valign="top">Pilih berkas yang ingin disimpan, pakai ulang di draf, atau hapus untuk mengosongkan ruang. Batasnya <strong>200 MB per akun</strong>.</td>
    <td valign="top">Periksa pertanyaan dan cuplikan sebelum mengirimnya dalam chat sementara. Kamu yang menentukan apakah usulan tersebut diterapkan.</td>
  </tr>
  <tr>
    <td valign="top"><a href="docs/assets/berkas-akun.png"><img src="docs/assets/berkas-akun.png" width="100%" alt="Contoh penggunaan kuota untuk tiga dokumen"></a></td>
    <td valign="top"><a href="docs/assets/vscode.png"><img src="docs/assets/vscode.png" width="100%" alt="Pratinjau fungsi Rust dan tombol persetujuan di VS Code"></a></td>
  </tr>
</table>

*Kedua gambar memakai data rekaan. Klik gambar untuk memperbesar.*

## Jalankan di komputer sendiri

Pasang Git dan Node.js 24, lalu jalankan dari terminal.

```sh
git clone https://github.com/yourboomax/nurza-community.git
cd nurza-community
npm ci
npm run demo
```

Buka [demo lokal](http://127.0.0.1:4185/chat). Kirim `/sources` untuk melihat contoh rujukan atau `/slow` untuk mencoba tombol **Hentikan**. Untuk fitur akun, [daftarkan alamat uji](http://127.0.0.1:4185/daftar) seperti `demo@example.com`. Pilih **Buka tautan uji**, lalu **Konfirmasi dan lanjutkan**. Simulasi memakai jawaban contoh. Data akun uji di server lokal hilang setelah proses berhenti.

[Panduan pengembangan](docs/development.md) · [Peta kode](ARCHITECTURE.md)

## Mulai berkontribusi

- **Buat fitur.** [Ajukan usul](https://github.com/yourboomax/nurza-community/issues/new?template=feature.yml), ubah kode klien terkait, lalu tunjukkan hasil sebelum dan sesudah dalam pull request.
- **Perbaiki kualitas jawaban.** [Kirim contoh pembanding](docs/kontribusi.md) atau [laporkan klaim](https://github.com/yourboomax/nurza-community/issues/new?template=answer.yml) dengan sumber, bagian dan tanggal pemeriksaan.
- **Perbaiki bug.** [Jelaskan cara mengulanginya](https://github.com/yourboomax/nurza-community/issues/new?template=experience.yml) dan sertakan pengujian.
- **Tulis panduan.** Mulai dari [panduan Inggris](docs/README.md) atau [Indonesia](docs/panduan.md).

Pengelola meninjau pull request. Merge memperbarui kode dan materi komunitas. Rilis aplikasi memerlukan keputusan terpisah. Contoh yang dikirim tidak otomatis melatih NURZA.

## Lisensi dan privasi

[Lisensi kontribusi NURZA](LICENSE) mengizinkan belajar, mengubah dan menguji secara lokal, serta membuat fork untuk kontribusi. Distribusi mandiri dan penyediaan layanan dibatasi. Baca ketentuannya sebelum berkontribusi.

**Semua kiriman di sini bersifat publik.** Gunakan data rekaan. Hindari percakapan asli, kredensial dan dokumen internal. [Laporkan masalah keamanan secara privat](SECURITY.md).

---

[Panduan kontribusi](docs/kontribusi.md) · [Tata tertib](CODE_OF_CONDUCT.md) · [Riwayat perubahan](CHANGELOG.md) · [Privasi](https://nurza.ai.id/privasi.html)

import type { Update } from "../../shared/updates.ts";

// Perubahan web ikut saat situs diterbitkan. Rilis lama sebelum adanya umpan
// dua bahasa juga tersedia saat koneksi ke layanan rilis terputus.
export const published: Update[] = [
  {
    "product": "cli",
    "version": "0.8.0",
    "id": {
      "title": "Jalankan Laravel dan React sambil melanjutkan percakapan",
      "detail": "Buka folder aplikasi, ketik /preview atau “jalankan lokal saya mau lihat”, lalu periksa perintah sebelum memberi izin. NURZA CLI Beta menampilkan alamat lokal dan tetap menerima tugas. Laravel dengan Vite menjalankan dua server bersama. Gunakan /preview status untuk melihat alamat, /preview logs untuk memeriksa log, dan /preview stop untuk berhenti. Pasang dependensi proyek lebih dulu."
    },
    "en": {
      "title": "Run Laravel and React while you keep working",
      "detail": "Open your app folder, enter /preview or “run locally”, then review the commands before approving. NURZA CLI Beta shows the local address and stays ready for your next task. Laravel projects with Vite start both servers together. Use /preview status to see the address, /preview logs for diagnostics and /preview stop to stop the servers. Install your project dependencies first."
    },
    "date": "2026-12-31T08:49:45Z",
    "tag": "v0.8.0"
  },
  {
    date: "2026-12-31T08:34:18Z", product: "web",
    id: {
      title: "Panduan pratinjau aplikasi lokal di Terminal dan Desktop",
      detail: "Pelajari cara membuka proyek Laravel dan React, memeriksa perintah sebelum memberi izin, dan menghentikan server setelah selesai. Panduan Terminal juga menjelaskan cara melihat alamat dan log saat aplikasi berjalan."
    },
    en: {
      title: "A guide to local app previews in Terminal and Desktop",
      detail: "Learn how to open a Laravel or React project, review commands before granting permission, and stop the servers when you finish. The Terminal guide also explains how to check the local address and read logs while your app runs."
    }
  },
  {
    date: "2026-12-31T05:51:16Z", product: "web",
    id: {
      title: "Panduan NURZA Desktop Beta untuk mengedit proyek",
      detail: "Di Pasang aplikasi, pilih Panduan Desktop Beta. Buka contoh dialog izin dalam ukuran penuh untuk melihat cara meninjau edit beberapa berkas. Panduan juga menjelaskan cara membuka folder dan mengurungkan perubahan. Kode sumber tersedia untuk pengujian di Mac dengan Apple Silicon. Desktop masih dalam pengembangan dan belum memiliki penginstal publik."
    },
    en: {
      title: "Edit a project with the NURZA Desktop Beta guide",
      detail: "Select Desktop Beta guide on the Install app page. Open the full-size approval example to see how to review edits across files. The guide also covers choosing a folder and undoing changes. Source code is available to test on Apple Silicon Macs. Desktop is still in development with no public installer yet."
    }
  },
  {
    "product": "cli",
    "version": "0.7.0",
    "id": {
      "title": "Lanjutkan percakapan lama dan izinkan edit untuk satu tugas",
      "detail": "Ketik /resume atau jalankan nurza --continue untuk melanjutkan percakapan di folder proyek. Tersedia juga /rename, /compact, /context, /diff, /review, /init dan /export. Saat agen mengusulkan edit, pilih 2 untuk mengizinkan semua edit tugas itu. Perintah tetap meminta izin. Riwayat tersimpan di komputermu maksimal 30 hari dan dihapus saat nurza logout. NURZA CLI masih dalam tahap beta."
    },
    "en": {
      "title": "Continue earlier conversations and allow edits for one task",
      "detail": "Type /resume or run nurza --continue to pick up a conversation in a project folder. Also new: /rename, /compact, /context, /diff, /review, /init and /export. When the agent proposes an edit, choose 2 to allow all edits for that task. Commands still ask. History stays on your computer for up to 30 days and is deleted by nurza logout. NURZA CLI is in beta."
    },
    "date": "2026-12-31T05:49:32Z",
    "tag": "v0.7.0"
  },
  {
    "product": "cli",
    "version": "0.6.1",
    "id": {
      "title": "Buka pemakaian dan pratinjau situs tanpa menunggu agen",
      "detail": "Ketik / lalu tekan Enter untuk melihat pemakaian, bahkan saat agen bekerja. Esc menutup panel. Di folder proyek yang berisi index.html, gunakan /preview untuk melihat situs dan /preview stop untuk menutupnya. NURZA CLI masih dalam tahap beta."
    },
    "en": {
      "title": "Check usage while the agent works and preview static sites",
      "detail": "Type / and press Enter to view usage during a task. Esc closes the panel. In a project with index.html, run /preview to see your site and /preview stop to close it. NURZA CLI is in beta."
    },
    "date": "2026-12-31T05:11:57Z",
    "tag": "v0.6.1"
  },
  {
    date: "2026-12-31T05:01:00Z", product: "web",
    id: {title: "Mulai menggunakan NURZA CLI", detail: "Pilih macOS/Linux atau Windows di panel NURZA CLI, lalu salin perintah pemasangan. Jika CLI sudah terpasang, pilih Perbarui. Alamat dasar API dan panduan masuk tersedia di panel yang sama."},
    en: {title: "Get started with NURZA CLI", detail: "Choose macOS/Linux or Windows in the NURZA CLI panel and copy the installation command. If you already have the CLI, choose Update. The panel also shows the API base URL and how to sign in."},
  },
  {
    date: "2026-12-31T04:50:00Z", product: "web",
    id: {
      title: "NURZA Beta masih dalam tahap pengembangan",
      detail: "Label Beta kini terlihat di beranda dan chat. Fitur dapat berubah selama pengujian. Halaman Pasang menjelaskan cara memasang aplikasi web dan status pengembangan NURZA Desktop.",
    },
    en: {
      title: "NURZA Beta is still in development",
      detail: "The home page and chat now show the Beta label. Features may change during testing. The install page explains how to install the web app and shows the development status of NURZA Desktop.",
    },
  },
  {
    date: "2026-12-31T02:11:00Z", product: "web",
    id: {title: "Pasang NURZA di komputer atau ponsel", detail: "Pilih Pasang aplikasi di beranda atau di sidebar chat. Konfirmasikan di browser jika tersedia, atau ikuti langkah untuk perangkat Anda. Setelah terpasang, buka NURZA dari Dock, daftar aplikasi, atau layar utama."},
    en: {title: "Install NURZA on your computer or phone", detail: "Choose Install app on the home page or in the chat sidebar. Confirm in the browser if prompted, or follow the steps for your device. Open NURZA from the Dock, your apps or the home screen."},
  },
  {
    product: "cli",
    version: "0.6.0",
    id: {
      title: "Pilih proyek dan periksa pemakaian dari terminal",
      detail: "Mulai dari /folder untuk memilih proyek. Periksa batas akun dengan /usage dan atur tingkat penalaran lewat /effort low, medium, atau high. Setiap panggilan alat MCP lokal meminta izin."
    },
    en: {
      title: "Choose a project and check usage from the terminal",
      detail: "Use /folder to select a project, /usage for account limits and /effort low, medium or high for reasoning effort. Each local MCP call asks for approval."
    },
    date: "2026-12-31T02:05:30Z",
    tag: "v0.6.0"
  },
  {
    date: "2026-12-31T01:36:00Z", product: "web",
    id: {title: "Lihat pemakaian akun di Pengaturan", detail: "Buka Pengaturan → Penggunaan untuk melihat jumlah permintaan, token yang dilaporkan, dan sisa langkah agen. Estimasi ditampilkan terpisah. Halaman Pembaruan merangkum perubahan web, terminal, dan VS Code dalam dua bahasa."},
    en: {title: "Check account usage in Settings", detail: "Open Settings → Usage to see requests, reported tokens and remaining agent steps. Estimates appear separately. Updates brings together web, terminal and VS Code changes in two languages."},
  },
  {
    date: "2026-12-31T00:13:41Z",
    product: "cli",
    version: "0.5.0",
    tag: "v0.5.0",
    id: {
      title: "Chat dan agen kini punya layar sendiri",
      detail:
        "Ketik / untuk melihat perintah, gunakan Shift+Tab untuk mengganti mode agen, dan ketik /exit untuk kembali ke terminal. NURZA memilih bahasa Indonesia atau Inggris sesuai wilayah perangkat. Gunakan nurza lang untuk memeriksa pilihanmu.",
    },
    en: {
      title: "A dedicated screen for chat and the agent",
      detail:
        "Type / for commands, use Shift+Tab to switch agent modes and type /exit to return to your shell. NURZA selects Indonesian or English based on your device region. Run nurza lang to check your preference.",
    },
  },
  {
    date: "2026-12-30T23:45:01Z",
    product: "cli",
    version: "0.4.2",
    tag: "v0.4.2",
    id: {
      title: "Enter dan Ctrl+C kembali berfungsi",
      detail:
        "Di macOS dan Linux, NURZA kini memulihkan pengaturan terminal jika aplikasi sebelumnya berhenti mendadak. Enter mengirim pesan alih-alih menampilkan ^M.",
    },
    en: {
      title: "Enter and Ctrl+C work again",
      detail:
        "On macOS and Linux, NURZA restores normal typing if another program exited abruptly. Enter submits your message instead of printing ^M.",
    },
  },
  {
    date: "2026-12-30T21:33:21Z",
    product: "cli",
    version: "0.4.1",
    tag: "v0.4.1",
    id: {
      title: "Pasang dengan satu perintah",
      detail:
        "Installer tersedia untuk macOS, Linux, dan Windows PowerShell. Jalankan nurza di folder proyek, cocokkan kode di browser, lalu pilih Izinkan. Gunakan nurza update untuk memperbarui CLI.",
    },
    en: {
      title: "Install with one command",
      detail:
        "Installers are available for macOS, Linux and Windows PowerShell. Run nurza in your project, compare the code in your browser and choose Izinkan. Run nurza update to update the CLI.",
    },
  },
  {
    date: "2026-12-30T21:33:21Z",
    product: "vscode",
    version: "0.4.1",
    tag: "v0.4.1",
    id: {
      title: "Kode masuk tetap terlihat di panel agen",
      detail:
        "Buka NURZA dari bilah samping VS Code. Kamu bisa menyalin kode atau membuka kembali browser dari panel yang sama. Agen memakai sambungan CLI, terpisah dari fitur untuk kode pilihan.",
    },
    en: {
      title: "Your sign-in code stays in the agent panel",
      detail:
        "Open NURZA in the VS Code sidebar to copy the code or reopen your browser. The agent uses the CLI connection, separate from the login used for selection edits.",
    },
  },
  {
    date: "2026-12-30T20:50:49Z",
    product: "web",
    id: {
      title: "Panduan dan contoh dalam dua bahasa",
      detail:
        "Cari topik di Panduan atau buka Fitur untuk mencoba contoh pertanyaan. Contoh masuk ke kotak pesan sebagai draf. Kamu bisa mengubahnya sebelum mengirim.",
    },
    en: {
      title: "Bilingual guides and examples",
      detail:
        "Search the guides or visit Features to try a sample prompt. Examples open as drafts, so you can edit the question before sending it.",
    },
  },
];

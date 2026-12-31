import { Monitor } from 'lucide-react'
import type { Guide } from './articles'
import type { Language } from './language'

export function desktopGuide(language: Language, group: string): Guide {
  const t = (id: string, en: string) => (language === 'id' ? id : en)
  return {
    path: '/docs/desktop',
    group,
    title: 'NURZA Desktop Beta',
    icon: Monitor,
    lead: t(
      'Buka satu folder proyek, tinjau perubahan kode, lalu jalankan tes dari Ruang kode. Desktop masih dalam tahap pengembangan. Saat ini Anda dapat menguji kode sumber di Mac dengan Apple Silicon. Belum ada penginstal native untuk umum.',
      'Open one project folder, review code changes and run tests in the coding workspace. Desktop is still in development. You can test a source build on an Apple Silicon Mac. There is no public native installer yet.',
    ),
    sections: [
      {
        id: 'sumber-desktop',
        heading: t('Mulai di Mac', 'Get started on Mac'),
        body: t(
          'Gunakan petunjuk build di GitHub atau buka aplikasi Beta yang sudah Anda bangun. Memasang NURZA lewat browser tidak memberi agen akses ke folder. Untuk bekerja dari terminal, ikuti panduan CLI.',
          'Use the build instructions on GitHub or open the Beta app you built. Installing NURZA through a browser does not give the agent folder access. For terminal work, see the CLI guide.',
        ),
        steps: [
          t(
            'Di Ruang kode, pilih Pilih folder proyek atau tekan ⌘O. Periksa jalur folder dan pilih Izinkan folder. Mulai dengan proyek uji yang tersimpan di Git.',
            'In Ruang kode, select Pilih folder proyek or press ⌘O. Check the folder path and select Izinkan folder. Start with a test project saved in Git.',
          ),
          t(
            'Pilih Hubungkan akun. Jika sudah masuk di CLI, Desktop menggunakan sesi perangkat itu. Jika belum, buka browser dan cocokkan kode sebelum mengizinkan. Anda memerlukan akun NURZA terdaftar.',
            'Select Hubungkan akun. Desktop uses your signed-in CLI device session if available. Otherwise open the browser and match the code before approving. A registered NURZA account is required.',
          ),
          t(
            'Cari berkas di panel kiri. Klik nama untuk membaca isinya. Pilih Sebut di tugas untuk menambahkan jalur relatifnya ke draf.',
            'Find a file in the sidebar. Select it to read a preview. Choose Sebut di tugas to add its relative path to your draft.',
          ),
        ],
      },
      {
        id: 'ubah-berkas',
        heading: t('Ubah beberapa berkas sekaligus', 'Change multiple files together'),
        body: t(
          'Contoh tugas yang bisa Anda kirim di Ruang kode',
          'Try this task in the coding workspace',
        ),
        commands: [
          [
            t('Contoh untuk proyek uji', 'Example for a test project'),
            t(
              'Pelajari fungsi penjumlahan. Perbaiki bug, tambahkan tes untuk angka negatif di berkas baru, lalu jalankan tes dan ringkas perubahan.',
              'Inspect the addition function. Fix the bug, add tests for negative numbers in a new file, run the tests and summarize the changes.',
            ),
          ],
        ],
        items: [
          [
            'Tanya dulu',
            t(
              'Mode awal. Periksa baris merah yang dihapus dan baris hijau yang ditambahkan. Pilih Izinkan sekali atau Tolak.',
              'Default mode. Review removed lines in red and added lines in green. Approve once with Izinkan sekali or decline with Tolak.',
            ),
          ],
          [
            'Izinkan semua edit tugas ini',
            t(
              'Izinkan pembuatan, perubahan, dan penghapusan berkas teks untuk satu tugas. Setelah tugas selesai, gagal, atau dihentikan, tugas berikutnya meminta izin lagi. Perintah dan alat MCP tetap perlu izin tersendiri.',
              'Allow text files to be created, changed and deleted for one task. When it finishes, fails or stops, the next task asks again. Commands and MCP tools still require separate approval.',
            ),
          ],
          [
            'Edit langsung',
            t(
              'Simpan edit berkas secara otomatis selama mode ini dipilih. Perintah tetap perlu persetujuan.',
              'Apply file edits automatically while this mode is selected. Commands still require approval.',
            ),
          ],
          [
            'Baca saja',
            t(
              'Minta penjelasan atau rencana tanpa mengubah berkas atau menjalankan perintah.',
              'Get an explanation or a plan without editing files or running commands.',
            ),
          ],
          [
            'Otomatis',
            t(
              'Tersedia jika salinan uji dapat digunakan. Agen dapat menyimpan perubahan dan menguji kode di salinan tersebut. Akses penuh tetap memerlukan izin setiap kali.',
              'Available when a sandboxed test copy can run. The agent can apply changes and test code in that copy. Full access needs approval every time.',
            ),
          ],
        ],
      },
      {
        id: 'kendali-desktop',
        heading: t('Jeda, pemakaian dan pemulihan', 'Usage, stopping and recovery'),
        items: [
          [
            '/usage · Esc',
            t(
              'Pemakaian akun bisa dibuka saat tugas berjalan. Esc menutup panel terlebih dahulu. Jika permintaan izin terlihat, Esc menolaknya. Tanpa menu atau dialog, Esc atau tombol persegi menghentikan tugas. Perubahan yang sudah disimpan tetap ada.',
              'Open account usage during a task. Esc closes that panel first. Esc declines a visible permission request. With menus and dialogs closed, Esc or the square button stops the task. Saved changes remain on disk.',
            ),
          ],
          [
            '/undo',
            t(
              'Periksa daftar berkas sesi terakhir sebelum mengurungkan. Satu sesi dapat mencakup beberapa tugas. Berkas yang Anda edit lagi akan dilewati. Periksa perubahan di Git sebelum menyimpan hasil akhir.',
              'Check the list of files from the last session before restoring them. A session can span several tasks. Files edited again by you are skipped. Use Git to review the final changes.',
            ),
          ],
          [
            '/preview',
            t(
              'Di versi yang mendukung Laravel dan React, periksa perintah lalu beri izin untuk menjalankan server lokal. Untuk HTML statis, perbarui setelah mengedit. Periksa /preview logs atau ketik /preview stop untuk berhenti.',
              'On builds with Laravel and React support, review and approve the local server commands. Refresh static sites after edits. Check /preview logs or run /preview stop to shut it down.',
            ),
          ],
          [
            '/effort · /permissions',
            t(
              'Pilih tingkat penalaran dan izin secara terpisah. /effort high tidak memperluas izin.',
              'Choose reasoning effort and permissions separately. /effort high does not increase permissions.',
            ),
          ],
          [
            '/new · /folder',
            t(
              'Mulai percakapan baru atau pilih proyek lain. Draf dan izin otomatis direset setelah Anda mengonfirmasi.',
              'Start a fresh conversation or choose another project. Confirmation clears drafts and automatic permissions.',
            ),
          ],
        ],
      },
      {
        id: 'akses-desktop',
        heading: t('Lindungi proyek Anda', 'Protect your project'),
        body: t(
          'Saat Anda mengirim tugas, nama folder, daftar berkas, petunjuk proyek, bagian kode dan keluaran perintah yang diperlukan dapat dikirim ke NURZA dan penyedia model. Penyaringan rahasia bisa melewatkan data. Gunakan hanya proyek yang boleh dibagikan. Periksa setiap perintah dengan akses penuh dan setiap alat MCP karena keduanya dapat bekerja di luar folder. Git dan /undo tidak dapat membatalkan semua efeknya.',
          'When you submit a task, the folder name, file list, project instructions, relevant code and command output may reach NURZA and its model provider. Filters can miss secrets. Use only projects you may share. Review full-access commands and MCP tools carefully. Both can act outside the folder, and Git and /undo cannot reverse every effect.',
        ),
        related: ['/docs/terminal', '/docs/privasi'],
      },
    ],
  }
}

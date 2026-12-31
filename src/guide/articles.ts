import {
  BookOpen,
  Brain,
  CircleHelp,
  FolderOpen,
  Globe2,
  GraduationCap,
  Image,
  MessageCircle,
  Paperclip,
  PenLine,
  ShieldCheck,
  SlidersHorizontal,
  SquareTerminal,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { cli } from './cli'
import { desktopGuide } from './desktop'
import type { Language } from './language'
import type { Example } from './Reader'

export type Section = {
  id: string
  heading: string
  body?: string
  steps?: string[]
  items?: [string, string][]
  example?: Example
  related?: string[]
  commands?: [string, string][]
}

export type Guide = {
  path: string
  group: string
  title: string
  icon: LucideIcon
  lead: string
  sections: Section[]
}

// Both languages use the same routes, anchors, examples and chat modes.
function content(language: Language) {
  const t = (id: string, en: string) => (language === 'id' ? id : en)
  const start = t('Memulai', 'Getting started')
  const practice = t('Panduan praktis', 'How-to guides')
  const personal = t('Akun dan privasi', 'Account and privacy')

  const introductions: (Example & { label: string })[] = [
    { label: t('Belajar', 'Learn'), text: t('Mengapa sungai bisa berkelok?', 'Why do rivers bend?') },
    {
      label: t('Menulis', 'Write'),
      text: t('Tulis puisi tentang senja di Batanghari.', 'Write a poem about dusk on the Batanghari.'),
    },
    {
      label: t('Gambar', 'Draw'),
      text: t('Gambar perahu kecil di bawah sinar bulan.', 'Draw a small boat in the moonlight.'),
      mode: 'image',
    },
  ]

  const guides: Guide[] = [
    {
      path: '/docs',
      group: start,
      title: t('Mengenal NURZA', 'Meet NURZA'),
      icon: BookOpen,
      lead: t(
        'NURZA adalah asisten AI dari Universitas Nurdin Hamzah di Jambi. Ajak NURZA belajar, menyusun tulisan, atau mengubah ide menjadi gambar.',
        'NURZA is an AI assistant from Universitas Nurdin Hamzah in Jambi, Indonesia. Ask a question, work on a draft, or turn an idea into an image.',
      ),
      sections: [
        { id: 'contoh', heading: t('Contoh pertanyaan', 'Sample prompts') },
        {
          id: 'pilihan',
          heading: t('Panduan pilihan', 'Featured guides'),
          related: ['/docs/belajar', '/docs/menulis', '/docs/gambar', '/docs/berkas'],
        },
        {
          id: 'mulai',
          heading: t('Memulai percakapan', 'Start a conversation'),
          steps: [
            t(
              'Pilih salah satu contoh di atas atau buka chat dan tulis pertanyaan sendiri.',
              'Choose an example above, or open chat and type a question of your own.',
            ),
            t(
              'Tambahkan konteks yang penting, misalnya “Jelaskan untuk anak kelas lima”. Baca kembali pesan Anda sebelum menekan tombol kirim.',
              'Add a useful detail, such as “Explain it to a fifth grader.” Review the message before you send it.',
            ),
            t(
              'Lanjutkan di chat yang sama. Coba minta perumpamaan, soal latihan, atau penjelasan yang lebih singkat.',
              'Continue in the same chat. Ask for an analogy, a practice question, or a shorter explanation.',
            ),
          ],
          body: t(
            'Anda bisa mulai sebagai tamu. Di situs NURZA, setiap profil browser mendapat 10 pesan, termasuk pesan di chat sementara. Setelah itu, masuk atau daftar gratis untuk melanjutkan.',
            'You can start as a guest. The NURZA website allows 10 guest messages per browser profile, including temporary chats. After that, sign in or create a free account to continue.',
          ),
        },
        {
          id: 'periksa',
          heading: t('Memeriksa jawaban', 'Check the answer'),
          body: t(
            'NURZA bisa keliru. Buka sumber yang ditautkan, cocokkan angka dan tanggal, lalu periksa apakah kesimpulannya sesuai dengan isi sumber. Hindari menyertakan kata sandi atau data pribadi.',
            'NURZA can make mistakes. Open the links, check the numbers and dates, and see whether the sources support the conclusion. Keep passwords and personal information out of your messages.',
          ),
          related: ['/docs/riset', '/docs/privasi'],
        },
      ],
    },
    {
      path: '/docs/chat-pertama',
      group: start,
      title: t('Chat pertama', 'Your first chat'),
      icon: MessageCircle,
      lead: t(
        'Mulai dengan pertanyaan pendek. Beri tahu NURZA siapa yang akan membaca jawabannya dan seperti apa hasil yang Anda inginkan.',
        'Start with a short question. Tell NURZA who the answer is for and what a useful result would look like.',
      ),
      sections: [
        {
          id: 'bertanya',
          heading: t('Tulis pertanyaan', 'Write a question'),
          body: t(
            'Sebutkan topik, pembaca, dan panjang jawaban. Contoh ini meminta penjelasan singkat untuk bahan presentasi.',
            'Include your topic, audience, and preferred length. Here’s an example for a short classroom presentation.',
          ),
          example: {
            text: t(
              'Saya akan presentasi di kelas besok. Jelaskan cara kerja panel surya dalam tiga kalimat untuk siswa SMP.',
              'I’m giving a presentation tomorrow. Explain how a solar panel works in three sentences for a middle school class.',
            ),
          },
        },
        {
          id: 'mengirim',
          heading: t('Kirim pesan', 'Send a message'),
          steps: [
            t(
              'Klik Coba di chat untuk memasukkan contoh ke kolom pesan. Anda masih bisa mengubahnya.',
              'Select Try in chat to put the sample question into the message box. You can still change it.',
            ),
            t(
              'Di komputer, gunakan Shift dan Enter bersamaan untuk membuat baris baru. Tekan Enter untuk mengirim. Di ponsel, ketuk tombol panah ke atas.',
              'On a computer, hold Shift and press Enter for a new line. Press Enter to send. On a phone, tap the up arrow.',
            ),
            t(
              'Jika pertanyaannya keliru, pilih Hentikan jawaban. Gunakan ikon pensil pada pesan Anda untuk memperbaikinya.',
              'To change the question while NURZA is responding, select Hentikan jawaban to stop. Use the pencil on your message to make changes.',
            ),
          ],
        },
        {
          id: 'lanjut',
          heading: t('Lanjutkan pembahasan', 'Follow up'),
          body: t(
            'Tulis “Sekarang buat satu pertanyaan untuk teman sekelas saya” di percakapan tadi. NURZA bisa mengikuti topik sebelumnya. Pilih Obrolan baru saat ingin beralih ke topik lain.',
            'Try “Now give me a question to ask my classmates” in the same conversation. NURZA can use the earlier context. Choose Obrolan baru to start a new chat on another subject.',
          ),
        },
        {
          id: 'suara',
          heading: t('Gunakan suara', 'Use your voice'),
          body: t(
            'Jika browser mendukung dikte, ketuk mikrofon dan izinkan akses saat diminta. Ucapkan pertanyaan, hentikan dikte, lalu periksa ejaan sebelum mengirim. Pada perangkat yang mendukungnya, pilih Bacakan jawaban untuk mendengarkan hasilnya.',
            'If your browser supports dictation, tap the microphone and allow access when prompted. Speak, stop dictation, and review the text before sending. On supported devices, choose Bacakan jawaban to hear a reply.',
          ),
        },
      ],
    },
    {
      path: '/docs/mode',
      group: start,
      title: t('Mode jawaban', 'Chat modes'),
      icon: SlidersHorizontal,
      lead: t(
        'Gunakan Otomatis untuk percakapan sehari-hari. Di beranda, tekan Otomatis di sebelah klip kertas untuk memilih mode lain. Di chat, buka Lampiran dan alat lewat ikon klip kertas.',
        'Use Automatic for everyday conversations. On the home page, select Automatic next to the paperclip to switch modes. In chat, select the paperclip to open Lampiran dan alat (attachments and tools).',
      ),
      sections: [
        {
          id: 'pilih',
          heading: t('Pilih mode sesuai tujuan', 'Choose a mode'),
          items: [
            [
              t('Otomatis', 'Automatic (Otomatis)'),
              t(
                'Cocok untuk menulis, mencari ide, membuat rencana, dan bertanya tentang hal sehari-hari.',
                'Write, brainstorm, make plans, and ask everyday questions.',
              ),
            ],
            [
              t('Riset', 'Research (Riset)'),
              t(
                'Telusuri sumber web dan bandingkan keterangannya. Buka kembali rujukan untuk memeriksa isi jawaban.',
                'Search the web and compare sources. Open the links to check the answer.',
              ),
            ],
            [
              'Reasoning',
              t(
                'Uraikan soal bertahap dan lihat ringkasan langkah penyelesaiannya.',
                'Work through a problem and see a summary of the steps.',
              ),
            ],
            [
              t('Buat gambar', 'Images (Buat gambar)'),
              t(
                'Jelaskan subjek dan gaya ilustrasi. Pilihan ini muncul jika layanan gambar tersedia.',
                'Describe the subject and style you want. This option appears when image generation is available.',
              ),
            ],
            [
              'Coding',
              t(
                'Untuk membahas potongan kode, buka Lampiran dan alat, lalu pilih Lainnya dan Coding.',
                'To discuss a code sample, select the paperclip, then Lainnya and Coding.',
              ),
            ],
          ],
        },
        {
          id: 'ketelitian',
          heading: t('Atur ketelitian', 'Adjust reasoning effort'),
          body: t(
            'Buka Lampiran dan alat, lalu pilih Lainnya dan Ketelitian. Default cocok untuk pertanyaan singkat. Medium dan High memberi waktu lebih lama untuk menalar soal yang rumit. Pengaturan ini terpisah dari mode jawaban dan tidak muncul saat membuat gambar.',
            'Select the paperclip, then Lainnya and Ketelitian. Default works for short questions. Medium and High allow more time for complex problems. This setting is separate from chat modes and is hidden when creating images.',
          ),
          example: {
            mode: 'reasoning',
            text: t(
              'Saya punya waktu 90 menit untuk belajar tiga topik. Topik kedua butuh waktu dua kali lebih lama dari topik pertama. Buat dua pilihan jadwal beserta waktu istirahat dan jelaskan pembagiannya.',
              'I have 90 minutes to study three topics. The second needs twice as much time as the first. Give me two possible schedules with breaks and explain the trade-offs.',
            ),
          },
        },
        {
          id: 'ganti',
          heading: t('Kembali ke Otomatis', 'Switch back to Automatic'),
          body: t(
            'Di beranda, tekan nama mode di sebelah klip kertas dan pilih Otomatis. Di chat, tutup mode lewat tombol × di samping namanya.',
            'On the home page, select the mode next to the paperclip and choose Automatic. In chat, select the × next to the mode name to close it.',
          ),
        },
      ],
    },
    {
      path: '/docs/belajar',
      group: practice,
      title: t('Belajar', 'Learning'),
      icon: GraduationCap,
      lead: t(
        'Pahami konsep baru, lalu uji pemahaman Anda dengan latihan singkat.',
        'Explore a new idea, then test your understanding with a short exercise.',
      ),
      sections: [
        {
          id: 'tingkat',
          heading: t('Tentukan titik awal', 'Start with what you know'),
          body: t(
            'Sebutkan hal yang sudah Anda pahami dan bagian yang masih membingungkan. Analogi dari kehidupan sehari-hari bisa membantu.',
            'Tell NURZA what you understand so far and where you get stuck. Ask for an example you can try at home.',
          ),
          example: {
            text: t(
              'Saya tahu air mengalir dari tempat tinggi ke tempat rendah. Kenapa sungai bisa berkelok? Jelaskan dengan contoh yang bisa saya coba di pasir.',
              'I know water flows downhill. Why do rivers bend? Explain with an experiment I can try in the sand.',
            ),
          },
        },
        {
          id: 'latihan',
          heading: t('Latihan satu per satu', 'Practice one step at a time'),
          body: t(
            'Minta NURZA menunggu jawaban Anda sebelum memberi petunjuk. Setelah menjawab, tanyakan di langkah mana pemikiran Anda mulai keliru.',
            'Ask NURZA to wait for your answer before offering hints. Then ask which step needs a second look.',
          ),
          example: {
            text: t(
              'Latih saya membedakan erosi dan pengendapan. Beri satu soal dulu, tunggu jawaban saya, lalu berikan petunjuk jika saya salah.',
              'Help me tell erosion and deposition apart. Ask one question, wait for my answer, and give me a hint if I get it wrong.',
            ),
          },
        },
        {
          id: 'batik',
          heading: t('Belajar dari batik Jambi', 'Learn from Jambi batik'),
          body: t(
            'Dalam cerita Angso Duo, dua angsa tetap terlihat saat kain berubah warna. Gunakan perubahan itu untuk membahas cara komputer mengenali pola.',
            'In the story of Angso Duo, two geese are still visible when the fabric changes color. Use that change to explore how computers recognize patterns.',
          ),
          example: {
            text: t(
              'Komputer hanya pernah melihat motif Angso Duo pada kain biru. Bagaimana cara menguji apakah ia mengenali bentuk angsa atau hanya warna kain?',
              'A computer has only seen the Angso Duo motif on blue fabric. How could I test whether it recognizes the shape of the geese or just the color?',
            ),
          },
        },
      ],
    },
    {
      path: '/docs/menulis',
      group: practice,
      title: t('Menulis', 'Writing'),
      icon: PenLine,
      lead: t(
        'Kembangkan ide menjadi kerangka, lalu perbaiki tulisan tanpa kehilangan gaya Anda.',
        'Turn an idea into an outline and refine a draft in your own voice.',
      ),
      sections: [
        {
          id: 'kerangka',
          heading: t('Mulai dari kerangka', 'Build an outline'),
          body: t(
            'Tentukan tujuan, pembaca, dan panjang tulisan. Minta beberapa pilihan pembuka agar Anda bisa memilih arah cerita.',
            'Describe the purpose, audience, and length. Ask for a few openings so you can choose a direction for your story.',
          ),
          example: {
            text: t(
              'Buat tiga pembuka cerita pendek tentang perjalanan naik perahu di Batanghari saat senja. Gunakan sudut pandang penumpang yang baru pertama kali ke Jambi.',
              'Write three openings for a short story about a sunset boat trip on the Batanghari River. Tell it from the perspective of someone visiting Jambi for the first time.',
            ),
          },
        },
        {
          id: 'sunting',
          heading: t('Sunting draf', 'Edit a draft'),
          body: t(
            'Tempel paragraf yang ingin diperbaiki. Sebutkan bagian yang perlu dipertahankan, seperti nama tempat, istilah, atau kalimat pembuka. Samarkan informasi pribadi terlebih dahulu.',
            'Paste the paragraph you want to improve. Mention what to keep, such as a place name, a specific term, or the opening sentence. Remove personal details first.',
          ),
          example: {
            text: t(
              'Ringkas pengumuman ini menjadi dua kalimat hangat tanpa mengubah waktunya. “Kami ingin memberitahukan kepada seluruh anggota klub baca bahwa pertemuan minggu ini akan kita adakan pada Sabtu pukul sembilan pagi di taman.”',
              'Turn this announcement into two friendly sentences. Keep the time unchanged. “We would like to inform all members of the book club that this week’s meeting will take place on Saturday at nine in the morning in the park.”',
            ),
          },
        },
        {
          id: 'revisi',
          heading: t('Tinjau perubahan', 'Review the changes'),
          body: t(
            'Di chat yang sama, minta NURZA menjelaskan apa yang diubah dan alasannya. Cocokkan kembali nama, angka, dan kutipan dengan naskah asli sebelum menyalin hasilnya.',
            'In the same chat, ask NURZA what it changed and why. Check names, numbers, and quotes against your draft before copying the result.',
          ),
        },
      ],
    },
    {
      path: '/docs/gambar',
      group: practice,
      title: t('Membuat gambar', 'Creating images'),
      icon: Image,
      lead: t(
        'Gambarkan suasana, warna, dan komposisi yang Anda bayangkan dalam beberapa kalimat.',
        'Describe the mood, colors, and composition you have in mind in a few sentences.',
      ),
      sections: [
        {
          id: 'deskripsi',
          heading: t('Jelaskan gambar', 'Describe the scene'),
          body: t(
            'Buka Lampiran dan alat, lalu pilih Buat gambar. Awali dengan subjek utama, kemudian tentukan latar, pencahayaan, dan gaya. Jika menu ini belum muncul, Anda masih bisa menyiapkan deskripsi di chat biasa.',
            'Select the paperclip, then Buat gambar. Start with the main subject, then describe the setting, light, and style. If this option is unavailable, draft the description in a regular chat.',
          ),
          example: {
            mode: 'image',
            text: t(
              'Buat ilustrasi horizontal perahu kayu di Sungai Batanghari saat senja. Gunakan warna nila dan ungu, cahaya bulan keemasan, serta tekstur cetak kayu. Tanpa tulisan.',
              'Create a wide illustration of a wooden boat on the Batanghari River at dusk. Use indigo and violet, golden moonlight, and a woodblock print texture. Leave out all text.',
            ),
          },
        },
        {
          id: 'referensi',
          heading: t('Tambahkan foto referensi', 'Add a reference photo'),
          body: t(
            'Buka Lampiran dan alat, lalu pilih Tambahkan foto & file. Gunakan foto yang boleh Anda bagikan. Jelaskan bagian yang perlu dipertahankan dan apa yang ingin diubah, misalnya “Pertahankan posisi perahu dan ubah suasana menjadi pagi berkabut”.',
            'Select the paperclip, then Tambahkan foto & file. Use a photo you have permission to share. Explain what to keep and what to change, for example “Keep the boat in the same spot and change the setting to a misty morning.”',
          ),
        },
        {
          id: 'unduh',
          heading: t('Simpan hasilnya', 'Save your image'),
          body: t(
            'Tekan gambar untuk memperbesar, lalu pilih Unduh PNG. Browser menyimpan gambar hingga 24 jam. Di chat sementara, unduh sebelum menutup tab. Gambar yang disimpan di browser tidak otomatis tersedia di perangkat lain.',
            'Select the image to enlarge it and choose Unduh PNG. The browser keeps images for up to 24 hours. In a temporary chat, download before closing the tab. Local images do not automatically appear on your other devices.',
          ),
        },
      ],
    },
    {
      path: '/docs/berkas',
      group: practice,
      title: t('Membaca berkas', 'Reading files'),
      icon: Paperclip,
      lead: t(
        'Lampirkan foto atau dokumen untuk merangkum isinya dan menanyakan bagian tertentu.',
        'Attach a photo or document to get a summary or ask about a specific passage.',
      ),
      sections: [
        {
          id: 'lampiran',
          heading: t('Tambahkan lampiran', 'Attach a file'),
          steps: [
            t(
              'Buka Lampiran dan alat, lalu pilih Tambahkan foto & file. Gunakan foto PNG, JPG atau WebP, PDF, DOCX, teks, atau kode. Untuk ZIP, pilih bagian yang diperlukan di browser.',
              'Select the paperclip and choose Tambahkan foto & file. You can attach PNG, JPG, WebP, PDF, DOCX, text, or code. For ZIP archives, select the entries you need in your browser.',
            ),
            t(
              'Periksa nama berkas yang muncul di kolom pesan. Jika dokumen berisi data pribadi, samarkan dulu pada salinan terpisah.',
              'Check the filename in the message box. If the document contains personal details, remove them from a separate copy first.',
            ),
            t(
              'Tulis apa yang ingin Anda cari. Minta nomor halaman agar Anda bisa mengecek hasilnya pada dokumen asli.',
              'Write your question. Ask for page numbers so you can check the answer against the document.',
            ),
          ],
          example: {
            text: t(
              'Ringkas dokumen yang saya lampirkan dalam lima poin. Cantumkan halaman pendukung dan tandai bagian yang tidak terbaca.',
              'Summarize the attached document in five points. Include page numbers and flag any parts you couldn’t read.',
            ),
          },
        },
        {
          id: 'batas',
          heading: t('Batas ukuran berkas', 'File size limits'),
          items: [
            [
              t('Per pesan', 'Per message'),
              t(
                'Maksimal 3 lampiran dengan total 15 MB dan hingga 30 halaman teks.',
                'Up to 3 attachments totaling 15 MB and up to 30 pages of text.',
              ),
            ],
            [
              t('Foto', 'Photos'),
              t(
                'Maksimal 5 MB per foto, dengan resolusi hingga 16 megapiksel.',
                'Up to 5 MB per image, with a maximum resolution of 16 megapixels.',
              ),
            ],
            [
              t('Dokumen', 'Documents'),
              t(
                'Maksimal 10 MB per dokumen. PDF hasil pindai mungkin perlu waktu tambahan untuk mengenali teks.',
                'Up to 10 MB per document. Scanned PDFs may take longer to process.',
              ),
            ],
          ],
        },
        {
          id: 'simpan',
          heading: t('Simpan berkas asli', 'Store original files'),
          body: t(
            'Chat biasa menggunakan cuplikan teks atau foto yang diperkecil. Untuk menyimpan berkas asli, masuk dan buka Lampiran dan alat. Pilih Berkas akun, Pilih berkas, lalu Simpan ke akun. Ruang 200 MB digunakan bersama di semua perangkat. Hapus berkas di Berkas akun untuk mengosongkan ruang. Menghapus chat saja tidak menghapus berkas tersebut.',
            'A regular chat uses text excerpts or resized images. To store the original, sign in and select the paperclip. Choose Berkas akun, Pilih berkas, and Simpan ke akun. Your 200 MB of storage is shared across devices. To free space, delete the file in Berkas akun. Deleting a chat leaves separately stored files intact.',
          ),
        },
      ],
    },
    {
      path: '/docs/riset',
      group: practice,
      title: t('Riset dan sumber', 'Research and sources'),
      icon: Globe2,
      lead: t(
        'Cari rujukan, bandingkan isinya, lalu periksa kembali keterangan yang penting bagi Anda.',
        'Look up references, compare their claims, and check the details that matter to you.',
      ),
      sections: [
        {
          id: 'cari',
          heading: t('Batasi pencarian', 'Focus your search'),
          body: t(
            'Buka Lampiran dan alat, lalu pilih Riset. Sebutkan topik, tempat, rentang waktu, dan jenis sumber yang Anda butuhkan.',
            'Select the paperclip, then Riset. Include a topic, location, date range, and the kinds of sources you want.',
          ),
          example: {
            mode: 'research',
            text: t(
              'Cari dua sumber dari museum atau lembaga kebudayaan tentang motif Angso Duo Jambi. Bandingkan penjelasan keduanya dan sertakan tautan yang bisa saya buka.',
              'Find two museum or cultural institution sources on the Angso Duo motif from Jambi. Compare their explanations and provide links I can open.',
            ),
          },
        },
        {
          id: 'tautan',
          heading: t('Gunakan tautan sendiri', 'Use your own links'),
          body: t(
            'Buka Lampiran dan alat, lalu pilih Tambahkan tautan. Gunakan alamat HTTPS halaman publik yang bisa dibuka tanpa masuk. Hindari tautan dokumen privat atau tautan berisi kode akses.',
            'Select the paperclip, then Tambahkan tautan. Use an HTTPS address for a public page that opens without a sign-in. Avoid private documents and links containing access codes.',
          ),
        },
        {
          id: 'periksa',
          heading: t('Periksa rujukan', 'Verify a reference'),
          steps: [
            t(
              'Buka tautan di bawah jawaban. Periksa penulis, tanggal terbit, dan apakah pembahasannya sesuai dengan pertanyaan.',
              'Open a link under the answer. Check the author, publication date, and whether the source addresses your question.',
            ),
            t(
              'Temukan kalimat yang mendukung klaim. Periksa satu sumber lain jika tanggal atau angkanya berbeda.',
              'Find the passage that supports the claim. Check a second source if the dates or figures differ.',
            ),
            t(
              'Jika klaim tidak didukung, pilih ikon bendera di bawah jawaban dan jelaskan bagian yang perlu diperbaiki. Tinjau cuplikan sebelum mengirim laporan.',
              'If a claim lacks support, select the flag below the reply. Explain what needs correcting. Review any excerpt before sending the report.',
            ),
          ],
        },
      ],
    },
    desktopGuide(language, practice),
    {
      path: '/docs/terminal',
      group: practice,
      title: t('Terminal dan VS Code', 'Terminal and VS Code'),
      icon: SquareTerminal,
      lead: t('Mulai dengan satu folder dan satu tugas. NURZA bisa membaca kode proyek, mengusulkan perubahan, dan menjalankan tes. Gunakan hanya proyek yang boleh Anda bagikan.', 'Start with one folder and one task. NURZA can read project code, propose edits and run tests. Use only projects you are allowed to share.'),
      sections: [
        {
          id: 'pasang', heading: t('Pasang atau perbarui CLI', 'Install or update the CLI'),
          body: t('Pilih satu perintah sesuai sistem Anda. Installer mengambil program dari rilis GitHub resmi dan memeriksa checksum. Buka terminal baru setelah pemasangan. Jika sudah terpasang, cukup gunakan perintah pembaruan.', 'Choose the command for your system. The installer downloads the official GitHub release and checks its checksum. Open a new terminal after installing. Already installed? Use the update command instead.'),
          commands: [['macOS / Linux',cli.unix],['Windows PowerShell',cli.windows],[t('Perbarui', 'Update'),cli.update],[t('Periksa versi', 'Check version'),cli.version]],
        },
        {
          id: 'sambungkan', heading: t('Masuk dengan akun terdaftar', 'Sign in with a registered account'),
          steps: [t('Ketik nurza login. Untuk SSH gunakan nurza login --no-browser, lalu buka alamat yang muncul.', 'Run nurza login. For SSH, run nurza login --no-browser and open the address shown.'),t('Masuk atau daftar di nurza.ai.id. Cocokkan delapan karakter di browser dengan terminal sebelum memilih Izinkan. Kode berlaku lima menit. Tolak tautan dari orang lain.', 'Sign in or register at nurza.ai.id. Compare the eight characters shown in the browser and terminal before selecting Izinkan (Allow). Codes expire in five minutes. Reject links sent by others.'), t('Periksa sambungan dengan nurza status. Gunakan nurza logout atau cabut perangkat di pengaturan web. Sambungan berlaku maksimal 30 hari dan berakhir lebih awal jika sesi web berakhir.', 'Check the connection with nurza status. Run nurza logout or revoke the device in web settings. Access lasts up to 30 days or until the approving web session ends, whichever comes first.')],
        },
        {
          id: 'dasar-cli', heading: t('Perintah dasar dan alamat API', 'Basic commands and API address'),
          body: t('NURZA CLI ditulis dalam Rust. Alamat dasar API sudah diatur di dalam aplikasi. Anda cukup masuk dengan akun NURZA melalui browser. Gunakan perintah berikut di terminal. Setelah layar NURZA terbuka, ketik / untuk melihat perintah dalam sesi.', 'NURZA CLI is written in Rust. The API base URL is built in. Sign in with your NURZA account in the browser. Run these commands in your shell. Once NURZA opens, type / to see in-session commands.'),
          items: [['Base URL', cli.baseURL], ['nurza chat', t('Mulai chat tanpa membaca folder.', 'Start a chat without reading the folder.')],['nurza', t('Buka agen dari folder proyek.', 'Open the agent from a project folder.')],['nurza usage', t('Periksa token dan batas akun.', 'Check token usage and account limits.')],['nurza --help', t('Tampilkan daftar perintah.', 'Show available commands.')]],
        },
        {
          id: 'menu-cli', heading: t('Menu perintah dan pemakaian', 'Command menu and usage'),
          body: t('Sejak NURZA CLI 0.6.1, ketik / lalu tekan Enter untuk membuka pemakaian akun. Panel ini tetap bisa dibuka saat agen bekerja. Gunakan panah untuk menggulir, lalu Esc untuk menutup panel. Di menu perintah, tombol panah memilih perintah dan Tab melengkapi namanya.', 'Since NURZA CLI 0.6.1, type / and press Enter to open account usage, even while the agent is working. Scroll with the arrow keys and press Esc to close the panel. In the command menu, the arrow keys select a command and Tab completes its name.'),
          commands: [[t('Di dalam NURZA', 'Inside NURZA'),'/usage'],[t('Di terminal biasa', 'In your shell'),'nurza usage']],
        },
        {
          id: 'preview', heading: t('Melihat situs lokal dengan /preview', 'Preview a local site with /preview'),
          body: t('Buka nurza di folder aplikasi. Jalankan /preview dan buka alamat 127.0.0.1 beserta port yang ditampilkan. Anda bisa langsung memberi tugas berikutnya. Mulai CLI 0.8 Beta, Anda juga bisa mengetik “jalankan lokal saya mau lihat”.', 'Open nurza in the app folder. Run /preview and open the displayed 127.0.0.1 address with its port. You can give the agent another task right away. Starting with CLI 0.8 Beta, you can also type “run locally”.'),
          commands: [
            [t('Buka atau perbarui', 'Open or refresh'), '/preview'],
            [t('Lihat alamat', 'Show address'), '/preview status'],
            [t('Periksa log', 'Check logs'), '/preview logs'],
            [t('Hentikan', 'Stop'), '/preview stop'],
          ],
          steps: [
            t('CLI 0.8 Beta mengenali Laravel, React, Vue dan Svelte dengan Vite, Next.js, Astro, Angular, Django dan PHP dengan public/index.php. Pasang dependensi proyek terlebih dahulu.', 'CLI 0.8 Beta detects Laravel, React, Vue and Svelte with Vite, Next.js, Astro, Angular, Django and PHP with public/index.php. Install your project dependencies first.'),
            t('Untuk Laravel dengan Vite, periksa kedua perintah lalu buka alamat Laravel. Kode berjalan dengan akses akun Anda dan dapat membaca .env atau memakai basis data. Beri izin hanya untuk proyek tepercaya.', 'For Laravel with Vite, review both commands and open the Laravel address. Code runs with your account access and can read .env or use a database. Only approve trusted projects.'),
            t('Sejak 0.6.1, situs statis memakai salinan index.html dan aset web hingga 64 MiB. Jalankan /preview lagi setelah mengedit, lalu muat ulang browser.', 'Since 0.6.1, static sites use a snapshot of index.html and up to 64 MiB of web assets. Run /preview again after edits, then reload the browser.'),
            t('NURZA memilih port lain jika port tujuan sibuk. Aplikasi lain di komputer ini bisa membuka alamat lokal. Pindah proyek atau keluar dari CLI juga menghentikan pratinjau.', 'NURZA picks another port if the requested port is busy. Other apps on your computer can access the local address. Switching projects or exiting the CLI also stops the preview.'),
          ],
        },
        {
          id: 'proyek', heading: t('Dari chat ke folder proyek', 'From chat to a project folder'),
          body: t('Di direktori pengguna, nurza membuka chat tanpa membaca berkas. Di folder proyek, nurza membuka agen. Dari layar chat versi 0.6.0 atau lebih baru, tulis /folder diikuti jalur proyek tanpa tanda kutip. Ganti contoh di bawah dengan lokasi folder Anda. Pergantian folder memulai sesi baru dalam mode tanya dulu.', 'At home, nurza opens chat without reading files. Inside a project, it opens the agent. In the full-screen chat from 0.6.0, type /folder followed by a project path without shell quotes. Replace the example with your own path. Switching folders starts a fresh session in ask mode.'),
          commands: [['macOS / Linux','/folder ~/Projects/shop'],['Windows',String.raw`/folder C:\Projects\shop`],[t('Periksa akses', 'Check access'),'/permissions']],
          steps:[t('Simpan pekerjaan di Git. Periksa lokasi yang ditampilkan sebelum mempercayai folder. Jangan gunakan direktori pengguna atau akar drive sebagai proyek.', 'Commit your work. Review the path before trusting the folder. Do not use your entire home folder or a drive root.'),t('Coba tugas “Jelaskan struktur proyek dan cara menjalankan tes”. Setelah itu minta perbaikan kecil dan periksa perbedaannya.', 'Try “Explain the project structure and how to run tests”. Then request a small fix and review the diff.')],
        },
        {
          id: 'izin-agen', heading:t('Izin dan pembatalan', 'Permissions and undo'),
          items:[['/status · /permissions',t('Lihat versi, folder, mode, dan batas perintah. Akses hanya untuk sesi yang dipilih, bukan seluruh komputer.', 'Check the version, folder, mode and command restrictions. Project access is not unrestricted computer access.')],['/rencana · /plan',t('Baca dan susun rencana tanpa mengubah berkas, menjalankan perintah, atau memanggil MCP.', 'Read and plan without edits, commands or MCP calls.')],['/tanya · /ask',t('Periksa perbedaan dan setujui tiap perubahan atau perintah. Pilih dengan panah, lalu Enter. Esc menolak.', 'Review the diff and approve each change or command. Use the arrows and Enter. Esc refuses.')],['/edit · /auto',t('Keduanya langsung mengedit. /edit menanyakan perintah. /auto dapat menjalankan perintah di salinan uji macOS. Perintah berakses penuh dan setiap perintah di Windows atau Linux selalu meminta izin.', 'Both apply edits immediately. /edit asks before commands. /auto can run commands in a macOS test copy. Full-access commands and every command on Windows or Linux still ask.')],['/undo · nurza undo',t('Pulihkan sesi terakhir dari folder yang sama. Berkas yang berubah lagi dilewati. Berkas besar, berkas yang diabaikan Git dan efek di luar kode tidak selalu bisa dikembalikan.', 'Restore the latest session from the same folder. Later edits are skipped. Large or ignored files and side effects outside the source tree may not be recoverable.')]],
          body:t('Nama berkas, bagian kode dan keluaran alat yang diperlukan dapat dikirim ke NURZA dan penyedia model. Penyaring rahasia tidak sempurna. Jangan sertakan kredensial atau data pribadi.', 'File names, selected code and tool output may be sent to NURZA and the model provider. Secret filtering is not perfect. Do not include credentials or personal data.'),
        },
        {
          id: 'edit-tugas',
          heading: t('Izinkan semua edit untuk satu tugas', 'Allow all edits for one task'),
          body: t(
            'Di CLI Beta 0.7.0, buka folder proyek dan gunakan /tanya. Saat agen mengusulkan perubahan teks, periksa nama berkas dan baris yang berubah. Pilih dengan panah dan Enter atau tekan nomor pilihan.',
            'In CLI Beta 0.7.0, open your project and use /ask. When the agent proposes a text edit, check the file name and changed lines. Use the arrows and Enter or press the option number.',
          ),
          items: [
            ['1', t('Izinkan perubahan yang sedang ditampilkan saja.', 'Approve only the change on screen.')],
            ['2', t('Izinkan semua edit tugas ini. Agen dapat membuat, mengubah dan menghapus beberapa berkas teks dalam proyek. Izin berakhir saat tugas selesai, gagal atau dihentikan. Tugas dalam antrean akan meminta izin lagi.', 'Allow all edits for this task. The agent can create, change and delete multiple text files in the project. Permission expires on completion, error or stop. Queued tasks ask again.')],
            ['3 · Esc', t('Tolak perubahan. Saat /usage masih terbuka, Esc menutup panel itu dahulu.', 'Decline the edit. With /usage open, Esc closes that panel first.')],
            ['--plain', t('Ketik k untuk satu tugas atau s untuk seluruh sesi pada pertanyaan edit. Perintah, penerapan hasil dari salinan uji dan MCP meminta izin tersendiri.', 'At an edit prompt, type k for one task or s for the session. Commands, importing results from a test copy and MCP ask separately.')],
          ],
        },
        {
          id: 'riwayat-cli',
          heading: t('Lanjutkan tugas dengan /resume', 'Continue a task with /resume'),
          body: t(
            'Riwayat agen terminal dipisahkan menurut folder dan sambungan perangkat. Saat beralih lewat /resume, Edit dan Otomatis kembali ke Tanya dulu. Mode baca saja tetap membatasi agen. Izin perintah dan edit satu tugas tidak disimpan.',
            'Terminal agent history is separated by folder and device sign-in. Using /resume resets Edit and Auto to Ask. Plan stays read-only. Command approvals and one-task edit permissions are never saved.',
          ),
          steps: [
            t('Dari shell, jalankan nurza --continue untuk percakapan terbaru atau nurza --resume untuk memilih. Gunakan nurza sessions setelah masuk untuk melihat ID, lalu jalankan nurza --resume diikuti ID yang Anda pilih.', 'In the shell, run nurza --continue for the latest conversation or nurza --resume to choose. After signing in, use nurza sessions to list IDs and pass the chosen ID to nurza --resume.'),
            t('Di dalam agen, ketik /resume, cari judul, lalu tekan Enter. Tekan Ctrl+D dua kali pada percakapan yang dipilih untuk menghapusnya. Periksa ulang berkas sebelum melanjutkan karena isinya bisa berubah.', 'In the agent, enter /resume, search by title and press Enter. Press Ctrl+D twice on a selected conversation to delete it. Files may have changed since your last visit.'),
          ],
          items: [
            ['/rename · /clear', t('Tambahkan nama setelah /rename. /clear atau /new memulai percakapan baru dan menyimpan yang lama di /resume jika riwayat aktif.', 'Add a name after /rename. With history enabled, /clear or /new starts fresh and keeps the previous conversation in /resume.')],
            ['/context · /compact', t('Lihat kapasitas konteks atau ringkas percakapan. /compact memakai satu langkah agen. Versi lengkap tetap ada di /resume jika riwayat aktif.', 'Check context usage or summarize a conversation. /compact uses one agent step. With history enabled, the full version remains in /resume.')],
            ['/diff · /review', t('Lihat berkas yang berubah atau minta ulasan perubahan Git yang belum di-commit. /review mengirim perbedaan kode ke layanan dan memakai langkah agen. Agen dapat membaca berkas tanpa mengedit atau menjalankan perintah.', 'List changed files or request a review of uncommitted Git changes. /review sends the diff to the service and uses agent steps. The agent can read files without editing or running commands.')],
            ['/init · /export', t('Minta agen membuat atau memperbarui AGENTS.md, atau ekspor percakapan ke nurza-ID.md di proyek. Periksa isi hasil ekspor sebelum membagikannya.', 'Ask the agent to create or update AGENTS.md, or export the conversation to nurza-ID.md in the project. Review the export before sharing it.')],
          ],
        },
        {
          id: 'privasi-cli',
          heading: t('Kelola riwayat lokal', 'Manage local history'),
          body: t(
            'CLI menyimpan hingga 30 percakapan per folder selama paling lama 30 hari di ~/.nurza/sessions. Pesan, bagian kode dan keluaran perintah dapat tersimpan. Tetapkan NURZA_NO_HISTORY=1 sebelum menjalankan CLI untuk menonaktifkan penyimpanan. Chat biasa, Desktop dan panel VS Code tidak memakai riwayat ini.',
            'The CLI stores up to 30 conversations per folder for up to 30 days in ~/.nurza/sessions. Messages, code excerpts and command output can be saved. Set NURZA_NO_HISTORY=1 before starting the CLI to disable saving. Regular chat, Desktop and the VS Code panel do not use this history.',
          ),
          items: [
            ['nurza sessions clear', t('Hapus riwayat semua folder setelah konfirmasi. Opsi --yes melewati konfirmasi.', 'Clear history across all folders after confirmation. The --yes option skips confirmation.')],
            ['nurza logout', t('Keluar dari perangkat dan hapus semua riwayat lokal CLI. Login baru dimulai dengan daftar kosong. Mencabut akses di web atau membiarkannya kedaluwarsa tidak langsung menghapus berkas yang tersimpan di komputer.', 'Sign out and delete all local CLI history. A new sign-in starts with an empty list. Revoking access on the web or letting it expire does not immediately erase the files on your computer.')],
          ],
        },
        {
          id:'usaha', heading:t('Mengatur penalaran dengan /effort','Set reasoning effort with /effort'),
          body:t('Tingkat ini berlaku untuk permintaan berikutnya di sesi yang sama, bukan untuk izin berkas. Chat terminal mulai dari low, agen dari medium. Dukungan dan kecepatan bergantung pada model.', 'The choice affects subsequent requests in this session, not file permissions. Terminal chat starts at low and the agent at medium. Support and speed depend on the model.'),
          commands:[[t('Tugas singkat','Short tasks'),'/effort low'],[t('Pemrograman umum','Everyday coding'),'/effort medium'],[t('Analisis lebih mendalam','Deeper analysis'),'/effort high']],
        },
        {
          id:'pemakaian',heading:t('Membaca laporan /usage','Read your /usage report'),
          body:t('Ketik /usage di NURZA, nurza usage di shell, atau buka Pengaturan → Penggunaan. Laporan mencakup hari ini dan 30 hari kalender terakhir (WIB), sejak pencatatan diaktifkan. Satu tugas dapat memerlukan beberapa permintaan. Ini bukan tagihan.', 'Type /usage inside NURZA, run nurza usage in your shell, or open Settings → Usage. Reports cover today and the last 30 calendar days (Jakarta time), starting when accounting was enabled. A task can take multiple requests. This is not a bill.'),
          items:[[t('Batas agen','Agent limits'),t('300 langkah per jam dan 1.200 per 24 jam untuk satu akun. Keduanya dimulai dari permintaan pertama dalam periode masing-masing. Periksa sisa dan jam reset sebelum melanjutkan.', '300 steps per hour and 1,200 per 24 hours per account. Each window starts at its first request. Check remaining steps and reset times before continuing.')],[t('Token','Tokens'),t('Token yang dilaporkan dipisahkan dari estimasi. Tanpa laporan berarti tidak ada jumlah yang bisa dipastikan, bukan berarti pemakaian nol.', 'Reported token counts are separate from estimates. Unreported means the count is unknown, not zero usage.')],[t('Privasi','Privacy'),t('Ringkasan per akun dapat dilihat pemilik akun dan pengelola berwenang. Ringkasan tidak memuat teks percakapan, nama berkas, atau kode proyek.', 'The account holder and authorized administrators can view aggregates, not chat text, file names or source code in the report.')]],
        },
        {
          id:'editor',heading:t('Menggunakan VS Code','Use VS Code'),
          steps:[t('Pasang CLI dan unduh nurza-vscode.vsix dari GitHub Releases. Di Extensions pilih Install from VSIX, lalu muat ulang jendela.', 'Install the CLI and download nurza-vscode.vsix from GitHub Releases. In Extensions select Install from VSIX and reload the window.'),t('Di folder lokal tepercaya, pilih ikon NURZA atau jalankan NURZA: Buka agen. Agen panel menggunakan login CLI. Periksa izin, lalu tinjau perubahan lewat Buka perbandingan.', 'In a trusted local folder, select the NURZA icon or run NURZA: Buka agen. The panel uses the CLI login. Review permissions and open the comparison before approving.'),t('Untuk satu cuplikan, gunakan NURZA: Masuk, sorot kode, lalu NURZA: Ubah kode pilihan. Sambungan ini terpisah dari CLI. Perintah garis miring di panduan ini ditujukan untuk terminal.', 'For one selection, use NURZA: Masuk, highlight code, then choose NURZA: Ubah kode pilihan. This connection is separate. The slash commands here are for the terminal.')],
        },
        {
          id:'mcp',heading:t('Alat MCP lokal','Local MCP tools'),
          body:t('Opsional, khusus agen. Buat ~/.nurza/mcp.json sendiri. Contoh berikut bukan perintah shell. Ganti jalurnya dengan program stdio tepercaya di luar proyek, lalu buka ulang agen dan periksa /mcp. Nama yang tercantum berarti tersedia, bukan sudah berjalan.', 'Optional, agent only. Create ~/.nurza/mcp.json yourself. The example is not a shell command. Replace the path with a trusted stdio executable outside the project, restart the agent and check /mcp. Listed names mean configured, not running.'),
          commands:[['~/.nurza/mcp.json','{"mcpServers":{"docs":{"command":"/absolute/path/to/docs-server","args":[]}}}']],
          items:[[t('Sebelum mengizinkan','Before approval'),t('Setiap pencarian dan panggilan alat memerlukan izin, termasuk di /auto. Program berjalan dengan hak pengguna di luar sandbox, dalam folder sementara. Nama server, skema alat dan hasil teks dapat dikirim ke model. Jangan simpan rahasia di argumen.', 'Every discovery and tool call requires permission, even in /auto. The executable runs as your user outside the sandbox in a temporary folder. Aliases, schemas and text results may reach the model. Never include secrets in arguments.')],[t('Batas dukungan','Supported scope'),t('Hanya alat stdio lokal. Belum mendukung HTTP jarak jauh, OAuth, sesi persisten, resource atau prompt MCP.', 'Local stdio tools only. Remote HTTP, OAuth, persistent sessions, resources and MCP prompts are not supported.')]],
        },
        {
          id:'pintasan-terminal',heading:t('Pintasan dan pemecahan masalah','Shortcuts and troubleshooting'),
          items:[['/ · /bantuan · /help',t('Tampilkan menu. Enter mengirim, Ctrl+J membuat baris baru, Shift+Tab mengganti mode. Esc menutup menu, menolak izin yang terlihat, atau menghentikan tugas saat tidak ada panel terbuka. /exit untuk keluar.', 'Open the menu. Enter sends, Ctrl+J inserts a newline, Shift+Tab switches mode. Esc closes a menu, refuses a visible prompt or stops work when no panel is open. /exit quits.')],['nurza lang id · en · auto',t('Jalankan nurza lang id atau nurza lang en di shell untuk menyimpan bahasa. nurza lang auto mengikuti wilayah perangkat tanpa GPS. Jika layar bermasalah, coba nurza --plain.', 'In your shell, run nurza lang id or nurza lang en to save a language. nurza lang auto uses local settings without GPS. Try nurza --plain for a simpler display.')],[t('Perintah tidak ditemukan','Command not found'),t('Buka terminal baru. Periksa lokasi dengan which -a nurza di macOS/Linux atau Get-Command nurza -All di PowerShell. Jika login berakhir, jalankan nurza login lagi.', 'Start a new terminal. Check which -a nurza on macOS/Linux or Get-Command nurza -All in PowerShell. Run nurza login again if your connection expired.')]],
          related:['/docs/akun','/docs/privasi'],
        },
      ],
    },
    {
      path: '/docs/riwayat',
      group: personal,
      title: t('Riwayat dan proyek', 'History and projects'),
      icon: FolderOpen,
      lead: t(
        'Temukan kembali percakapan penting dan kelompokkan chat yang membahas pekerjaan yang sama.',
        'Find an important conversation or group chats that belong to the same project.',
      ),
      sections: [
        {
          id: 'cari',
          heading: t('Temukan chat lama', 'Find an earlier chat'),
          body: t(
            'Buka bilah samping, pilih ikon Cari chat, lalu ketik kata dari judul atau isi pesan. Di komputer, tekan Ctrl K atau ⌘ K pada halaman chat. Di panduan, pintasan yang sama mencari topik bantuan.',
            'Open the sidebar, choose Cari chat, and type a word from a title or message. On a computer, press Ctrl K or ⌘ K in chat. In the guides, the same shortcut searches help topics.',
          ),
        },
        {
          id: 'kelola',
          heading: t('Atur percakapan', 'Organize your chats'),
          items: [
            [
              t('Sematkan', 'Pin'),
              t(
                'Buka menu tiga titik di samping judul chat lalu pilih Sematkan agar percakapan mudah ditemukan.',
                'Open the three-dot menu next to a chat title and select Sematkan for quick access.',
              ),
            ],
            [
              t('Pindahkan ke proyek', 'Move to a project'),
              t(
                'Pilih proyek yang sudah ada atau buat nama baru, misalnya “Pameran kelas”.',
                'Select Pindahkan ke proyek. Choose an existing project or give a new one a name, such as “Class exhibition”.',
              ),
            ],
            [
              t('Unduh chat', 'Download'),
              t(
                'Simpan salinan teks percakapan dalam format Markdown. Unduh gambar secara terpisah.',
                'Select Unduh chat to save a Markdown copy of the conversation text. Download images separately.',
              ),
            ],
          ],
        },
        {
          id: 'tersimpan',
          heading: t('Tandai jawaban', 'Bookmark an answer'),
          body: t(
            'Tekan ikon penanda di bawah jawaban yang ingin Anda baca lagi. Buka Tersimpan dari bilah samping untuk kembali ke pesan tersebut.',
            'Select the bookmark below a reply to save it. Open Tersimpan in the sidebar to return to that message.',
          ),
        },
      ],
    },
    {
      path: '/docs/akun',
      group: personal,
      title: t('Akun dan akses', 'Account access'),
      icon: UserRound,
      lead: t(
        'Mulai sebagai tamu atau masuk untuk membuka riwayat percakapan di beberapa perangkat.',
        'Start as a guest, or sign in to open your conversation history on other devices.',
      ),
      sections: [
        {
          id: 'tamu',
          heading: t('Menggunakan chat tamu', 'Use guest chat'),
          body: t(
            'Di situs NURZA, tamu mendapatkan 10 pesan per profil browser. Chat sementara ikut dihitung. Menghapus riwayat tidak menambah jatah pesan. Riwayat tamu hanya tersedia di browser yang digunakan.',
            'The NURZA website allows 10 guest messages per browser profile. Temporary chats count toward this limit. Deleting your history does not reset the allowance. Guest history stays in that browser.',
          ),
        },
        {
          id: 'masuk',
          heading: t('Daftar atau masuk', 'Sign up or sign in'),
          steps: [
            t(
              'Pilih Daftar gratis untuk akun baru atau Masuk jika sudah punya akun.',
              'Select Daftar gratis to create a free account or Masuk if you already have one.',
            ),
            t(
              'Pilih metode yang tersedia dan ikuti petunjuk di layar. Jika memakai email, periksa juga folder spam dan pastikan alamatnya benar.',
              'Choose an available sign-in method and follow the instructions. If using email, check your spam folder and make sure you entered the correct address.',
            ),
            t(
              'Ketika mendaftar, Anda bisa memilih untuk memindahkan riwayat teks tamu dari browser ini. Periksa dahulu isinya jika memakai perangkat bersama.',
              'When signing up, you can move your guest chat text from this browser. Review the conversations first if you share the device.',
            ),
          ],
        },
        {
          id: 'profil',
          heading: t('Ubah nama dan foto', 'Change your name and picture'),
          body: t(
            'Di chat, pilih nama Anda lalu Profil. Pilih ikon pensil untuk menyunting nama tampilan atau nama pengguna. Nama pengguna profil tidak mengubah cara masuk. Pilih Ubah foto untuk mengunggah gambar atau mengganti warna inisial.',
            'In chat, select your name and open Profile. Use the pencil to change your display name or username. The profile username is independent of your login. Select Edit photo to upload a picture or change the color of your initial.',
          ),
        },
        {
          id: 'personalisasi',
          heading: t('Pilih cara NURZA menjawab', 'Customize replies'),
          body: t(
            'Buka Pengaturan lalu Personalisasi. Anda dapat memberi tahu NURZA nama panggilan, pekerjaan, atau cara menjelaskan yang Anda sukai. Aktifkan Gunakan personalisasi untuk memakai pilihan tersebut di chat teks biasa. Anda dapat menonaktifkannya tanpa menghapus isian.',
            'Open Settings and choose Personalization. Add a nickname, occupation, or instructions for how to explain things. Turn on Use personalization for regular text chats. You can turn it off without erasing the fields.',
          ),
        },
        {
          id: 'perangkat',
          heading: t('Periksa perangkat aktif', 'Review active devices'),
          body: t(
            'Di Pengaturan, pilih Keamanan dan login lalu Kelola perangkat. Pilih Keluar pada perangkat yang sudah tidak digunakan. Jika masuk dengan kata sandi, Anda juga dapat menggantinya di halaman ini. Jangan bagikan kode masuk atau pemulihan.',
            'In Settings, open Security and login, then Manage devices. Sign out of devices you no longer use. If you sign in with a password, you can change it here, too. Keep login and recovery codes private.',
          ),
        },
      ],
    },
    {
      path: '/docs/memori',
      group: personal,
      title: t('Memori dan offline', 'Memory and offline'),
      icon: Brain,
      lead: t(
        'Atur preferensi yang NURZA ingat dan simpan salinan teks untuk dibaca tanpa internet.',
        'Control which preferences NURZA remembers and keep a copy of your chats to read offline.',
      ),
      sections: [
        {
          id: 'preferensi',
          heading: t('Atur memori', 'Manage memory'),
          body: t(
            'Setelah masuk, buka Pengaturan, pilih Personalisasi lalu Memori & akses offline. Di bagian Catatan untuk NURZA, Anda dapat meninjau, mengubah, atau menghapus catatan.',
            'After signing in, open Settings, choose Personalization and select Memory and offline access. Review, edit, or remove notes under Notes for NURZA.',
          ),
          items: [
            [
              t('Tanya dulu', 'Ask first (Tanya dulu)'),
              t(
                'Tinjau usulan catatan sebelum menyimpannya.',
                'Review a suggested note before saving it.',
              ),
            ],
            [
              t('Simpan otomatis', 'Save automatically'),
              t(
                'Simpan preferensi yang dikenali, misalnya kebiasaan meminta jawaban pendek.',
                'Select Simpan otomatis to save recognized preferences, such as a request for short answers.',
              ),
            ],
            [
              t('Nonaktif', 'Off (Nonaktif)'),
              t(
                'Hentikan penggunaan memori. Periksa catatan tersimpan jika Anda juga ingin menghapusnya.',
                'Stop using memory. Review your existing notes separately if you want to delete them.',
              ),
            ],
          ],
        },
        {
          id: 'offline',
          heading: t('Baca saat offline', 'Read offline'),
          body: t(
            'Pada perangkat pribadi, buat frasa offline minimal 12 karakter dan pilih Simpan offline. Hingga 10 chat terakhir tersedia sebagai salinan teks terenkripsi selama 24 jam. Lampiran dan chat sementara tidak ikut tersimpan. Anda tetap memerlukan internet untuk meminta jawaban baru.',
            'On a personal device, set a passphrase of at least 12 characters and choose Simpan offline. An encrypted text copy of up to 10 recent chats is available for 24 hours. Attachments and temporary chats are excluded. You still need an internet connection for new answers.',
          ),
        },
        {
          id: 'hapus',
          heading: t('Hapus atau perbarui salinan', 'Update or remove a copy'),
          body: t(
            'Gunakan Hapus salinan untuk menghapus teks offline dari perangkat ini. Frasa yang hilang tidak bisa dipulihkan. Saat kembali online, buat salinan baru dengan frasa yang Anda ingat.',
            'Choose Hapus salinan to remove the offline copy on this device. A lost passphrase cannot be recovered. When you reconnect, create a fresh copy with a passphrase you remember.',
          ),
        },
      ],
    },
    {
      path: '/docs/privasi',
      group: personal,
      title: t('Privasi chat', 'Chat privacy'),
      icon: ShieldCheck,
      lead: t(
        'Pilih kapan ingin menyimpan riwayat dan periksa informasi yang Anda bagikan.',
        'Decide when to keep a conversation and review the information you share.',
      ),
      sections: [
        {
          id: 'sementara',
          heading: t('Chat sementara', 'Temporary chats'),
          body: t(
            'Pilih Chat sementara di bagian atas chat. Percakapan ini tidak masuk riwayat dan tidak menggunakan memori. Isinya akan hilang ketika Anda meninggalkannya atau memuat ulang halaman. Unduh gambar yang ingin disimpan terlebih dahulu.',
            'Select Chat sementara at the top of the chat. The conversation stays out of your history and does not use memory. It disappears when you leave it or reload the page. Download any images first.',
          ),
        },
        {
          id: 'data',
          heading: t('Data yang diproses', 'What gets processed'),
          body: t(
            'Penyedia AI memproses pesan, konteks, dan lampiran yang diperlukan untuk menjawab, termasuk dalam chat sementara. Pencarian web dapat mengirim kata kunci ke mesin pencari. Samarkan informasi sensitif dan hindari membagikan data pribadi.',
            'AI providers process the messages, context, and attachments needed to answer your question, including in temporary chats. Web searches may send keywords to a search engine. Leave out sensitive and personal details.',
          ),
        },
        {
          id: 'hapus',
          heading: t('Hapus percakapan', 'Delete a conversation'),
          body: t(
            'Buka menu tiga titik di samping judul chat, pilih Hapus chat, lalu periksa kembali judul sebelum mengonfirmasi. Berkas yang Anda simpan ke akun harus dihapus terpisah melalui Berkas akun.',
            'Open the three-dot menu next to a chat title, select Hapus chat, and check the title before confirming. Manage files saved to your account separately in Berkas akun.',
          ),
        },
      ],
    },
    {
      path: '/docs/bantuan',
      group: t('Bantuan', 'Help'),
      title: t('Pertanyaan umum', 'Common questions'),
      icon: CircleHelp,
      lead: t(
        'Temukan langkah singkat jika pesan, lampiran, atau hasil gambar belum muncul.',
        'Find out what to do when a message, attachment, or image doesn’t appear.',
      ),
      sections: [
        {
          id: 'pesan',
          heading: t('Kenapa pesan belum terkirim?', 'Why won’t my message send?'),
          body: t(
            'Periksa koneksi dan tunggu hingga NURZA selesai membaca lampiran. Jika ada peringatan batas chat tamu, masuk atau daftar untuk melanjutkan. Salin draf penting sebelum memuat ulang halaman.',
            'Check your connection and wait for NURZA to finish reading the attachment. If you’ve reached the guest limit, sign in or create an account. Copy important drafts before reloading.',
          ),
        },
        {
          id: 'pdf',
          heading: t('Mengapa PDF sulit dibaca?', 'Why is a PDF hard to read?'),
          body: t(
            'PDF hasil pindai perlu pengenalan teks. Coba pilih beberapa halaman yang lebih jelas atau lampirkan versi dengan teks yang bisa diseleksi. Cocokkan kembali nama dan angka dengan dokumen asli.',
            'Scanned pages require text recognition. Try a few clearer pages or attach a version with selectable text. Check names and numbers against the original.',
          ),
        },
        {
          id: 'gambar',
          heading: t('Mengapa gambar saya hilang?', 'Where did my image go?'),
          body: t(
            'Gambar tersedia sementara di browser tempat Anda membuatnya. Jika masih terbuka di perangkat asal, pilih Unduh PNG. Gambar di chat sementara hanya tersedia di tab tersebut.',
            'Images are stored temporarily in the browser that created them. If the image is still open there, select Unduh PNG. A temporary chat image is only available in its original tab.',
          ),
        },
        {
          id: 'lapor',
          heading: t('Bagaimana melaporkan jawaban?', 'How do I report a reply?'),
          body: t(
            'Tekan ikon bendera di bawah jawaban dan pilih alasan laporan. Sertakan keterangan seperlunya. Jika ingin menyertakan cuplikan, hapus dahulu informasi pribadi sebelum mengirim.',
            'Select the flag under the reply and choose a reason. Include only the details needed to explain the problem. Remove any personal information from the excerpt before submitting.',
          ),
        },
      ],
    },
  ]
  return { introductions, guides, groups: [...new Set(guides.map((guide) => guide.group))] }
}

export const library = { id: content('id'), en: content('en') }

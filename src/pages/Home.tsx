import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  Image,
  MessagesSquare,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import { InstallLink } from '../components/InstallLink'
import { Brand, University } from '../components/Brand'
import { Composer, Suggestions } from '../components/chat/Composer'
import { Current } from '../components/Current'
import type { Common } from '../chat/useSession'
import { Film } from '../vision/Film'
import { Story } from '../vision/Story'
import { team } from '../vision/team'
import { Reader } from '../guide/Reader'
import { useLabels, type ReaderLanguage } from '../guide/language'
import campus from '../assets/kampus-senja.webp'
import river from '../assets/batanghari.webp'

function Questions({ accounts }: { accounts: boolean }) {
  const labels = useLabels()
  const t = (id: string, en: string) => (labels.lang === 'id' ? id : en)
  const [active, select] = useState('')
  const questions = [
    {
      path: 'chat-pertama',
      icon: MessagesSquare,
      title: t('Bagaimana cara mulai mengobrol?', 'How do I start a conversation?'),
      body: t(
        'Tulis pertanyaan Anda di kolom pesan. Tekan Enter atau tombol kirim. Untuk membuat baris baru di komputer, tekan Shift dan Enter bersamaan. Sebagai tamu, Anda bisa mengirim 10 pesan per profil browser, termasuk chat sementara.',
        'Type your question in the message box and press Enter or the send button. Hold Shift and press Enter for a new line on a computer. As a guest, you can send 10 messages per browser profile, including temporary chats.',
      ),
      link: t('Memulai chat pertama', 'Start your first chat'),
    },
    {
      path: 'akun',
      icon: UserRound,
      title: t('Apa manfaat membuat akun?', 'Why create an account?'),
      body: t(
        'Setelah masuk, Anda bisa melanjutkan percakapan di perangkat lain. Saat mendaftar, Anda dapat memilih untuk membawa riwayat chat tamu dari browser ini. Chat sementara tetap di luar riwayat.',
        'Sign in to continue a conversation on another device. When you register, you can bring over guest chat history from this browser. Temporary conversations stay out of your history.',
      ),
      link: t('Akun dan akses', 'Account access'),
    },
    {
      path: 'mode',
      icon: SlidersHorizontal,
      title: t(
        'Apa bedanya Riset, Coding, dan Reasoning?',
        'How do Research, Coding, and Reasoning differ?',
      ),
      body: t(
        'Riset membandingkan informasi dari sumber web. Coding membantu Anda membaca dan memperbaiki kode. Reasoning membantu memecahkan soal bertahap. Di beranda, pilih Otomatis di sebelah klip kertas untuk mengganti mode.',
        'Research compares information from web sources. Coding helps you read and fix code. Reasoning works through a problem in steps. On the home page, select Automatic next to the paperclip to change modes.',
      ),
      link: t('Memilih mode jawaban', 'Compare chat modes'),
    },
    {
      path: 'gambar',
      icon: Image,
      title: t('Bisakah NURZA membuat gambar?', 'Can NURZA create images?'),
      body: t(
        'Jika tersedia, pilih Buat gambar lewat ikon klip kertas. Jelaskan subjek dan suasananya, lalu tambahkan foto referensi jika perlu. Simpan hasilnya sebagai PNG sebelum menutup tab.',
        'When available, choose Create image from the paperclip menu. Describe your subject and the mood you want, with an optional reference photo. Save the PNG before closing your tab.',
      ),
      link: t('Membuat gambar pertama', 'Create your first image'),
    },
    {
      path: 'berkas',
      icon: FileText,
      title: t('Berkas apa yang bisa saya gunakan?', 'Which files can I attach?'),
      body: t(
        'Pilih ikon klip kertas untuk melampirkan foto, PDF, DOCX, ZIP, teks, atau kode. Anda bisa memilih isi ZIP yang ingin dibaca. Berkas asli yang Anda simpan ke akun memiliki kuota terpisah sebesar 200 MB.',
        'Use the paperclip to attach photos, PDFs, DOCX files, ZIP archives, text, or code. You can select which items to read in a ZIP archive. Original files you save to your account share a separate 200 MB allowance.',
      ),
      link: t('Format dan batas ukuran', 'Formats and file size limits'),
    },
    {
      path: 'privasi',
      icon: ShieldCheck,
      title: t('Bagaimana privasi chat saya?', 'How private are my chats?'),
      body: t(
        'Riwayat chat tamu tersimpan di browser ini. Pilih Chat sementara untuk mengobrol tanpa menyimpan riwayat. Penyedia AI tetap memproses pesan untuk menjawabnya. Hindari membagikan informasi pribadi atau kata sandi.',
        'Guest history is stored in this browser. Choose a temporary chat to keep a conversation out of your history. AI providers still process your messages to generate answers. Keep personal details and passwords private.',
      ),
      link: t('Mengelola privasi', 'Manage chat privacy'),
    },
  ]
  return (
    <section id="dokumentasi" className="landing-questions" aria-labelledby="faq-title" tabIndex={-1}>
      <h2 id="faq-title">{t('Pertanyaan umum', 'Frequently asked questions')}</h2>
      <div className="answers">
        {questions
          .filter((q) => accounts || q.path !== 'akun')
          .map(({ path, title, body, link, icon: Icon }) => {
            const open = active === path
            return (
              <div key={path} className="answer">
                <h3>
                  <button
                    type="button"
                    onClick={() => select(open ? '' : path)}
                    aria-expanded={open}
                    aria-controls={'answer-' + path}
                  >
                    <Icon size={19} />
                    {title}
                    <ChevronDown size={18} />
                  </button>
                </h3>
                <div id={'answer-' + path} hidden={!open}>
                  <p>{body}</p>
                  <a href={'/docs/' + path}>
                    {link} <ArrowRight size={15} />
                  </a>
                </div>
              </div>
            )
          })}
      </div>
      <a className="full-guide" href="/docs">
        <BookOpen size={17} />
        {t('Baca panduan lengkap', 'Read all guides')}
        <ArrowRight size={15} className="reader-jump" />
      </a>
    </section>
  )
}

export function Home({
  model,
  modal,
  hash,
  language,
}: Common & { hash: string; language: ReaderLanguage }) {
  const { labels, lang } = language
  const t = (id: string, en: string) => (lang === 'id' ? id : en)
  const chat = model.data.current ? '/chat/' + model.data.current : '/chat'
  const intro = t(
    'NURZA membantu Anda memahami materi, menyusun tulisan, dan membuat gambar dari ide sederhana.',
    'Use NURZA to understand a new topic, work on a draft, or turn a simple idea into an image.',
  )
  return (
    <Reader
      model={model}
      language={language}
      route="/"
      hash={hash}
      title="Universitas Nurdin Hamzah"
      description={intro}
    >
      <main id="isi" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="river-field" aria-hidden="true">
            <Current />
          </div>
          <University />
          <h1 id="landing-title" tabIndex={-1}>
            {t('Hari ini, kita bahas apa?', 'What’s on your mind today?')}
          </h1>
          <p>{intro}</p>
          <div className="landing-beta">
            <strong className="beta-badge">Beta</strong>
            {t('Masih dalam tahap pengembangan', 'Still in development')}
          </div>
          <Composer model={model} modal={modal} empty home />
          {!model.data.draft && !model.data.files.length && <Suggestions model={model} />}
          <InstallLink label={labels.install} className="landing-install" />
        </section>
        <section className="landing-screen" id="visi" aria-labelledby="film-title" tabIndex={-1}>
          <img src={river} alt={labels.river} width="1983" height="793" fetchPriority="high" />
          <div>
            <h2 id="film-title">{t('Dari tepi Batanghari.', 'On the banks of the Batanghari.')}</h2>
            <p>
              {t(
                'Kenapa sungai berkelok? Ikuti satu pertanyaan dari tepi sungai di Jambi.',
                'Why do rivers bend? Follow a question from the riverbank in Jambi.',
              )}
            </p>
            <Film />
          </div>
        </section>
        <Story />
        <Questions accounts={!!model.identity.accounts} />
        <section className="landing-campus" id="kampus" aria-labelledby="campus-title" tabIndex={-1}>
          <img
            src={campus}
            width="1881"
            height="836"
            alt={t(
              'Ilustrasi kampus Universitas Nurdin Hamzah di Jambi, dengan dua gedung ungu saat senja.',
              'Two purple buildings at Universitas Nurdin Hamzah in Jambi at dusk.',
            )}
            loading="lazy"
          />
          <div>
            <University />
            <h2 id="campus-title">
              {t('AI dari Jambi,', 'AI from Jambi,')}
              <br />
              {t('untuk siapa saja.', 'for everyone.')}
            </h2>
            <p>
              {t(
                'NURZA dikembangkan di Universitas Nurdin Hamzah untuk membantu Anda belajar, menulis, dan menguji gagasan.',
                'We built NURZA at Universitas Nurdin Hamzah to help you learn, write, and test your ideas.',
              )}
            </p>
            <a className="reader-button" href={chat}>
              {labels.chat}
            </a>
          </div>
        </section>
      </main>
      <footer className="landing-footer" id="tim" tabIndex={-1}>
        <div className="landing-credit">
          <Brand label={labels.home + ' · NURZA'} to="/#isi" />
          <span lang="id">Inisiatif UNH IT Center</span>
          {team.map((person) => (
            <div key={person.name}>
              <span>{t(person.role, 'NURZA developer')}</span>
              <strong>{person.name}</strong>
            </div>
          ))}
        </div>
        <nav aria-label={t('Produk', 'Product')}>
          <h2>{t('Produk', 'Product')}</h2>
          <a href={chat}>Chat</a>
          <a href="/fitur">{labels.features}</a>
          <InstallLink label={t('Cara memasang NURZA','How to install NURZA')} className="footer-install" />
          <a href="/pembaruan">{labels.updates}</a>
          {model.identity.accounts && !model.account && <a href="/masuk">{labels.login}</a>}
        </nav>
        <nav aria-label={labels.help}>
          <h2>{labels.help}</h2>
          <a href="/docs">{labels.guides}</a>
          <a href="/#dokumentasi">{labels.faq}</a>
          <a href="/privasi.html" target="_self">
            {labels.privacy}
          </a>
        </nav>
        <nav aria-label={labels.about}>
          <h2>{labels.about}</h2>
          <a href="/#visi">{t('Film NURZA', 'NURZA film')}</a>
          <a href="/#cerita">{t('Cerita Angso Duo', 'Angso Duo story')}</a>
          <a href="https://unh.ac.id/" target="_blank" rel="noreferrer">
            Universitas Nurdin Hamzah
          </a>
        </nav>
      </footer>
    </Reader>
  )
}

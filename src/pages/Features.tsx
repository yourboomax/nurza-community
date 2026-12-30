import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Globe2,
  GraduationCap,
  Image,
  Lightbulb,
  PenLine,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { Mark, Brand, University } from '../components/Brand'
import { Reader, TryExample, type Example } from '../guide/Reader'
import { type ReaderLanguage, type Language } from '../guide/language'
import type { Session } from '../chat/useSession'
import river from '../assets/batanghari.webp'
import story from '../vision/angso-duo.webp'
import '../guide/features.css'

type Activity = {
  label: string
  icon: LucideIcon
  example: Example
  answer: ReactNode
  guide: string
  image: string
}

function featureContent(lang: Language) {
  const t = (id: string, en: string) => (lang === 'en' ? en : id)
  const title = t('Apa yang bisa NURZA lakukan?', 'What can NURZA do?')
  const description = t(
    'Satu pemandangan di tepi Batanghari bisa jadi pelajaran, cerita, atau ilustrasi. Pilih contoh untuk melihat caranya.',
    'Turn a view of the Batanghari River into a lesson, a short story, or an illustration. Choose an example to see how.',
  )
  const activities: Activity[] = [
    {
      label: t('Belajar', 'Learn'),
      icon: GraduationCap,
      image: river,
      guide: '/docs/belajar',
      example: {
        text: t(
          'Kenapa sungai berkelok? Coba jelaskan dengan bahasa sederhana.',
          'Why do rivers bend? Explain it in simple terms.',
        ),
      },
      answer: (
        <p>
          {t(
            'Di sisi luar tikungan, air mengalir lebih cepat dan mengikis tepi sungai. Di sisi dalam, arus lebih pelan sehingga pasir mengendap. Lama-kelamaan, tikungan itu makin lebar.',
            'Water moves faster on the outside of a bend and wears away the bank. On the inside, the current slows down and sand settles. Over time, the bend grows wider.',
          )}
        </p>
      ),
    },
    {
      label: t('Menulis', 'Write'),
      icon: PenLine,
      image: story,
      guide: '/docs/menulis',
      example: {
        text: t(
          'Tulis pembuka cerita tentang seorang pembaca di tepi Batanghari. Buat saya penasaran.',
          'Write an intriguing opening for a story about a reader by the Batanghari River.',
        ),
      },
      answer: (
        <p>
          {t(
            'Setiap malam, Rani membaca satu halaman di beranda. Malam ini, di antara halaman dua belas dan tiga belas, terselip tiket perahu bertanggal besok. Namanya tertulis di belakang.',
            'Every evening, Rani reads one page on the porch. Tonight, tucked between pages twelve and thirteen, she finds a boat ticket dated tomorrow. Her name is on the back.',
          )}
        </p>
      ),
    },
    {
      label: t('Buat gambar', 'Create images'),
      icon: Image,
      image: river,
      guide: '/docs/gambar',
      example: {
        mode: 'image',
        text: t(
          'Gambarkan perahu di Sungai Batanghari dengan gaya cetak kayu. Langit ungu, bulan keemasan, dan dua burung putih.',
          'Create a woodblock print of a boat on the Batanghari River. Include a violet sky, a golden moon, and two white birds.',
        ),
      },
      answer: (
        <p>
          {t(
            'Untuk membuat versi sendiri, ubah satu detail dalam deskripsi. Coba ganti cahaya bulan dengan kabut pagi atau pilih gaya cat air.',
            'Change one detail to make this scene your own. Try replacing the moonlight with morning mist, or ask for a watercolor instead.',
          )}
        </p>
      ),
    },
    {
      label: t('Cari ide', 'Brainstorm'),
      icon: Lightbulb,
      image: story,
      guide: '/docs/chat-pertama',
      example: {
        text: t(
          'Beri saya dua ide kegiatan klub baca bertema cerita rakyat Jambi.',
          'Suggest two activities about Jambi folktales for our book club.',
        ),
      },
      answer:
        lang === 'en' ? (
          <ul>
            <li>
              <strong>A new narrator.</strong> Retell the legend of Angso Duo through the eyes of one of
              the geese.
            </li>
            <li>
              <strong>Story map.</strong> Draw the characters’ journey and mark the moment that stayed
              with you.
            </li>
          </ul>
        ) : (
          <ul>
            <li>
              <strong>Suara tokoh.</strong> Ceritakan ulang legenda Angso Duo dari sudut pandang salah
              satu angsa.
            </li>
            <li>
              <strong>Peta cerita.</strong> Gambar rute perjalanan tokoh dan tandai bagian yang paling
              berkesan.
            </li>
          </ul>
        ),
    },
    {
      label: t('Buat rencana', 'Plan'),
      icon: CalendarDays,
      image: river,
      guide: '/docs/mode',
      example: {
        text: t(
          'Susun kegiatan satu jam untuk belajar menggambar pemandangan sungai.',
          'Plan a one-hour lesson on drawing a river landscape.',
        ),
      },
      answer:
        lang === 'en' ? (
          <ol>
            <li>
              <strong>10 min</strong> Observe the light and shadows.
            </li>
            <li>
              <strong>20 min</strong> Sketch the riverbank and boat.
            </li>
            <li>
              <strong>25 min</strong> Paint the sky and its reflection.
            </li>
            <li>
              <strong>5 min</strong> Review your work and give it a title.
            </li>
          </ol>
        ) : (
          <ol>
            <li>
              <strong>10 menit</strong> Amati arah cahaya dan bayangan.
            </li>
            <li>
              <strong>20 menit</strong> Buat sketsa tepi sungai dan perahu.
            </li>
            <li>
              <strong>25 menit</strong> Warnai langit dan pantulannya.
            </li>
            <li>
              <strong>5 menit</strong> Tinjau hasil dan beri judul.
            </li>
          </ol>
        ),
    },
  ]

  const tools = [
    {
      icon: FileText,
      label: t('Baca dokumen', 'Read documents'),
      detail: t(
        'Ringkas PDF atau tanyakan bagian tertentu dari catatan Anda.',
        'Summarize a PDF or ask about a passage in your notes.',
      ),
      href: '/docs/berkas',
    },
    {
      icon: Globe2,
      label: t('Telusuri sumber', 'Find sources'),
      detail: t(
        'Bandingkan keterangan dari beberapa rujukan di web.',
        'Compare what different sources say about the same topic.',
      ),
      href: '/docs/riset',
    },
    {
      icon: ShieldCheck,
      label: t('Kelola privasi', 'Manage privacy'),
      detail: t(
        'Gunakan chat sementara untuk percakapan tanpa riwayat.',
        'Use temporary chat to keep a conversation out of your history.',
      ),
      href: '/docs/privasi',
    },
  ]

  return { activities, tools, title, description, t }
}
const content = { id: featureContent('id'), en: featureContent('en') }

export default function Features({
  model,
  hash,
  language,
}: {
  model: Session
  hash: string
  language: ReaderLanguage
}) {
  const { labels, lang } = language
  const { activities, tools, title, description, t } = content[lang]
  const [active, select] = useState(0)
  const activity = activities[active]
  return (
    <Reader
      model={model}
      language={language}
      route="/fitur"
      hash={hash}
      title={title}
      description={description}
    >
      <main className="features" id="isi" tabIndex={-1}>
        <div className="features-intro">
          <University />
          <h1 tabIndex={-1}>{title}</h1>
          <p>{description}</p>
        </div>
        <section aria-label={t('Contoh penggunaan', 'Examples')}>
          <div
            role="group"
            className="features-choices"
            aria-label={t('Pilih kegiatan', 'Choose an activity')}
          >
            {activities.map((item, i) => (
              <button key={item.label} aria-pressed={item === activity} onClick={() => select(i)}>
                <item.icon size={17} />
                {item.label}
              </button>
            ))}
          </div>
          <div className="feature-stage" aria-live="polite">
            <img src={activity.image} key={activity.image} width="1983" height="793" alt="" />
            <div className="feature-sample">
              <div key={activity.label}>
                <h2>
                  {activity.example.mode === 'image'
                    ? t('Contoh deskripsi gambar', 'Sample image prompt')
                    : t('Contoh percakapan', 'Sample conversation')}
                </h2>
                <p className="feature-question">{activity.example.text}</p>
                <div className="feature-answer">
                  <Mark size={22} />
                  {activity.answer}
                </div>
              </div>
              <div className="feature-actions">
                <TryExample model={model} example={activity.example} />
                <a href={activity.guide}>
                  {t('Baca panduan', 'Read the guide')} <ArrowRight size={16} />
                </a>
              </div>
            </div>
          </div>
        </section>
        <section className="features-tools">
          <h2>{t('Fitur lainnya', 'More features')}</h2>
          <div>
            {tools.map(({ icon: Icon, label, detail, href }) => (
              <a key={label} href={href}>
                <Icon size={22} />
                <h3>
                  {label} <ArrowRight className="reader-jump" size={17} />
                </h3>
                <p>{detail}</p>
              </a>
            ))}
          </div>
        </section>
        <footer className="features-footer">
          <div>
            <Brand label={labels.home + ' · NURZA'} />
            <span lang="id">Inisiatif UNH IT Center</span>
          </div>
          <nav aria-label={t('Tautan NURZA', 'NURZA links')}>
            <a href="/#cerita">{labels.story}</a>
            <a href="/docs">{labels.guides}</a>
            <a href="/docs/bantuan">{labels.faq}</a>
            <a href="/privasi.html" target="_self">
              {labels.privacy}
            </a>
          </nav>
        </footer>
      </main>
    </Reader>
  )
}

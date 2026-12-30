import {
  CalendarDays,
  CodeXml,
  GraduationCap,
  ImageIcon,
  Lightbulb,
  PenLine,
  type LucideIcon,
} from 'lucide-react'
import type { Mode } from '../../modes'

type Group = { mode: Mode; icon: LucideIcon; label: string; items: string[] }

const id: Group[] = [
  {
    mode: 'chat',
    icon: PenLine,
    label: 'Bantu menulis',
    items: [
      'Bantu saya menulis email lamaran magang',
      'Rapikan catatan rapat saya menjadi daftar tindak lanjut',
      'Buat naskah presentasi dua menit tentang energi bersih',
    ],
  },
  {
    mode: 'image',
    icon: ImageIcon,
    label: 'Buat gambar',
    items: [
      'Buat poster bergaya minimalis untuk festival musik di tepi laut',
      'Buat ilustrasi kota kecil di pegunungan dengan gaya cat air',
      'Buat gambar kucing tidur di bawah jendela dengan tanaman hijau, gaya buku anak',
    ],
  },
  {
    mode: 'chat',
    icon: Lightbulb,
    label: 'Cari ide',
    items: [
      'Beri ide usaha hari Minggu dengan modal Rp100.000',
      'Bantu saya menemukan topik skripsi tentang teknologi',
      'Cari ide hadiah untuk teman wisuda',
    ],
  },
  {
    mode: 'chat',
    icon: GraduationCap,
    label: 'Belajar',
    items: [
      'Kenapa langit saat matahari terbenam berwarna jingga?',
      'Ajari saya cara kerja AI lewat contoh sehari-hari',
      'Latih saya berbicara bahasa Inggris untuk wawancara',
    ],
  },
  {
    mode: 'coding',
    icon: CodeXml,
    label: 'Coding',
    items: [
      'Buat halaman profil sederhana dengan HTML dan CSS',
      'Jelaskan cara kerja API untuk pemula',
      'Bantu saya mempelajari Python dari nol',
    ],
  },
  {
    mode: 'chat',
    icon: CalendarDays,
    label: 'Buat rencana',
    items: [
      'Susun rencana liburan tiga hari di Yogyakarta',
      'Bantu saya menata jadwal kerja untuk minggu depan',
      'Buat rencana makan hemat untuk dua orang selama seminggu',
    ],
  },
]

const en: Group[] = [
  {
    mode: 'chat',
    icon: PenLine,
    label: 'Help me write',
    items: [
      'Help me write an email to apply for an internship',
      'Turn my meeting notes into a list of follow-up tasks',
      'Write a two-minute talk on clean energy',
    ],
  },
  {
    mode: 'image',
    icon: ImageIcon,
    label: 'Create image',
    items: [
      'Design a minimalist poster for a seaside music festival',
      'Paint a small mountain town in watercolor',
      'Draw a cat asleep beneath a leafy windowsill in the style of a children’s book',
    ],
  },
  {
    mode: 'chat',
    icon: Lightbulb,
    label: 'Brainstorm',
    items: [
      'Suggest a Sunday business I could start with Rp100,000',
      'Help me find a thesis topic about technology',
      'Suggest graduation gifts for a friend',
    ],
  },
  {
    mode: 'chat',
    icon: GraduationCap,
    label: 'Learn',
    items: [
      'Why does the sky turn orange at sunset?',
      'Teach me how AI works using everyday examples',
      'Help me practice English for an interview',
    ],
  },
  {
    mode: 'coding',
    icon: CodeXml,
    label: 'Coding',
    items: [
      'Create a simple profile page in HTML and CSS',
      'Explain how an API works for a beginner',
      'Teach me Python from scratch',
    ],
  },
  {
    mode: 'chat',
    icon: CalendarDays,
    label: 'Make a plan',
    items: [
      'Plan a three-day trip to Yogyakarta',
      'Help me organize next week’s work schedule',
      'Plan a week of affordable meals for two',
    ],
  },
]

export const promptGroups = { id, en }

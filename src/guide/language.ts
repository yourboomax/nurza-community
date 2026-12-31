import { createContext, useContext, useState } from 'react'
import { readLocal, writeLocal } from '../services/local'

export type Language = 'id' | 'en'
const id = {
  lang: 'id' as Language,
  home: 'Beranda',
  features: 'Fitur',
  updates: 'Pembaruan',
  install: 'Pasang aplikasi',
  story: 'Cerita',
  guides: 'Panduan',
  about: 'Tentang',
  nav: 'Navigasi utama',
  menu: 'Menu navigasi',
  open: 'Buka menu',
  close: 'Tutup menu',
  skip: 'Langsung ke isi',
  chat: 'Buka chat',
  tryChat: 'Coba di chat',
  light: 'Gunakan tema terang',
  dark: 'Gunakan tema gelap',
  search: 'Cari panduan',
  placeholder: 'Cari topik atau pertanyaan…',
  closeSearch: 'Tutup pencarian',
  results: 'Hasil pencarian',
  count: (n: number) => n + ' hasil',
  popular: 'Sering dicari',
  empty: 'Topik tidak ditemukan. Coba “PDF”, “gambar”, atau “akun”.',
  topics: 'Topik panduan',
  here: 'Di halaman ini',
  breadcrumb: 'Lokasi panduan',
  paging: 'Halaman panduan',
  previous: 'Sebelumnya',
  next: 'Selanjutnya',
  example: 'Contoh pertanyaan',
  choose: 'Pilih contoh',
  river: 'Perahu di kelokan Sungai Batanghari saat bulan terbit',
  copyExample: 'Salin contoh',
  copy: 'Salin',
  copied: 'Tersalin',
  copyLink: 'Salin tautan',
  manual: 'Pilih teks dan salin secara manual.',
  signup: 'Daftar gratis',
  login: 'Masuk',
  angso: 'Ikuti cerita Angso Duo',
  privacy: 'Privasi',
  policy: 'Kebijakan privasi',
  faq: 'Tanya jawab',
  help: 'Bantuan',
  missing: 'Panduan tidak ditemukan',
  back: 'Kembali ke panduan',
  missingLead: 'Gunakan pencarian atau pilih topik lain dari daftar panduan.',
}
const en: typeof id = {
  lang: 'en',
  home: 'Home',
  features: 'Features',
  updates: 'Updates',
  install: 'Install app',
  story: 'Story',
  guides: 'Guides',
  about: 'About',
  nav: 'Main navigation',
  menu: 'Navigation menu',
  open: 'Open menu',
  close: 'Close menu',
  skip: 'Skip to content',
  chat: 'Open chat',
  tryChat: 'Try in chat',
  light: 'Switch to light theme',
  dark: 'Switch to dark theme',
  search: 'Search guides',
  placeholder: 'Search for a topic or question…',
  closeSearch: 'Close search',
  results: 'Search results',
  count: (n) => (n === 1 ? '1 result' : n + ' results'),
  popular: 'Popular topics',
  empty: 'No topics found. Try “PDF”, “images”, or “account”.',
  topics: 'Guide topics',
  here: 'On this page',
  breadcrumb: 'Guide location',
  paging: 'Guide pages',
  previous: 'Previous',
  next: 'Next',
  example: 'Sample prompts',
  choose: 'Choose a prompt',
  river: 'A boat on a bend of the Batanghari River at moonrise',
  copyExample: 'Copy prompt',
  copy: 'Copy',
  copied: 'Copied',
  copyLink: 'Copy link',
  manual: 'Select the text and copy it manually.',
  signup: 'Sign up free',
  login: 'Sign in',
  angso: 'Read the Angso Duo story',
  privacy: 'Privacy',
  policy: 'Privacy policy',
  faq: 'FAQ',
  help: 'Help',
  missing: 'Guide not found',
  back: 'Back to the guides',
  missingLead: 'Try searching or choose another topic in the guide menu.',
}

const labels = { id, en }
export const Labels = createContext(id)
export const useLabels = () => useContext(Labels)
export const localize = {
  id: (indonesian: string, _english: string) => indonesian,
  en: (_indonesian: string, english: string) => english,
}
export const useText = () => localize[useLabels().lang]

export type ReaderLanguage = ReturnType<typeof useReaderLanguage>

export function useReaderLanguage() {
  const key = 'nurza:reader-language'
  const [lang, set] = useState<Language>(() => (readLocal<string>(key, 'id') === 'en' ? 'en' : 'id'))
  function change(next: Language) {
    writeLocal(key, next)
    set(next)
  }
  const [scheme, setScheme] = useState<'dark' | 'light'>(() =>
    readLocal<string>('nurza:reader-theme', 'dark') === 'light' ? 'light' : 'dark',
  )
  function switchTheme() {
    const next = scheme === 'light' ? 'dark' : 'light'
    writeLocal('nurza:reader-theme', next)
    setScheme(next)
  }
  return { lang, change, labels: labels[lang], scheme, switchTheme }
}

import { containsSecret } from './privacy.ts'

export const categories = {
  accuracy: 'Informasi keliru',
  source: 'Sumber tidak sesuai',
  instruction: 'Permintaan tidak diikuti',
  image: 'Hasil gambar',
  safety: 'Konten berbahaya',
  error: 'Jawaban gagal',
  other: 'Lainnya',
}
export const stages = { new: 'Baru', review: 'Ditinjau', closed: 'Selesai' }
export type Category = keyof typeof categories
export type Stage = keyof typeof stages
export type Submission = {
  consent: true
  category: Category
  note: string
  excerpt?: { share: true; question: string; answer: string }
}
export const fieldLength = { question: 3000, answer: 6800, note: 700 }
export function riskyReport(value: string) {
  const text = value.normalize('NFKC')
  return (
    containsSecret(text) ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u.test(text) ||
    /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:^|\D)(?:\+?62|0)8(?:[ .-]?\d){7,13}(?!\d)|\b\d{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:Bearer |APP_KEY\s*[:=]|secret\s*[:=]|token\s*[:=]|data:image\/)\s*\S+|https?:\/\/\S+[?#]\S+/iu.test(
      text,
    )
  )
}

export type Level = 'default' | 'medium' | 'high'

// Sedikit lebih panjang dari batas server, supaya pesan server sempat tampil.
export const answerTimeoutMs = 245_000

export const levels: Record<
  Level,
  { label: string; hint: string; waiting: string }
> = {
  default: {
    label: 'Default',
    hint: 'Untuk pertanyaan sehari-hari',
    waiting: '',
  },
  medium: {
    label: 'Medium',
    hint: 'Menalar lebih jauh, bisa lebih lama',
    waiting: 'Menimbang jawaban…',
  },
  high: {
    label: 'High',
    hint: 'Penalaran terdalam untuk soal sulit, paling lama',
    waiting: 'Memeriksa lebih teliti…',
  },
}
export const isLevel = (value: unknown): value is Level =>
  typeof value === 'string' && Object.hasOwn(levels, value)

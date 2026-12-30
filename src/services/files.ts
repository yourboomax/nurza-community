import { config } from '../config.ts'
import type { Reading } from './pdf.ts'
import type { Attachment } from '../types.ts'
import { textual } from '../../shared/storage.ts'
export { textual }
export const allowed = '.png,.jpg,.jpeg,.webp,.pdf,.docx,.zip,application/zip,application/x-zip-compressed,' + textual.map((ext) => '.' + ext).join()
// Berkas tanpa halaman dipecah, supaya kode dan catatan panjang tidak terpotong
// di 2.500 karakter pertama.
const split = (text: string) => text.match(/[\s\S]{1,2500}/g) ?? []
export function makeLink(raw: string): Attachment {
  const url = new URL(raw.trim())
  if (url.protocol !== 'https:' || url.username || url.password || raw.length > 2000)
    throw new Error('Tautan tidak valid')
  return { kind: 'link', url: url.href, name: url.hostname, info: 'Tautan HTTPS' }
}
export async function readAttachment(file: File, options: Reading = {}): Promise<Attachment> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  const limit = file.type.startsWith('image/') ? 5 : 10
  if (file.size > limit * 1024 * 1024 || !file.size)
    throw new Error('Berkas kosong atau melebihi batas ' + limit + ' MB.')
  const base = {
    bytes: file.size,
    name: file.name.slice(0, 120),
    expires: Date.now() + 86400000,
    info: Math.ceil(file.size / 1024).toLocaleString('id-ID') + ' KB',
  }
  const err = (msg: string) => new Error(msg)
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '')) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
      throw err('Format gambar tidak didukung.')
    const source = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = source
      await image.decode()
      if (image.width * image.height > 16000000) throw err('Ukuran foto maksimum 16 megapiksel.')
      const canvas = document.createElement('canvas')
      const r = Math.min(1, (config.live ? 1024 : 460) / Math.max(image.width, image.height))
      canvas.width = Math.ceil(image.width * r)
      canvas.height = Math.ceil(image.height * r)
      const context = canvas.getContext('2d')!
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      // Safari diam-diam membuat PNG besar kalau tidak mendukung WebP.
      const webp = canvas.toDataURL('image/webp', 0.79)
      return {
        ...base,
        kind: 'image',
        thumb: webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.8),
        info: image.width + ' × ' + image.height + ' piksel',
      }
    } finally {
      URL.revokeObjectURL(source)
    }
  }
  let pages: string[] = []
  if (textual.includes(ext || '')) {
    const text = await file.text()
    if (text.includes('\0')) throw err('Gunakan dokumen berisi teks biasa.')
    pages = split(text)
  } else if (ext === 'docx') {
    const { documentXml } = await import('../../shared/zip-reader.ts')
    const xml = await documentXml(file).catch(() => {throw err('Isi DOCX terlalu besar atau tidak dapat dibaca.')})
    if (/<!DOCTYPE/i.test(xml)) throw err('Format DOCX tidak didukung.')
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) throw err('DOCX tidak dapat dibaca.')
    pages = split([...doc.getElementsByTagName('w:p')].map((el) => el.textContent).join('\n'))
  } else if (ext === 'pdf') {
    const { readPdf } = await import('./pdf.ts')
    const result = await readPdf(file, options)
    pages = result.pages
    base.info = result.info + ' · ' + base.info
  } else throw err('Gunakan foto, PDF, DOCX, ZIP, teks, atau kode.')
  if (ext !== 'pdf' && pages.length > config.pageLimit) {
    pages = pages.slice(0, config.pageLimit)
    base.info = 'Hanya bagian awal yang dibaca'
  }
  return {
    ...base,
    kind: 'document',
    text: pages.map((t) => t.slice(0, 2500)),
  }
}

export function attachmentError(files: Attachment[]) {
  if (files.length > config.attachmentLimit) return 'Maksimal tiga lampiran per pesan.'
  if (files.reduce((sum, f) => sum + (f.bytes ?? 0), 0) > config.byteLimit)
    return 'Total berkas melebihi 15 MB.'
  if (files.reduce((sum, f) => sum + (f.text?.length ?? 0), 0) > config.pageLimit)
    return 'Total teks melebihi 30 halaman. Pilih berkas yang lebih pendek.'
  if (files.some((f) => f.expires && f.expires < Date.now()))
    return 'Ada lampiran kedaluwarsa. Lepas dan pilih ulang.'
  return ''
}

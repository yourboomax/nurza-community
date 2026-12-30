import type { Chat } from '../types.ts'
export function focusChat() {
  requestAnimationFrame(() =>
    document.querySelector<HTMLTextAreaElement>('.composer textarea')?.focus({ preventScroll: true }),
  )
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const el = document.createElement('textarea')
    el.value = text
    el.style.cssText = 'position:fixed;opacity:0;top:0;left:0'
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.appendChild(el)
    el.select()
    try {
      if (!document.execCommand('copy')) throw new Error('Pilih teks dan salin secara manual.')
    } finally {
      el.remove()
      previous?.focus({ preventScroll: true })
    }
  }
}

export function saveTranscript(thread: Chat) {
  const content = thread.entries
    .map((e) => {
      const sources = e.refs?.map((r) => `- [${r.name}](${r.url})`).join('\n')
      const files = e.files?.map((f) => 'Lampiran — ' + f.name).join('\n')
      return ['## ' + (e.role === 'user' ? 'Anda' : 'NURZA'), files, e.body, sources]
        .filter(Boolean)
        .join('\n\n')
    })
    .join('\n\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob(['# ' + thread.title + '\n\n' + content + '\n'], { type: 'text/markdown;charset=utf-8' }),
  )
  link.download =
    (thread.title
      .replace(/[^\p{Letter}\p{Number} _-]/gu, '')
      .trim()
      .slice(0, 70) || 'NURZA') + '.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform)
export const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches

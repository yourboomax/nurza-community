import { memo, useRef, useState, type ComponentPropsWithoutRef } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../../lib/actions'

function CodePanel({ children }: ComponentPropsWithoutRef<'pre'>) {
  const code = useRef<HTMLPreElement>(null)
  const [state, set] = useState('Salin kode')
  const child = Array.isArray(children) ? children[0] : children
  const lang =
    (child as { props?: { className?: string } })?.props?.className?.replace('language-', '') || 'Kode'
  async function copy() {
    try {
      await copyText(code.current?.textContent || '')
      set('Tersalin')
    } catch {
      set('Pilih teks untuk menyalin')
    }
    setTimeout(() => set('Salin kode'), 1800)
  }
  return (
    <div className="code-panel">
      <div>
        <span>{lang}</span>
        <button onClick={copy}>
          {state === 'Tersalin' ? <Check size={15} /> : <Copy size={15} />}
          {state}
        </button>
      </div>
      <pre ref={code} tabIndex={0}>
        {children}
      </pre>
    </div>
  )
}
// Rendering responses must never fetch arbitrary images or execute embedded markup.
const components: Components = {
  pre: ({ children }) => <CodePanel>{children}</CodePanel>,
  img: ({ alt }) => <span>{alt || '[Gambar]'}</span>,
  table: ({ children }) => (
    <div className="table-scroll" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
  a: ({ href, children }) =>
    href?.startsWith('https://') ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
}
const plugins = [remarkGfm]
export const RichText = memo(function RichText({ text }: { text: string }) {
  return (
    <Markdown skipHtml remarkPlugins={plugins} components={components}>
      {text.replace(/^• /gm, '- ')}
    </Markdown>
  )
})

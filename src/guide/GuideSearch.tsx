import { useLayoutEffect, useRef, useState } from 'react'
import { CornerDownLeft, Search, X } from 'lucide-react'
import { go } from '../lib/navigation'
import { library, type Guide } from './articles'
import { useLabels } from './language'

const buildIndex = (guides: Guide[]) =>
  guides.flatMap((guide) => {
    const { title, path, icon } = guide
    return [
      { title, subtitle: guide.group, href: path, icon, text: guide.lead },
      ...guide.sections.map((section) => ({
        title: section.heading,
        subtitle: title,
        href: path + '#' + section.id,
        icon,
        text: [
          section.body,
          section.steps?.join(' '),
          section.items?.flat().join(' '),
          section.example?.text,
        ].join(' '),
      })),
    ]
  })
const indexes = { id: buildIndex(library.id.guides), en: buildIndex(library.en.guides) }

function resultsFor(query: string, index: ReturnType<typeof buildIndex>) {
  if (!query.trim())
    return index.filter((item) =>
      ['/docs/chat-pertama', '/docs/gambar', '/docs/berkas', '/docs/privasi#sementara'].includes(
        item.href,
      ),
    )
  const words = query.toLowerCase().trim().split(/\s+/)
  return index
    .map((item) => {
      const rank = words.map((word) => {
        if (item.title.toLowerCase().includes(word)) return 5
        if (item.text.toLowerCase().includes(word)) return 2
        if (item.subtitle.toLowerCase().includes(word)) return 1
        return 0
      })
      return { item, score: rank.includes(0) ? 0 : rank.reduce<number>((sum, n) => sum + n, 0) }
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((hit) => hit.item)
}

export function GuideSearch({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const labels = useLabels()
  const results = resultsFor(query, indexes[labels.lang])
  const current = 'guide-result-' + active

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    el.querySelector('input')?.focus()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    document.getElementById(current)?.scrollIntoView({ block: 'nearest' })
  }, [current, query])

  function open(href: string) {
    close()
    go(href)
  }
  return (
    <dialog
      ref={dialog}
      className="guide-search"
      aria-label={labels.search}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div className="guide-query">
          <Search size={20} />
          <input
            type="search"
            role="combobox"
            aria-label={labels.search}
            autoComplete="off"
            placeholder={labels.placeholder}
            value={query}
            maxLength={100}
            aria-controls="guide-results"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-activedescendant={results.length ? current : undefined}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Escape') {
                e.preventDefault()
                close()
                return
              }
              if (!results.length) return
              if (e.key === 'Enter') {
                e.preventDefault()
                open(results[active].href)
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
              }
            }}
          />
          <button className="reader-icon" type="button" aria-label={labels.closeSearch} onClick={close}>
            <X />
          </button>
        </div>
        <p role="status">
          {query.trim()
            ? results.length
              ? labels.count(results.length)
              : labels.empty
            : labels.popular}
        </p>
        <div className="guide-results" id="guide-results" role="listbox" aria-label={labels.results}>
          {results.map(({ icon: Icon, title, href, subtitle }, i) => (
            <div
              key={href}
              id={'guide-result-' + i}
              role="option"
              aria-selected={active === i}
              onMouseMove={() => setActive(i)}
              onClick={() => open(href)}
            >
              <Icon size={18} />
              <span>
                {title}
                <small>{subtitle}</small>
              </span>
              {active === i && <CornerDownLeft size={16} />}
            </div>
          ))}
        </div>
      </div>
    </dialog>
  )
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Link2, List, Search } from 'lucide-react'
import type { Session } from '../chat/useSession'
import { isMac } from '../lib/actions'
import { Reader, CopyButton, TryExample } from '../guide/Reader'
import { library, type Guide, type Section } from '../guide/articles'
import { useLabels, type ReaderLanguage } from '../guide/language'
import { GuideSearch } from '../guide/GuideSearch'
import river from '../assets/batanghari.webp'
import desktopReview from '../assets/desktop-beta.png'
import '../guide/docs.css'

function Topics({ page }: { page: Guide }) {
  const labels = useLabels()
  const { groups, guides } = library[labels.lang]
  return (
    <nav className="guide-topics" aria-label={labels.topics}>
      {groups.map((group) => (
        <div key={group}>
          <h2>{group}</h2>
          {guides
            .filter((guide) => guide.group === group)
            .map(({ path, icon: Icon, title }) => (
              <a key={path} href={path} aria-current={path === page.path ? 'page' : undefined}>
                <Icon size={17} />
                {title}
              </a>
            ))}
        </div>
      ))}
    </nav>
  )
}

function Cover({ model }: { model: Session }) {
  const labels = useLabels()
  const { introductions } = library[labels.lang]
  const [active, select] = useState(0)
  const example = introductions[active]
  return (
    <section className="guide-cover" id="contoh" tabIndex={-1} aria-label={labels.example}>
      <img src={river} width="1983" height="793" alt={labels.river} />
      <div className="cover-content">
        <div role="group" aria-label={labels.choose}>
          {introductions.map(({ label }, i) => (
            <button key={label} type="button" aria-pressed={i === active} onClick={() => select(i)}>
              {label}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          <span key={example.label}>{example.text}</span>
        </p>
        <TryExample model={model} example={example} />
      </div>
    </section>
  )
}

function Part({ section, model, page }: { section: Section; model: Session; page: Guide }) {
  const labels = useLabels()
  const { guides } = library[labels.lang]
  const { id, heading, steps, items, body, example, related } = section
  if (id === 'contoh') return <Cover model={model} />
  return (
    <section className="guide-section" aria-labelledby={id}>
      <h2 id={id} tabIndex={-1}>
        <a href={page.path + '#' + id}>
          {heading}
          <Link2 size={17} />
        </a>
      </h2>
      {steps && (
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {body && <p>{body}</p>}
      {section.commands?.map(([caption,code]) => <div className="guide-command" key={code}>
        <div><strong>{caption}</strong><CopyButton text={code} label={labels.copy} model={model}/></div>
        <code dir="ltr">{code}</code>
      </div>)}
      {page.path==='/docs' && id==='mulai' && <a className="guide-more" href="/pasang">{labels.install} <ArrowRight size={16}/></a>}
      {id==='pemakaian' && <a className="guide-more" href="/settings/usage">{labels.lang==='id'?'Buka Penggunaan':'Open Usage'} <ArrowRight size={16}/></a>}
      {id==='editor' && <a className="guide-more" href="https://github.com/yourboomax/nurza-community/releases/latest/download/nurza-vscode.vsix" target="_blank" rel="noreferrer">{labels.lang==='id'?'Unduh ekstensi VS Code':'Download the VS Code extension'} <ArrowRight size={16}/></a>}
      {id === 'sumber-desktop' && (
        <a className="guide-more" href="https://github.com/yourboomax/nurza-community/tree/main/desktop" target="_blank" rel="noopener noreferrer">
          {labels.lang === 'id' ? 'Kode sumber dan panduan build di GitHub' : 'Source code and build guide on GitHub'}
          <ArrowRight size={16} />
        </a>
      )}
      {id === 'ubah-berkas' && (
        <figure className="guide-desktop">
          <a href={desktopReview} target="_blank" rel="noopener noreferrer">
            <img width={1220} height={810} loading="lazy" src={desktopReview} alt={labels.lang === 'id'
              ? 'Dialog izin memperlihatkan fungsi sum yang mengganti pengurangan menjadi penjumlahan.'
              : 'The approval dialog shows a change from subtraction to addition in the sum function.'} />
            <span>
              {labels.lang === 'id' ? 'Lihat contoh ukuran penuh di tab baru' : 'View the full-size example in a new tab'}
              <ArrowUpRight size={16} aria-hidden="true" />
            </span>
          </a>
        </figure>
      )}
      {items && (
        <dl>
          {items.map(([label, details]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{details}</dd>
            </div>
          ))}
        </dl>
      )}
      {example && (
        <div className="guide-example">
          <p>{example.text}</p>
          <div>
            <TryExample model={model} example={example} withCopy />
          </div>
        </div>
      )}
      {related && (
        <div className={id === 'pilihan' ? 'guide-picks' : 'guide-related'}>
          {related.map((href) => {
            const { title, lead, icon: Icon } = guides.find((guide) => guide.path === href)!
            return (
              <a key={href} href={href}>
                <span>
                  <Icon size={19} />
                  {title}
                  <ArrowRight className="reader-jump" size={16} />
                </span>
                {id === 'pilihan' && <p>{lead}</p>}
              </a>
            )
          })}
        </div>
      )}
      {id === 'batik' && (
        <a className="guide-more" href="/#cerita">
          {labels.angso} <ArrowRight size={16} />
        </a>
      )}
      {id === 'data' && (
        <a className="guide-more" href="/privasi.html" target="_blank" rel="noreferrer">
          {labels.policy} <ArrowRight size={16} />
        </a>
      )}
      {id === 'masuk' && model.identity.accounts && !model.account && (
        <div className="guide-auth">
          <a className="reader-button" href="/masuk">
            {labels.login} <ArrowRight size={16} />
          </a>
          <a className="guide-more" href="/daftar">
            {labels.signup}
          </a>
        </div>
      )}
    </section>
  )
}

function ShareGuide({ page, model, hash }: { page: Guide; model: Session; hash: string }) {
  const labels = useLabels()
  const anchor = page.sections.some((section) => section.id === hash) ? '#' + hash : ''
  const link = location.origin + page.path + anchor
  return (
    <CopyButton
      key={link}
      model={model}
      label={labels.copyLink}
      icon={<Link2 size={16} />}
      text={link}
    />
  )
}

function Outline({ page, model, hash }: { page: Guide; model: Session; hash: string }) {
  const labels = useLabels()
  const host = useRef<HTMLElement>(null)
  const [active, setActive] = useState('')
  useLayoutEffect(() => {
    const reader = host.current!.closest('.reader')!
    const sections = page.sections.map(({ id }) => document.getElementById(id)!)
    const header = reader.querySelector('header')!
    const target = sections.find((node) => node.id === hash)
    function update() {
      const top = header.getBoundingClientRect().bottom
      const atEnd = reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 2
      // Near the end several headings can share the same final scroll position.
      if (atEnd && target && target.getBoundingClientRect().top >= top) {
        setActive(target.id)
        return
      }
      const seen =
        atEnd && reader.scrollTop > 0
          ? sections.at(-1)
          : sections.findLast((node) => node.getBoundingClientRect().top <= top + 55)
      setActive((seen ?? sections[0]).id)
    }
    update()
    const resize = new ResizeObserver(update)
    resize.observe(reader.querySelector('article')!)
    reader.addEventListener('scroll', update)
    return () => {
      reader.removeEventListener('scroll', update)
      resize.disconnect()
    }
  }, [page, hash])
  return (
    <aside className="guide-outline" ref={host}>
      <h2>
        <List size={16} />
        {labels.here}
      </h2>
      <nav aria-label={labels.here}>
        {page.sections.map(({ id, heading }) => (
          <a key={id} href={page.path + '#' + id} aria-current={active === id ? 'location' : undefined}>
            {heading}
          </a>
        ))}
      </nav>
      <ShareGuide page={page} model={model} hash={hash} />
    </aside>
  )
}

export default function Docs({
  model,
  route,
  hash,
  language,
}: {
  model: Session
  route: string
  hash: string
  language: ReaderLanguage
}) {
  const { labels } = language
  const { guides } = library[language.lang]
  const [searching, search] = useState(false)
  const path = route.replace(/\/$/, '')
  const index = guides.findIndex((guide) => guide.path === path)
  const page: Guide = guides[index] ?? {
    ...guides[0],
    path,
    title: labels.missing,
    group: labels.help,
    lead: labels.missingLead,
    sections: [{ id: 'pilihan', heading: labels.back, related: ['/docs', '/docs/bantuan'] }],
  }
  const previous = guides[index - 1]
  const next = guides[index + 1]
  const topics = <Topics page={page} />
  const sidebar = useRef<HTMLElement>(null)
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault()
        search(true)
      }
    }
    window.addEventListener('keydown', keyDown)
    return () => window.removeEventListener('keydown', keyDown)
  }, [])
  useLayoutEffect(() => {
    const sidebarNode = sidebar.current!
    const selected = sidebarNode.querySelector<HTMLElement>('[aria-current="page"]')
    if (selected) selected.scrollIntoView({ block: 'nearest' })
    search(false)
  }, [path, hash])

  return (
    <Reader
      model={model}
      language={language}
      title={index === 0 ? labels.guides : page.title + ' · ' + labels.guides}
      description={page.lead}
      route={path}
      hash={hash}
      topics={topics}
      onSearch={() => search(true)}
    >
      <div className="guide-columns">
        <aside ref={sidebar} className="guide-sidebar" aria-label={labels.guides}>
          <button
            type="button"
            className="guide-find"
            aria-haspopup="dialog"
            onClick={() => search(true)}
          >
            <Search size={16} />
            {labels.search}
            <kbd>{isMac() ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          {topics}
        </aside>
        <main id="isi" tabIndex={-1} className="guide-main">
          <article key={page.path}>
            <nav aria-label={labels.breadcrumb} className="guide-crumb">
              <a href="/docs">{labels.guides}</a>
              <ChevronRight size={14} />
              {page.group}
              <ShareGuide page={page} model={model} hash={hash} />
            </nav>
            <h1 tabIndex={-1}>{page.title}</h1>
            <p className="guide-lead">{page.lead}</p>
            {page.sections.map((section) => (
              <Part section={section} model={model} page={page} key={section.id} />
            ))}
          </article>
          <nav className="guide-pagination" aria-label={labels.paging}>
            {previous && (
              <a href={previous.path} rel="prev">
                <ArrowLeft size={17} />
                <span>
                  <small>{labels.previous}</small>
                  {previous.title}
                </span>
              </a>
            )}
            {next && (
              <a href={next.path} rel="next">
                <span>
                  <small>{labels.next}</small>
                  {next.title}
                </span>
                <ArrowRight size={17} />
              </a>
            )}
          </nav>
          <footer className="guide-footer">
            <span lang="id">Inisiatif UNH IT Center</span>
            <a href="/privasi.html" target="_self">
              {labels.privacy}
            </a>
            <a href="/docs/bantuan">{labels.faq}</a>
          </footer>
        </main>
        <Outline page={page} model={model} hash={hash} />
      </div>
      {searching && <GuideSearch close={() => search(false)} />}
    </Reader>
  )
}

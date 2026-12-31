import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, Copy, Menu, Moon, Search, Sun, X } from 'lucide-react'
import { InstallLink } from '../components/InstallLink'
import { Brand } from '../components/Brand'
import type { Session } from '../chat/useSession'
import { copyText } from '../lib/actions'
import type { Mode } from '../modes'
import { Labels, useLabels, type ReaderLanguage } from './language'
import './reader.css'

type ReaderProps = {
  model: Session
  language: ReaderLanguage
  route: string
  hash: string
  title: string
  description: string
  topics?: ReactNode
  onSearch?: () => void
  children: ReactNode
}

export function Reader({
  model,
  language,
  route,
  hash,
  title,
  description,
  topics,
  onSearch,
  children,
}: ReaderProps) {
  const { lang, labels, change, scheme, switchTheme } = language
  const root = useRef<HTMLDivElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  const home = route === '/'
  const guest = home && model.identity.accounts && !model.account
  const light = scheme === 'light'
  const themeLabel = light ? labels.dark : labels.light
  const chat = model.data.current ? '/chat/' + model.data.current : '/chat'

  useLayoutEffect(() => {
    const host = root.current!
    drawer.current?.close()
    const section = hash && document.getElementById(hash)
    if (section && host.contains(section)) {
      section.scrollIntoView({ block: 'start' })
      section.focus({ preventScroll: true })
    } else {
      host.scrollTop = 0
      host.querySelector('h1')?.focus({ preventScroll: true })
    }
  }, [route, hash])

  // The session can change the number of FAQ rows after a direct anchor opens.
  // Align once after layout settles, unless the visitor has moved away.
  useLayoutEffect(() => {
    if (!home || !hash || !model.ready) return
    const host = root.current!
    const section = document.getElementById(hash)
    if (!section || !host.contains(section) || document.activeElement !== section) return
    let active = true
    const start = host.scrollTop
    void document.fonts.ready.then(() => {
      if (active && host.scrollTop === start && document.activeElement === section) {
        section.scrollIntoView({ block: 'start' })
      }
    })
    return () => {
      active = false
    }
  }, [home, hash, model.ready])

  useEffect(() => {
    const original = document.documentElement.lang
    document.documentElement.lang = lang
    return () => {
      document.documentElement.lang = original
    }
  }, [lang])

  useEffect(() => {
    document.title = home ? 'NURZA · ' + title : title + ' · NURZA'
    const url = new URL(route, 'https://nurza.ai.id').href
    const metadata = [
      ['link[rel="canonical"]', 'href', url],
      ['meta[name="description"]', 'content', description],
      ['meta[property="og:title"]', 'content', document.title],
      ['meta[property="og:description"]', 'content', description],
      ['meta[property="og:url"]', 'content', url],
      ['meta[property="og:locale"]', 'content', lang === 'en' ? 'en_US' : 'id_ID'],
    ]
    const restore = metadata.map(([selector, key, value]) => {
      const element = document.querySelector(selector)
      const before = element?.getAttribute(key)
      element?.setAttribute(key, value)
      return () => {
        if (before != null) element?.setAttribute(key, before)
      }
    })
    return () => restore.forEach((reset) => reset())
  }, [title, description, route, home, lang])

  const navigation = [
    home ? [chat, 'Chat'] : ['/', labels.home],
    ['/fitur', labels.features],
    ['/#cerita', labels.story],
    ['/docs', labels.guides],
    ['/pembaruan', labels.updates],
    ['/#kampus', labels.about],
  ].map(([href, name]) => (
    <a
      key={href}
      href={href}
      aria-current={
        href === route || (topics && href === '/docs')
          ? 'page'
          : home && href === '/#' + hash
            ? 'location'
            : undefined
      }
    >
      {name}
    </a>
  ))
  const theme = (
    <button
      type="button"
      className="reader-icon reader-theme"
      aria-label={themeLabel}
      title={themeLabel}
      onClick={switchTheme}
    >
      {light ? <Moon /> : <Sun />}
    </button>
  )
  return (
    <Labels.Provider value={labels}>
      <div ref={root} lang={lang} className={home ? 'reader front' : 'reader'} data-scheme={scheme}>
        <a className="reader-skip" href={route + '#isi'}>
          {labels.skip}
        </a>
        <header className="reader-top">
          <div className="reader-bar">
            <button
              type="button"
              className="reader-icon reader-mobile"
              aria-label={labels.open}
              aria-haspopup="dialog"
              onClick={() => drawer.current?.showModal()}
            >
              <Menu />
            </button>
            <Brand
              label={labels.home + ' · NURZA'}
              onHome={home && !hash ? () => root.current?.scrollTo(0, 0) : undefined}
            />
            <nav aria-label={labels.nav}>{navigation}</nav>
            <div className="reader-actions">
              {onSearch && (
                <button
                  type="button"
                  className="reader-icon reader-mobile"
                  onClick={onSearch}
                  aria-haspopup="dialog"
                  aria-label={labels.search}
                >
                  <Search />
                </button>
              )}
              <div className="reader-language" role="group" aria-label="Bahasa / Language">
                <button
                  type="button"
                  lang="id"
                  aria-label="ID · Bahasa Indonesia"
                  title="Bahasa Indonesia"
                  aria-pressed={lang === 'id'}
                  onClick={() => change('id')}
                >
                  ID
                </button>
                <button
                  type="button"
                  lang="en"
                  aria-label="EN · English"
                  title="English"
                  aria-pressed={lang === 'en'}
                  onClick={() => change('en')}
                >
                  EN
                </button>
              </div>
              {theme}
              {guest ? (
                <>
                  <a className="landing-signin" href="/masuk">
                    {labels.login}
                  </a>
                  <a className="reader-button" href="/daftar">
                    {labels.signup}
                  </a>
                </>
              ) : (
                <a className="reader-button" href={chat}>
                  {labels.chat}
                </a>
              )}
            </div>
          </div>
        </header>
        <dialog
          ref={drawer}
          className="reader-drawer"
          aria-label={labels.menu}
          onClick={(e) => {
            if (e.target === drawer.current || (e.target as Element).closest('a'))
              drawer.current?.close()
          }}
        >
          <div>
            <div className="drawer-head">
              <Brand label={labels.home + ' · NURZA'} to={home ? '/#isi' : '/'} />
              {theme}
              <button
                className="reader-icon"
                aria-label={labels.close}
                onClick={() => drawer.current?.close()}
              >
                <X />
              </button>
            </div>
            <nav aria-label={labels.nav} className="drawer-links">
              {navigation}
              {route !== '/pasang' && <InstallLink label={labels.install} className="drawer-install" />}
              {home && <a href="/#dokumentasi">{labels.faq}</a>}
              {guest && <a href="/masuk">{labels.login}</a>}
            </nav>
            {topics}
          </div>
        </dialog>
        {children}
      </div>
    </Labels.Provider>
  )
}

export type Example = { text: string; mode?: Mode }

export function CopyButton({
  text,
  label,
  model,
  icon = <Copy size={16} />,
}: {
  text: string
  label: string
  model: Session
  icon?: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  const labels = useLabels()
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <button
      type="button"
      className="reader-copy"
      title={copied ? labels.copied : label}
      onClick={async () => {
        try {
          await copyText(text)
          setCopied(true)
        } catch {
          model.notify(labels.manual)
        }
      }}
    >
      {copied ? <Check size={16} /> : icon}
      <span aria-live="polite">{copied ? labels.copied : label}</span>
    </button>
  )
}

export function TryExample({
  model,
  example: { text, mode = 'chat' },
  withCopy,
}: {
  model: Session
  example: Example
  withCopy?: boolean
}) {
  const labels = useLabels()
  // Open an editable draft only. Never replace unsent work or attach a file to an example.
  if (
    model.data.draft ||
    model.data.files.length ||
    model.exhausted ||
    (mode === 'image' && !model.identity.pictures)
  ) {
    return <CopyButton key={text} text={text} label={labels.copyExample} model={model} />
  }
  return (
    <>
      <button
        type="button"
        className="reader-button"
        onClick={() => {
          model.choose()
          model.setMode(mode)
          model.update({ draft: text })
        }}
      >
        {labels.tryChat} <ArrowRight size={16} />
      </button>
      {withCopy && <CopyButton key={text} text={text} model={model} label={labels.copy} />}
    </>
  )
}

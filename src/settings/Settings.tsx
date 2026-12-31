import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, ExternalLink, Menu, Search, X } from 'lucide-react'
import { go } from '../lib/navigation'
import { Avatar } from './Avatar'
import { aliases, catalog, type Translate } from './catalog'
import { route, type Panels } from './controls'
import { ProfilePanels } from './ProfilePanels'
import { AppPanels } from './AppPanels'
import { DataPanels } from './DataPanels'
import { AccountPanels } from './AccountPanels'
import './settings.css'

const mobile = '(max-width: 760px)'
// A web build can ship before the optional release notes page.
const hasUpdatesPage = Object.keys(import.meta.glob('../pages/Updates.tsx')).length > 0
function settingsContent(p: Panels) {
  switch (p.section) {
    case 'account':
    case 'profile':
    case 'personalization':
      return <ProfilePanels {...p} />
    case 'archived-chats':
    case 'usage':
    case 'storage':
    case 'data-controls':
    case 'offline':
      return <DataPanels {...p} />
    case 'security':
    case 'passwords':
    case 'editor':
    case 'connections':
    case 'plan':
    case 'trusted-contact':
    case 'family':
    case 'safety':
      return <AccountPanels {...p} />
    default:
      return <AppPanels {...p} />
  }
}
export default function Settings(props: Omit<Panels, 't'>) {
  const { model: m, language } = props
  const t: Translate = (id, en) => (language.lang === 'en' ? en : id)
  const groups = catalog(t)
  const all = groups.flatMap((g) => g.items)
  const slug = Object.hasOwn(aliases, props.section) ? aliases[props.section] : props.section
  const selected = all.find((x) => x.slug === slug) || all.find((x) => x.slug === 'account')!
  const [query, search] = useState('')
  const [small, resize] = useState(() => matchMedia(mobile).matches)
  const [menu, open] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const focusSearch = useRef(false)
  const panel = useRef<HTMLElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const words = query.trim().toLowerCase().split(/\s+/)
  const terms =
    words.length > 1
      ? words.filter((word) => !/^(ganti|ubah|atur|sunting|change|set|edit|my)$/.test(word))
      : words
  const filtered = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((s) => {
        const extra =
          s.slug === 'profile'
            ? [m.account?.name || m.device.guestName, m.profile?.handle].filter(Boolean).join(' ')
            : ''
        const haystack = s.terms + ' ' + extra.toLowerCase()
        return terms.every((w) => haystack.includes(w))
      }),
    }))
    .filter((g) => g.items.length)
  const matches = filtered.flatMap((g) => g.items)
  const path = m.data.current && !m.privateChat ? '/chat/' + m.data.current : '/chat'
  function back() {
    go(path, true)
  }
  function hide() {
    open(false)
    opener.current?.focus()
  }
  function visit(part: string) {
    search('')
    open(false)
    if (selected.slug !== part) go(route(part), true)
    panel.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    const media = matchMedia(mobile)
    function update() {
      resize(media.matches)
      open(false)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useLayoutEffect(() => {
    const el = panel.current
    if (el) {
      el.scrollTop = 0
      el.focus({ preventScroll: true })
    }
    const active = document.querySelector<HTMLElement>('.set-nav [aria-current=page]')
    if (active) active.scrollIntoView({ block: 'nearest' })
  }, [selected.slug])
  useLayoutEffect(() => {
    if (!menu) return
    const active = document.querySelector<HTMLButtonElement>('.set-nav [aria-current=page]')
    if (focusSearch.current || !active) field.current?.focus()
    else {
      active.focus({ preventScroll: true })
      active.scrollIntoView({ block: 'nearest' })
    }
    focusSearch.current = false
  }, [menu])
  useEffect(() => {
    const prev = document.documentElement.lang
    document.documentElement.lang = language.lang
    document.title = selected.title + ' · ' + t('Pengaturan', 'Settings') + ' · NURZA'
    return () => {
      document.documentElement.lang = prev
    }
  }, [language.lang, selected.slug])
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || document.querySelector('dialog[open]') || e.isComposing) return
      if (
        (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
        e.target instanceof Element &&
        e.target.closest('.set-item')
      ) {
        e.preventDefault()
        const buttons = Array.from(
          document.querySelectorAll<HTMLButtonElement>('.set-nav-list .set-item'),
        )
        const i = buttons.indexOf(e.target.closest<HTMLButtonElement>('.set-item')!)
        if (e.key === 'ArrowUp' && i === 0) field.current?.focus()
        else buttons[i + (e.key === 'ArrowDown' ? 1 : -1)]?.focus()
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        if (query) search('')
        else if (menu) hide()
        else back()
      }
      if (
        m.device.shortcuts &&
        ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) ||
          (e.key === '/' && !(e.target as HTMLElement).closest('input,select,textarea')))
      ) {
        e.preventDefault()
        if (small && !menu) {
          focusSearch.current = true
          open(true)
        } else field.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [query, menu, small, path, m.device.shortcuts])
  const display = m.account?.name || m.device.guestName || t('Tamu', 'Guest')
  return (
    <div className={'settings-root' + (menu ? ' set-menu-open' : '')} lang={language.lang}>
      <nav
        id="settings-navigation"
        className="set-nav"
        aria-label={t('Pengaturan', 'Settings')}
        inert={small && !menu}
      >
        <div className="set-nav-top">
          <div className="set-nav-head">
            <a
              className="set-back"
              href={path}
              onClick={(e) => {
                e.preventDefault()
                back()
              }}
            >
              <ArrowLeft size={18} />
              {t('Kembali ke chat', 'Back to chat')}
            </a>
            {small && (
              <button className="set-icon" aria-label={t('Tutup menu', 'Close menu')} onClick={hide}>
                <X size={19} />
              </button>
            )}
          </div>
          <div className="set-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              ref={field}
              placeholder={t('Cari pengaturan', 'Search settings')}
              aria-label={t('Cari pengaturan', 'Search settings')}
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && matches.length)
                  visit(matches[0].slug)
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  document.querySelector<HTMLButtonElement>('.set-nav-list button')?.focus()
                }
                if (e.key === 'Escape' && query) {
                  e.preventDefault()
                  e.stopPropagation()
                  search('')
                }
              }}
            />
            {query ? (
              <button
                onClick={() => {
                  search('')
                  field.current?.focus()
                }}
                aria-label={t('Hapus pencarian', 'Clear search')}
              >
                <X size={15} />
              </button>
            ) : (
              m.device.shortcuts && !small && <kbd>/</kbd>
            )}
          </div>
        </div>
        <div className="set-nav-list">
          {query && (
            <div role="status" className="set-count">
              {matches.length
                ? matches.length + ' ' + t('hasil', matches.length === 1 ? 'result' : 'results')
                : t(
                    'Tidak ada pengaturan yang cocok. Coba kata lain.',
                    'No matching settings. Try another word.',
                  )}
            </div>
          )}
          {filtered.map((g) => (
            <div className="set-nav-group" key={g.title}>
              <h2>{g.title}</h2>
              {g.items.map(({ slug, icon: Icon, title }) => (
                <button
                  key={slug}
                  aria-description={slug === 'profile' ? title : undefined}
                  aria-current={slug === selected.slug ? 'page' : undefined}
                  className={'set-item' + (slug === 'profile' ? ' set-user' : '')}
                  onClick={() => visit(slug)}
                >
                  {slug === 'profile' ? (
                    <Avatar name={m.account?.name || m.device.guestName} profile={m.profile} />
                  ) : (
                    <Icon size={17} strokeWidth={1.75} />
                  )}
                  <span>{slug === 'profile' ? display : title}</span>
                  {slug === 'profile' && <ChevronRight size={15} />}
                </button>
              ))}
            </div>
          ))}
          {!query && (
            <div className="set-nav-group set-links">
              <h2>{t('Bantuan', 'Help')}</h2>
              {hasUpdatesPage && (
                <a href="/pembaruan" target="_blank" rel="noopener noreferrer">
                  {t('Pembaruan', 'Updates')}
                  <ExternalLink size={14} />
                </a>
              )}
              <a href="/docs" target="_blank" rel="noopener noreferrer">
                {t('Panduan NURZA', 'NURZA guides')}
                <ExternalLink size={14} />
              </a>
              <a
                href="https://github.com/yourboomax/nurza-community"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(
                  'NURZA Community di GitHub, buka tab baru',
                  'NURZA Community on GitHub, opens in a new tab',
                )}
              >
                NURZA Community
                <ExternalLink size={14} />
              </a>
            </div>
          )}
        </div>
      </nav>
      <main
        ref={panel}
        className="set-panel"
        aria-labelledby="set-title"
        tabIndex={-1}
        inert={small && menu}
      >
        {small && (
          <div className="set-mobile">
            <button
              className="set-icon"
              ref={opener}
              onClick={() => open(true)}
              aria-label={t('Buka menu pengaturan', 'Open settings menu')}
              aria-controls="settings-navigation"
              aria-expanded={menu}
            >
              <Menu size={20} />
            </button>
            <button className="set-mobile-heading" onClick={() => open(true)}>
              {t('Pengaturan', 'Settings')}
            </button>
            <button
              onClick={back}
              className="set-icon"
              aria-label={t('Kembali ke chat', 'Back to chat')}
            >
              <X size={20} />
            </button>
          </div>
        )}
        <div className="set-panel-inner" key={selected.slug}>
          <header className="set-heading">
            <h1 id="set-title">{selected.title}</h1>
            <p>{selected.lead}</p>
          </header>
          {m.syncError && (
            <p className="set-error" role="alert">
              {m.syncError}
            </p>
          )}
          {settingsContent({ ...props, t, section: selected.slug })}
        </div>
      </main>
    </div>
  )
}

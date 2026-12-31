import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUp,
  BookOpen,
  MonitorPlay,
  Braces,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  CircleAlert,
  CircleUserRound,
  CodeXml,
  FileCode2,
  Folder,
  FolderOpen,
  Globe,
  KeyRound,
  ListChecks,
  LoaderCircle,
  MessageCircle,
  Minus,
  PanelLeft,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Square,
  SquarePen,
  TestTubeDiagonal,
  Undo2,
  X,
} from 'lucide-react'
import {
  send,
  subscribe,
  type Action,
  type Effort,
  type Folder as Project,
  type Mode,
  type Response,
  type Review,
  type Row,
} from './bridge'
import { Dialog, Message, ReviewDialog } from './Review'
import '@fontsource-variable/inter/index.css'
import './workspace.css'

type Modal =
  | { kind: 'usage' | 'previewLogs'; text: string }
  | { kind: 'preview'; name: string; text: string }
  | { kind: 'settings' | 'site' | 'account' | 'close' | 'new' | 'replace' }
  | { kind: 'pair'; code: string }
const levels = { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' }
const modes = {
  plan: ['Baca saja', 'Pelajari kode dan buat rencana. Tidak bisa mengedit atau menjalankan perintah.'],
  ask: ['Tanya dulu', 'Tinjau setiap perubahan dan perintah sebelum dijalankan.'],
  edit: [
    'Edit langsung',
    'Simpan perubahan berkas secara otomatis. Tanyakan sebelum menjalankan perintah.',
  ],
  auto: [
    'Otomatis',
    'Terapkan edit dan jalankan perintah di salinan uji. Perintah dengan akses penuh tetap perlu izin.',
  ],
}
const commands = [
  ['/usage', 'Pemakaian akun'],
  ['/folder', 'Pilih folder proyek'],
  ['/permissions', 'Izin agen'],
  ['/effort', 'Tingkat penalaran'],
  ['/status', 'Status dan pengaturan'],
  ['/mcp', 'Alat lokal'],
  ['/preview', 'Jalankan aplikasi lokal'],
  ['/preview logs', 'Lihat log server lokal'],
  ['/preview stop', 'Hentikan pratinjau'],
  ['/undo', 'Urungkan perubahan sesi terakhir'],
  ['/new', 'Mulai tugas baru'],
] as const
const starters = [
  [
    Braces,
    'Pelajari proyek',
    'Jelaskan struktur proyek ini, cara menjalankannya, dan berkas yang perlu saya pelajari terlebih dahulu.',
  ],
  [
    CodeXml,
    'Perbaiki bug',
    'Cari penyebab masalah berikut, perbaiki seperlunya, lalu jalankan pengujian.\n\nMasalah: ',
  ],
  [
    TestTubeDiagonal,
    'Buat tes',
    'Temukan bagian penting yang belum memiliki pengujian, tambahkan tes dan jalankan sampai lulus.',
  ],
] as const
const brief: Partial<Record<Action['type'], string>> = {
  task: 'NURZA sedang bekerja',
  connect: 'Menghubungkan akun',
  pick: 'Memilih folder',
  undo: 'Mengurungkan perubahan',
  usage: 'Memeriksa pemakaian',
  refresh: 'Membaca daftar berkas',
  preview: 'Membaca berkas',
  startPreview: 'Menyiapkan pratinjau lokal',
  stopPreview: 'Menghentikan pratinjau',
}
const isSideAction = (action: Action) =>
  ['answer', 'allowTaskEdits', 'stop', 'guide', 'openLogin', 'chat', 'usage'].includes(action.type)
const describe = (e: unknown) =>
  typeof e === 'string'
    ? e
    : 'Tidak bisa terhubung ke ruang kode. Tutup jendela dan buka kembali NURZA.'
function IconButton({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string
  children: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      title={label}
      aria-label={label}
      className="icon"
      type="button"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
function App() {
  const [online, setOnline] = useState(false)
  const [connected, setConnected] = useState(false)
  const [project, setProject] = useState<Project | null>(null)
  const [files, setFiles] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState<Action['type'] | null>(null)
  const [stopping, setStopping] = useState(false)
  const [review, setReview] = useState<Review | null>(null)
  const [modal, setModal] = useState<Modal | null>(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('ask')
  const [effort, setEffort] = useState<Effort>('medium')
  const [mcp, setMcp] = useState(false)
  const [needle, setNeedle] = useState('')
  const [tab, setTab] = useState<'files' | 'changed'>('files')
  const [narrow, setNarrow] = useState(innerWidth < 860)
  const [sidebar, setSidebar] = useState(innerWidth >= 860)
  const [take, setTake] = useState(150)
  const [selected, setSelected] = useState(0)
  const suggestions = draft.startsWith('/')
    ? commands.filter(([command]) => command.startsWith(draft))
    : []
  const highlight = Math.min(selected, suggestions.length - 1)
  const input = useRef<HTMLTextAreaElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const stopSent = useRef(false)
  const answered = useRef<number | null>(null)
  const changes = useRef(0)
  const running = useRef<Action['type'] | null>(null)
  const latest = useRef<(e: Response) => void>(() => {})
  const streaming = useRef(false)
  const working = !!busy || !online
  const folder = project?.name
  const framework = project?.site && project.framework
  const warn = (message: string) => setError(message)
  function append(row: Row) {
    setRows((previous) => [...previous.slice(-349), row])
  }
  function dispatch(action: Action) {
    const primary = !isSideAction(action)
    if (!online || (primary && running.current)) return
    if (primary) {
      running.current = action.type
      setBusy(action.type)
      setStopping(false)
      stopSent.current = false
      setError('')
      if (action.type !== 'preview' && action.type !== 'startPreview') setModal(null)
    }
    if (action.type === 'usage') setModal({ kind: 'usage', text: '' })
    if (action.type === 'stop') {
      if (stopSent.current || !running.current) return
      stopSent.current = true
      setStopping(true)
      setReview(null)
      setModal(null)
    }
    void send(action).catch((e) => {
      if (primary) {
        running.current = null
        setBusy(null)
      }
      if (action.type === 'stop') {
        stopSent.current = false
        setStopping(false)
      }
      if (action.type === 'usage') {
        setModal((current) =>
          current?.kind === 'usage' ? { kind: 'usage', text: describe(e) } : current,
        )
        return
      }
      if ((action.type === 'answer' || action.type === 'allowTaskEdits') && running.current)
        dispatch({ type: 'stop' })
      warn(describe(e))
    })
  }
  latest.current = (e) => {
    switch (e.type) {
      case 'state':
        changes.current = e.folder?.changed.length || 0
        setOnline(true)
        setConnected(e.connected)
        setProject(e.folder)
        break
      case 'files':
        setFiles(e.files)
        setTake(150)
        break
      case 'preview':
        setModal({ kind: 'preview', name: e.name, text: e.text })
        if (innerWidth < 860) setSidebar(false)
        break
      case 'review':
        // A pending permission must never steal Escape or Enter from Usage.
        if (!stopSent.current) {
          setModal((current) => (current?.kind === 'usage' ? current : null))
          setReview(e)
        }
        break
      case 'clear':
        setRows([])
        streaming.current = false
        setMode('ask')
        setMcp(false)
        setDraft('')
        setModal(null)
        setSelected(0)
        if (e.folderChanged) {
          setNeedle('')
          setTab('files')
          setEffort('medium')
          setSidebar(innerWidth >= 860)
        }
        break
      case 'pair':
        if (!stopSent.current) setModal({ kind: 'pair', code: e.code })
        break
      case 'previewLogs':
        setModal({ kind: 'previewLogs', text: e.text })
        break
      case 'usage':
        setModal((now) => (now?.kind === 'usage' ? { kind: 'usage', text: e.text } : now))
        break
      case 'error':
        if (running.current === 'startPreview') setModal(null)
        if (running.current === 'task') append({ type: 'warning', text: e.message })
        else warn(e.message)
        break
      case 'idle': {
        const current = running.current
        if (current === 'task' && e.stopped)
          append({ type: 'note', text: 'Tugas dihentikan. Perubahan yang sudah tersimpan tetap ada.' })
        running.current = null
        setBusy(null)
        setStopping(false)
        setReview(null)
        setModal((now) => (now?.kind === 'pair' ? null : now))
        if (e.ok && current === 'startPreview')
          setModal((now) => (now?.kind === 'usage' ? now : { kind: 'site' }))
        if (e.ok && current === 'task' && changes.current) {
          setTab('changed')
          setNeedle('')
        }
        if (current === 'task' || current === 'pick' || current === 'connect')
          requestAnimationFrame(() => {
            if (!document.querySelector('dialog[open]')) input.current?.focus()
          })
        break
      }
      case 'text': {
        const merge = streaming.current
        streaming.current = true
        setRows((previous) => {
          const last = previous.at(-1)
          if (!merge || last?.type !== 'text') return [...previous.slice(-349), e]
          return [...previous.slice(0, -1), { type: 'text', text: last.text + e.text }]
        })
        break
      }
      case 'textEnd':
        streaming.current = false
        break
      default:
        append(e)
    }
  }
  useEffect(() => {
    let active = true
    void subscribe((e) => {
      if (active) latest.current(e)
    }).catch((e) => warn(describe(e)))
    const query = matchMedia('(max-width: 859px)')
    const resize = () => {
      setNarrow(query.matches)
      setSidebar(!query.matches)
    }
    query.addEventListener('change', resize)
    return () => {
      active = false
      query.removeEventListener('change', resize)
    }
  }, [])
  const pick = () => {
    if (!working)
      project && (rows.length || draft.trim())
        ? setModal({ kind: 'replace' })
        : dispatch({ type: 'pick' })
  }
  function submit(choice?: string) {
    const text = choice || draft.trim()
    if (!text || !project) return
    if (text === '/usage') {
      setDraft('')
      usage()
      return
    }
    if (working) return
    if (text === '/folder') {
      setDraft('')
      if (rows.length) setModal({ kind: 'replace' })
      else dispatch({ type: 'pick' })
      return
    }
    if (text === '/undo') {
      setDraft('')
      dispatch({ type: 'undo' })
      return
    }
    if (text === '/new') {
      setDraft('')
      setModal({ kind: 'new' })
      return
    }
    if (text === '/preview' || text === '/preview status') {
      setDraft('')
      setModal({ kind: 'site' })
      return
    }
    if (text === '/preview logs') {
      setDraft('')
      dispatch({ type: 'previewLogs' })
      return
    }
    if (text === '/preview stop') {
      setDraft('')
      dispatch({ type: 'stopPreview' })
      return
    }
    if (['/permissions', '/status', '/effort', '/mcp'].includes(text)) {
      setDraft('')
      setModal({ kind: 'settings' })
      return
    }
    const level = /^\/effort (low|medium|high)$/.exec(text)
    if (level) {
      setDraft('')
      setEffort(level[1] as Effort)
      return
    }
    if (text.startsWith('/')) {
      warn(
        'Perintah tidak dikenali. Ketik / untuk melihat pilihan. Untuk membuka proyek, gunakan /folder tanpa jalur.',
      )
      return
    }
    if (!connected) {
      setModal({ kind: 'account' })
      return
    }
    if (narrow) setSidebar(false)
    pinned.current = true
    setDraft('')
    append({ type: 'request', text })
    dispatch({ type: 'task', mode, effort, mcp, text })
  }
  function answer(allow: boolean, taskEdits = false) {
    if (!review || answered.current === review.id) return
    const { id, detail } = review
    answered.current = id
    setReview(null)
    if (detail.kind === 'agent') append({ type: 'decision', detail, allow, taskEdits })
    dispatch(
      allow && taskEdits && review.editable
        ? { type: 'allowTaskEdits', id }
        : { type: 'answer', id, allow },
    )
  }
  useLayoutEffect(() => {
    const open = () => {
      if (!review && !modal) pick()
    }
    const refresh = () => {
      if (project && !modal && !review && !working) dispatch({ type: 'refresh' })
    }
    const keys = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return
      if (e.repeat && (modal || review) && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        return
      }
      if (e.key === 'Escape') {
        // Consume the browser's default dialog cancellation as well. A held key
        // must not dismiss a review and then stop the underlying task.
        e.preventDefault()
        if (e.repeat) return
        if (modal) {
          closeModal()
          return
        }
        if (review) {
          answer(false)
          return
        }
        if (narrow && sidebar) {
          setSidebar(false)
          return
        }
        if (suggestions.length) {
          setDraft('')
          setSelected(0)
          return
        }
        if (busy === 'task' && !stopping) dispatch({ type: 'stop' })
        return
      }
      if (modal || review || e.repeat) return
      if (e.metaKey || e.ctrlKey) {
        if (e.key === 'o') {
          e.preventDefault()
          open()
        }
        if (e.key === 'n' && !working && project) {
          e.preventDefault()
          setModal({ kind: 'new' })
        }
      }
    }
    window.addEventListener('nurza-pick', open)
    window.addEventListener('nurza-refresh', refresh)
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('nurza-pick', open)
      window.removeEventListener('nurza-refresh', refresh)
      window.removeEventListener('keydown', keys)
    }
  })
  useLayoutEffect(() => {
    const el = input.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = Math.min(165, Math.max(55, el.scrollHeight)) + 'px'
    }
  }, [draft, project])
  useLayoutEffect(() => {
    if (pinned.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [rows, busy])
  useLayoutEffect(() => {
    if (suggestions.length)
      document.getElementById('command-' + highlight)?.scrollIntoView({ block: 'nearest' })
  }, [draft, highlight, suggestions.length])
  const chosen = tab === 'files' ? files : project?.changed || []
  const filtered = chosen.filter((n) => n.toLowerCase().includes(needle.toLowerCase()))
  function preview(name: string) {
    const index = files.indexOf(name)
    if (index < 0) {
      warn('Berkas ini sudah dihapus atau tidak tercantum di proyek.')
      return
    }
    dispatch({ type: 'preview', index })
  }
  const account = () => setModal({ kind: 'account' })
  const settings = () => setModal({ kind: 'settings' })
  const usage = () => {
    if (narrow) setSidebar(false)
    if (connected) dispatch({ type: 'usage' })
    else account()
  }
  const closeModal = () => {
    if (modal?.kind === 'pair') dispatch({ type: 'stop' })
    setModal(null)
  }
  const fresh = () => {
    if (rows.length || draft.trim()) setModal({ kind: 'new' })
    else input.current?.focus()
  }
  const withProject = !!project && rows.length > 0
  return (
    <div className={'shell ' + (sidebar ? 'expanded ' : '') + (narrow ? 'narrow' : '')}>
      {sidebar && narrow && (
        <button className="veil" aria-label="Tutup panel samping" onClick={() => setSidebar(false)} />
      )}
      {sidebar && (
        <aside aria-label="Panel proyek">
          <div className="brand">
            <img src="mark.svg" alt="" />
            NURZA<small>Desktop</small>
            <IconButton label="Sembunyikan panel" onClick={() => setSidebar(false)}>
              <PanelLeft />
            </IconButton>
          </div>
          <nav>
            <button onClick={pick} disabled={working}>
              <FolderOpen />
              {project ? 'Ganti folder' : 'Buka folder'}
              <kbd>{navigator.platform.includes('Mac') ? '⌘O' : 'Ctrl O'}</kbd>
            </button>
            <button onClick={fresh} disabled={working || !project}>
              <SquarePen />
              Tugas baru
            </button>
            <button onClick={() => dispatch({ type: 'chat' })} disabled={!online}>
              <MessageCircle />
              Obrolan NURZA
            </button>
          </nav>
          <div className="side-body">
            {project ? (
              <>
                <div className="tabs">
                  <button
                    aria-pressed={tab === 'files'}
                    onClick={() => {
                      setTab('files')
                      setNeedle('')
                    }}
                  >
                    Berkas
                  </button>
                  <button
                    aria-pressed={tab === 'changed'}
                    onClick={() => {
                      setTab('changed')
                      setNeedle('')
                    }}
                  >
                    Perubahan <b>{project.changed.length}</b>
                  </button>
                  <IconButton
                    label="Muat ulang berkas"
                    disabled={working}
                    onClick={() => dispatch({ type: 'refresh' })}
                  >
                    <RefreshCw />
                  </IconButton>
                </div>
                <label className="search">
                  <Search />
                  <input
                    aria-label="Cari berkas"
                    value={needle}
                    onChange={(e) => {
                      setNeedle(e.target.value)
                      setTake(150)
                    }}
                    placeholder="Cari berkas…"
                  />
                </label>
                <div className="filelist">
                  {filtered.slice(0, take).map((path) => (
                    <button key={path} title={path} onClick={() => preview(path)} disabled={working}>
                      <FileCode2 />
                      <span>
                        <bdi>{path.split('/').at(-1)}</bdi>
                        {path.includes('/') && <small>{path.slice(0, path.lastIndexOf('/'))}</small>}
                      </span>
                      {project.changed.includes(path) && <i />}
                    </button>
                  ))}
                  {!filtered.length && (
                    <p className="empty">
                      {needle
                        ? 'Berkas tidak ditemukan.'
                        : tab === 'changed'
                          ? 'Belum ada perubahan dalam sesi ini.'
                          : 'Folder ini belum berisi berkas yang bisa dibaca.'}
                    </p>
                  )}
                  {filtered.length > take && (
                    <button onClick={() => setTake(take + 150)}>Tampilkan lagi</button>
                  )}
                </div>
              </>
            ) : (
              <div className="no-project">
                <div className="eyebrow">PROYEK</div>
                <p>Berkas dan perubahan akan muncul di sini setelah kamu membuka folder.</p>
              </div>
            )}
          </div>
          <div className="bottom">
            <button onClick={usage} disabled={working && busy !== 'task'}>
              <ChartNoAxesColumn />
              Pemakaian akun
            </button>
            <button onClick={settings} disabled={working}>
              <Settings2 />
              Pengaturan agen
            </button>
            <button className="account" onClick={account} disabled={working}>
              <CircleUserRound />
              <span>
                {connected ? 'Akun terhubung' : 'Hubungkan akun'}
                <small>{connected ? 'Sesi perangkat CLI' : 'Untuk mulai memberi tugas'}</small>
              </span>
              {connected && <Check className="good" />}
            </button>
          </div>
        </aside>
      )}
      <main inert={narrow && sidebar} className={withProject ? 'active' : ''}>
        <header className="bar">
          {!sidebar && (
            <IconButton label="Tampilkan panel" onClick={() => setSidebar(true)}>
              <PanelLeft />
            </IconButton>
          )}
          <div className="title">
            <CodeXml />
            Ruang kode{' '}
            <small className="beta" title="Masih dalam tahap pengembangan">
              Beta
            </small>
          </div>
          {project && (
            <>
              <Minus className="sep" />
              <button className="crumb" onClick={pick} disabled={working} title={project.path}>
                <Folder />
                <bdi>{folder}</bdi>
                <ChevronDown />
              </button>
            </>
          )}
          <div className="grow" />
          {project && (
            <>
              <IconButton
                label="Pratinjau situs"
                disabled={working}
                onClick={() => setModal({ kind: 'site' })}
              >
                <MonitorPlay className={project.site ? 'good' : ''} />
              </IconButton>
              <IconButton
                label="Urungkan perubahan sesi terakhir"
                disabled={working || !project.undo.length}
                onClick={() => dispatch({ type: 'undo' })}
              >
                <Undo2 />
              </IconButton>
              <IconButton
                label="Tutup folder"
                disabled={working}
                onClick={() => setModal({ kind: 'close' })}
              >
                <X />
              </IconButton>
            </>
          )}
          <IconButton
            label="Panduan Desktop Beta"
            disabled={!online}
            onClick={() => dispatch({ type: 'guide' })}
          >
            <BookOpen />
          </IconButton>
        </header>
        {error && (
          <div className="notice" role="alert">
            <CircleAlert />
            <span>{error}</span>
            <IconButton label="Tutup pesan" onClick={() => setError('')}>
              <X />
            </IconButton>
          </div>
        )}
        {!project ? (
          <section className="welcome">
            <div className="intro">
              <FolderDrawing />
              <h1>Buka proyekmu di NURZA</h1>
              <p>
                Pilih folder untuk memahami kode, mengubah berkas, dan menjalankan tes bersama NURZA.
              </p>
              <button className="primary choose" onClick={pick} disabled={working}>
                <FolderOpen />
                Pilih folder proyek
              </button>
              <div className="privacy">
                <ShieldCheck />
                Mode awal meminta izin sebelum mengubah berkas.
              </div>
            </div>
          </section>
        ) : (
          <>
            {withProject && (
              <div
                className="thread"
                ref={thread}
                onScroll={(e) => {
                  let el = e.currentTarget
                  pinned.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 72
                }}
              >
                <div className="timeline">
                  {rows.map((row, i) => (
                    <Message row={row} key={i} />
                  ))}
                  {busy === 'task' && (
                    <div className="progress" role="status">
                      <LoaderCircle />
                      {stopping ? 'Menghentikan…' : review ? 'Menunggu izin…' : 'NURZA sedang bekerja…'}
                    </div>
                  )}
                </div>
              </div>
            )}
            <section className={'work ' + (!withProject ? 'start' : '')}>
              {!withProject && (
                <div className="welcome-project">
                  <span className="project-name">
                    <FolderOpen />
                    {folder}
                  </span>
                  <h1>Apa yang ingin kamu kerjakan?</h1>
                </div>
              )}
              {!connected && (
                <button className="connect" onClick={account} disabled={working}>
                  <KeyRound />
                  <span>Hubungkan akun NURZA untuk mulai mengerjakan proyek.</span>
                  <b>Hubungkan</b>
                </button>
              )}
              <div className="composer">
                {suggestions.length > 0 && (
                  <div className="slash" id="commands" role="listbox" aria-label="Perintah lokal">
                    {suggestions.map(([name, description], i) => (
                      <button
                        type="button"
                        role="option"
                        id={'command-' + i}
                        aria-selected={i === highlight}
                        key={name}
                        disabled={working && name !== '/usage'}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => submit(name)}
                      >
                        <b>{name}</b>
                        {description}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  ref={input}
                  aria-label="Tugas untuk NURZA"
                  aria-controls={suggestions.length ? 'commands' : undefined}
                  aria-autocomplete="list"
                  aria-activedescendant={suggestions.length ? 'command-' + highlight : undefined}
                  value={draft}
                  maxLength={20000}
                  onChange={(e) => {
                    setDraft(e.target.value)
                    setSelected(0)
                  }}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return
                    if (suggestions.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                      e.preventDefault()
                      setSelected(
                        (highlight + suggestions.length + (e.key === 'ArrowUp' ? -1 : 1)) %
                          suggestions.length,
                      )
                      return
                    }
                    if (suggestions.length && e.key === 'Tab' && !e.shiftKey) {
                      e.preventDefault()
                      setDraft(suggestions[highlight][0])
                      setSelected(0)
                      return
                    }
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      if (!e.repeat) submit(suggestions[highlight]?.[0])
                    }
                  }}
                  placeholder="Jelaskan tugas atau ketik / untuk perintah…"
                />
                <div className="tools">
                  <IconButton
                    label="Pilih berkas di panel"
                    onClick={() => {
                      setTab('files')
                      setSidebar(true)
                      requestAnimationFrame(() =>
                        document.querySelector<HTMLInputElement>('.search input')?.focus(),
                      )
                    }}
                    disabled={working}
                  >
                    <Plus />
                  </IconButton>
                  <label className="select">
                    <ShieldCheck />
                    <span>{modes[mode][0]}</span>
                    <ChevronDown />
                    <select
                      aria-label="Izin agen"
                      value={mode}
                      disabled={working}
                      onChange={(e) => setMode(e.target.value as Mode)}
                    >
                      {Object.entries(modes)
                        .filter(([key]) => key !== 'auto' || project.sandbox)
                        .map(([key, [label]]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="select">
                    <ListChecks />
                    <span>{levels[effort]}</span>
                    <ChevronDown />
                    <select
                      aria-label="Penalaran"
                      value={effort}
                      disabled={working}
                      onChange={(e) => setEffort(e.target.value as Effort)}
                    >
                      {Object.entries(levels).map(([key, name]) => (
                        <option key={key} value={key}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grow" />
                  {mcp && (
                    <button className="mcp" onClick={settings} disabled={working}>
                      <Plug />
                      MCP
                    </button>
                  )}
                  {busy === 'task' ? (
                    <button
                      className="send stop"
                      title="Hentikan tugas (Esc)"
                      aria-label="Hentikan tugas"
                      disabled={stopping}
                      onClick={() => dispatch({ type: 'stop' })}
                    >
                      <Square />
                    </button>
                  ) : (
                    <button
                      className="send"
                      aria-label="Kirim tugas"
                      disabled={!draft.trim() || working}
                      onClick={() => submit(suggestions[highlight]?.[0])}
                    >
                      <ArrowUp />
                    </button>
                  )}
                </div>
              </div>
              {mode !== 'ask' && <p className="mode-hint">{modes[mode][1]}</p>}
              {!withProject && (
                <div className="starters">
                  {starters.map(([Icon, title, text]) => (
                    <button
                      key={title}
                      onClick={() => {
                        setDraft(text)
                        input.current?.focus()
                      }}
                    >
                      <Icon />
                      {title}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
        <footer className="status">
          <span>
            <i className={online ? 'good-dot' : ''} />
            {working
              ? (busy && brief[busy]) || 'Menyiapkan ruang kode…'
              : project
                ? files.length.toLocaleString('id-ID') + ' berkas'
                : 'Belum ada folder'}
          </span>
          {project?.site && (
            <button className="live" disabled={working} onClick={() => setModal({ kind: 'site' })}>
              <MonitorPlay />
              Pratinjau aktif
            </button>
          )}
          {project && (
            <button onClick={settings} disabled={working}>
              <ShieldCheck />
              {project.sandbox ? 'Salinan uji tersedia' : 'Perintah perlu izin penuh'}
            </button>
          )}
          {!project && <span>Beta · Masih dalam tahap pengembangan</span>}
        </footer>
      </main>
      {review && !modal && (
        <ReviewDialog
          key={review.id}
          detail={review.detail}
          editable={review.editable}
          answer={answer}
        />
      )}
      {modal && modal.kind === 'preview' && (
        <Dialog
          title={modal.name}
          wide
          close={closeModal}
          action={
            <button
              className="primary"
              onClick={() => {
                setDraft((d) => d + (d.trim() ? ' ' : '') + '@' + modal.name + ' ')
                closeModal()
                input.current?.focus()
              }}
            >
              <Plus />
              Sebut di tugas
            </button>
          }
        >
          <pre className="preview">{modal.text}</pre>
        </Dialog>
      )}
      {modal && modal.kind === 'usage' && (
        <Dialog title="Pemakaian akun" close={closeModal}>
          {modal.text ? (
            <pre className="usage" tabIndex={0}>
              {modal.text}
            </pre>
          ) : (
            <div className="progress" role="status">
              <LoaderCircle />
              Memuat pemakaian…
            </div>
          )}
          <p className="esc-hint">
            <kbd>Esc</kbd> Tutup pemakaian
          </p>
          {review && (
            <p role="status">Ada permintaan izin yang menunggu. Tutup pemakaian untuk meninjaunya.</p>
          )}
        </Dialog>
      )}
      {modal?.kind === 'previewLogs' && (
        <Dialog title="Log pratinjau lokal" close={closeModal}>
          <pre className="preview" tabIndex={0}>
            {modal.text}
          </pre>
        </Dialog>
      )}
      {modal?.kind === 'site' && project && (
        <Dialog
          title={framework ? `Pratinjau ${framework}` : 'Pratinjau lokal'}
          close={closeModal}
          action={
            <>
              {project.site && (
                <button
                  className="quiet"
                  disabled={working}
                  onClick={() => dispatch({ type: 'stopPreview' })}
                >
                  Hentikan pratinjau
                </button>
              )}
              {framework ? (
                <button className="quiet" disabled={working} onClick={() => dispatch({ type: 'previewLogs' })}>
                  Lihat log
                </button>
              ) : (
                <button
                  className={project.site ? 'quiet' : 'primary'}
                  disabled={working || mode === 'plan'}
                  onClick={() => dispatch({ type: 'startPreview', mode })}
                >
                  {project.site ? 'Perbarui' : 'Mulai pratinjau'}
                </button>
              )}
              {project.site && (
                <button
                  className="primary"
                  disabled={working}
                  onClick={() => dispatch({ type: 'openPreview' })}
                >
                  Buka di browser
                </button>
              )}
            </>
          }
        >
          {project.site && (
            <div className="path">
              <Globe />
              {project.site}
            </div>
          )}
          {framework ? (
            <p>
              Server berjalan. Kamu bisa melanjutkan tugas sambil membuka aplikasi di browser.
              Pratinjau berhenti saat kamu menutup proyek atau keluar dari NURZA.
            </p>
          ) : project.site ? (
            <p>Pilih Perbarui setelah mengedit berkas HTML, lalu muat ulang halaman di browser.</p>
          ) : (
            <p>
              NURZA mengenali Laravel, React, Next.js, dan proyek HTML statis. Periksa perintah
              sebelum memberi izin. Kode proyek bisa membaca <code>.env</code> dan mengakses basis data.
            </p>
          )}
          {!project.site && <p>Aplikasi lain di komputer ini juga bisa membuka alamat lokal.</p>}
          {!framework && mode === 'plan' && (
            <p className="warning">Ganti mode Baca saja untuk memulai pratinjau.</p>
          )}
        </Dialog>
      )}
      {modal && modal.kind === 'settings' && (
        <Dialog title="Pengaturan agen" close={closeModal}>
          {project && (
            <div className="path">
              <Folder />
              <bdi>{project.path}</bdi>
            </div>
          )}
          <h3>Izin di proyek ini</h3>
          {Object.entries(modes)
            .filter(([key]) => key !== 'auto' || project?.sandbox)
            .map(([key, [label, hint]]) => (
              <label className="radio" key={key}>
                <input
                  type="radio"
                  name="mode"
                  checked={mode === key}
                  onChange={() => setMode(key as Mode)}
                />
                <span>
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </span>
              </label>
            ))}
          <h3>Penalaran</h3>
          <div className="segment">
            {Object.entries(levels).map(([key, name]) => (
              <button key={key} aria-pressed={key === effort} onClick={() => setEffort(key as Effort)}>
                {name}
              </button>
            ))}
          </div>
          <h3>Alat lokal</h3>
          <label className="radio">
            <input type="checkbox" checked={mcp} onChange={() => setMcp(!mcp)} />
            <span>
              <strong>Aktifkan MCP untuk sesi ini</strong>
              <small>
                Hanya server di konfigurasi pengguna. Setiap panggilan perlu izin dan dapat mengakses
                perangkat. Tidak tersedia di mode baca.
              </small>
            </span>
          </label>
          <button className="quiet" onClick={() => dispatch({ type: 'guide' })}>
            <Globe />
            Panduan Desktop Beta
          </button>
        </Dialog>
      )}
      {modal && modal.kind === 'account' && (
        <Dialog
          title={connected ? 'Akun NURZA' : 'Hubungkan akun NURZA'}
          close={closeModal}
          action={
            <button
              className="primary"
              onClick={() => dispatch({ type: connected ? 'disconnect' : 'connect' })}
            >
              {connected ? 'Lepas dari ruang kode' : 'Hubungkan perangkat'}
            </button>
          }
        >
          <p>
            Ruang kode memakai sesi perangkat NURZA CLI dan batas agen akunmu. Sesi obrolan web
            terpisah.
          </p>
          {connected ? (
            <p>
              Melepas akun menghapus percakapan, draf dan izin otomatis di ruang kode. Sambungan CLI
              tetap tersimpan di perangkat. Cabut perangkat melalui pengaturan akun untuk keluar
              sepenuhnya.
            </p>
          ) : (
            <p>
              Jika CLI sudah masuk, akun itu akan digunakan. Jika belum, cocokkan kode di browser dan
              pilih <strong>Izinkan</strong>. Tidak perlu membuka terminal.
            </p>
          )}
        </Dialog>
      )}
      {modal && modal.kind === 'pair' && (
        <Dialog
          title="Cocokkan kode di browser"
          close={closeModal}
          action={
            <>
              <button className="quiet" onClick={closeModal}>
                Batal
              </button>
              <button className="primary" onClick={() => dispatch({ type: 'openLogin' })}>
                Buka browser
              </button>
            </>
          }
        >
          <div className="pair">{modal.code}</div>
          <p>
            Pastikan kode yang sama terlihat di nurza.ai.id/cli sebelum mengizinkan perangkat. Kode
            berlaku lima menit. Jangan membagikannya.
          </p>
        </Dialog>
      )}
      {modal && (modal.kind === 'new' || modal.kind === 'replace' || modal.kind === 'close') && (
        <Dialog
          title={
            modal.kind === 'new'
              ? 'Mulai tugas baru?'
              : modal.kind === 'replace'
                ? 'Ganti folder proyek?'
                : 'Tutup folder proyek?'
          }
          close={closeModal}
          action={
            <>
              <button className="quiet" onClick={closeModal}>
                Batal
              </button>
              <button
                className="primary"
                onClick={() => {
                  if (modal.kind === 'new') setDraft('')
                  dispatch({
                    type:
                      modal.kind === 'new' ? 'new' : modal.kind === 'close' ? 'closeFolder' : 'pick',
                  })
                }}
              >
                {modal.kind === 'new'
                  ? 'Mulai baru'
                  : modal.kind === 'close'
                    ? 'Tutup folder'
                    : 'Pilih folder'}
              </button>
            </>
          }
        >
          <p>
            Percakapan, draf dan izin otomatis akan dihapus dari ruang kode. Perubahan yang sudah
            disimpan pada disk tetap ada.
          </p>
        </Dialog>
      )}
    </div>
  )
}

function FolderDrawing() {
  return (
    <svg className="drawing" viewBox="0 0 164 120" aria-hidden="true" fill="none">
      <path
        d="M34 23h30l9 10h53a6 6 0 0 1 6 6v54a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V29a6 6 0 0 1 6-6Z"
        fill="var(--folder-back)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <g transform="rotate(9 97 54)">
        <rect
          x="73"
          y="13"
          width="50"
          height="71"
          rx="4"
          fill="var(--paper)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M83 25h13m5 0h10M83 32h29M83 39h19"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(-7 65 60)">
        <rect
          x="39"
          y="28"
          width="53"
          height="61"
          rx="4"
          fill="var(--paper)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M49 40h9m6 0h13M49 47h15"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M28 51h104q6 0 5 6l-6 38q-1 6-7 6H37q-6 0-7-6l-7-38q-1-6 5-6Z"
        fill="var(--folder-front)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M70 69l-8 7 8 7m20-14 8 7-8 7M83 65l-6 22"
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="m15 42-7-3m11-5-4-6m127 5 6-6m-2 15 9-2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

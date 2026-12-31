import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Monitor, Moon, Sun, Play, Square } from 'lucide-react'
import { Mark } from '../components/Brand'
import { Current } from '../components/Current'
import { AngsoDuo } from '../vision/AngsoDuo'
import { isMac } from '../lib/actions'
import { modes, type Mode } from '../modes'
import { accents, speechOptions } from './device'
import { Group, Row, Select, Toggle, route, type Panels } from './controls'

function Appearance({ t, theme, onTheme, model: { configure, device: d } }: Panels) {
  const colors = [
    t('Bawaan', 'Default'),
    t('Ungu', 'Violet'),
    t('Biru', 'Blue'),
    t('Hijau', 'Green'),
    t('Jingga', 'Orange'),
    t('Merah muda', 'Pink'),
  ]
  const themes = [
    ['system', t('Ikuti sistem', 'System'), Monitor],
    ['light', t('Terang', 'Light'), Sun],
    ['dark', t('Gelap', 'Dark'), Moon],
  ] as const
  return (
    <>
      <Group title={t('Gaya visual', 'Visual style')}>
        <div className="set-preview-grid" role="group" aria-label={t('Tema chat', 'Chat theme')}>
          {themes.map(([id, name, Icon]) => (
            <button key={id} aria-pressed={theme === id} onClick={() => onTheme(id)}>
              <span className={'set-theme-thumb theme-' + id} aria-hidden="true">
                <i />
                <span>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <span>
                <Icon size={16} />
                {name}
                {theme === id && <Check size={15} />}
              </span>
            </button>
          ))}
        </div>
        <Select
          label={t('Tampilan', 'Appearance')}
          value={theme}
          options={themes.map(([id, n]) => [id, n] as const)}
          change={onTheme}
        />
        <Toggle
          label={t('Kontras tinggi', 'High contrast')}
          hint={t('Perjelas teks sekunder dan garis pemisah.', 'Emphasize secondary text and dividers.')}
          on={d.contrast}
          change={(contrast) => configure({ contrast })}
        />
        <Row label={t('Warna aksen', 'Accent color')} hint={colors[accents.indexOf(d.accent)]}>
          <div className="set-swatches" role="group" aria-label={t('Warna aksen', 'Accent color')}>
            {accents.map((accent, i) => (
              <button
                key={accent}
                data-swatch={accent}
                aria-pressed={d.accent === accent}
                aria-label={colors[i]}
                title={colors[i]}
                onClick={() => configure({ accent })}
              >
                {d.accent === accent && <Check size={14} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Row>
      </Group>
      <Group title={t('Keterbacaan', 'Readability')}>
        <Select
          label={t('Ukuran teks chat', 'Chat text size')}
          options={[
            ['small', t('Kecil', 'Small')],
            ['normal', t('Standar', 'Default')],
            ['large', t('Besar', 'Large')],
          ]}
          value={d.text}
          change={(text) => configure({ text })}
        />
        <Toggle
          label={t('Animasi antarmuka', 'Interface animations')}
          hint={t('Efek transisi dan gerakan di chat.', 'Chat transitions and motion.')}
          on={d.motion}
          change={(motion) => configure({ motion })}
        />
      </Group>
    </>
  )
}
function Voice({ model: { device: d, configure }, t, language }: Panels) {
  const synth = window.speechSynthesis
  const [voices, list] = useState<SpeechSynthesisVoice[]>([])
  const [active, set] = useState(false),
    [error, fail] = useState('')
  const ref = useRef<SpeechSynthesisUtterance | null>(null)
  const available = !!synth && typeof SpeechSynthesisUtterance !== 'undefined'
  useEffect(() => {
    if (!available) return
    function refresh() {
      list(synth.getVoices())
    }
    refresh()
    synth.addEventListener?.('voiceschanged', refresh)
    return () => {
      synth.removeEventListener?.('voiceschanged', refresh)
      if (ref.current) {
        ref.current.onend = null
        ref.current.onerror = null
        synth.cancel()
      }
    }
  }, [available])
  const lang = d.speech === 'auto' ? (language.lang === 'en' ? 'en-US' : 'id-ID') : d.speech
  const choices = voices.filter((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)))
  function preview() {
    if (!available) return
    if (active) {
      synth.cancel()
      set(false)
      ref.current = null
      return
    }
    const example =
      lang === 'en-US'
        ? 'Hello, I am NURZA. How can I help you today?'
        : 'Halo, saya NURZA. Hari ini, kita bahas apa?'
    const msg = speechOptions(new SpeechSynthesisUtterance(example), d, language.lang)
    msg.onend = () => {
      if (ref.current === msg) {
        ref.current = null
        set(false)
      }
    }
    msg.onerror = () => {
      if (ref.current === msg) {
        ref.current = null
        set(false)
        fail(t('Suara belum tersedia di perangkat ini.', 'Voice is unavailable on this device.'))
      }
    }
    fail('')
    set(true)
    ref.current = msg
    synth.speak(msg)
  }
  return (
    <>
      <Group title={t('Bahasa', 'Language')}>
        <Select
          label={t('Bahasa suara', 'Speech language')}
          hint={t('Untuk dikte dan pembacaan jawaban.', 'For dictation and reading responses aloud.')}
          value={d.speech}
          options={[
            ['auto', t('Otomatis', 'Automatic')],
            ['id-ID', 'Bahasa Indonesia'],
            ['en-US', 'English (US)'],
          ]}
          change={(speech) => configure({ speech, voice: '' })}
        />
      </Group>
      <Group title={t('Dikte', 'Dictation')}>
        <Toggle
          label={t('Tampilkan mikrofon', 'Show microphone')}
          hint={t(
            'Browser akan meminta izin saat Anda mulai mendikte.',
            'The browser asks for permission when you start dictating.',
          )}
          on={d.dictate}
          change={(dictate) => configure({ dictate })}
        />
      </Group>
      <Group title={t('Bacakan jawaban', 'Read aloud')}>
        {available ? (
          <>
            <Select
              label={t('Suara pembaca', 'Voice')}
              value={choices.some((v) => v.voiceURI === d.voice) ? d.voice : ''}
              options={[
                ['', t('Bawaan perangkat', 'Device default')],
                ...choices.map((v) => [v.voiceURI, v.name + ' · ' + v.lang] as const),
              ]}
              change={(voice) => configure({ voice })}
            />
            <Select
              label={t('Kecepatan', 'Speed')}
              value={String(d.speed)}
              options={[0.75, 1, 1.25, 1.5, 1.75, 2].map(
                (n) => [String(n), n.toLocaleString(language.lang) + '×'] as const,
              )}
              change={(v) => configure({ speed: Number(v) })}
            />
            <Row label={t('Pratinjau suara', 'Voice preview')}>
              <button onClick={preview} className="set-action">
                {active ? <Square size={14} /> : <Play size={14} />}
                {active ? t('Hentikan', 'Stop') : t('Dengarkan', 'Play sample')}
              </button>
            </Row>
            {error && (
              <p role="alert" className="set-error">
                {error}
              </p>
            )}
          </>
        ) : (
          <p className="set-note">
            {t(
              'Pembacaan suara belum didukung browser ini.',
              'This browser does not support reading aloud.',
            )}
          </p>
        )}
      </Group>
    </>
  )
}
function Notices({ t, model: { device: d, configure } }: Panels) {
  const available = 'Notification' in window && window.isSecureContext
  const [status, change] = useState(available ? Notification.permission : 'denied')
  const [error, fail] = useState(false)
  const [requesting, busy] = useState(false)
  useEffect(() => {
    if (!available) return
    const update = () => change(Notification.permission)
    window.addEventListener('focus', update)
    return () => window.removeEventListener('focus', update)
  }, [available])
  async function request(next: boolean) {
    if (!next) {
      configure({ desktop: false })
      return
    }
    if (!available || requesting) return
    try {
      busy(true)
      fail(false)
      const answer = await Notification.requestPermission()
      change(answer)
      if (answer === 'granted') {
        const preview = new Notification('NURZA', {
          body: t('Notifikasi untuk jawaban sudah aktif.', 'Response notifications are on.'),
          silent: d.silent,
        })
        setTimeout(() => preview.close(), 3500)
        configure({ desktop: true })
      }
    } catch {
      fail(true)
    } finally {
      busy(false)
    }
  }
  return (
    <Group title={t('Jawaban NURZA', 'NURZA responses')}>
      <Toggle
        label={t('Notifikasi di aplikasi', 'In-app notifications')}
        hint={t(
          'Tampilkan pemberitahuan saat jawaban selesai.',
          'Show a notice when an answer is ready.',
        )}
        on={d.alerts}
        change={(alerts) => configure({ alerts })}
      />
      <Toggle
        label={t('Notifikasi desktop', 'Desktop notifications')}
        hint={t(
          'Beri tahu saat tab tidak aktif. Isi pesan tidak ditampilkan.',
          'Notify me while this tab is in the background. Message content stays hidden.',
        )}
        on={d.desktop && status === 'granted'}
        disabled={!available || requesting || status === 'denied'}
        change={(v) => void request(v)}
      />
      {d.desktop && status === 'granted' && (
        <Toggle
          label={t('Senyapkan notifikasi', 'Mute notifications')}
          on={d.silent}
          change={(silent) => configure({ silent })}
        />
      )}
      {!available || error ? (
        <p role="status" className="set-note">
          {t(
            'Notifikasi desktop belum didukung di browser ini.',
            'This browser does not support desktop notifications.',
          )}
        </p>
      ) : (
        status === 'denied' && (
          <p role="status" className="set-note">
            {t(
              'Notifikasi diblokir. Ubah izin situs melalui pengaturan browser.',
              'Notifications are blocked. Change site permissions in your browser.',
            )}
          </p>
        )
      )}
    </Group>
  )
}
export function SendKeys({ model: { device: d, configure }, t }: Pick<Panels, 'model' | 't'>) {
  return (
    <Select
      label={t('Kirim pesan', 'Send message')}
      hint={t(
        'Shift dan Enter selalu membuat baris baru. Pada layar sentuh, gunakan tombol kirim.',
        'Shift and Enter always add a line. On touch screens, tap Send.',
      )}
      value={d.enter ? 'enter' : 'control'}
      options={[
        ['enter', 'Enter'],
        ['control', isMac() ? '⌘ Enter' : 'Ctrl Enter'],
      ]}
      change={(k) => configure({ enter: k === 'enter' })}
    />
  )
}
export function WebSwitch({ model: m, t }: Pick<Panels, 'model' | 't'>) {
  return (
    <Toggle
      label={t('Pencarian web', 'Web search')}
      hint={t(
        'Izinkan pencarian sumber, riset, dan pembacaan tautan di browser ini.',
        'Allow web lookups, research and reading links in this browser.',
      )}
      on={m.device.web}
      change={(web) => {
        m.configure({ web })
        if (!web && m.mode === 'research') m.setMode('chat')
      }}
    />
  )
}
export function AppPanels(p: Panels) {
  const { model: m, language, t, section } = p
  const { device: d, configure } = m
  const effort = (
    <Select
      label={t('Tingkat penalaran', 'Reasoning level')}
      value={m.level}
      change={m.setLevel}
      options={[
        ['default', t('Otomatis', 'Auto')],
        ['medium', t('Sedang', 'Medium')],
        ['high', t('Tinggi', 'High')],
      ]}
    />
  )
  switch (section) {
    case 'appearance':
      return <Appearance {...p} />
    case 'notifications':
      return <Notices {...p} />
    case 'voice':
      return <Voice {...p} />
    case 'companion':
      return (
        <Group title={t('Simbol chat baru', 'New chat symbol')}>
          <div className="set-companions">
            {(['mark', 'angso', 'orb'] as const).map((key, i) => (
              <button
                aria-pressed={d.companion === key}
                key={key}
                onClick={() => configure({ companion: key })}
              >
                <span>
                  {key === 'mark' ? (
                    <Mark size={44} />
                  ) : key === 'angso' ? (
                    <AngsoDuo />
                  ) : (
                    <Current sphere />
                  )}
                </span>
                <span>
                  {['NURZA', 'Angso Duo', t('Spektrum', 'Spectrum')][i]}
                  {d.companion === key && <Check size={15} />}
                </span>
              </button>
            ))}
          </div>
        </Group>
      )
    case 'keyboard':
      return (
        <>
          <Group title={t('Percakapan', 'Chat')}>
            <SendKeys {...p} />
            <Toggle
              label={t('Pintasan keyboard', 'Keyboard shortcuts')}
              on={d.shortcuts}
              change={(shortcuts) => configure({ shortcuts })}
            />
          </Group>
          <Group title={t('Daftar pintasan', 'Shortcut list')}>
            {[
              [t('Baris baru', 'New line'), 'Shift Enter'],
              [t('Tutup menu', 'Close menu'), 'Esc'],
              ...(d.shortcuts
                ? [
                    [t('Cari chat', 'Search chats'), isMac() ? '⌘ K' : 'Ctrl K'],
                    [t('Chat baru', 'New chat'), isMac() ? '⇧ ⌘ O' : 'Ctrl Shift O'],
                    [t('Buka pengaturan', 'Open settings'), isMac() ? '⌘ ,' : 'Ctrl ,'],
                    [t('Cari pengaturan', 'Search settings'), '/'],
                  ]
                : []),
            ].map(([label, key]) => (
              <Row key={key} label={label}>
                <kbd>{key}</kbd>
              </Row>
            ))}
          </Group>
        </>
      )
    case 'browser':
      return (
        <>
          <Group title={t('Akses web', 'Web access')}>
            <WebSwitch {...p} />
            <Toggle
              label={t('Sembunyikan judul chat', 'Hide chat titles')}
              hint={t(
                'Samarkan judul di sidebar saat berbagi layar.',
                'Hide conversation titles in your sidebar during screen sharing.',
              )}
              on={d.hidePreviews}
              change={(hidePreviews) => configure({ hidePreviews })}
            />
          </Group>
          <Group title={t('Izin situs', 'Site permissions')}>
            {[
              ['voice', t('Mikrofon', 'Microphone')],
              ['notifications', t('Notifikasi', 'Notifications')],
            ].map(([slug, label]) => (
              <Row key={slug} label={label}>
                <a className="set-action" href={route(slug)}>
                  {t('Kelola', 'Manage')}
                  <ChevronRight size={14} />
                </a>
              </Row>
            ))}
          </Group>
        </>
      )
    case 'coding':
      return (
        <Group title="Coding">
          <Toggle
            label={t('Gunakan mode Coding', 'Use coding mode')}
            hint={t(
              'Terapkan pada kotak pesan saat ini dan chat berikutnya.',
              'Use coding mode for the current draft and future chats.',
            )}
            on={m.mode === 'coding'}
            change={(on) => m.setMode(on ? 'coding' : 'chat')}
          />
          {effort}
          <Toggle
            label={t('Salin jawaban sebagai Markdown', 'Copy answers as Markdown')}
            hint={t(
              'Matikan untuk menyalin teks tanpa penanda format.',
              'Turn off to copy rendered text without formatting marks.',
            )}
            on={d.copyMarkdown}
            change={(copyMarkdown) => configure({ copyMarkdown })}
          />
          <Row
            label={t('Tinjau kode', 'Review code')}
            hint={t(
              'Mulai dengan draf permintaan ulasan. Anda dapat menyuntingnya sebelum mengirim.',
              'Start a review request as an editable draft.',
            )}
          >
            <button
              className="set-action"
              disabled={!!m.data.draft || !!m.data.files.length || m.privateChat}
              onClick={() => {
                m.choose()
                m.setMode('coding')
                m.update({
                  draft: t(
                    'Tinjau kode berikut. Cari bug, jelaskan dampaknya, dan usulkan perbaikan beserta pengujian.\n\n',
                    'Review this code. Identify bugs, explain their impact, and propose fixes and tests.\n\n',
                  ),
                })
              }}
            >
              {t('Buat draf', 'Create draft')}
            </button>
          </Row>
        </Group>
      )
    default:
      return (
        <>
          <Group title={t('Umum', 'General')}>
            <Select
              label={t('Bahasa tampilan', 'Display language')}
              hint={t(
                'Beranda, Fitur, Panduan, dan Pengaturan.',
                'Home, Features, Guides and Settings.',
              )}
              value={language.lang}
              options={[
                ['id', 'Bahasa Indonesia'],
                ['en', 'English'],
              ]}
              change={language.change}
            />
            <SendKeys {...p} />
            <Toggle
              label={t('Saran pertanyaan', 'Conversation starters')}
              hint={t('Tampilkan pilihan topik saat memulai percakapan.', 'Show ideas in a new chat.')}
              on={d.suggestions}
              change={(suggestions) => configure({ suggestions })}
            />
          </Group>
          <Group title={t('Respons', 'Responses')}>
            <Select<Mode>
              label={t('Mode chat', 'Chat mode')}
              hint={t(
                'Pakai mode ini sampai Anda memilih mode lain.',
                'Use this mode until you choose another.',
              )}
              value={m.mode}
              options={(Object.keys(modes) as Mode[])
                .filter((k) =>
                  k === 'image' ? m.identity.pictures && d.images : k !== 'research' || d.web,
                )
                .map(
                  (k) =>
                    [
                      k,
                      t(
                        modes[k].label,
                        {
                          chat: 'Automatic',
                          image: 'Create image',
                          research: 'Research',
                          coding: 'Coding',
                          reasoning: 'Reasoning',
                        }[k],
                      ),
                    ] as const,
                )}
              change={m.setMode}
            />
            {m.mode !== 'image' && effort}
            <WebSwitch {...p} />
          </Group>
        </>
      )
  }
}

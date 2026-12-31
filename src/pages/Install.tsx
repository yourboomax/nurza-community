import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronDown, MonitorDown, Smartphone } from 'lucide-react'
import type { Session } from '../chat/useSession'
import { Reader } from '../guide/Reader'
import { localize, type ReaderLanguage } from '../guide/language'
import { requestInstall, useInstallState } from '../services/install'
import '../guide/install.css'

const devices = ['Mac', 'Windows', 'Linux', 'iPhone / iPad', 'Android'] as const
type Device = (typeof devices)[number]
function device(): Device {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) return 'Android'
  if (/iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1))
    return 'iPhone / iPad'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac'
  if (/Linux|CrOS/i.test(ua)) return 'Linux'
  return 'Windows'
}

function Steps({ selected, language }: { selected: Device; language: ReaderLanguage }) {
  const t = localize[language.lang]
  const ios = selected === 'iPhone / iPad'
  const android = selected === 'Android'
  const mobile = ios || android
  const safari = ios || selected === 'Mac'
  const variants = {
    Safari: ios
      ? [
          t(
            'Buka nurza.ai.id di Safari dan ketuk Bagikan. Jika perlu, buka menu lainnya terlebih dahulu.',
            'Open nurza.ai.id in Safari and tap Share. You may need to open the More menu first.',
          ),
          t(
            'Pilih Tambah ke Layar Utama. Aktifkan Buka sebagai App Web jika tersedia.',
            'Choose Add to Home Screen. Turn on Open as Web App if available.',
          ),
          t(
            'Ketuk Tambah. Buka NURZA dari layar utama.',
            'Tap Add, then open NURZA from your Home Screen.',
          ),
        ]
      : [
          t(
            'Buka nurza.ai.id di Safari pada macOS Sonoma 14 atau versi lebih baru.',
            'Open nurza.ai.id in Safari on macOS Sonoma 14 or later.',
          ),
          t(
            'Pilih File → Tambahkan ke Dock (Add to Dock). Pilihan ini juga ada di menu Bagikan.',
            'Choose File → Add to Dock. You can also find it in the Share menu.',
          ),
          t(
            'Beri nama NURZA dan pilih Tambah. Klik ikonnya di Dock untuk mulai.',
            'Name it NURZA and choose Add. Open it from the Dock.',
          ),
        ],
    Chrome: android
      ? [
          t(
            'Buka nurza.ai.id di Chrome pada ponsel atau tablet Android.',
            'Open nurza.ai.id in Chrome on your Android phone or tablet.',
          ),
          t(
            'Ketuk ⋮ → Tambahkan ke layar utama → Instal.',
            'Tap ⋮ → Add to home screen → Install.',
          ),
          t(
            'Konfirmasikan pemasangan, lalu buka ikon NURZA di layar utama.',
            'Confirm installation, then tap the NURZA icon on your home screen.',
          ),
        ]
      : [
          t(
            'Buka nurza.ai.id di Chrome. Cari ikon instal di bilah alamat.',
            'Open nurza.ai.id in Chrome and look for the install icon in the address bar.',
          ),
          t(
            'Jika ikonnya tidak muncul, pilih ⋮ → Transmisikan, simpan, dan bagikan → Instal halaman sebagai aplikasi.',
            'If the icon is missing, choose ⋮ → Cast, save, and share → Install page as app.',
          ),
          t(
            'Pilih Instal. Buka NURZA dari daftar aplikasi di komputer.',
            'Choose Install. Find NURZA in your computer’s apps.',
          ),
        ],
    Edge: [
      t('Buka nurza.ai.id di Microsoft Edge.', 'Open nurza.ai.id in Microsoft Edge.'),
      t(
        'Pilih … → Alat lainnya → Aplikasi → Instal situs ini sebagai aplikasi.',
        'Choose … → More tools → Apps → Install this site as an app.',
      ),
      t(
        'Pilih Instal. Buka NURZA dari daftar aplikasi atau edge://apps.',
        'Choose Install. Launch NURZA from your apps or edge://apps.',
      ),
    ],
  }
  type Browser = keyof typeof variants
  const browsers: Browser[] = ios
    ? ['Safari']
    : android
      ? ['Chrome']
      : safari
        ? ['Safari', 'Chrome', 'Edge']
        : ['Chrome', 'Edge']
  const [preference, setPreference] = useState<Browser>(() =>
    /Edg\//.test(navigator.userAgent)
      ? 'Edge'
      : /Chrome\//.test(navigator.userAgent)
        ? 'Chrome'
        : 'Safari',
  )
  const browser = browsers.includes(preference) ? preference : browsers[0]
  return (
    <section aria-labelledby="install-steps" className="install-steps">
      <div className="install-heading">
        <h2 id="install-steps">
          {mobile ? <Smartphone size={21} /> : <MonitorDown size={21} />}
          {t('Pasang lewat', 'Install with')} {browser}
        </h2>
        {browsers.length > 1 && (
          <label>
            <span className="sr-only">{t('Pilih browser', 'Choose browser')}</span>
            <select value={browser} onChange={(e) => setPreference(e.target.value as Browser)}>
              {browsers.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        )}
      </div>
      <ol>
        {variants[browser].map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  )
}

export default function Install({
  model,
  language,
  hash,
}: {
  model: Session
  language: ReaderLanguage
  hash: string
}) {
  const t = localize[language.lang]
  const [selected, select] = useState(device)
  const state = useInstallState()
  const title = t('Pasang NURZA', 'Install NURZA')
  const description = t(
    'Pasang aplikasi web NURZA untuk membuka chat di jendela sendiri dari Dock, menu aplikasi, atau layar utama.',
    'Install the NURZA web app to open chat in its own window from your Dock, app menu or home screen.',
  )
  const status = {
    manual: '',
    ready: '',
    asking: t('Konfirmasikan di jendela browser.', 'Confirm in the browser dialog.'),
    dismissed: t(
      'Pemasangan dibatalkan. Anda bisa mencoba lagi lewat menu browser.',
      'Installation canceled. You can try again from the browser menu.',
    ),
    failed: t(
      'Dialog tidak terbuka. Ikuti langkah pemasangan di bawah.',
      'The dialog could not open. Follow the steps below.',
    ),
    accepted: t(
      'Permintaan diterima. Tunggu hingga ikon NURZA muncul di perangkat.',
      'Request accepted. Wait for the NURZA icon to appear on your device.',
    ),
    installed: t('NURZA sudah terpasang di perangkat ini.', 'NURZA is installed on this device.'),
  }[state]
  const done = state === 'installed' || state === 'accepted'
  return (
    <Reader
      model={model}
      language={language}
      route="/pasang"
      hash={hash}
      title={title}
      description={description}
    >
      <main id="isi" tabIndex={-1} className="install">
        <header>
          <img src="/app-192.png" fetchPriority="high" width="76" height="76" alt="" />
          <h1 tabIndex={-1}>{title}</h1>
          <p>{description}</p>
          <div className="install-beta">
            <strong className="beta-badge">Beta</strong>
            {t(
              'NURZA Desktop masih dalam tahap pengembangan. Versi uji untuk Mac dengan Apple Silicon bisa mengedit kode langsung di folder proyek.',
              'NURZA Desktop is still in development. The test build for Apple Silicon Macs can edit code directly in a project folder.',
            )}
            <a href="/docs/desktop">
              {t('Panduan Desktop Beta', 'Desktop Beta guide')}
              <ArrowRight className="reader-jump" size={16} aria-hidden="true" />
            </a>
          </div>
          {(state === 'ready' || state === 'asking') && (
            <button
              type="button"
              className="reader-button"
              onClick={requestInstall}
              disabled={state === 'asking'}
            >
              <MonitorDown size={19} />
              {t('Pasang di perangkat ini', 'Install on this device')}
            </button>
          )}
          <div role="status" className="install-status">
            {state === 'installed' && <Check size={20} />}
            {status}
          </div>
          {done && (
            <a className="reader-button" href="/chat">
              {language.labels.chat}
              <ArrowRight size={18} />
            </a>
          )}
        </header>
        <div
          role="group"
          className="install-devices"
          aria-label={t('Pilih perangkat', 'Choose a device')}
        >
          {devices.map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={name === selected}
              onClick={() => select(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <Steps key={selected} selected={selected} language={language} />
        <div className="install-details">
          <details>
            <summary>
              {t('Pilihan instal tidak muncul?', 'No install option?')}
              <ChevronDown size={17} />
            </summary>
            <p>
              {t(
                'Cek dulu apakah NURZA sudah ada di daftar aplikasi. Jika Anda memakai mode privat atau membuka tautan dari aplikasi lain, salin alamatnya ke jendela browser biasa. Gunakan Safari di iPhone atau iPad, Chrome di Android, atau salah satu browser di panduan komputer.',
                'Check whether NURZA is already in your apps. If you opened the link in a private window or inside another app, copy the address to a regular browser window. Use Safari on iPhone or iPad, Chrome on Android, or a browser listed in the desktop guide.',
              )}
            </p>
          </details>
          <details>
            <summary>
              {t('Bagaimana dengan akun dan riwayat chat?', 'What happens to my chats?')}
              <ChevronDown size={17} />
            </summary>
            <p>
              {t(
                'NURZA memerlukan internet untuk menjawab. Masuk dengan akun yang sama untuk membuka chat tersimpan. Riwayat tamu dan draf bisa tetap di browser asal. Menghapus aplikasi tidak menghapus akun Anda.',
                'NURZA needs an internet connection to reply. Sign in with the same account to open saved chats. Guest history and drafts may stay in your original browser. Removing the app does not delete your account.',
              )}
            </p>
          </details>
          <details>
            <summary>
              {t('Apakah ini aplikasi desktop native?', 'Is this a native desktop app?')}
              <ChevronDown size={17} />
            </summary>
            <p>
              {t(
                'Aplikasi web tidak mendapat akses ke folder proyek Anda. NURZA Desktop Beta tersedia sebagai kode sumber untuk diuji di Mac dengan Apple Silicon. Belum ada penginstal desktop resmi.',
                'The web app does not get access to your project folders. NURZA Desktop Beta is available as source code to test on Apple Silicon Macs. No official desktop installer is available yet.',
              )}
            </p>
            <a
              href="https://github.com/yourboomax/nurza-community/tree/main/desktop"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('Kode sumber Desktop', 'Desktop source code')} <ArrowUpRight size={16} />
            </a>
          </details>
        </div>
        <footer>
          <p>
            {t(
              'Ingin NURZA mengedit kode di folder proyek?',
              'Want NURZA to edit files in a project folder?',
            )}
          </p>
          <a href="/docs/terminal">
            {t('Panduan Terminal dan VS Code', 'Terminal and VS Code guide')}{' '}
            <ArrowRight size={16} />
          </a>
        </footer>
      </main>
    </Reader>
  )
}

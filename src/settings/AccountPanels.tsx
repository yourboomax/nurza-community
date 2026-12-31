import { useState, type FormEvent } from 'react'
import { ChevronRight, Mail } from 'lucide-react'
import { api, errorText, RequestError } from '../services/api'
import { WebSwitch } from './AppPanels'
import { Buttons, Group, MemberLink, Row, Select, Sheet, Toggle, route, type Panels } from './controls'

function Password({ model: m, t }: Panels) {
  const [visible, open] = useState(false),
    [busy, working] = useState(false),
    [error, fail] = useState('')
  const account = m.account
  if (!account) return <MemberLink t={t} />
  const change = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const next = String(form.get('new'))
    if (next !== form.get('again')) {
      fail(t('Kedua kata sandi baru tidak cocok.', 'The new passwords do not match.'))
      return
    }
    working(true)
    fail('')
    try {
      await api.passwordChange(account.id, String(form.get('current')), next)
      open(false)
      m.notify(t('Kata sandi diperbarui.', 'Password updated.'))
    } catch (err) {
      const reason = err instanceof RequestError ? err.code : ''
      fail(
        t(
          errorText(err),
          reason === 'current_password'
            ? 'Your current password is incorrect.'
            : reason === 'same_password'
              ? 'Choose a different password.'
              : reason === 'weak_password'
                ? 'Choose a unique passphrase with 15–128 characters. Avoid common patterns and numbers alone.'
                : err instanceof RequestError && err.status === 429
                  ? 'Too many attempts. Try again in a few minutes.'
                  : 'Could not update your password. Sign in again and retry.',
        ),
      )
    } finally {
      working(false)
    }
  }
  const label = t('Ubah kata sandi', 'Change password')
  return (
    <>
      {m.profile?.methods.password ? (
        <Row
          label={t('Kata sandi', 'Password')}
          hint={t(
            'Masukkan kata sandi saat ini sebelum menggantinya.',
            'Confirm your current password before changing it.',
          )}
        >
          <button
            className="set-action"
            onClick={() => {
              fail('')
              open(true)
            }}
          >
            {label}
          </button>
        </Row>
      ) : (
        <Row
          label={t('Cara masuk', 'Sign-in method')}
          hint={
            m.profile?.methods.passkey
              ? t(
                  'Akun ini memakai passkey dari perangkat Anda.',
                  'This account uses your device passkey.',
                )
              : account.email
                ? t(
                    'Akun ini menggunakan email atau penyedia masuk terhubung.',
                    'This account uses email or a linked provider.',
                  )
                : t('Periksa metode yang terhubung ke akun Anda.', 'Check your linked login options.')
          }
        />
      )}
      {visible && (
        <Sheet title={label} t={t} close={() => open(false)} busy={busy}>
          <form onSubmit={change}>
            <label className="set-field">
              {t('Kata sandi saat ini', 'Current password')}
              <input
                type="password"
                name="current"
                autoComplete="current-password"
                required
                maxLength={256}
              />
            </label>
            <label className="set-field">
              {t('Kata sandi baru', 'New password')}
              <input
                type="password"
                name="new"
                autoComplete="new-password"
                required
                minLength={15}
                maxLength={128}
              />
            </label>
            <label className="set-field">
              {t('Ulangi kata sandi baru', 'Confirm new password')}
              <input
                type="password"
                name="again"
                autoComplete="new-password"
                required
                minLength={15}
                maxLength={128}
              />
            </label>
            <p>
              {t(
                'Gunakan 15–128 karakter. Setelah perubahan, perangkat lain akan keluar dan akses editor serta CLI akan dicabut.',
                'Use 15–128 characters. Other devices will sign out and editor and CLI access will be revoked.',
              )}
            </p>
            {error && (
              <p role="alert" className="set-error">
                {error}
              </p>
            )}
            <Buttons busy={busy} t={t} close={() => open(false)} label={label} />
          </form>
        </Sheet>
      )}
    </>
  )
}
function Trusted({ model: m, t }: Panels) {
  const key = 'nurza:contact:' + (m.account?.id || 'guest')
  const [value, put] = useState(() => {
    try {
      return sessionStorage.getItem(key) || ''
    } catch {
      return ''
    }
  })
  const [address, set] = useState(value),
    [error, fail] = useState(false)
  function save(next: string) {
    try {
      if (next) sessionStorage.setItem(key, next)
      else sessionStorage.removeItem(key)
      put(next)
      set(next)
      fail(false)
      m.notify(
        next
          ? t('Kontak disimpan di tab ini.', 'Contact saved in this tab.')
          : t('Kontak dihapus.', 'Contact removed.'),
      )
    } catch {
      fail(true)
    }
  }
  return (
    <Group title={t('Kontak di tab ini', 'Contact for this tab')}>
      <form
        className="set-contact"
        onSubmit={(e) => {
          e.preventDefault()
          save(address.trim())
        }}
      >
        <label className="set-field">
          Email
          <input
            type="email"
            value={address}
            maxLength={254}
            required
            placeholder="nama@example.com"
            onChange={(e) => set(e.target.value)}
            autoComplete="off"
          />
        </label>
        <p className="set-note">
          {t(
            'Simpan dengan izin orang tersebut. Alamat ini hanya disimpan selama sesi tab ini. NURZA tidak mengirim peringatan otomatis maupun isi chat kepada siapa pun.',
            'Save with their permission. This address stays in the current tab session. NURZA does not send automatic alerts or chat content to anyone.',
          )}
        </p>
        {error && (
          <p role="alert" className="set-error">
            {t('Penyimpanan sesi diblokir.', 'Session storage is blocked.')}
          </p>
        )}
        <footer>
          <button
            type="submit"
            disabled={!address.trim() || value === address.trim()}
            className="set-action set-solid"
          >
            {t('Simpan kontak', 'Save contact')}
          </button>
        </footer>
      </form>
      {value && (
        <Row
          label={t('Hubungi sendiri', 'Contact them yourself')}
          hint={t('Buka draf kosong di aplikasi email Anda.', 'Open an empty draft in your email app.')}
        >
          <button className="set-action" onClick={() => save('')}>
            {t('Hapus', 'Remove')}
          </button>
          <a className="set-action" href={'mailto:' + encodeURIComponent(value).replace('%40', '@')}>
            <Mail size={15} />
            {t('Tulis email', 'Write email')}
          </a>
        </Row>
      )}
    </Group>
  )
}
export function AccountPanels(p: Panels) {
  const { model: m, t, modal, section } = p
  const { device: d, configure, account } = m
  const session = (
    <Row
      label={t('Perangkat aktif', 'Active sessions')}
      hint={t(
        'Lihat perangkat yang masuk dan cabut sesi yang tidak dikenali.',
        'Review signed-in devices and revoke unfamiliar sessions.',
      )}
    >
      <button className="set-action" onClick={() => modal('sessions')}>
        {t('Kelola perangkat', 'Manage devices')}
      </button>
    </Row>
  )
  const editors = (
    <Row
      label={t('Akses editor dan terminal', 'Editor and terminal access')}
      hint={t(
        'Bandingkan kode sebelum menyetujui koneksi. Cabut akses kapan saja.',
        'Match the code before approving a connection. You can revoke it at any time.',
      )}
    >
      <button className="set-action" onClick={() => modal('editor', 'vscode')}>
        VS Code dan CLI
      </button>
    </Row>
  )
  if (section === 'trusted-contact') return <Trusted {...p} />
  if (section === 'family' || section === 'safety')
    return (
      <>
        <Group
          title={
            section === 'family'
              ? t('Perangkat bersama', 'Shared device')
              : t('Waktu layar', 'Screen time')
          }
        >
          {section === 'family' ? (
            <>
              <Toggle
                label={t('Samarkan riwayat di sidebar', 'Hide titles in the sidebar')}
                hint={t(
                  'Judul dan alamat email disamarkan di sidebar chat.',
                  'Hide conversation titles and email in the chat sidebar.',
                )}
                on={d.hidePreviews}
                change={(hidePreviews) => configure({ hidePreviews })}
              />
              <p className="set-note">
                {t(
                  'Berlaku hanya di browser ini. Siapa pun yang memakainya dapat mengubah pilihan ini. Pengaturan ini tidak memantau akun anggota keluarga.',
                  'These settings apply only in this browser. Anyone using it can change them. Family members’ accounts are not monitored.',
                )}
              </p>
            </>
          ) : (
            <Select
              label={t('Pengingat istirahat', 'Break reminder')}
              hint={t(
                'Hitung waktu selama tab chat terlihat.',
                'Count time while the chat tab is visible.',
              )}
              value={String(d.reminder)}
              options={[0, 15, 30, 45, 60].map(
                (x) => [String(x), x ? x + t(' menit', ' minutes') : t('Nonaktif', 'Off')] as const,
              )}
              change={(n) => configure({ reminder: Number(n) })}
            />
          )}
        </Group>
        <Group title={t('Alat di browser ini', 'Tools in this browser')}>
          <WebSwitch {...p} />
          {m.identity.pictures && (
            <Toggle
              label={t('Pembuatan gambar', 'Image creation')}
              hint={t(
                'Tampilkan mode gambar dan izinkan pembuatan gambar otomatis.',
                'Allow image mode and automatic image generation.',
              )}
              on={d.images}
              change={(images) => {
                configure({ images })
                if (!images && m.mode === 'image') m.setMode('chat')
              }}
            />
          )}
          <Row
            label={t('Kontak tepercaya', 'Trusted contact')}
            hint={t(
              'Siapkan cara menghubungi orang yang Anda percaya.',
              'Set up a way to reach someone you trust.',
            )}
          >
            <a href={route('trusted-contact')} className="set-action">
              {t('Atur', 'Manage')}
              <ChevronRight size={14} />
            </a>
          </Row>
        </Group>
      </>
    )
  if (section === 'plan')
    return (
      <Group title={t('Akses saat ini', 'Current access')}>
        <Row
          label={account ? t('Akun NURZA', 'NURZA account') : t('Akses tamu', 'Guest access')}
          hint={
            account
              ? t(
                  'Riwayat tersinkron, memori, dan penyimpanan berkas.',
                  'Synced chat history, memory and file storage.',
                )
              : t('Riwayat lokal di browser ini.', 'Local history in this browser.')
          }
        >
          <span className="set-value">{t('Gratis', 'Free')}</span>
        </Row>
        <Row
          label={t('Tagihan', 'Billing')}
          hint={t(
            'NURZA tidak meminta metode pembayaran untuk akses ini.',
            'No payment method is required for this access.',
          )}
        />
        <Row label={t('Aktivitas dan batas', 'Activity and limits')}>
          <a className="set-action" href={route('usage')}>
            {t('Lihat penggunaan', 'View usage')}
          </a>
        </Row>
        {!account && m.identity.accounts && (
          <Row label={t('Simpan chat di akun', 'Save chats to an account')}>
            <a className="set-action set-solid" href="/daftar">
              {t('Daftar gratis', 'Sign up free')}
            </a>
          </Row>
        )}
      </Group>
    )
  if (!account)
    return (
      <Group>
        <MemberLink t={t} />
      </Group>
    )
  if (section === 'editor' || section === 'connections')
    return (
      <>
        <Group title={t('Aplikasi terhubung', 'Linked apps')}>
          {m.privateChat ? (
            <p className="set-note">
              {t(
                'Tutup chat sementara untuk mengelola editor dan terminal.',
                'Leave temporary chat to manage editors and terminals.',
              )}
            </p>
          ) : (
            <>
              {editors}
              <Row
                label={t('Terminal NURZA', 'NURZA terminal')}
                hint={t(
                  'Gunakan kode dari aplikasi terminal Anda.',
                  'Enter the code from your terminal.',
                )}
              >
                <button className="set-action" onClick={() => modal('editor', 'cli')}>
                  {t('Hubungkan CLI', 'Connect CLI')}
                </button>
              </Row>
            </>
          )}
        </Group>
        <Group title={t('Perangkat', 'Devices')}>{session}</Group>
      </>
    )
  if (section === 'passwords')
    return (
      <>
        <Group title={t('Informasi masuk', 'Sign-in details')}>
          <Password {...p} />
        </Group>
        <Group title={t('Pemulihan', 'Recovery')}>
          <Row
            label={t('Masalah saat masuk', 'Trouble signing in')}
            hint={
              account.username
                ? t(
                    'Simpan kode pemulihan dari pendaftaran di tempat pribadi.',
                    'Keep your registration recovery code in a private place.',
                  )
                : t(
                    'Gunakan metode yang Anda pilih saat mendaftar.',
                    'Use your original sign-in method.',
                  )
            }
          >
            <a className="set-action" href="/docs/akun" target="_blank" rel="noreferrer">
              {t('Panduan', 'Guide')}
            </a>
          </Row>
        </Group>
      </>
    )
  return (
    <>
      <Group title={t('Cara Anda masuk', 'How you sign in')}>
        {account.email && <Row label="Email" hint={account.email} />}
        {m.profile?.methods.google && (
          <Row label="Google" hint={t('Terhubung dengan akun Anda.', 'Connected to your account.')} />
        )}
        {m.profile?.methods.passkey && (
          <Row
            label="Passkey"
            hint={t(
              'Terdaftar pada akun ini. Kelola kunci di perangkat Anda.',
              'Registered for this account. Manage the key on your device.',
            )}
          />
        )}
        {account.username && (
          <Row label={t('Nama untuk masuk', 'Login name')}>
            <span className="set-value">{account.username}</span>
          </Row>
        )}
        {m.profile?.methods.password && <Password {...p} />}
      </Group>
      <Group title={t('Sesi', 'Sessions')}>
        {session}
        <Row
          label={t('Keluar dari NURZA', 'Sign out of NURZA')}
          hint={t(
            'Anda juga bisa memilih untuk keluar di semua perangkat.',
            'You can choose to sign out everywhere.',
          )}
        >
          <button className="set-action" onClick={() => modal('logout')}>
            {t('Keluar', 'Log out')}
          </button>
        </Row>
      </Group>
      {!m.privateChat && <Group title={t('Koneksi', 'Connections')}>{editors}</Group>}
    </>
  )
}

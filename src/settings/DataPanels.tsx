import { useEffect, useState } from 'react'
import { ArchiveRestore, Download, Search, Trash2 } from 'lucide-react'
import { formatBytes, type Library } from '../../shared/storage'
import { api, errorText, sanitize } from '../services/api'
import { AccountUsage } from './AccountUsage'
import { offlineExpiry } from '../services/offline'
import { Buttons, Group, MemberLink, Row, Sheet, Toggle, route, type Panels } from './controls'

function Capacity({ model: m, t, modal, storageOpen }: Panels) {
  const [usage, put] = useState<Library>()
  const [error, fail] = useState('')
  const [refresh, retry] = useState(0)
  const id = m.account?.id
  useEffect(() => {
    if (!id || storageOpen) return
    const controller = new AbortController()
    fail('')
    api
      .files(id, 0, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) put(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) fail(t(errorText(err), 'Could not load storage usage.'))
      })
    return () => controller.abort()
  }, [id, refresh, storageOpen])
  if (!id) return <MemberLink t={t} />
  return (
    <>
      {usage ? (
        <div className="set-space">
          <span>
            {formatBytes(usage.used)} {t('dari', 'of')} {formatBytes(usage.limit)}
          </span>
          <progress
            aria-label={t('Ruang terpakai', 'Space used')}
            value={usage.used}
            max={usage.limit}
          />
          <p>
            {usage.count} {t('berkas', 'files')} · {formatBytes(usage.remaining)}{' '}
            {t('tersisa', 'available')}
          </p>
        </div>
      ) : (
        !error && (
          <p role="status" className="set-note">
            {t('Memuat pemakaian…', 'Loading usage…')}
          </p>
        )
      )}
      {error && (
        <p role="alert" className="set-error">
          {error}{' '}
          <button className="set-action" onClick={() => retry((n) => n + 1)}>
            {t('Coba lagi', 'Retry')}
          </button>
        </p>
      )}
      <Row
        label={t('Berkas akun', 'Account files')}
        hint={t(
          'Kelola unggahan, unduh berkas, atau kosongkan ruang.',
          'Manage uploads, download files or free up space.',
        )}
      >
        <button className="set-action" onClick={() => modal('storage')}>
          {t('Kelola berkas', 'Manage files')}
        </button>
      </Row>
    </>
  )
}
function History({ model: m, t, modal, language }: Panels) {
  const [query, filter] = useState('')
  const [limit, more] = useState(24)
  const items = m.data.threads.filter((x) => x.archived)
  const hits = items.filter((x) => x.title.toLowerCase().includes(query.toLowerCase().trim()))
  return (
    <Group title={t('Arsip', 'Archive') + ' · ' + items.length}>
      {!!items.length && (
        <div className="set-search set-archive-search">
          <Search size={16} />
          <input
            type="search"
            aria-label={t('Cari arsip', 'Search archive')}
            value={query}
            placeholder={t('Cari judul chat', 'Find a chat by title')}
            onChange={(e) => {
              filter(e.target.value)
              more(24)
            }}
          />
        </div>
      )}
      {hits.slice(0, limit).map((thread) => (
        <Row
          key={thread.id}
          label={<span dir="auto">{thread.title}</span>}
          hint={new Date(thread.updated).toLocaleDateString(language.lang === 'id' ? 'id-ID' : 'en-US', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        >
          <button className="set-action" onClick={() => m.archive([thread.id], false)}>
            <ArchiveRestore size={15} />
            {t('Pulihkan', 'Restore')}
          </button>
          <button
            className="set-icon"
            aria-label={t('Hapus ', 'Delete ') + thread.title}
            onClick={() => modal('delete', thread.id)}
          >
            <Trash2 size={16} />
          </button>
        </Row>
      ))}
      {hits.length > limit && (
        <button className="set-action" onClick={() => more((n) => n + 24)}>
          {t('Lihat lainnya', 'Load more')}
        </button>
      )}
      {!hits.length && (
        <p className="set-note" role="status">
          {items.length
            ? t('Tidak ada judul yang cocok.', 'No titles match.')
            : t(
                'Belum ada arsip. Buka menu di samping judul chat, lalu pilih Arsipkan.',
                'No archived chats. Open the menu next to a chat title and choose Archive.',
              )}
        </p>
      )}
    </Group>
  )
}
export function DataPanels(p: Panels) {
  const { model: m, t, section, modal, language } = p
  const [confirm, show] = useState<'archive' | 'export'>()
  const [working, busy] = useState(false)
  const [issue, fail] = useState('')
  const all = m.data.threads
  const active = all.filter((t) => !t.archived)
  const archived = all.length - active.length
  const count = all.reduce((n, thread) => n + thread.entries.filter((e) => e.role === 'user').length, 0)
  const { account, identity } = m
  const quota = identity.quota
  const close = () => {
    show(undefined)
    fail('')
  }
  const until = account ? offlineExpiry(account.id) : undefined
  if (m.privateChat)
    return (
      <Group>
        <Row
          label={t('Chat sementara', 'Temporary chat')}
          hint={t(
            'Kembali ke riwayat untuk mengelola, mengarsipkan, atau mengekspor data.',
            'Leave temporary chat to manage, archive, or export your data.',
          )}
        />
      </Group>
    )
  if (section === 'archived-chats') return <History {...p} />
  if (section === 'usage')
    return (
      <>
        {account && (
          <AccountUsage
            owner={account.id}
            key={account.id}
            enabled={identity.accountUsage !== false}
            t={t}
            lang={language.lang}
          />
        )}
        <Group title={t('Aktivitas', 'Activity')}>
          {quota && (
            <Row
              label={t('Pesan tamu tersisa', 'Guest messages left')}
              hint={t(
                'Batas ini berlaku untuk profil browser Anda, termasuk chat sementara.',
                'This limit is tied to this browser profile and includes temporary chats.',
              )}
            >
              <span className="set-value">
                {quota.remaining} / {quota.limit}
              </span>
            </Row>
          )}
          <Row
            label={t('Chat tersimpan', 'Saved chats')}
            hint={t('Termasuk chat yang diarsipkan.', 'Includes archived chats.')}
          >
            {all.length}
          </Row>
          <Row label={t('Pesan Anda dalam riwayat', 'Your messages in history')}>{count}</Row>
          <Row label={t('Arsip', 'Archive')}>
            <a className="set-action" href={route('archived-chats')}>
              {archived} {t('chat', archived === 1 ? 'chat' : 'chats')}
            </a>
          </Row>
        </Group>
        {account && (
          <Group title={t('Penyimpanan', 'Storage')}>
            <Capacity {...p} />
          </Group>
        )}
      </>
    )
  if (section === 'offline' || section === 'storage')
    return (
      <>
        {section === 'storage' && (
          <Group title={t('Penyimpanan akun', 'Account storage')}>
            <Capacity {...p} />
          </Group>
        )}
        {account ? (
          <Group title={t('Di perangkat ini', 'On this device')}>
            <Row
              label={t('Riwayat offline', 'Offline history')}
              hint={
                until
                  ? t('Tersedia hingga ', 'Available until ') +
                    new Date(until).toLocaleString(language.lang)
                  : t(
                      'Simpan hingga 10 chat terakhir selama 24 jam dengan frasa pribadi.',
                      'Keep up to 10 recent chats for 24 hours using a private passphrase.',
                    )
              }
            >
              <button className="set-action" onClick={() => modal('preferences')}>
                {t('Atur salinan', 'Manage copy')}
              </button>
            </Row>
          </Group>
        ) : (
          section === 'offline' && <MemberLink t={t} />
        )}
      </>
    )
  async function apply() {
    if (working) return
    if (confirm === 'archive') {
      m.archive(
        active.map((x) => x.id),
        true,
      )
      close()
      return
    }
    busy(true)
    fail('')
    try {
      const data = account
        ? await Promise.all([api.memories(account.id), api.memoryMode(account.id)])
        : null
      const body = {
        exportedAt: new Date().toISOString(),
        profile: m.profile || undefined,
        account: account
          ? { name: account.name, email: account.email, username: account.username }
          : undefined,
        memories: data?.[0],
        memory: data?.[1].mode,
        chats: all.map(sanitize),
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' }),
      )
      a.download = 'NURZA-' + body.exportedAt.slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
      close()
    } catch (e) {
      fail(t(errorText(e), 'Could not export your data. Try again.'))
    } finally {
      busy(false)
    }
  }
  const locked = all.some((t) => t.entries.at(-1)?.pending)
  return (
    <>
      <Group title={t('Riwayat chat', 'Chat history')}>
        <Row
          label={t('Chat diarsipkan', 'Archived chats')}
          hint={t('Kelola chat yang tidak muncul di sidebar.', 'Manage chats hidden from the sidebar.')}
        >
          <a className="set-action" href={route('archived-chats')}>
            {t('Kelola', 'Manage')} · {archived}
          </a>
        </Row>
        <Row
          label={t('Arsipkan semua chat', 'Archive all chats')}
          hint={
            locked
              ? t('Tunggu semua jawaban selesai.', 'Wait for active responses to finish.')
              : t('Anda dapat memulihkannya dari arsip.', 'You can restore them from the archive.')
          }
        >
          <button
            className="set-action"
            onClick={() => show('archive')}
            disabled={locked || !active.length}
          >
            {t('Arsipkan semua', 'Archive all')}
          </button>
        </Row>
        <Row
          label={t('Hapus semua chat', 'Delete all chats')}
          hint={t(
            'Termasuk arsip dan jawaban tersimpan. Berkas akun tetap ada.',
            'Includes archived chats and saved answers. Account files are kept.',
          )}
        >
          <button
            className="set-action set-red"
            disabled={locked || !all.length}
            onClick={() => modal('clear')}
          >
            {t('Hapus semua', 'Delete all')}
          </button>
        </Row>
      </Group>
      <Group title={t('Data Anda', 'Your data')}>
        <Row
          label={t('Ekspor data', 'Export data')}
          hint={t(
            'Unduh profil, catatan, dan riwayat yang tersedia sebagai JSON.',
            'Download available profile data, memories and conversations as JSON.',
          )}
        >
          <button className="set-action" disabled={locked} onClick={() => show('export')}>
            <Download size={16} />
            {t('Ekspor', 'Export')}
          </button>
        </Row>
        <Toggle
          label={t('Samarkan judul chat', 'Hide chat titles')}
          hint={t(
            'Sembunyikan judul chat di sidebar saat berbagi layar.',
            'Hide sidebar conversation titles when sharing your screen.',
          )}
          on={m.device.hidePreviews}
          change={(hidePreviews) => m.configure({ hidePreviews })}
        />
        <Row
          label={t('Privasi', 'Privacy')}
          hint={t(
            'Pelajari cara NURZA memproses pesan dan lampiran.',
            'Learn how NURZA handles messages and attachments.',
          )}
        >
          <button onClick={() => modal('privacy')} className="set-action">
            {t('Lihat detail', 'Details')}
          </button>
        </Row>
        {account && (
          <Row label={t('Memori', 'Memory')}>
            <button onClick={() => modal('preferences')} className="set-action">
              {t('Kelola catatan', 'Manage memories')}
            </button>
          </Row>
        )}
      </Group>
      {confirm && (
        <Sheet
          t={t}
          busy={working}
          close={close}
          title={
            confirm === 'archive'
              ? t('Arsipkan semua chat?', 'Archive all chats?')
              : t('Ekspor data?', 'Export data?')
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void apply()
            }}
          >
            <p>
              {confirm === 'archive'
                ? t(
                    'Semua chat di sidebar akan dipindahkan ke arsip. Isi chat tetap tersimpan.',
                    'All chats in the sidebar will move to the archive. Their contents will be kept.',
                  )
                : t(
                    'Unduhan berisi data pribadi dan teks percakapan. Simpan di perangkat pribadi. Berkas asli, gambar jawaban, dan chat sementara tidak disertakan.',
                    'The download contains personal data and chat text. Keep it on a private device. Original uploads, generated images and temporary chats are excluded.',
                  )}
            </p>
            {issue && (
              <p role="alert" className="set-error">
                {issue}
              </p>
            )}
            <Buttons
              t={t}
              busy={working}
              disabled={locked}
              close={close}
              label={confirm === 'archive' ? t('Arsipkan', 'Archive') : t('Unduh JSON', 'Download JSON')}
            />
          </form>
        </Sheet>
      )}
    </>
  )
}

import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Camera, Check, ChevronRight, Pencil } from 'lucide-react'
import {
  avatarColors,
  avatarSize,
  emptyProfile,
  privateDetails,
  validThumbnail,
  tones,
  validHandle,
  validName,
  type ProfileEdit,
} from '../../shared/profile'
import { errorText, RequestError } from '../services/api'
import { Avatar } from './Avatar'
import { Buttons, Group, MemberLink, Row, Select, Sheet, Toggle, route, type Panels } from './controls'
import type { Translate } from './catalog'

type Field = 'name' | 'handle' | 'photo' | 'nickname' | 'occupation' | 'about' | 'instructions'
const maximum = { name: 48, handle: 32, nickname: 48, occupation: 80, about: 500, instructions: 1200 }

async function thumbnail(file: File, t: Translate) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw Error(t('Pilih JPG, PNG atau WebP hingga 5 MB.', 'Choose a JPG, PNG or WebP up to 5 MB.'))
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
    if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 40000000)
      throw Error()
    const c = document.createElement('canvas')
    c.width = c.height = avatarSize
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, avatarSize, avatarSize)
    const size = Math.min(img.naturalWidth, img.naturalHeight)
    ctx.drawImage(
      img,
      (img.naturalWidth - size) / 2,
      (img.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      avatarSize,
      avatarSize,
    )
    const photo = c.toDataURL('image/jpeg', 0.84)
    if (!photo || !validThumbnail(photo)) throw Error()
    return photo
  } catch {
    throw Error(
      t(
        'Foto tidak dapat dibaca. Coba foto yang lebih kecil.',
        'Could not read the picture. Try a smaller file.',
      ),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ProfilePanels({ model: m, modal, t, section }: Panels) {
  const account = m.account,
    profile = m.profile
  const [edit, setEdit] = useState<Field>()
  const [form, draft] = useState<ProfileEdit>()
  const [busy, wait] = useState(false)
  const [failure, error] = useState('')
  const [conflict, stale] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const direct = !account || !m.identity.profiles
  const current: ProfileEdit = profile
    ? {
        name: profile.name,
        handle: profile.handle,
        version: profile.version,
        color: profile.color,
        photo: profile.photo,
        nickname: profile.nickname,
        occupation: profile.occupation,
        about: profile.about,
        instructions: profile.instructions,
        tone: profile.tone,
        personalize: profile.personalize,
      }
    : { ...emptyProfile, name: account?.name || m.device.guestName, version: 0 }
  const fields = {
    name: t('Nama tampilan', 'Display name'),
    handle: t('Nama pengguna', 'Username'),
    photo: t('Foto profil', 'Profile picture'),
    nickname: t('Nama panggilan', 'Nickname'),
    occupation: t('Pekerjaan', 'Occupation'),
    about: t('Tentang Anda', 'About you'),
    instructions: t('Instruksi khusus', 'Custom instructions'),
  }
  const hints = {
    name: account
      ? t('Nama yang terlihat di akun NURZA Anda.', 'The name shown on your NURZA account.')
      : t(
          'Sapaan tamu hanya tersimpan di browser ini.',
          'This guest name is saved only in this browser.',
        ),
    handle: t(
      'Nama unik profil. Perubahan ini tidak memengaruhi cara masuk.',
      'A unique profile handle. Your sign-in details stay the same.',
    ),
    photo: t('Foto ini hanya tampil di akun Anda.', 'This picture appears only in your account.'),
    nickname: t(
      'NURZA akan menggunakan panggilan ini saat menyapa Anda.',
      'The name NURZA will use to greet you.',
    ),
    occupation: t('Misalnya, mahasiswa atau desainer.', 'For example, student or designer.'),
    about: t(
      'Minat, tujuan belajar, dan hal lain yang relevan.',
      'Your interests, learning goals and other helpful context.',
    ),
    instructions: t('Bagaimana Anda ingin NURZA menjawab?', 'How would you like NURZA to respond?'),
  }
  const toneLabels = [
    t('Bawaan', 'Default'),
    t('Ramah', 'Friendly'),
    t('Profesional', 'Professional'),
    t('Lugas', 'Direct'),
    t('Kreatif', 'Creative'),
    t('Ringkas', 'Concise'),
    t('Ingin tahu', 'Inquisitive'),
  ]
  const colorNames = [
    t('Ungu', 'Violet'),
    t('Biru', 'Blue'),
    t('Hijau', 'Green'),
    t('Terakota', 'Terracotta'),
    t('Merah muda', 'Pink'),
    t('Grafit', 'Graphite'),
  ]
  const title = current.name || t('Tamu', 'Guest')
  const isAccount = section === 'account'
  const personal = section === 'personalization'
  const loading = !!account && !direct && !profile
  function start(field: Field) {
    error('')
    stale(false)
    draft(current)
    setEdit(field)
  }
  function close() {
    error('')
    stale(false)
    setEdit(undefined)
    draft(undefined)
  }
  async function save(value: ProfileEdit) {
    if (busy) return
    wait(true)
    error('')
    try {
      if (!account) {
        m.configure({ guestName: value.name })
      } else if (!m.identity.profiles) await m.rename(value.name)
      else await m.saveProfile(value)
      close()
      if (account && m.identity.profiles) m.notify(t('Profil disimpan.', 'Profile saved.'))
    } catch (e) {
      if (e instanceof RequestError && e.code === 'profile_version') {
        stale(true)
        error(
          t(
            'Profil berubah di perangkat lain. Muat ulang sebelum menyunting.',
            'Your profile changed on another device. Reload it before editing.',
          ),
        )
        return
      }
      error(
        e instanceof RequestError && e.code === 'profile_handle'
          ? t(
              'Nama pengguna sudah dipakai. Pilih nama lain.',
              'This username is taken. Choose another one.',
            )
          : t(errorText(e), 'Could not save your profile. Check your connection and try again.'),
      )
    } finally {
      wait(false)
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!form || !edit) return
    const value = form[edit].trim()
    if (edit === 'name' && !validName(value) && (!!account || !!value)) {
      error(t('Gunakan nama yang valid, hingga 48 karakter.', 'Enter a valid name up to 48 characters.'))
      return
    }
    if (edit === 'handle' && !validHandle(value.toLowerCase())) {
      error(
        t(
          'Nama pengguna harus diawali huruf atau angka dan berisi 3–32 karakter.',
          'Start with a letter or number and use 3–32 characters.',
        ),
      )
      return
    }
    if (['nickname', 'occupation', 'about', 'instructions'].includes(edit) && privateDetails(value)) {
      error(
        t(
          'Hapus data sensitif, alamat email, nomor panjang, dan tautan.',
          'Remove sensitive data, email addresses, long numbers and links.',
        ),
      )
      return
    }
    void save({ ...form, [edit]: edit === 'handle' ? value.toLowerCase() : value })
  }
  async function pick(file: File) {
    if (!form || busy) return
    wait(true)
    error('')
    try {
      draft({ ...form, photo: await thumbnail(file, t) })
    } catch (e) {
      error((e as Error).message)
    } finally {
      wait(false)
    }
  }
  function editRow(key: Exclude<Field, 'photo'>) {
    const value = current[key]
    const display = value ? (key === 'handle' ? '@' : '') + value : t('Belum diatur', 'Not set')
    return (
      <Row label={fields[key]} key={key} hint={hints[key]}>
        <button
          className="set-edit"
          disabled={loading || busy}
          aria-label={t('Ubah ', 'Edit ') + fields[key].toLowerCase() + ', ' + display}
          onClick={() => start(key)}
        >
          <span dir="auto">{display}</span>
          <Pencil size={16} />
        </button>
      </Row>
    )
  }
  const access = account?.email || account?.username
  const failed = m.profileError && (
    <div role="alert" className="set-error">
      {t(m.profileError, 'Could not load your profile.')}{' '}
      <button className="set-action" onClick={m.reloadProfile}>
        {t('Coba lagi', 'Retry')}
      </button>
    </div>
  )
  return (
    <>
      {failed}
      {loading && !failed && (
        <p role="status" className="set-note">
          {t('Memuat profil…', 'Loading profile…')}
        </p>
      )}
      {!personal && (
        <>
          <div className="set-identity">
            <Avatar name={current.name} profile={current} />
            <div>
              <strong dir="auto">{title}</strong>
              <p dir="auto">
                {current.handle
                  ? '@' + current.handle
                  : account
                    ? t('Akun NURZA', 'NURZA account')
                    : t('Di browser ini', 'On this browser')}
              </p>
            </div>
            {account && !direct ? (
              <button disabled={loading} className="set-action" onClick={() => start('photo')}>
                <Camera size={16} />
                {t('Ubah foto', 'Edit photo')}
              </button>
            ) : !account && m.identity.accounts ? (
              <a href="/masuk" className="set-action set-solid">
                {t('Masuk', 'Sign in')}
              </a>
            ) : null}
          </div>
          <Group title={t('Detail profil', 'Profile details')}>
            {editRow('name')}
            {profile && editRow('handle')}
            {account?.email && (
              <Row
                label="Email"
                hint={t('Alamat yang terhubung dengan akun ini.', 'The address linked to this account.')}
              >
                <span dir="auto" className="set-value">
                  {account.email}
                </span>
              </Row>
            )}
            {account?.username && (
              <Row
                label={t('Nama untuk masuk', 'Login name')}
                hint={t(
                  'Gunakan nama ini untuk masuk dan memulihkan akun.',
                  'Use this name to sign in and recover your account.',
                )}
              >
                <span className="set-value" dir="auto">
                  {account.username}
                </span>
              </Row>
            )}
            {isAccount && (
              <Row
                label={t('Paket', 'Plan')}
                hint={t('Akses yang Anda gunakan saat ini.', 'Your current access.')}
              >
                <a className="set-edit" href={route('plan')}>
                  {account ? 'NURZA' : t('Tamu', 'Guest')}
                  <ChevronRight size={16} />
                </a>
              </Row>
            )}
            {!isAccount && (
              <Row
                label={t('Personalisasi', 'Personalization')}
                hint={t('Atur panggilan dan gaya jawaban.', 'Choose a nickname and response style.')}
              >
                <a className="set-action" href={route('personalization')}>
                  {t('Atur', 'Manage')}
                  <ArrowRight size={14} />
                </a>
              </Row>
            )}
          </Group>
          {isAccount && account && (
            <Group title={t('Akses akun', 'Account access')}>
              <Row
                label={t('Perangkat aktif', 'Active sessions')}
                hint={t('Tinjau dan keluarkan perangkat lain.', 'Review and sign out other devices.')}
              >
                <button className="set-action" onClick={() => modal('sessions')}>
                  {t('Kelola', 'Manage')}
                </button>
              </Row>
              <Row
                label={t('Keluar dari NURZA', 'Sign out of NURZA')}
                hint={t(
                  'Anda dapat keluar dari satu atau semua perangkat.',
                  'Sign out of this device or all devices.',
                )}
              >
                <button className="set-action" onClick={() => modal('logout')}>
                  {t('Keluar', 'Log out')}
                </button>
              </Row>
              {access && (
                <Row
                  label={t('Hapus akun', 'Delete account')}
                  hint={t(
                    'Hapus akun, percakapan, dan berkas secara permanen.',
                    'Permanently remove your account, conversations and files.',
                  )}
                >
                  <button
                    className="set-action set-red"
                    aria-label={t('Hapus akun', 'Delete account')}
                    onClick={() => modal('removeAccount')}
                  >
                    {t('Hapus', 'Delete')}
                  </button>
                </Row>
              )}
            </Group>
          )}
          {!account && m.identity.accounts && (
            <Group title={t('Akun NURZA', 'NURZA account')}>
              <Row
                label={t('Buat akun', 'Create an account')}
                hint={t(
                  'Simpan foto profil, nama pengguna, dan riwayat di akun Anda.',
                  'Save a profile photo, username and chat history in your account.',
                )}
              >
                <a className="set-action" href="/daftar">
                  {t('Daftar gratis', 'Sign up free')}
                </a>
              </Row>
            </Group>
          )}
          <Group title={t('Preferensi', 'Preferences')}>
            <Row
              label={t('Tampilan', 'Appearance')}
              hint={t('Tema, warna aksen, dan ukuran teks.', 'Theme, accent and text size.')}
            >
              <a className="set-action" href={route('appearance')}>
                {t('Sesuaikan', 'Customize')}
              </a>
            </Row>
            <Row
              label={t('Personalisasi jawaban', 'Personalized responses')}
              hint={t(
                'Panggilan, gaya jawaban, instruksi, dan memori.',
                'Nickname, response style, instructions and memory.',
              )}
            >
              <a className="set-action" href={route('personalization')}>
                {t('Kelola', 'Manage')}
              </a>
            </Row>
          </Group>
        </>
      )}
      {personal && (
        <>
          {profile && (
            <>
              <Group title={t('Cara NURZA menjawab', 'How NURZA responds')}>
                <Toggle
                  label={t('Gunakan personalisasi', 'Use personalization')}
                  hint={t(
                    'Saat aktif, gaya, instruksi, dan keterangan diri dipakai dalam chat teks biasa. Chat sementara, riset, gambar, dan lampiran dikecualikan.',
                    'When enabled, style, instructions and details about you are used in regular text chats. Temporary chats, research, images and attachments are excluded.',
                  )}
                  on={profile.personalize}
                  disabled={busy}
                  change={(personalize) => void save({ ...current, personalize })}
                />
                <Select
                  disabled={busy}
                  label={t('Gaya dan nada dasar', 'Base style and tone')}
                  value={profile.tone}
                  options={tones.map((k, i) => [k, toneLabels[i]] as const)}
                  change={(tone) => void save({ ...current, tone })}
                />
                {editRow('instructions')}
              </Group>
              <Group title={t('Tentang Anda', 'About you')}>
                {editRow('nickname')}
                {editRow('occupation')}
                {editRow('about')}
              </Group>
            </>
          )}
          {!account && m.identity.accounts && <MemberLink t={t} />}
          <Group title={t('Memori', 'Memory')}>
            <Toggle
              label={t('Saran pertanyaan', 'Conversation starters')}
              hint={t(
                'Tampilkan ide di bawah kotak pesan pada chat baru.',
                'Show ideas below the message box in new chats.',
              )}
              on={m.device.suggestions}
              change={(suggestions) => m.configure({ suggestions })}
            />
            {account && !m.privateChat ? (
              <Row
                label={t('Memori NURZA', 'NURZA memory')}
                hint={t(
                  'Pilih cara menyimpan catatan dan tinjau apa yang diingat. Pengaturan ini terpisah dari instruksi khusus.',
                  'Decide how to save memories and review what is remembered. This setting is independent of custom instructions.',
                )}
              >
                <button className="set-action" onClick={() => modal('preferences')}>
                  {t('Memori & akses offline', 'Memory and offline access')}
                </button>
              </Row>
            ) : (
              <p className="set-note">
                {t(
                  'Memori tidak digunakan di chat tamu atau sementara.',
                  'Memory is not used in guest or temporary chats.',
                )}
              </p>
            )}
          </Group>
        </>
      )}
      {failure && !edit && (
        <p className="set-error" role="alert">
          {failure}
        </p>
      )}
      {edit && form && (
        <Sheet title={t('Ubah ', 'Edit ') + fields[edit].toLowerCase()} busy={busy} t={t} close={close}>
          <form onSubmit={submit}>
            {edit === 'photo' ? (
              <div className="set-photo-edit">
                <Avatar name={form.name} profile={form} />
                <input
                  type="file"
                  hidden
                  aria-label={t('Pilih foto', 'Choose photo')}
                  accept="image/jpeg,image/png,image/webp"
                  ref={picker}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void pick(file)
                  }}
                />
                <div className="set-photo-actions">
                  <button
                    type="button"
                    disabled={busy}
                    className="set-action"
                    onClick={() => picker.current?.click()}
                  >
                    {t('Unggah foto', 'Upload photo')}
                  </button>
                  {form.photo && (
                    <button
                      disabled={busy}
                      className="set-action set-red"
                      type="button"
                      onClick={() => draft({ ...form, photo: '' })}
                    >
                      {t('Hapus foto', 'Remove photo')}
                    </button>
                  )}
                </div>
                <p>
                  {t(
                    'JPG, PNG atau WebP hingga 5 MB. Foto akan dipotong persegi.',
                    'JPG, PNG or WebP up to 5 MB. The photo is cropped to a square.',
                  )}
                </p>
                {!form.photo && (
                  <div
                    className="set-swatches"
                    role="group"
                    aria-label={t('Warna inisial', 'Initial color')}
                  >
                    {avatarColors.map((color, i) => (
                      <button
                        type="button"
                        key={color}
                        data-color={color}
                        aria-pressed={color === form.color}
                        aria-label={colorNames[i]}
                        title={colorNames[i]}
                        onClick={() => draft({ ...form, color })}
                      >
                        {color === form.color && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                <label className="set-field">
                  {fields[edit]}
                  {edit === 'instructions' || edit === 'about' ? (
                    <textarea
                      rows={5}
                      maxLength={maximum[edit]}
                      value={form[edit]}
                      onChange={(e) => draft({ ...form, [edit]: e.target.value })}
                    />
                  ) : (
                    <input
                      autoComplete="off"
                      dir="auto"
                      value={form[edit]}
                      maxLength={maximum[edit]}
                      autoCapitalize={edit === 'handle' ? 'none' : 'words'}
                      required={edit === 'name' && !!account}
                      onChange={(e) =>
                        draft({
                          ...form,
                          [edit]:
                            edit === 'handle'
                              ? e.target.value.toLowerCase().replace(/^@/, '')
                              : e.target.value,
                        })
                      }
                    />
                  )}
                </label>
                <div className="set-counter">
                  <p>{hints[edit]}</p>
                  <span>
                    {form[edit].length}/{maximum[edit]}
                  </span>
                </div>
                {edit === 'handle' && (
                  <p>
                    {t(
                      'Gunakan 3–32 huruf, angka, titik, tanda hubung, atau garis bawah. Kosongkan untuk menghapus.',
                      'Use 3–32 letters, numbers, periods, hyphens or underscores. Leave blank to remove.',
                    )}
                  </p>
                )}
                {personal && (
                  <p>
                    {t(
                      'Jangan sertakan data sensitif. Aktifkan personalisasi untuk menggunakannya dalam jawaban.',
                      'Avoid sensitive information. Enable personalization to use these details in responses.',
                    )}
                  </p>
                )}
              </>
            )}
            {failure && (
              <p role="alert" className="set-error">
                {failure}
              </p>
            )}
            {conflict ? (
              <button
                type="button"
                className="set-action"
                onClick={() => {
                  m.reloadProfile()
                  close()
                }}
              >
                {t('Muat ulang profil', 'Reload profile')}
              </button>
            ) : (
              <Buttons
                close={close}
                busy={busy}
                disabled={current[edit] === form[edit] && form.color === current.color}
                t={t}
              />
            )}
          </form>
        </Sheet>
      )}
    </>
  )
}

import { useEffect, useRef, type ReactNode } from 'react'
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  FileCode2,
  FileMinus2,
  FilePlus2,
  FilePenLine,
  PanelTop,
  Terminal,
  X,
  XCircle,
} from 'lucide-react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Detail, Item, Row } from './bridge'

export function Dialog({
  title,
  children,
  close,
  wide = false,
  action,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
  action?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <header>
        <h2 id="modal-title">{title}</h2>
        <button className="icon" aria-label="Tutup" onClick={close}>
          <X />
        </button>
      </header>
      <div className="modal-content">{children}</div>
      {action && <footer>{action}</footer>}
    </dialog>
  )
}

function Change({ item }: { item: Item }) {
  if (item.kind === 'command')
    return (
      <div className="command">
        <div className={'cmd-label ' + (item.elevated ? 'danger' : '')}>
          <Terminal />
          {item.elevated ? 'Akses penuh perangkat' : 'Salinan uji'}
        </div>
        <pre dir="ltr">{item.command}</pre>
        {item.reason && <p>{item.reason}</p>}
        {item.elevated && (
          <p className="warning">
            Program ini dapat membaca dan mengubah berkas di luar proyek serta menggunakan jaringan.
            Izinkan hanya jika memahami perintahnya.
          </p>
        )}
      </div>
    )
  const label = { create: 'Buat', edit: 'Ubah', delete: 'Hapus' }[item.action]
  const Icon = { create: FilePlus2, edit: FilePenLine, delete: FileMinus2 }[item.action]
  const added = item.lines?.filter((x) => x[0] === '+').length
  const removed = item.lines?.filter((x) => x[0] === '-').length
  return (
    <div className="diff">
      <header>
        <Icon />
        <span>{label}</span>
        <bdi>{item.name}</bdi>
        {item.lines && (
          <span className="numbers">
            <em>+{added}</em> <i>−{removed}</i>
          </span>
        )}
      </header>
      {item.lines ? (
        <pre dir="ltr">
          {item.lines.map(([sign, content], i) => (
            <span
              key={i}
              className={
                sign === '+' ? 'add' : sign === '-' ? 'remove' : sign === '@' ? 'position' : ''
              }
            >
              <i>{sign}</i>
              <code>{content || ' '}</code>
            </span>
          ))}
          {!item.lines.length && 'Berkas kosong atau tanpa perbedaan baris.'}
        </pre>
      ) : (
        <p>{item.bytes.toLocaleString('id-ID')} byte · Tidak ada pratinjau teks.</p>
      )}
    </div>
  )
}

export function ReviewDialog({
  detail,
  answer,
  editable = false,
}: {
  detail: Detail
  answer: (yes: boolean, taskEdits?: boolean) => void
  editable?: boolean
}) {
  const elevated =
    detail.kind === 'agent' && detail.items.some((i) => i.kind === 'command' && i.elevated)
  const canEdit =
    editable &&
    detail.kind === 'agent' &&
    detail.items.length > 0 &&
    detail.items.every((item) => item.kind === 'change' && item.lines !== null)
  const title =
    detail.kind === 'folder'
      ? 'Izinkan akses ke folder ini?'
      : detail.kind === 'undo'
        ? 'Urungkan perubahan satu sesi?'
        : detail.question
  const allow =
    detail.kind === 'folder'
      ? 'Izinkan folder'
      : detail.kind === 'undo'
        ? 'Urungkan perubahan'
        : elevated
          ? 'Izinkan akses penuh sekali'
          : 'Izinkan sekali'
  return (
    <Dialog
      title={title}
      wide={detail.kind === 'agent'}
      close={() => answer(false)}
      action={
        <>
          <button className="quiet" onClick={() => answer(false)}>
            {detail.kind === 'agent' ? 'Tolak' : 'Batal'}
          </button>
          {canEdit && (
            <button className="quiet allow-edits" onClick={() => answer(true, true)}>
              Izinkan semua edit tugas ini
            </button>
          )}
          <button className={elevated ? 'caution' : 'primary'} onClick={() => answer(true)}>
            {allow}
          </button>
        </>
      }
    >
      {detail.kind === 'folder' && (
        <>
          <div className="path">
            <FileCode2 />
            <bdi>{detail.path}</bdi>
          </div>
          <p>
            NURZA akan menampilkan berkas proyek. Saat kamu mengirim tugas, nama folder, daftar berkas,
            petunjuk proyek dan potongan kode yang diperlukan akan dikirim ke layanan NURZA dan penyedia
            model.
          </p>
          <p>
            Berkas seperti <code>.env</code> dan kunci privat disaring. Penyaringan bisa melewatkan
            rahasia. Pilih proyek yang boleh kamu bagikan.
          </p>
          <p>
            Mulai di mode <strong>Tanya dulu</strong>. Setiap perubahan dan perintah perlu persetujuan.
            Izin berlaku untuk sesi folder ini.
          </p>
        </>
      )}
      {detail.kind === 'undo' && (
        <>
          <p>
            Berkas yang diubah setelah sesi terakhir akan dilewati. Langkah ini juga menghapus konteks
            percakapan agen.
          </p>
          <ul>
            {detail.names.map((name) => (
              <li key={name}>
                <bdi>{name}</bdi>
              </li>
            ))}
          </ul>
        </>
      )}
      {detail.kind === 'agent' && detail.items.map((item, i) => <Change item={item} key={i} />)}
      {canEdit && (
        <p className="edit-scope">
          Izin semua edit mencakup pembuatan, perubahan, dan penghapusan berkas teks sampai tugas ini
          selesai. Perintah tetap perlu izin.
        </p>
      )}
    </Dialog>
  )
}

export function Message({ row }: { row: Row }) {
  switch (row.type) {
    case 'request':
      return <div className="request">{row.text}</div>
    case 'note':
      return (
        <div className="note">
          <span />
          {row.text}
        </div>
      )
    case 'warning':
      return (
        <div className="warning">
          <CircleAlert />
          {row.text}
        </div>
      )
    case 'text':
      return (
        <div className="answer">
          <img src="mark.svg" alt="NURZA" />
          <div className="prose">
            <Markdown
              remarkPlugins={[remarkGfm]}
              skipHtml
              components={{
                a: ({ children }) => <span>{children}</span>,
                img: ({ alt }) => <span>{alt}</span>,
              }}
            >
              {row.text}
            </Markdown>
          </div>
        </div>
      )
    case 'plan':
      return (
        <div className="plan">
          {row.steps.map(([task, status], i) => (
            <div key={i}>
              {status === 'completed' ? (
                <CircleCheck className="good" />
              ) : status === 'in_progress' ? (
                <PanelTop />
              ) : (
                <CircleDashed />
              )}
              {task}
            </div>
          ))}
        </div>
      )
    case 'activity':
      return <Change item={row.item} />
    case 'output':
      return (
        <details className="record" open={!row.good}>
          <summary>
            {row.good ? <CircleCheck className="good" /> : <CircleAlert className="danger" />}
            {row.summary}
          </summary>
          <pre>{row.text || 'Tanpa keluaran.'}</pre>
        </details>
      )
    case 'decision':
      return (
        <details className="record">
          <summary>
            {row.allow ? <CircleCheck className="good" /> : <XCircle />}
            {row.taskEdits
              ? 'Semua edit tugas ini diizinkan'
              : row.allow
                ? 'Diizinkan'
                : 'Ditolak'} ·{' '}
            {row.detail.kind === 'agent'
              ? row.detail.items
                  .map((item) => (item.kind === 'change' ? item.name : 'Perintah'))
                  .join(', ') || 'Lanjutkan'
              : 'Proyek'}
          </summary>
          {row.detail.kind === 'agent' &&
            row.detail.items.map((item, i) => <Change item={item} key={i} />)}
        </details>
      )
    case 'undone':
      return (
        <div className="plan">
          <strong>{row.restored.length} berkas dikembalikan</strong>
          {row.restored.map((name) => (
            <div key={name}>
              <CircleCheck className="good" />
              {name}
            </div>
          ))}
          {row.skipped.map((name) => (
            <div key={name}>
              <CircleAlert className="danger" />
              Dilewati · {name}
            </div>
          ))}
        </div>
      )
  }
}

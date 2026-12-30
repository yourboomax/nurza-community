import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flag, X } from 'lucide-react'
import {
  categories,
  fieldLength,
  riskyReport,
  type Category,
  type Submission,
} from '../../../shared/report-fields.ts'
import { api } from '../../services/api'
import type { Session } from '../../chat/useSession'
import '../../styles/report.css'

type Props = { question: string; answer: string; error?: boolean; notify: Session['notify'] }
export function Report(props: Props) {
  const [open, setOpen] = useState(false)
  const [sent, mark] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={sent ? 'Laporan terkirim' : 'Laporkan jawaban'}
        title={sent ? 'Laporan terkirim' : 'Laporkan jawaban'}
        disabled={sent}
        onClick={() => setOpen(true)}
      >
        <Flag />
      </button>
      {open &&
        createPortal(
          <ReportDialog
            {...props}
            close={() => setOpen(false)}
            sent={() => {
              mark(true)
              setOpen(false)
              props.notify('Laporan dikirim. Terima kasih sudah membantu memperbaiki NURZA.')
            }}
          />,
          document.body,
        )}
    </>
  )
}
function ReportDialog({
  question,
  answer,
  error,
  close,
  sent,
}: Props & { close: () => void; sent: () => void }) {
  const title = useId(),
    ref = useRef<HTMLDialogElement>(null)
  const [category, select] = useState<Category | ''>(error ? 'error' : '')
  const [note, write] = useState('')
  const [attached, include] = useState(false)
  const [prompt, setPrompt] = useState(() => question.slice(0, fieldLength.question))
  const [reply, setReply] = useState(() => answer.slice(0, fieldLength.answer))
  const [busy, setBusy] = useState(false),
    [issue, fail] = useState('')
  const risky = [note, ...(attached ? [prompt, reply] : [])].some(riskyReport)
  const complete = !!category && !risky && (!attached || !!(prompt.trim() || reply.trim()))
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  async function submit() {
    if (!category || !complete || busy) return
    const payload: Submission = { category, consent: true, note: note.trim() }
    if (attached) payload.excerpt = { share: true, question: prompt.trim(), answer: reply.trim() }
    setBusy(true)
    fail('')
    try {
      const result = await api.report(payload)
      if (!result.sent) throw Error()
      sent()
    } catch (e) {
      fail(e instanceof Error && e.message ? e.message : 'Laporan belum terkirim. Coba lagi nanti.')
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="pop-window report-note"
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form
        className="pop-content"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <button
          type="button"
          className="close icon-btn"
          aria-label="Tutup laporan"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
        <h2 id={title}>Laporkan jawaban</h2>
        <p>
          Tim NURZA meninjau laporan untuk memperbaiki jawaban. Laporan tersimpan hingga 30 hari meski
          chat dihapus.
        </p>
        <fieldset disabled={busy}>
          <label>
            Masalah
            <select value={category} onChange={(e) => select(e.target.value as Category)}>
              <option value="" disabled>
                Pilih alasan
              </option>
              {Object.entries(categories).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Catatan (opsional)
            <textarea
              rows={2}
              placeholder={category === 'source' || category === 'accuracy'
                ? 'Sebutkan koreksi, sumber publik, dan tanggalnya.'
                : 'Apa yang perlu diperbaiki?'}
              maxLength={fieldLength.note}
              value={note}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          {(category === 'source' || category === 'accuracy') && (
            <small>
              Beri contoh hasil yang tepat dan rujukan yang bisa diperiksa. Hindari identitas
              pribadi, tautan masuk, dan data kampus yang belum dipublikasikan.
            </small>
          )}
          <label className="attach-excerpt">
            <input type="checkbox" checked={attached} onChange={(e) => include(e.target.checked)} />
            <span>Bagikan cuplikan pertanyaan dan jawaban ini</span>
          </label>
          {attached ? (
            <div className="report-preview">
              <p>Periksa teks yang akan dibagikan. Hapus bagian pribadi sebelum mengirim.</p>
              {(question.length > fieldLength.question || answer.length > fieldLength.answer) && (
                <small>Teks panjang telah dipotong agar muat dalam laporan.</small>
              )}
              <label>
                Pertanyaan yang dibagikan
                <textarea
                  dir="auto"
                  rows={2}
                  maxLength={fieldLength.question}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </label>
              <label>
                Jawaban yang dibagikan
                <textarea
                  dir="auto"
                  rows={4}
                  maxLength={fieldLength.answer}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
              </label>
            </div>
          ) : (
            <small>Hanya alasan dan catatan yang dikirim. Isi chat tetap pribadi.</small>
          )}
          <small>Lampiran, riwayat lain, dan identitas akun tidak ikut dikirim.</small>
        </fieldset>
        {(risky || issue) && (
          <div role="alert" className="inline-error">
            {risky ? 'Hapus data pribadi, kode akses atau tanda pengenal pada tautan.' : issue}
          </div>
        )}
        <div className="actions">
          <button type="button" className="secondary" disabled={busy} onClick={close}>
            Batal
          </button>
          <button className="primary" type="submit" disabled={!complete || busy}>
            {busy ? 'Mengirim…' : 'Kirim laporan'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

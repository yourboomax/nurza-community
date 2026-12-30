import { CloudUpload, FileArchive, FileImage, FileText, Link2, X } from 'lucide-react'
import { useLabels } from '../../guide/language'
import type { Attachment } from '../../types'
export function AttachmentChip({ file, onClose, onStore }: { file: Attachment; onClose?: () => void; onStore?: () => void }) {
  const en = useLabels().lang === 'en'
  const content = (
    <>
      {file.thumb ? (
        <img src={file.thumb} alt="" />
      ) : (
        <span className="file-type">
          {file.kind === 'link' ? <Link2 /> : file.kind === 'image' ? <FileImage /> : /\.zip$/i.test(file.name) ? <FileArchive /> : <FileText />}
        </span>
      )}
      <span>
        <b>{file.name}</b>
        <small>{en && file.kind === 'link' ? 'HTTPS link' : file.info}</small>
      </span>
    </>
  )
  return (
    <span className="file-chip">
      {file.kind === 'link' && file.url?.startsWith('https://') ? (
        <a className="material" href={file.url} target="_blank" rel="noreferrer">
          {content}
        </a>
      ) : (
        <span className="material">{content}</span>
      )}
      {onStore && <button type="button" onClick={onStore} title={en?'Save to account':'Simpan ke akun'} aria-label={en?'Save '+file.name+' to your account':'Simpan '+file.name+' ke akun'}><CloudUpload size={17}/></button>}
      {onClose && (
        <button type="button" onClick={onClose} aria-label={(en ? 'Remove ' : 'Lepas ') + file.name}>
          <X size={15} />
        </button>
      )}
    </span>
  )
}

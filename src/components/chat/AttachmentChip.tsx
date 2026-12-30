import { CloudUpload, FileArchive, FileImage, FileText, Link2, X } from 'lucide-react'
import type { Attachment } from '../../types'
export function AttachmentChip({ file, onClose, onStore }: { file: Attachment; onClose?: () => void; onStore?: () => void }) {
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
        <small>{file.info}</small>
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
      {onStore && <button type="button" onClick={onStore} title="Simpan ke akun" aria-label={'Simpan '+file.name+' ke akun'}><CloudUpload size={17}/></button>}
      {onClose && (
        <button type="button" onClick={onClose} aria-label={'Lepas ' + file.name}>
          <X size={15} />
        </button>
      )}
    </span>
  )
}

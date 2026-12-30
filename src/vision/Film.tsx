import { useLayoutEffect, useRef, useState } from 'react'
import { Play, X } from 'lucide-react'
import film from './vision.mp4'
import poster from './world.jpg'

// The media element is created only on an explicit play request. In particular,
// neither chat nor the sign-in page fetch the feature film on initial load.
export function Film() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState(false)
  useLayoutEffect(() => {
    if (!open) return
    const el = dialog.current!
    el.showModal()
    el.scrollTop = 0
    // The close button and player now exist when focus enters the dialog.
    const media = el.querySelector('video')!
    void media.play().catch(() => {
      // Native controls remain available if inline playback is blocked.
      if (media.error) setError(true)
    })
    return () => {
      media.pause()
      el.close()
    }
  }, [open])
  function play() {
    setError(false)
    setOpen(true)
  }
  function close() {
    setOpen(false)
  }
  return (
    <>
      <button
        type="button"
        className="watch-film"
        aria-label="Putar film Dari tepi Batanghari"
        aria-haspopup="dialog"
        onClick={play}
      >
        <Play size={26} fill="currentColor" aria-hidden />
      </button>
      <dialog
        className="film-dialog"
        aria-label="Visi NURZA dari tepi Batanghari"
        ref={dialog}
        onCancel={(event) => {
          event.stopPropagation()
          event.preventDefault()
          close()
        }}
        onClick={(event) => {
          if (event.target === dialog.current) close()
        }}
      >
        {open && (
          <div className="film-inner">
            <div className="film-heading">
              <span>Dari tepi Batanghari</span>
              <button type="button" aria-label="Tutup film" onClick={close}>
                <X size={21} />
              </button>
            </div>
            <video
              aria-label="Film visi NURZA"
              src={film}
              poster={poster}
              controls
              playsInline
              onError={() => setError(true)}
            />
            {error && (
              <p role="alert">
                Video tidak dapat diputar di browser ini.{' '}
                <a href={film} download="Visi-NURZA.mp4">
                  Unduh MP4
                </a>{' '}
                atau baca ceritanya di bawah.
              </p>
            )}
            <details>
              <summary>Baca cerita film</summary>
              <p>
                Di tepi Batanghari, Jambi, aku bertanya, “Kenapa sungai berkelok?” Seutas cahaya
                membentuk huruf N. “Halo, aku NURZA. Asisten AI dari Universitas Nurdin Hamzah.”
              </p>
              <p>
                “Coba gambarkan arusnya.” Cahaya emas menandai dua sisi kelokan. Di sisi luar, arus
                mengikis tebing sungai. Di sisi dalam, pasir perlahan mengendap. Seiring waktu,
                alurnya bergeser.
              </p>
              <p>
                Dari Jambi, titik-titik cahaya menjangkau dunia. Visi NURZA adalah agar siapa pun
                bisa belajar dari dunia di sekitarnya. NURZA, teman berpikir dari Jambi.
              </p>
              <p>
                Film konsep dengan musik instrumental. Contoh visualisasi sungai menggambarkan visi
                pembelajaran NURZA.
              </p>
            </details>
          </div>
        )}
      </dialog>
    </>
  )
}

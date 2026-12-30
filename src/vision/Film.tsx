import { useLayoutEffect, useRef, useState } from 'react'
import { Play, X } from 'lucide-react'
import film from './vision.mp4'
import poster from './world.jpg'
import { useLabels } from '../guide/language'

// The media element is created only on an explicit play request. In particular,
// neither chat nor the sign-in page fetch the feature film on initial load.
export function Film() {
  const en = useLabels().lang === 'en'
  const name = en ? 'On the banks of the Batanghari' : 'Dari tepi Batanghari'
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
        aria-label={(en ? 'Play film ' : 'Putar film ') + name}
        aria-haspopup="dialog"
        onClick={play}
      >
        <Play size={16} fill="currentColor" aria-hidden />
        {en ? 'Play film' : 'Putar film'}
        <span aria-hidden="true">0:40</span>
      </button>
      <dialog
        className="film-dialog"
        aria-label={name}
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
              <span>{name}</span>
              <button type="button" aria-label={en ? 'Close film' : 'Tutup film'} onClick={close}>
                <X size={21} />
              </button>
            </div>
            <video
              aria-label={en ? 'NURZA short film' : 'Film visi NURZA'}
              src={film}
              poster={poster}
              controls
              playsInline
              onError={() => setError(true)}
            />
            {error && (
              <p role="alert">
                {en ? 'Unable to play this video. ' : 'Video tidak dapat diputar di browser ini. '}
                <a href={film} download="Visi-NURZA.mp4">
                  {en ? 'Download the MP4' : 'Unduh MP4'}
                </a>{' '}
                {en ? 'or read the story below.' : 'atau baca ceritanya di bawah.'}
              </p>
            )}
            <details>
              <summary>{en ? 'Read the story' : 'Baca cerita film'}</summary>
              {en ? (
                <>
                  <p>
                    On the banks of the Batanghari in Jambi, I ask, “Why do rivers bend?” A strand of
                    light forms the letter N. “Hello, I’m NURZA, an AI assistant from Universitas Nurdin
                    Hamzah.”
                  </p>
                  <p>
                    “Show me how the water flows.” Golden light traces the two sides of a bend. The
                    current wears away the outer bank. Sand settles along the inner bank. Over time, the
                    river changes course.
                  </p>
                  <p>
                    Points of light reach out from Jambi across the world. NURZA aims to help anyone
                    learn from the world around them.
                  </p>
                  <p>
                    This short concept film uses music and an illustration of the river to show how
                    learning with NURZA could work.
                  </p>
                </>
              ) : (
                <>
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
                </>
              )}
            </details>
          </div>
        )}
      </dialog>
    </>
  )
}

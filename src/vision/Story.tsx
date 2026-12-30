import { useLayoutEffect, useRef } from 'react'
import { ArrowDown } from 'lucide-react'
import painting from './angso-duo.webp'
import { scrollFilm } from './scrollFilm'

const scenes = [
  [
    'Batik Jambi',
    'Satu motif.',
    'Dua angsa.',
    'Pada sehelai batik Jambi, dua angsa saling berhadapan. Mengapa mereka selalu digambar berpasangan?',
  ],
  [
    'Cerita rakyat',
    'Jejak',
    'Angso Duo.',
    'Dalam legenda Jambi, dua angsa menuntun Putri Mayang Mangurai dan Orang Kayo Hitam mencari tempat tinggal.',
  ],
  [
    'Teknologi',
    'Dari kain',
    'ke kode.',
    'Kamu bisa mengenali kedua angsa dalam sekejap. Bagaimana mengajari komputer mengenali motif yang sama?',
  ],
  [
    'Belajar bersama AI',
    'Kenali',
    'polanya.',
    'Jika komputer hanya belajar dari batik biru, apakah ia masih mengenali dua angsa saat kainnya berubah merah?',
  ],
  [
    'Bersama NURZA',
    'Uji',
    'dugaanmu.',
    'Ketik “Beri aku soal latihan” di chat. Pilih jawabanmu, lalu bahas mengapa warna kain bisa mengecoh AI.',
  ],
] as const

// Normal page scrolling drives the chapters. No wheel or touch interception.
export function Story() {
  const host = useRef<HTMLElement>(null)
  useLayoutEffect(() => scrollFilm(host.current!), [])
  return (
    <section
      className="angso-story"
      id="cerita"
      aria-label="Dari batik Jambi ke kecerdasan buatan"
      ref={host}
    >
      <div className="story-stage">
        <div className="story-scene">
          <img
            src={painting}
            alt="Seorang perempuan membaca, menyusuri Batanghari, lalu menggambar motif Angso Duo. Kain berubah dari biru ke merah sebelum lambang NURZA muncul di atas tangannya."
            width={1672}
            height={941}
            loading="lazy"
          />
          <video
            aria-hidden="true"
            tabIndex={-1}
            muted
            playsInline
            preload="none"
            disablePictureInPicture
          />
        </div>
        <div className="story-panels">
          {scenes.map(([label, a, b, text], i) => (
            <div key={label} className={i === 0 ? 'story-copy current' : 'story-copy'}>
              <span className="story-index">
                0{i + 1} <span>/</span> {label}
              </span>
              <h2>
                {a} <span>{b}</span>
              </h2>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <a className="story-skip" href="/#dokumentasi">
          Ke panduan <ArrowDown size={15} />
        </a>
        <div className="story-track" aria-hidden="true">
          <i />
        </div>
      </div>
    </section>
  )
}

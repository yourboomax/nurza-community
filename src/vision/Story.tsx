import { ArrowRight, Pause, Play } from 'lucide-react'
import { useLabels } from '../guide/language'
import painting from './angso-duo.webp'
import { useStoryFilm } from './useStoryFilm'

export function Story() {
  const labels = useLabels()
  const t = (id: string, en: string) => (labels.lang === 'id' ? id : en)
  const { player, chapter, select, playing, toggle, failed, events } = useStoryFilm()
  const scenes = [
    [
      t('Satu motif, dua angsa', 'One motif, two geese'),
      t(
        'Pada sehelai batik Jambi, dua angsa saling berhadapan. Mengapa keduanya digambar berpasangan?',
        'Two geese face each other on a piece of Jambi batik. What makes them a pair?',
      ),
    ],
    [
      t('Jejak Angso Duo', 'The legend of Angso Duo'),
      t(
        'Dalam cerita rakyat Jambi, dua angsa menuntun Putri Mayang Mangurai dan Orang Kayo Hitam mencari tempat tinggal.',
        'In a Jambi folktale, two geese guide Putri Mayang Mangurai and Orang Kayo Hitam in their search for a home.',
      ),
    ],
    [
      t('Dari kain ke kode', 'From cloth to code'),
      t(
        'Kita langsung mengenali angsa dari lekuk leher dan bentuk sayapnya. Ciri apa yang perlu dipelajari komputer?',
        'We recognize the geese by the curve of their necks and the shape of their wings. What clues should a computer learn?',
      ),
    ],
    [
      t('Kenali polanya', 'Recognizing a pattern'),
      t(
        'Bayangkan semua contoh batik yang dipelajari AI berwarna biru. Akankah ia mengenali dua angsa itu saat kain berubah merah?',
        'Imagine an AI that has only seen the motif on blue fabric. Will it still recognize the geese when the cloth turns red?',
      ),
    ],
    [
      t('Uji dugaanmu', 'Test your guess'),
      t(
        'Coba tukar warna kain dan pertahankan bentuk angsanya. Minta NURZA membuat soal latihan tentang ciri yang bisa mengecoh AI.',
        'Keep the shape of the geese and change the color of the cloth. Ask NURZA to quiz you on which clues could mislead the AI.',
      ),
    ],
  ]
  const play = playing ? t('Jeda cerita', 'Pause story') : t('Putar cerita', 'Play story')
  return (
    <section id="cerita" className="story" tabIndex={-1} aria-labelledby="story-title">
      <h2 id="story-title">{t('Cerita Angso Duo', 'The story of Angso Duo')}</h2>
      <div className="story-chapters" aria-label={t('Bab cerita', 'Story chapters')} role="group">
        {scenes.map(([title, body], index) => (
          <div className="chapter" data-current={chapter === index} key={index}>
            <h3>
              <button
                type="button"
                aria-expanded={chapter === index}
                aria-controls={'chapter-' + index}
                onClick={() => select(index)}
              >
                <span aria-hidden="true">0{index + 1}</span>
                {title}
              </button>
            </h3>
            <p hidden={chapter !== index} id={'chapter-' + index}>
              {body}
            </p>
          </div>
        ))}
      </div>
      <div className="story-picture">
        <img
          src={painting}
          width="1672"
          height="941"
          loading="lazy"
          alt={t(
            'Seorang perempuan membaca di tepi Sungai Batanghari, lalu menggambar motif Angso Duo pada kain biru yang berubah merah.',
            'A woman reads beside the Batanghari River and draws the Angso Duo motif on cloth that changes from blue to red.',
          )}
        />
        <video
          aria-hidden="true"
          hidden={failed}
          ref={player}
          muted
          playsInline
          preload="none"
          tabIndex={-1}
          disablePictureInPicture
          {...events}
        />
        {!failed && (
          <button type="button" onClick={toggle} className="story-play">
            {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            {play}
          </button>
        )}
        {failed && (
          <span role="status">
            {t(
              'Film tidak tersedia. Pilih bab untuk membaca ceritanya.',
              'Video unavailable. Choose a chapter to read the story.',
            )}
          </span>
        )}
      </div>
      <a href="/docs/belajar#batik" className="story-action">
        {t('Belajar dari batik Jambi', 'Learn from Jambi batik')}
        <ArrowRight size={16} className="reader-jump" />
      </a>
    </section>
  )
}

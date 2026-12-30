import footage from './angso.mp4'
import narrow from './angso-portrait.mp4'

// Cuts in the source edit, in seconds. The horizontal framing keeps the
// action in the portrait viewport as the pen and camera move to the left.
const cuts = [0, 4.2, 8.6, 13, 17.3]
const framing = [0.72, 0.716, 0.607, 0.72, 0.711]
const duration = 21.5
const fps = 48
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => v * v * (3 - 2 * v)

// Native scrolling owns the page. The clock below smooths only the shot,
// with no interception of trackpad, keyboard or touch events.
export function scrollFilm(section: HTMLElement) {
  const front = section.closest<HTMLElement>('.front')!
  const stage = section.querySelector<HTMLElement>('.story-stage')!
  const video = stage.querySelector('video')!
  const chapters = [...stage.querySelectorAll<HTMLElement>('.story-copy')]
  const bar = stage.querySelector<HTMLElement>('.story-track i')!
  const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 340px)')
  let visible = false,
    dirty = true,
    raf = 0,
    target = 0,
    clock = 0,
    last = 0,
    current = 0
  // The single-file package uses its own embedded wide track for all
  // screen sizes. The web version downloads only the chosen track.
  const phone = matchMedia('(max-width: 600px) and (max-aspect-ratio: 3/4)')
  let portrait = false,
    aspect = 1,
    lastSent = -1
  // Remember a position only while the stage is pinned. A phone rotation
  // changes both the section's origin and its height. Keeping the old pixel
  // offset would jump to another scene or even beyond the film.
  let pinned: number | null = null
  let previousHeight = 0
  function measure() {
    const height = stage.offsetHeight
    const range = Math.max(1, section.offsetHeight - height)
    let top = section.getBoundingClientRect().top - front.getBoundingClientRect().top
    if (pinned !== null && height !== previousHeight) {
      const start = front.scrollTop + top
      front.scrollTo({ top: start + pinned * range, behavior: 'instant' })
      top = start - front.scrollTop
    }
    previousHeight = height
    pinned = top <= 0.5 && top >= -range - 0.5 ? clamp(-top / range) : null
    // Begin the first movement as the pavilion enters the viewport.
    const lead = height * 0.19
    target = clamp((lead - top) / (lead + range))
    aspect = video.clientWidth / Math.max(1, video.clientHeight)
    dirty = false
  }
  function show(seconds: number) {
    const index = Math.max(
      0,
      cuts.findLastIndex((t) => seconds >= t),
    )
    if (index !== current) {
      stage.style.setProperty('--direction', index > current ? '1' : '-1')
      chapters[current].classList.remove('current')
      chapters[index].classList.add('current')
      current = index
    }
    const focus = framing.reduce(
      (prev, x, i) =>
        i === 0 ? x : prev + (x - prev) * ease(clamp((seconds - cuts[i] + 1.04) / 2.08)),
      framing[0],
    )
    const left = portrait ? 576 / 1664 : 0
    const width = 1 - left
    const crop = (aspect * 9) / 16
    // The hand starts near the middle of the desk. Pan with the pen,
    // leaving room for the actor's head throughout the shot.
    const follow =
      0.048 * ease(clamp((seconds - 9.45) / 2.31)) * ease(clamp((13.8 - seconds) / 1.34))
    const place = crop >= width ? 0.5 : clamp((focus + follow - left - crop / 2) / (width - crop))
    video.style.objectPosition = (place * 100).toFixed(3) + '% 9%'
    const next = cuts[index + 1] ?? duration
    const local = clamp((seconds - cuts[index]) / (next - cuts[index])) - 0.5
    chapters[index].style.setProperty('--shift', String(local))
    bar.style.transform = 'scaleX(' + (0.012 + (0.988 * seconds) / duration) + ')'
  }
  function seek() {
    if (
      !visible ||
      still.matches ||
      document.hidden ||
      video.readyState < 1 ||
      video.seeking ||
      video.error
    )
      return
    const frame = Math.min(
      Math.round(clock * (duration * fps - 1)),
      Math.floor(video.duration * fps) - 1,
    )
    if (frame < 0 || lastSent === frame) return
    lastSent = frame
    // Never queue a train of previous seek positions. Decode the newest
    // target when the decoder finishes, even if direction changed.
    video.currentTime = (frame + 0.2) / fps
  }
  function paint(now: number) {
    raf = 0
    if (!visible || still.matches || document.hidden) return
    if (dirty) measure()
    const compact = import.meta.env.MODE !== 'production' && phone.matches
    if (!video.hasAttribute('src') || portrait !== compact) {
      portrait = compact
      lastSent = -1
      fallback()
      video.preload = 'auto'
      video.src = compact ? narrow : footage
    }
    const delta = Math.min(48, Math.max(1, now - (last || now - 16)))
    last = now
    const distance = target - clock
    if (Math.abs(distance) > 0.33) clock = target
    else clock += distance * (1 - Math.exp(-delta / 79))
    if (Math.abs(target - clock) < 0.00036) clock = target
    show(clock * duration)
    seek()
    if (clock !== target) raf = requestAnimationFrame(paint)
    else last = 0
  }
  function wake() {
    dirty = true
    if (visible && !document.hidden && !still.matches && !raf) raf = requestAnimationFrame(paint)
  }
  function ready() {
    // Wait for the requested shot, avoiding a flash of frame zero on rotation.
    if (!video.seeking && (clock < 0.02 || video.currentTime > 0)) video.classList.add('ready')
    seek()
  }
  function fallback() {
    video.classList.remove('ready')
  }
  function preference() {
    if (still.matches) {
      pinned = null
      video.removeAttribute('src')
      video.load()
      fallback()
      lastSent = -1
    } else wake()
  }
  const watch = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio > 0
      if (visible) wake()
      else {
        last = 0
        // A real scroll past the stage must not pull the user back on resize.
        if (stage.offsetHeight === previousHeight) pinned = null
      }
    },
    { root: front, threshold: [0, 0.0001] },
  )
  const resize = new ResizeObserver(() => {
    // A rotation can temporarily place the previous scroll offset out of view.
    if (!still.matches && pinned !== null) measure()
    wake()
  })
  watch.observe(section)
  resize.observe(stage)
  resize.observe(video)
  front.addEventListener('scroll', wake, { passive: true })
  video.addEventListener('loadeddata', ready)
  video.addEventListener('seeked', ready)
  video.addEventListener('error', fallback)
  still.addEventListener('change', preference)
  document.addEventListener('visibilitychange', wake)
  return () => {
    cancelAnimationFrame(raf)
    watch.disconnect()
    resize.disconnect()
    front.removeEventListener('scroll', wake)
    video.removeEventListener('loadeddata', ready)
    video.removeEventListener('seeked', ready)
    video.removeEventListener('error', fallback)
    still.removeEventListener('change', preference)
    document.removeEventListener('visibilitychange', wake)
    video.removeAttribute('src')
    video.load()
  }
}

import { useEffect, useRef, useState } from 'react'
import wide from './angso.mp4'
import narrow from './angso-portrait.mp4'

// Each start time follows a cut in the supplied film.
const cuts = [0, 4.2, 8.6, 13, 17.3]

export function useStoryFilm() {
  const player = useRef<HTMLVideoElement>(null)
  const [chapter, setChapter] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const seek = useRef<number | null>(null)

  useEffect(() => {
    const video = player.current!
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause()
    })
    observer.observe(video)
    return () => {
      observer.disconnect()
      video.pause()
    }
  }, [])

  function prepare() {
    const video = player.current!
    // Avoid downloading the film while visitors are chatting or browsing the FAQ.
    if (!video.hasAttribute('src')) {
      video.preload = 'auto'
      video.muted = true
      video.src = video.clientWidth < 560 ? narrow : wide
    }
    return video
  }

  function position() {
    if (seek.current === null || !player.current?.readyState) return
    player.current.currentTime = seek.current
    seek.current = null
  }

  function select(index: number) {
    setChapter(index)
    if (failed) return
    const video = prepare()
    video.pause()
    seek.current = cuts[index] + 0.25
    if (video.readyState) position()
    else video.load()
  }

  function toggle() {
    const video = prepare()
    if (!video.paused) {
      video.pause()
      return
    }
    if (video.ended) video.currentTime = 0
    void video.play().catch((error) => {
      if (error.name !== 'AbortError') setFailed(true)
    })
  }
  const events = {
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onError: () => setFailed(true),
    onLoadedMetadata: position,
    onTimeUpdate: () => {
      const video = player.current
      if (video && !video.paused && seek.current === null) {
        setChapter(cuts.findLastIndex((start) => start <= video.currentTime))
      }
    },
  }
  return { player, chapter, select, playing, toggle, failed, events }
}

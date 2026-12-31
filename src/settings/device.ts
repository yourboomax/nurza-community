import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { readLocal, writeLocal } from '../services/local'
import type { Translate } from './catalog'
import { validName } from '../../shared/profile'

const key = 'nurza:device-settings:v1'
export const accents = ['default', 'violet', 'blue', 'green', 'orange', 'pink'] as const
export const defaults = {
  accent: 'default' as (typeof accents)[number],
  contrast: false,
  text: 'normal' as 'normal' | 'small' | 'large',
  motion: true,
  enter: true,
  suggestions: true,
  dictate: true,
  speech: 'auto' as 'auto' | 'id-ID' | 'en-US',
  voice: '',
  speed: 1,
  alerts: false,
  desktop: false,
  silent: true,
  shortcuts: true,
  web: true,
  images: true,
  reminder: 0,
  companion: 'mark' as 'mark' | 'angso' | 'orb',
  guestName: '',
  hidePreviews: false,
  copyMarkdown: true,
}
export type DevicePreferences = typeof defaults
function read(): DevicePreferences {
  const input = readLocal<Partial<DevicePreferences> | null>(key, null)
  if (!input || typeof input !== 'object') return { ...defaults }
  const next = { ...defaults }
  for (const k of Object.keys(defaults) as (keyof DevicePreferences)[]) {
    if (typeof next[k] === 'boolean' && typeof input[k] === 'boolean')
      Object.assign(next, { [k]: input[k] })
  }
  if (input.speech === 'id-ID' || input.speech === 'en-US') next.speech = input.speech
  if (input.text === 'large' || input.text === 'small') next.text = input.text
  if (input.companion === 'angso' || input.companion === 'orb') next.companion = input.companion
  if (input.accent && accents.includes(input.accent)) next.accent = input.accent
  if (typeof input.voice === 'string') next.voice = input.voice.slice(0, 320)
  if (typeof input.guestName === 'string' && validName(input.guestName)) next.guestName = input.guestName
  if (input.speed && [0.75, 1, 1.25, 1.5, 1.75, 2].includes(input.speed)) next.speed = input.speed
  if (input.reminder && [15, 30, 45, 60].includes(input.reminder)) next.reminder = input.reminder
  return next
}

export function useDeviceSettings(notify: (msg: string) => void, translate: Translate) {
  const text = useRef(translate)
  text.current = translate
  const [device, set] = useState(read)
  const latest = useRef(device)
  latest.current = device
  function configure(change: Partial<DevicePreferences>) {
    const updated = { ...latest.current, ...change }
    if (!writeLocal(key, updated))
      notify(
        text.current(
          'Browser memblokir penyimpanan. Pengaturan berlaku sampai tab ditutup.',
          'Browser storage is blocked. Settings last until you close this tab.',
        ),
      )
    latest.current = updated
    set(updated)
  }
  useEffect(() => {
    function refresh(e: StorageEvent) {
      if (e.key === key || !e.key) set(read())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  useLayoutEffect(() => {
    const attrs = document.documentElement.dataset
    attrs.accent = device.accent
    attrs.motion = device.motion ? 'auto' : 'reduce'
    attrs.chatText = device.text
    attrs.contrast = device.contrast ? 'high' : 'normal'
  }, [device.accent, device.motion, device.text, device.contrast])
  useEffect(() => {
    if (!device.reminder) return
    let mins = 0
    const timer = setInterval(() => {
      if (!document.hidden && location.pathname.startsWith('/chat') && ++mins >= device.reminder) {
        notify(
          text.current(
            'Waktunya istirahat sejenak. Anda bisa kembali ke chat kapan saja.',
            'Time for a short break. Return to your chat whenever you’re ready.',
          ),
        )
        mins = 0
      }
    }, 60000)
    return () => clearInterval(timer)
  }, [device.reminder])
  function answerReady() {
    const prefs = latest.current
    if (prefs.alerts) notify(text.current('Jawaban NURZA sudah siap.', 'Your NURZA response is ready.'))
    if (
      document.hidden &&
      prefs.desktop &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        const n = new Notification('NURZA', {
          body: text.current('Jawaban sudah siap dibaca.', 'Your response is ready.'),
          silent: prefs.silent,
          tag: 'nurza-answer',
        })
        n.onclick = () => {
          window.focus()
          n.close()
        }
        setTimeout(() => n.close(), 9000)
      } catch {
        notify(
          text.current(
            'Notifikasi sistem tidak didukung di browser ini.',
            'This browser does not support system notifications.',
          ),
        )
      }
    }
  }
  return { device, configure, answerReady }
}

export function speechOptions(
  task: SpeechSynthesisUtterance,
  device: DevicePreferences,
  lang: 'id' | 'en',
) {
  task.lang = device.speech === 'auto' ? (lang === 'en' ? 'en-US' : 'id-ID') : device.speech
  task.rate = device.speed
  const match = window.speechSynthesis
    ?.getVoices()
    .find(
      (v) =>
        v.voiceURI === device.voice &&
        v.lang.toLowerCase().startsWith(task.lang.slice(0, 2).toLowerCase()),
    )
  if (match) {
    task.voice = match
    task.lang = match.lang
  }
  return task
}

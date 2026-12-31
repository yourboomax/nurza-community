import { useSyncExternalStore } from 'react'

type Choice = { outcome: 'accepted' | 'dismissed' }
type InstallEvent = Event & { prompt(): Promise<Choice | void>; userChoice: Promise<Choice> }
type State = 'manual' | 'ready' | 'asking' | 'dismissed' | 'failed' | 'accepted' | 'installed'

// Capture before lazy routes mount. The event belongs to this document and is single-use.
const display = window.matchMedia(
  '(display-mode: standalone), (display-mode: window-controls-overlay)',
)
function inApp() {
  return (
    display.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    '__NURZA_DESKTOP__' in window
  )
}
// Some browsers launch the bookmarked page instead of the manifest start URL.
if (window.self === window.top && inApp() && location.pathname === '/pasang') {
  history.replaceState(null, '', '/chat')
}
let state: State = inApp() ? 'installed' : 'manual'
let pending: InstallEvent | undefined
const listeners = new Set<() => void>()
function set(next: State) {
  state = next
  listeners.forEach((notify) => notify())
}
function installed() {
  pending = undefined
  set('installed')
}
if (window.self === window.top && !/^\/(embed|kampus)(\/|$)/.test(location.pathname)) {
  window.addEventListener('beforeinstallprompt', (event) => {
    if (
      state === 'installed' ||
      state === 'asking' ||
      typeof (event as InstallEvent).prompt !== 'function'
    )
      return
    event.preventDefault()
    pending = event as InstallEvent
    set('ready')
  })
  window.addEventListener('appinstalled', installed)
  display.addEventListener('change', () => {
    if (inApp()) installed()
  })
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}
export function useInstallState() {
  return useSyncExternalStore(subscribe, () => state)
}

// Only call from a user gesture. A browser accepting the request is not proof of installation.
export async function requestInstall() {
  if (!pending || state !== 'ready') return
  const event = pending
  pending = undefined
  set('asking')
  try {
    const choice = (await event.prompt()) ?? (await event.userChoice)
    if (inApp()) installed()
    else if (!isInstalled()) set(choice.outcome === 'accepted' ? 'accepted' : 'dismissed')
  } catch {
    if (!isInstalled()) set('failed')
  }
}
function isInstalled() {
  return state === 'installed'
}

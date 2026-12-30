import { useEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api, errorText } from '../services/api'
import type { AuthMode } from '../types'

type Props = { mode: AuthMode; onCredential: (credential: string, nonce: string) => void }
type State = 'loading' | 'ready' | 'retry' | 'expired'

export function GoogleLogin({ mode, onCredential }: Props) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [version, retry] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [state, setState] = useState<State>('loading')
  const [error, setError] = useState('')
  const complete = useRef(onCredential)
  complete.current = onCredential
  useEffect(() => {
    const controller = new AbortController()
    const target = frame.current?.contentWindow
    let nonce = ''
    const unavailable = (reason = '') => {
      if (controller.signal.aborted) return
      controller.abort()
      setError(reason)
      setState('retry')
    }
    const timeout = window.setTimeout(() => unavailable(), 15000)
    const expiry = window.setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort()
        setState('expired')
      }
    }, 590000)
    function receive(event: MessageEvent) {
      if (
        controller.signal.aborted ||
        !target ||
        event.source !== target ||
        event.origin !== location.origin ||
        !nonce
      )
        return
      if (event.data?.type === 'google:failed') {
        unavailable()
        return
      }
      if (event.data?.type === 'google:ready') {
        clearTimeout(timeout)
        setState('ready')
        return
      }
      if (event.data?.type === 'google:verified' && typeof event.data.credential === 'string') {
        controller.abort()
        complete.current(event.data.credential, nonce)
      }
    }
    if (loaded && target) {
      window.addEventListener('message', receive)
      api
        .googleOptions(mode, controller.signal)
        .then((options) => {
          if (controller.signal.aborted) return
          nonce = options.nonce
          target.postMessage(
            {
              type: 'google:init',
              ...options,
            },
            location.origin,
          )
        })
        .catch((err) => unavailable(errorText(err)))
    }
    return () => {
      controller.abort()
      clearTimeout(timeout)
      clearTimeout(expiry)
      window.removeEventListener('message', receive)
    }
  }, [mode, version, loaded])
  function reset() {
    setLoaded(false)
    setError('')
    setState('loading')
    retry((n) => n + 1)
  }
  if (state === 'retry' || state === 'expired')
    return (
      <div className="google-retry">
        <button type="button" onClick={reset} className="secondary auth-action">
          <span>{state === 'expired' ? 'Perbarui sesi Google' : 'Coba lagi dengan Google'}</span>
        </button>
        <small role="status">
          {error ||
            (state === 'expired'
              ? 'Sesi Google sudah berakhir.'
              : 'Google belum bisa dimuat. Anda tetap bisa memakai cara lain.')}
        </small>
      </div>
    )
  return (
    <div className="google-signin" aria-busy={state === 'loading'}>
      {state === 'loading' && (
        <div role="status">
          <LoaderCircle size={18} className="spin" />
          Memuat Google…
        </div>
      )}
      <iframe
        key={version}
        ref={frame}
        title="Lanjutkan dengan Google"
        allow="identity-credentials-get"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        src="/google-login.html"
      />
    </div>
  )
}

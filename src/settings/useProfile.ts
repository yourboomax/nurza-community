import { useEffect, useRef, useState } from 'react'
import type { Account } from '../types'
import type { Profile, ProfileEdit } from '../../shared/profile'
import { api, errorText } from '../services/api'
import { writeLocal, uid } from '../services/local'

// Fetch only after sign-in. Account details never go into browser storage.
export function useProfile(
  account: Account | null,
  available: boolean,
  onName: (id: string, name: string) => void,
) {
  const [result, put] = useState<{ owner: string; data?: Profile; error?: string }>()
  const [generation, update] = useState(0)
  const current = useRef(account?.id)
  const sequence = useRef(0)
  current.current = account?.id
  const id = account?.id
  function reloadProfile() {
    update((n) => n + 1)
  }
  useEffect(() => {
    if (!id || !available) {
      put(undefined)
      return
    }
    const channel = 'nurza:profile-update:' + id
    const abort = new AbortController()
    const token = ++sequence.current
    function changed(e: StorageEvent) {
      if (e.key === channel) reloadProfile()
    }
    window.addEventListener('storage', changed)
    api
      .profile(id, abort.signal)
      .then((data) => {
        if (abort.signal.aborted || token !== sequence.current || current.current !== id) return
        put({ owner: id, data })
        onName(id, data.name)
      })
      .catch((e) => {
        if (!abort.signal.aborted && token === sequence.current) put({ owner: id, error: errorText(e) })
      })
    return () => {
      abort.abort()
      window.removeEventListener('storage', changed)
    }
  }, [available, id, generation])
  async function saveProfile(fields: ProfileEdit) {
    if (!id || id !== current.current || !available) throw Error('Account unavailable')
    const saved = await api.saveProfile(id, fields)
    if (id !== current.current) return
    sequence.current++
    put({ owner: id, data: saved })
    onName(id, saved.name)
    writeLocal('nurza:profile-update:' + id, uid())
  }
  const own = id && id === result?.owner ? result : undefined
  return { profile: own?.data, profileError: own?.error, reloadProfile, saveProfile }
}

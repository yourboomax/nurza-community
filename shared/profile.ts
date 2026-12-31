import { containsSecret } from './privacy.ts'

export const tones = [
  'default',
  'friendly',
  'professional',
  'direct',
  'creative',
  'concise',
  'inquisitive',
] as const
export const avatarColors = ['iris', 'ocean', 'forest', 'clay', 'rose', 'graphite'] as const
export const emptyProfile = {
  handle: '',
  nickname: '',
  occupation: '',
  about: '',
  instructions: '',
  photo: '',
  color: 'iris' as (typeof avatarColors)[number],
  tone: 'default' as (typeof tones)[number],
  personalize: false,
}
export type Preferences = typeof emptyProfile
export type Profile = Preferences & {
  name: string
  version: number
  methods: { password: boolean; passkey: boolean; google: boolean }
}
export type ProfileEdit = Preferences & { name: string; version: number }
export const validHandle = (s: string) =>
  s === '' || (typeof s === 'string' && /^[a-z0-9][a-z0-9._-]{2,31}$/.test(s))
export const validName = (s: string) =>
  typeof s === 'string' && !!s.trim() && s.length <= 48 && !/[\p{Cc}\p{Cf}<>]/u.test(s)
export function privateDetails(s: string) {
  return (
    containsSecret(s) ||
    /[\u0000-\u0008\u000b-\u001f\u007f<>@]|https?:\/\/|(?:\d[ .()+-]*){7,}/iu.test(s)
  )
}
// Never accept remote avatar URLs or active image formats.
export function profilePhoto(s: string) {
  return (
    s === '' ||
    (typeof s === 'string' &&
      s.length <= 64000 &&
      /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(s))
  )
}

// Check dimensions before storing a thumbnail. The app always draws a square canvas.
// Reading JPEG segment lengths keeps unrelated metadata out of the dimension check.
export const avatarSize = 192
export function validThumbnail(s: string) {
  if (s === '') return true
  if (!profilePhoto(s)) return false
  let bytes: string
  try {
    bytes = atob(s.slice('data:image/jpeg;base64,'.length))
  } catch {
    return false
  }
  const octet = (i: number) => bytes.charCodeAt(i)
  const uint16 = (i: number) => octet(i) * 256 + octet(i + 1)
  if (uint16(0) !== 0xffd8 || uint16(bytes.length - 2) !== 0xffd9) return false
  let frame = false
  for (let i = 2; i + 4 < bytes.length - 2;) {
    if (octet(i) !== 0xff) return false
    const marker = octet(i + 1),
      size = uint16(i + 2)
    if (size < 2 || i + 2 + size >= bytes.length - 2) return false
    if (marker === 0xda) return frame
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (frame || size < 11 || uint16(i + 5) !== avatarSize || uint16(i + 7) !== avatarSize)
        return false
      frame = true
    }
    i += 2 + size
  }
  return false
}

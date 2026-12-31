
import type { Level } from './levels.ts'
import type { Mode } from './modes.ts'

export type Attachment = {
  name: string
  kind: 'image' | 'document' | 'link'
  bytes?: number
  thumb?: string
  info: string
  text?: string[]
  url?: string
  expires?: number
}
export type Source = { name: string; url: string }
export type Entry = {
  id: string
  role: 'nurza' | 'user'
  body: string
  files?: Attachment[]
  refs?: Source[]
  prompts?: string[]
  reaction?: 'up' | 'down'
  saved?: boolean
  started?: number
  done?: number
  stopped?: boolean
  pending?: boolean
  stage?: string
  clarify?: boolean
  illustrated?: boolean
  automaticImage?: boolean
  picture?: Blob
  sessionOnly?: boolean
  error?: boolean
  level?: Level
  mode?: Mode
  reasoning?: string
  tookMs?: number
}
export type Chat = { id: string; title: string; updated: number; entries: Entry[]; project?: string; pinned?: boolean; archived?: boolean; revision?: number }
export type Account = { id: string; name: string; email: string|null; username?:string|null }
export type Reply = Pick<Entry, 'body' | 'refs' | 'prompts' | 'reasoning' | 'picture' | 'clarify' | 'illustrated' | 'sessionOnly'>
export type Overlay='search'|'preferences'|'settings'|'saved'|'files'|'storage'|'privacy'|'rename'|'delete'|'clear'|'removeAccount'|'link'|'examples'|'sessions'|'editor'|'shortcuts'|'about'|'logout'|null
export type AuthMode='masuk'|'daftar'

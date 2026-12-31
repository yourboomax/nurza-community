import { Channel, invoke } from '@tauri-apps/api/core'

export type Mode = 'plan' | 'ask' | 'edit' | 'auto'
export type Effort = 'low' | 'medium' | 'high'
export type Folder = {
  name: string
  path: string
  sandbox: boolean
  site?: string | null
  framework?: string | null
  changed: string[]
  undo: string[]
}
export type Task = { type: 'task'; text: string; mode: Mode; effort: Effort; mcp: boolean }
export type Action =
  | {
      type:
        | 'pick'
        | 'closeFolder'
        | 'openPreview'
        | 'stopPreview'
        | 'previewLogs'
        | 'connect'
        | 'disconnect'
        | 'refresh'
        | 'new'
        | 'undo'
        | 'usage'
        | 'openLogin'
        | 'stop'
        | 'chat'
        | 'guide'
    }
  | { type: 'startPreview'; mode: Mode }
  | { type: 'preview'; index: number }
  | { type: 'allowTaskEdits'; id: number }
  | { type: 'answer'; id: number; allow: boolean }
  | Task
export type Item =
  | {
      kind: 'change'
      action: 'create' | 'edit' | 'delete'
      name: string
      lines: [string, string][] | null
      bytes: number
    }
  | { kind: 'command'; command: string; reason: string; elevated: boolean }
export type Detail =
  | { kind: 'folder'; path: string }
  | { kind: 'undo'; names: string[] }
  | { kind: 'agent'; question: string; items: Item[] }
export type Review = { type: 'review'; id: number; editable?: boolean; detail: Detail }
export type Row =
  | { type: 'request' | 'note' | 'text' | 'warning'; text: string }
  | { type: 'activity'; item: Item }
  | { type: 'plan'; steps: [string, string][] }
  | { type: 'output'; text: string; summary: string; good: boolean }
  | { type: 'undone'; restored: string[]; skipped: string[] }
  | { type: 'decision'; detail: Detail; allow: boolean; taskEdits?: boolean }
export type Response =
  | Review
  | Row
  | { type: 'state'; connected: boolean; folder: Folder | null }
  | { type: 'files'; files: string[] }
  | { type: 'error'; message: string }
  | { type: 'preview'; name: string; text: string }
  | { type: 'pair'; code: string }
  | { type: 'usage'; text: string }
  | { type: 'previewLogs'; text: string }
  | { type: 'clear'; folderChanged?: boolean }
  | { type: 'idle'; ok: boolean; stopped: boolean }
  | { type: 'textEnd' }
export function subscribe(onEvent: (e: Response) => void) {
  const events = new Channel<Response>()
  events.onmessage = onEvent
  return invoke<void>('subscribe', { events })
}
export const send = (action: Action) => invoke<void>('workspace', { action })

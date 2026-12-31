import { useEffect, useRef, type ReactNode } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import type { Common } from '../chat/useSession'
import type { ReaderLanguage } from '../guide/language'
import type { Theme } from '../components/Dialogs'
import type { Translate } from './catalog'

export type Panels = Common & {
  language: ReaderLanguage
  theme: Theme
  onTheme: (next: Theme) => void
  t: Translate
  section: string
  storageOpen: boolean
}
export const route = (section: string) => '/settings/' + section
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="set-group">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  )
}
export function Row({
  label,
  hint,
  children,
  danger = false,
}: {
  label: ReactNode
  hint?: ReactNode
  children?: ReactNode
  danger?: boolean
}) {
  return (
    <div className={'set-row' + (danger ? ' set-warning' : '')}>
      <div className="set-copy">
        <div>{label}</div>
        {hint && <p>{hint}</p>}
      </div>
      {children != null && <div className="set-control">{children}</div>}
    </div>
  )
}
export function Toggle({
  label,
  hint,
  on,
  change,
  disabled = false,
}: {
  label: string
  hint?: ReactNode
  on: boolean
  change: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <Row label={label} hint={hint}>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={on}
        disabled={disabled}
        className="set-toggle"
        onClick={() => change(!on)}
      >
        <span>{on && <Check size={11} strokeWidth={3} />}</span>
      </button>
    </Row>
  )
}
export function Select<T extends string>({
  label,
  hint,
  value,
  options,
  change,
  disabled = false,
}: {
  label: string
  hint?: ReactNode
  value: T
  disabled?: boolean
  options: readonly (readonly [T, string])[]
  change: (value: T) => void
}) {
  return (
    <Row label={label} hint={hint}>
      <span className="set-select">
        <select
          disabled={disabled}
          aria-label={label}
          value={value}
          onChange={(e) => change(e.target.value as T)}
        >
          {options.map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </span>
    </Row>
  )
}
export function Sheet({
  title,
  close,
  children,
  t,
  busy = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  t: Translate
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const field = el.querySelector<HTMLInputElement>('input:not([type=file]),textarea')
    field?.focus()
    field?.select()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="set-sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close()
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            aria-label={t('Tutup', 'Close')}
            className="set-icon"
            disabled={busy}
            onClick={close}
          >
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export function Buttons({
  t,
  label,
  close,
  busy,
  disabled,
  danger = false,
}: {
  t: Translate
  label?: string
  close: () => void
  busy?: boolean
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <footer>
      <button type="button" className="set-action" disabled={busy} onClick={close}>
        {t('Batal', 'Cancel')}
      </button>
      <button
        type="submit"
        className={'set-action ' + (danger ? 'set-red' : 'set-solid')}
        disabled={busy || disabled}
      >
        {busy ? t('Memproses…', 'Saving…') : label || t('Simpan', 'Save')}
      </button>
    </footer>
  )
}
export function MemberLink({ t }: { t: Translate }) {
  return (
    <Row
      label={t('Masuk ke NURZA', 'Sign in to NURZA')}
      hint={t('Fitur ini memerlukan akun.', 'An account is required to use this feature.')}
    >
      <a className="set-action" href="/masuk">
        {t('Masuk', 'Sign in')}
      </a>
    </Row>
  )
}

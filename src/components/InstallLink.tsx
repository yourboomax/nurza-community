import { MonitorDown } from 'lucide-react'
import { useInstallState } from '../services/install'

export function InstallLink({
  label,
  className,
  newTab = false,
}: {
  label: string
  className?: string
  newTab?: boolean
}) {
  const state = useInstallState()
  if (state === 'installed') return null
  return (
    <a
      href="/pasang"
      className={className}
      title={label}
      aria-label={label}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
    >
      <MonitorDown size={18} aria-hidden="true" />
      <span>{label}</span>
    </a>
  )
}

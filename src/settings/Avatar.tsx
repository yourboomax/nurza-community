import { UserRound } from 'lucide-react'
import { profilePhoto, type Preferences } from '../../shared/profile'
import './avatar.css'

export function Avatar({
  name,
  profile,
  className = '',
}: {
  name?: string
  profile?: Pick<Preferences, 'photo' | 'color'>
  className?: string
}) {
  const initial = Array.from(name?.trim() || '')[0]?.toLocaleUpperCase()
  return (
    <span
      aria-hidden="true"
      className={'account-avatar ' + className}
      data-color={profile?.color || 'iris'}
    >
      {profile?.photo && profilePhoto(profile.photo) ? (
        <img alt="" src={profile.photo} />
      ) : (
        initial || <UserRound size={17} />
      )}
    </span>
  )
}

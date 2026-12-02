import { useState } from 'react'
import { resolveMediaUrl } from '../utils/apiBase'

export function reviewerInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '★'
}

/**
 * Round reviewer avatar: the reviewer's profile photo when their review email belongs to an account with
 * one (customer_avatar from the reviews API), otherwise — or if the photo fails to load — their initials.
 * Size and colours come from the className passed in.
 */
export default function ReviewerAvatar({ name, src, className = '' }: { name: string; src?: string | null; className?: string }) {
  const url = src ? resolveMediaUrl(src) : null
  const [failed, setFailed] = useState<string | null>(null)
  const showPhoto = url && url !== failed

  return (
    <span className={`relative inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`} aria-hidden="true">
      {showPhoto ? (
        <img
          src={url}
          alt=""
          className="img-fill absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setFailed(url)}
        />
      ) : (
        reviewerInitials(name)
      )}
    </span>
  )
}

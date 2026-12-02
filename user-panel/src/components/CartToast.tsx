import { Check, Bookmark, X } from 'lucide-react'
import { createImageErrorHandler } from '../utils/imageUtils'

export type ToastState = {
  id: number
  /** 'cart' shows the product card with View cart; 'info' is a short one-line note */
  kind: 'cart' | 'info'
  message: string
  title?: string
  image?: string
  /** How long it stays up, for the countdown bar */
  duration: number
}

/**
 * Global toast: "Added to cart" card (thumbnail, name, View cart) or a short note.
 * Phones: full width just above the bottom nav. Desktop: bottom-right corner.
 */
export default function CartToast({ toast, onClose }: { toast: ToastState | null; onClose: () => void }) {
  return (
    // Always mounted so screen readers announce each new message
    <div className="nf-toast-region" role="status" aria-live="polite" aria-atomic="true">
      {toast && (
        <div
          key={toast.id}
          className="nf-toast"
          style={{ backgroundColor: 'var(--nf-toast-bg)', color: 'var(--nf-toast-text)' }}
        >
          {toast.kind === 'cart' ? (
            <div className="flex !flex-nowrap items-center gap-3 p-2.5 pr-1.5">
              <div className="nf-toast__thumb">
                {toast.image ? (
                  <img src={toast.image} alt="" className="img-fill" onError={createImageErrorHandler(toast.image)} />
                ) : (
                  <Check className="h-5 w-5" style={{ color: 'var(--nf-primary)' }} aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex !flex-nowrap items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.1em] opacity-80">
                  <span className="nf-toast__tick" aria-hidden="true">
                    <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                  </span>
                  Added to cart
                </p>
                <p className="mt-0.5 line-clamp-2 text-[13px] font-medium leading-snug sm:text-sm" title={toast.title}>
                  {toast.title || 'Item'}
                </p>
              </div>
              <a
                href="#/user/cart"
                onClick={onClose}
                className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:py-2 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ backgroundColor: 'var(--nf-primary)', color: 'var(--nf-on-primary, #fff)' }}
              >
                View cart
              </a>
              <button
                type="button"
                onClick={onClose}
                aria-label="Dismiss"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-60 transition hover:bg-white/10 hover:opacity-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex !flex-nowrap items-center gap-2.5 px-4 py-3 text-sm">
              <Bookmark className="h-4 w-4 shrink-0" style={{ color: 'var(--nf-primary)' }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{toast.message}</span>
            </div>
          )}
          <span
            className="nf-toast__timer"
            style={{ animationDuration: `${toast.duration}ms`, backgroundColor: 'var(--nf-primary)' }}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  )
}

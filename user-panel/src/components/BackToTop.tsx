import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

/** Bars pinned to the bottom of the screen that the button must sit above */
const BOTTOM_BARS = '[data-sticky-cart], .bottom-nav'

/**
 * Round "back to top" button for long pages. It fades in once the shopper has scrolled about two
 * screens down and always sits just above whatever is pinned to the bottom (sticky Add to Cart,
 * the phone bottom nav), so it never covers them.
 */
export default function BackToTop({ threshold = 2 }: { /** Screens scrolled before it shows */ threshold?: number }) {
  const [visible, setVisible] = useState(false)
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setVisible(window.scrollY > window.innerHeight * threshold)
      // Height of the tallest bar currently covering the bottom of the viewport
      let covered = 0
      document.querySelectorAll<HTMLElement>(BOTTOM_BARS).forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.height > 0 && r.top < window.innerHeight && getComputedStyle(el).display !== 'none') {
          covered = Math.max(covered, window.innerHeight - r.top)
        }
      })
      setOffset(Math.max(0, Math.round(covered)))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [threshold])

  const toTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className="nf-back-to-top"
      data-visible={visible || undefined}
      style={{ bottom: `calc(${offset}px + 1rem)` }}
    >
      <ArrowUp aria-hidden="true" />
    </button>
  )
}

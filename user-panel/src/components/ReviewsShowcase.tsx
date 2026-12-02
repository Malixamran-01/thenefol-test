import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { getApiBase, resolveMediaUrl } from '../utils/apiBase'
import VerifiedBadge from './VerifiedBadge'
import ReviewerAvatar from './ReviewerAvatar'

type HomepageReview = {
  id: number
  customer_name: string
  rating: number
  title: string | null
  review_text: string
  is_verified: boolean
  /** Reviewer's profile photo, when the review email belongs to an account that set one */
  customer_avatar?: string | null
  product_title: string
  product_slug: string
  product_image: string | null
}

/** Pause between automatic steps; the carousel also moves by swipe, drag-scroll or the arrows. */
const AUTOPLAY_MS = 5000

/**
 * Dev-only stand-in for /api/product-reviews/homepage when the backend doesn't have it yet: the latest
 * approved 5★ reviews with text, read through the public per-product reviews endpoint.
 */
async function devPreviewReviews(): Promise<HomepageReview[]> {
  const base = getApiBase()
  const products: Array<{ id: number; title: string; slug: string; category?: string; list_image?: string }> =
    await fetch(`${base}/api/products`).then((r) => (r.ok ? r.json() : []))
  const singles = (Array.isArray(products) ? products : []).filter((p) => !/combo/i.test(p.category || ''))
  const perProduct = await Promise.all(
    singles.map((p) =>
      fetch(`${base}/api/product-reviews/product/${p.id}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((rows: any[]) =>
          (Array.isArray(rows) ? rows : [])
            .map((r) => ({ ...r, text: String(r.review_text || r.comment || '').trim() }))
            .filter((r) => r.rating === 5 && r.text)
            .map(
              (r): HomepageReview => ({
                id: r.id,
                customer_name: r.customer_name,
                rating: 5,
                title: r.title,
                review_text: r.text,
                is_verified: !!r.is_verified,
                customer_avatar: r.customer_avatar || null,
                product_title: p.title,
                product_slug: p.slug,
                product_image: p.list_image || null,
              })
            )
        )
        .catch(() => [] as HomepageReview[])
    )
  )
  return perProduct.flat().sort((a, b) => b.id - a.id).slice(0, 8)
}

/**
 * Homepage reviews carousel: approved 5★ reviews picked in Admin → Product Reviews ("Show on homepage"),
 * or the latest approved 5★ reviews until any are picked. Each review is one card (the quote joined to its
 * product's photo), in one horizontal track that snaps, swipes on phones, has arrows on desktop and steps
 * on its own every few seconds (paused on hover, focus, touch, off screen, or with reduced motion).
 */
export default function ReviewsShowcase() {
  const [reviews, setReviews] = useState<HomepageReview[]>([])
  const trackRef = useRef<HTMLUListElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const pausedRef = useRef(false)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  useEffect(() => {
    let alive = true
    fetch(`${getApiBase()}/api/product-reviews/homepage`)
      .then(async (r) => {
        if (r.ok) return r.json()
        // Local dev against a backend without this endpoint yet: preview with real reviews instead
        if (import.meta.env.DEV && r.status === 404) return { reviews: await devPreviewReviews() }
        return null
      })
      .then((data) => {
        if (!alive) return
        const list: HomepageReview[] = Array.isArray(data?.reviews) ? data.reviews : []
        setReviews(list.filter((r) => r.rating === 5 && r.review_text?.trim() && r.product_slug))
      })
      .catch(() => undefined) // section simply stays hidden
    return () => {
      alive = false
    }
  }, [])

  const updateEdges = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setAtStart(el.scrollLeft <= 4)
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4)
  }, [])

  /** Scroll by one review card. */
  const step = useCallback((dir: 1 | -1) => {
    const el = trackRef.current
    if (!el) return
    const first = el.querySelector<HTMLElement>('.nf-reviews__item')
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0
    const amount = first ? first.offsetWidth + gap : el.clientWidth * 0.8
    const nearEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    if (dir === 1 && nearEnd) el.scrollTo({ left: 0, behavior: 'smooth' })
    else el.scrollBy({ left: dir * amount, behavior: 'smooth' })
  }, [])

  // Autoplay, only while the section is on screen and nobody is interacting
  useEffect(() => {
    if (reviews.length < 2) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let visible = false
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { threshold: 0.3 })
    if (sectionRef.current) io.observe(sectionRef.current)
    const id = window.setInterval(() => {
      if (visible && !pausedRef.current && document.visibilityState === 'visible') step(1)
    }, AUTOPLAY_MS)
    return () => {
      io.disconnect()
      window.clearInterval(id)
    }
  }, [reviews.length, step])

  useEffect(updateEdges, [reviews, updateEdges])

  if (reviews.length === 0) return null

  const pause = () => { pausedRef.current = true }
  const resume = () => { pausedRef.current = false }

  return (
    <section ref={sectionRef} className="nf-section nf-reviews" aria-labelledby="homepage-reviews-heading">
      <div className="nf-reviews__head mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="nf-section-head">
          <h2 id="homepage-reviews-heading" className="nf-section-title">
            Why You Love NEFOL
          </h2>
          <p className="nf-section-sub">Five-star words from our customers.</p>
        </div>
        <div className="nf-reviews__arrows">
          <button type="button" onClick={() => step(-1)} disabled={atStart} aria-label="Previous reviews">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next reviews">
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <ul
        ref={trackRef}
        className="nf-reviews__track"
        onScroll={updateEdges}
        onMouseEnter={pause}
        onMouseLeave={resume}
        onFocus={pause}
        onBlur={resume}
        onTouchStart={pause}
        aria-label="Customer reviews"
      >
        {reviews.map((r) => {
          const href = `#/user/product/${r.product_slug}`
          const image = r.product_image ? resolveMediaUrl(r.product_image) : null
          // One card per review: the quote and its product photo share a border, so they read as one
          return (
            <li key={r.id} className="nf-reviews__item">
              <figure className="nf-reviews__figure">
                <div className="nf-reviews__stars" aria-label="Rated 5 out of 5">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} className="h-4 w-4" aria-hidden="true" />
                  ))}
                </div>
                <span className="nf-reviews__mark" aria-hidden="true">&ldquo;</span>
                <blockquote className="nf-reviews__quote">
                  {r.title && <strong className="nf-reviews__title">{r.title}</strong>}
                  <p>{r.review_text}</p>
                </blockquote>
                <figcaption className="nf-reviews__author">
                  <ReviewerAvatar name={r.customer_name} src={r.customer_avatar} className="nf-reviews__avatar" />
                  <span className="nf-reviews__who">
                    <span className="nf-reviews__name">
                      {r.customer_name}
                      {r.is_verified && <VerifiedBadge size="sm" className="ml-1.5" title="Verified buyer" />}
                    </span>
                    <a href={href} className="nf-reviews__product">on {r.product_title}</a>
                  </span>
                </figcaption>
              </figure>
              <a href={href} className="nf-reviews__photo" aria-label={`Shop ${r.product_title}`}>
                {image ? (
                  <img src={image} alt={r.product_title} className="nf-reviews__img img-fill" loading="lazy" decoding="async" />
                ) : (
                  <span className="nf-reviews__img nf-reviews__img--empty" aria-hidden="true">{r.product_title.charAt(0)}</span>
                )}
                <span className="nf-reviews__photo-label">
                  <span>{r.product_title}</span>
                  <span className="nf-reviews__shop">Shop now</span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

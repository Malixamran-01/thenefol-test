import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { encodeMediaUrl, getApiBase } from '../utils/apiBase'
import { IMAGE_GUIDES, guideImage } from '../utils/devImageGuides'
import {
  DEFAULT_QUOTE_BANNERS,
  QUOTE_BANNERS_SECTION,
  parseQuoteBanners,
  quoteBannersToShow,
  type QuoteBanner as Banner,
} from '../../../common/src/quoteBanners'

/** Loaded once per visit and shared by every page */
let bannersRequest: Promise<Banner[]> | null = null
/** The last banner shown, so the next page shows a different one */
let lastShownId: string | null = null

const withUrls = (banners: Banner[]) => banners.map((b) => ({ ...b, image: encodeMediaUrl(b.image) }))

function loadBanners(): Promise<Banner[]> {
  if (IMAGE_GUIDES) {
    return Promise.resolve(
      DEFAULT_QUOTE_BANNERS.map((b, i) => ({ ...b, image: guideImage('tile', `Quote banner ${i + 1}`) }))
    )
  }
  if (!bannersRequest) {
    bannersRequest = fetch(`${getApiBase()}/cms/sections/home?active=true`)
      .then((res) => (res.ok ? res.json() : []))
      .then((sections) => {
        const section = Array.isArray(sections) ? sections.find((s: any) => s.section_type === QUOTE_BANNERS_SECTION) : null
        // Your own banners once any is ready; until then, the default quotes
        return withUrls(quoteBannersToShow(parseQuoteBanners(section?.content)))
      })
      .catch(() => {
        bannersRequest = null // ask again on the next page
        return withUrls(DEFAULT_QUOTE_BANNERS)
      })
  }
  return bannersRequest
}

function toTop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

function pickRandom(banners: Banner[]): Banner | null {
  if (!banners.length) return null
  const pool = banners.length > 1 ? banners.filter((b) => b.id !== lastShownId) : banners
  const picked = pool[Math.floor(Math.random() * pool.length)]
  lastShownId = picked.id
  return picked
}

/** Archimedean spiral, drawn as one stroke */
const SPIRAL_PATH = (() => {
  let d = ''
  const turns = 4.25 * Math.PI
  for (let i = 0; i <= 140; i++) {
    const t = (i / 140) * turns
    const r = 1 + t * 1.6
    d += `${i ? 'L' : 'M'}${(24 + r * Math.cos(t)).toFixed(2)} ${(24 + r * Math.sin(t)).toFixed(2)}`
  }
  return d
})()

/**
 * Last section of every page, above the footer: a quote on the left and an image on the right, divided by a
 * soft wave with a spiral at its centre. Each page view shows a random banner from Admin → Homepage layout.
 */
export default function QuoteBanner({ routeKey }: { routeKey: string }) {
  const [banners, setBanners] = useState<Banner[]>([])
  const [visible, setVisible] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    let alive = true
    loadBanners().then((b) => alive && setBanners(b))
    return () => {
      alive = false
    }
  }, [routeKey])

  // A new pick every time a page opens (route change or refresh)
  const banner = useMemo(() => pickRandom(banners), [banners, routeKey])

  useEffect(() => {
    setImageLoaded(false)
    setVisible(false)
  }, [banner?.id])

  useEffect(() => {
    const el = ref.current
    if (!el || visible) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          io.disconnect()
        }
      },
      { threshold: 0.2 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [banner?.id, visible])

  if (!banner) return null

  return (
    <section
      ref={ref}
      className="nf-quote"
      data-visible={visible || undefined}
      aria-label="A thought from NEFOL"
    >
      <div className="nf-quote__grid">
        <figure className="nf-quote__text">
          <svg className="nf-quote__mark" viewBox="0 0 48 36" aria-hidden="true">
            <path d="M0 36V22C0 9 7 2 19 0l2 5C13 8 10 13 10 19h9v17H0Zm27 0V22C27 9 34 2 46 0l2 5c-8 3-11 8-11 14h9v17H27Z" />
          </svg>
          <blockquote className="nf-quote__body">
            <p className="nf-quote__line">{banner.quote}</p>
          </blockquote>
          {banner.attribution && <figcaption className="nf-quote__by">{banner.attribution}</figcaption>}
          <button type="button" className="nf-quote__top" onClick={toTop}>
            <span className="nf-quote__top-icon" aria-hidden="true">
              <ArrowUp />
            </span>
            Back to top
          </button>
        </figure>

        <div className="nf-quote__media">
          <img
            key={banner.id}
            src={banner.image}
            alt=""
            loading="lazy"
            decoding="async"
            className="nf-quote__img"
            data-loaded={imageLoaded || undefined}
            onLoad={() => setImageLoaded(true)}
          />
          {/* Soft wave edge between the text and the image: vertical on wide screens, along the top on phones */}
          <svg className="nf-quote__wave nf-quote__wave--side" viewBox="0 0 60 600" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0H42C14 90 54 200 30 300S10 500 24 600H0Z" />
          </svg>
          <svg className="nf-quote__wave nf-quote__wave--top" viewBox="0 0 600 48" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0V30C90 6 200 46 300 24S500 8 600 32V0Z" />
          </svg>
          <span className="nf-quote__spiral" aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <path d={SPIRAL_PATH} pathLength={1} />
            </svg>
          </span>
        </div>
      </div>
    </section>
  )
}

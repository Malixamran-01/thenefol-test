import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'

/** Built locally with ffmpeg into user-panel/public/IMAGES (git-ignored); used by the dev server only. */
const DEV_PREVIEW_VIDEO = '/IMAGES/nefol-science-loop.mp4'
const DEV_PREVIEW_POSTER = '/IMAGES/nefol-science-loop-poster.jpg'

type Card = { title: string; body: string; href: string; link: string }

/** One card per botanical family; each names several plants from the range and what they contain. */
const CARDS: Card[] = [
  {
    title: 'Antioxidant Botanicals',
    body:
      'Blue tea’s anthocyanins, green tea’s EGCG, grape seed’s proanthocyanidins and the polyphenols in blueberry and mulberry help defend skin and scalp against everyday free-radical stress.',
    href: '#/user/ingredients',
    link: 'Explore antioxidants',
  },
  {
    title: 'Vitamin-Rich Botanicals',
    body:
      'Kakadu plum, amla and yuja are among nature’s richest sources of vitamin C for brightness and collagen support, while argan and sesame bring vitamin E. They work alongside niacinamide (B3) and biotin (B7).',
    href: '#/user/ingredients',
    link: 'Explore vitamins',
  },
  {
    title: 'Soothing & Strengthening Botanicals',
    body:
      'Aloe vera and centella calm and comfort. Rice water and shea butter soften and nourish. Ginseng and skullcap root support stronger, fuller-looking hair, and papaya’s papain enzyme gently refines texture.',
    href: '#/user/ingredients',
    link: 'See every ingredient',
  },
]

/**
 * Homepage Science of Botanicals: the whole stage (background video from Admin → Homepage layout, intro
 * and three frosted cards) pins for a while as you scroll. Over that stretch the intro slides away and the
 * cards rise from below into fixed slots: a diagonal on desktop, a stacked deck on phones. Then the
 * section scrolls on. Without a video, an ambient backdrop fills in; the video only plays while on screen.
 */
export default function BotanicalScience({ video: cmsVideo, poster: cmsPoster }: { video: string | null; poster: string | null }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  // Local dev only: preview the loop in public/IMAGES (git-ignored) until a video is set in admin.
  // Production builds drop this branch, so the live site only ever shows the admin video or the glow.
  const devPreview = import.meta.env.DEV && !cmsVideo
  const src = cmsVideo || (devPreview ? DEV_PREVIEW_VIDEO : null)
  const poster = cmsVideo ? cmsPoster : devPreview ? DEV_PREVIEW_POSTER : null
  // A video that can't load (missing file, unsupported codec) falls back to the ambient glow
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const video = src && src !== failedSrc ? src : null

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      el.pause()
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => undefined)
        else el.pause()
      },
      { threshold: 0.05 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [video])

  return (
    <section className="nf-science nf-band--contrast" aria-labelledby="botanical-science-heading">
      {/* The track gives the pinned stage its scroll length; its scroll progress drives the intro and cards */}
      <div className="nf-science__track" style={{ '--count': CARDS.length } as CSSProperties}>
        <div className="nf-science__stage">
          <div className="nf-science__media" aria-hidden="true">
            {video ? (
              <video
                ref={videoRef}
                key={video}
                className="nf-science__video img-fill"
                src={video}
                poster={poster || undefined}
                muted
                loop
                playsInline
                preload="metadata"
                onError={() => setFailedSrc(video)}
              />
            ) : (
              <div className="nf-science__ambient">
                <span />
                <span />
                <span />
              </div>
            )}
            <div className="nf-science__veil" />
          </div>

          <div className="nf-science__intro">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
              <p className="nf-science__eyebrow">The science of botanicals</p>
              <h2 id="botanical-science-heading" className="nf-science__title">
                Nature Decoded
              </h2>
              <p className="nf-science__lead">
                Every NEFOL formula pairs time-honoured botanicals with proven actives. We look at what each plant
                actually contains (its antioxidants, vitamins and polyphenols) and use it where it does the most good
                for your skin and hair.
              </p>
              <a href="#/user/ingredients" className="nf-science__cta">
                Discover our ingredients
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <ol className="nf-science__cards">
            {CARDS.map((card, i) => (
              <li key={card.title} className="nf-science__card" style={{ '--i': i } as CSSProperties}>
                <span className="nf-science__num">{String(i + 1).padStart(2, '0')}.</span>
                <h3 className="nf-science__card-title">{card.title}</h3>
                <p className="nf-science__card-body">{card.body}</p>
                <a href={card.href} className="nf-science__card-link">
                  {card.link}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

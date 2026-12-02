import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useConcerns, type Concern } from '../hooks/useConcerns'
import { getApiBase, resolveMediaUrl } from '../utils/apiBase'
import { concernBlurb } from '../constants/concernCopy'
import { CONCERN_PANELS_MAX } from '../../../common/src/concernPanels'

const GROUP_LABEL: Record<string, string> = { skin: 'Skin', hair: 'Hair', body: 'Body' }

/** Desktop-style pointer (mouse/trackpad) — panels open on hover there, on tap everywhere else. */
const hasMouseHover = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches

/**
 * Product photos of a concern, for panels without an uploaded photo: single products first, combos last
 * (they show several products and read poorly in a narrow slat).
 */
const candidateCache = new Map<string, Promise<string[]>>()
function fetchImageCandidates(slug: string): Promise<string[]> {
  let pending = candidateCache.get(slug)
  if (!pending) {
    pending = fetch(`${getApiBase()}/api/concerns/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const products: { category?: string; list_image?: string }[] = Array.isArray(data?.products) ? data.products : []
        const isCombo = (p: { category?: string }) => /combo/i.test(p.category || '')
        const ordered = [...products.filter((p) => !isCombo(p)), ...products.filter(isCombo)]
        const urls = ordered.map((p) => p.list_image).filter(Boolean) as string[]
        return urls.map(resolveMediaUrl)
      })
      .catch(() => {
        candidateCache.delete(slug)
        return []
      })
    candidateCache.set(slug, pending)
  }
  return pending
}

/**
 * Photo uploaded in Admin → Homepage layout, else a product photo from that concern. Products often sit
 * in several concerns, so each slat takes the first photo no other slat is already using.
 */
function useConcernImages(concerns: Concern[], photos: Record<string, string>): Record<string, string | null> {
  const [images, setImages] = useState<Record<string, string | null>>({})
  const key = concerns.map((c) => `${c.slug}:${photos[c.slug] || ''}`).join('|')
  useEffect(() => {
    let alive = true
    Promise.all(concerns.map((c) => (photos[c.slug] ? Promise.resolve([photos[c.slug]]) : fetchImageCandidates(c.slug)))).then(
      (lists) => {
        if (!alive) return
        // Uploaded photos are reserved first, so no product-photo fallback can take the same picture
        const used = new Set<string>(concerns.map((c) => photos[c.slug]).filter(Boolean))
        const next: Record<string, string | null> = {}
        concerns.forEach((c, i) => {
          const pick = photos[c.slug] || (lists[i].find((u) => !used.has(u)) ?? lists[i][0] ?? null)
          if (pick) used.add(pick)
          next[c.slug] = pick
        })
        setImages(next)
      }
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return images
}

/**
 * Homepage Shop by Concern: tall black-and-white panels side by side, all closed at rest. With a mouse,
 * the panel under the pointer (or keyboard focus) widens, turns to colour and reveals what the concern is
 * about with a link to its products; leaving the row closes it. On phones the panels stack as bands that
 * open and close on tap only, so scrolling past never opens one.
 */
export default function ConcernAccordion({ photos = {} }: { photos?: Record<string, string> }) {
  const { concerns: all } = useConcerns()
  const concerns = all.filter((c) => c.show_in_nav && c.product_count > 0).slice(0, CONCERN_PANELS_MAX)
  const images = useConcernImages(concerns, photos)
  const [active, setActive] = useState<number | null>(null)

  if (concerns.length === 0) return null

  return (
    <section className="nf-section nf-concerns nf-band--contrast" aria-labelledby="shop-by-concern-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="nf-section-head">
          <h2 id="shop-by-concern-heading" className="nf-section-title">
            Shop by Concern
          </h2>
          <p className="nf-section-sub">Targeted care for what your skin and hair need most.</p>
        </header>

        <div
          className="nf-concerns__track"
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
          onBlur={(e) => {
            // Keyboard focus left the row entirely
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(null)
          }}
        >
          {concerns.map((c, i) => {
            const isActive = i === active
            const src = images[c.slug]
            const group = c.concern_group ? GROUP_LABEL[c.concern_group] : null
            const panelId = `concern-panel-${c.slug}`
            return (
              <div
                key={c.slug}
                className="nf-concerns__panel"
                data-active={isActive || undefined}
                // Hover-to-open is for a real mouse only: touch scrolling must never open a band
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                onClick={(e) => {
                  // Touch: tapping the open band (anywhere but its link) closes it again
                  if (isActive && !hasMouseHover() && !(e.target as Element).closest('a')) setActive(null)
                }}
              >
                {src ? (
                  <img className="nf-concerns__img img-fill" src={src} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="nf-concerns__img nf-concerns__img--empty" aria-hidden="true">
                    {c.name.charAt(0)}
                  </span>
                )}
                <span className="nf-concerns__shade" aria-hidden="true" />

                {/* Collapsed state: the whole slat is a button that opens it */}
                <button
                  type="button"
                  className="nf-concerns__toggle"
                  aria-expanded={isActive}
                  aria-controls={panelId}
                  onClick={() => setActive(i)}
                  onFocus={() => setActive(i)}
                >
                  <span className="nf-concerns__index">{String(i + 1).padStart(2, '0')}</span>
                  <span className="nf-concerns__label">{c.name}</span>
                </button>

                <div id={panelId} className="nf-concerns__info" aria-hidden={!isActive}>
                  <p className="nf-concerns__eyebrow">
                    {String(i + 1).padStart(2, '0')}
                    {group ? ` · ${group} concern` : ''}
                  </p>
                  <h3 className="nf-concerns__title">{c.name}</h3>
                  <p className="nf-concerns__desc">{concernBlurb(c.slug, c.name, c.description)}</p>
                  <div className="nf-concerns__actions">
                    <a href={`#/user/concern/${c.slug}`} className="nf-concerns__cta" tabIndex={isActive ? 0 : -1}>
                      View products
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <span className="nf-concerns__count">
                      {c.product_count} product{c.product_count === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="nf-concerns__more">
          <a href="#/user/concerns">
            Explore all concerns
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  )
}

import { useState, type CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'

type Category = { key: string; name: string; href: string; tagline: string; fallback: string }

/** Keys match the shop_categories CMS section (Admin → Homepage layout → category images). */
const CATEGORIES: Category[] = [
  { key: 'Body', name: 'Body', href: '#/user/body', tagline: 'Daily nourishment, head to toe', fallback: '/IMAGES/body.webp' },
  { key: 'Face', name: 'Face', href: '#/user/face', tagline: 'Cleanse, treat and protect', fallback: '/IMAGES/face.webp' },
  { key: 'Hair', name: 'Hair', href: '#/user/hair', tagline: 'Strength from root to tip', fallback: '/IMAGES/hair.webp' },
  { key: 'Combos', name: 'Combos', href: '#/user/combos', tagline: 'Complete routines, better value', fallback: '/IMAGES/combo.webp' },
]

/**
 * Homepage Shop by Category: four tall photo cards on a contrast band. Hovering one zooms its photo,
 * draws an accent frame and underlines its call to action while the others dim back.
 */
export default function CategoryShowcase({ images }: { images: Record<string, string> }) {
  // Remember failed URLs (not cards), so a placeholder that 404s never hides the real CMS image later
  const [failed, setFailed] = useState<Record<string, true>>({})

  return (
    <section className="nf-section nf-categories nf-band--contrast" aria-labelledby="shop-by-category-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="nf-section-head">
          <h2 id="shop-by-category-heading" className="nf-section-title">
            Shop by Category
          </h2>
          <p className="nf-section-sub">Find the ritual made for you.</p>
        </header>

        <ul className="nf-categories__grid">
          {CATEGORIES.map((c, i) => {
            const src = images[c.key] || c.fallback
            const ok = !failed[src]
            return (
              <li key={c.key} className="nf-categories__item" style={{ '--i': i } as CSSProperties}>
                <a href={c.href} className="nf-categories__card" aria-label={`Shop ${c.name}: ${c.tagline}`}>
                  <span className="nf-categories__media">
                    {ok ? (
                      <img
                        key={src}
                        className="nf-categories__img img-fill"
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailed((prev) => ({ ...prev, [src]: true }))}
                      />
                    ) : (
                      <span className="nf-categories__img nf-categories__img--empty" aria-hidden="true">
                        {c.name.charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="nf-categories__shade" aria-hidden="true" />
                  <span className="nf-categories__frame" aria-hidden="true" />

                  <span className="nf-categories__body">
                    <span className="nf-categories__index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="nf-categories__name">{c.name}</span>
                    <span className="nf-categories__tagline">{c.tagline}</span>
                    <span className="nf-categories__cta">
                      <span className="nf-categories__cta-text">Shop {c.name}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

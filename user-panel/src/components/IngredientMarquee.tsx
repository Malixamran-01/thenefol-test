import type { CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { INGREDIENT_META } from '../constants/ingredientMeta'
import { getApiBase } from '../utils/apiBase'

/** Botanicals from the range, in display order. Images are the ingredient pages' own (server /IMAGES). */
const INGREDIENTS: Array<{ id: string; name: string; image: string }> = [
  { id: 'blue-tea', name: 'Blue Tea', image: '/IMAGES/blue pea.webp' },
  { id: 'kakadu-plum', name: 'Kakadu Plum', image: '/IMAGES/Kakadu Plum.webp' },
  { id: 'saffron', name: 'Saffron', image: '/IMAGES/Saffron.webp' },
  { id: 'centella-asiatica', name: 'Centella Asiatica', image: '/IMAGES/centella asiatica.webp' },
  { id: 'green-tea', name: 'Green Tea', image: '/IMAGES/Green Tea.webp' },
  { id: 'amla', name: 'Amla', image: '/IMAGES/Amla.webp' },
  { id: 'yuja', name: 'Yuja', image: '/IMAGES/yuja.webp' },
  { id: 'argan-oils', name: 'Argan Oil', image: '/IMAGES/Argan Oils.webp' },
  { id: 'rice-powder', name: 'Rice', image: '/IMAGES/Rice Powder.webp' },
  { id: 'papaya', name: 'Papaya', image: '/IMAGES/papaya.webp' },
  { id: 'blueberry', name: 'Blueberry', image: '/IMAGES/Blueberry.webp' },
  { id: 'brahmi', name: 'Brahmi', image: '/IMAGES/Brahmi.webp' },
  { id: 'sesame', name: 'Sesame', image: '/IMAGES/Sesame.webp' },
  { id: 'shea-butter', name: 'Shea Butter', image: '/IMAGES/shea butter.webp' },
  { id: 'mulberry', name: 'Mulberry', image: '/IMAGES/mulberry.webp' },
  { id: 'chamomile', name: 'Chamomile', image: '/IMAGES/Chamomile.webp' },
  { id: 'almond-oil', name: 'Almond Oil', image: '/IMAGES/almond oil.webp' },
  { id: 'tea-tree', name: 'Tea Tree', image: '/IMAGES/Tea Tree.webp' },
]

/** Seconds each card takes to travel its own width; sets the marquee speed for any number of cards. */
const SECONDS_PER_CARD = 4

const imageUrl = (path: string) => `${getApiBase().replace(/\/api\/?$/, '')}${encodeURI(path)}`

/**
 * Homepage ingredients marquee: botanical cards drifting right to left in an endless loop (the list is
 * rendered twice and the track moves by exactly one copy). Pauses on hover or keyboard focus; with reduced
 * motion it becomes a plain swipeable row. Each card opens that ingredient's page.
 */
export default function IngredientMarquee() {
  const duration = `${INGREDIENTS.length * SECONDS_PER_CARD}s`

  const card = (ing: (typeof INGREDIENTS)[number], copy: number) => {
    const meta = INGREDIENT_META[ing.id]
    return (
      <li key={`${copy}-${ing.id}`} className="nf-ingredients__item" aria-hidden={copy === 1 || undefined}>
        <a href={`#/user/ingredients/${ing.id}`} className="nf-ingredients__card" tabIndex={copy === 1 ? -1 : undefined}>
          <span className="nf-ingredients__media">
            <img src={imageUrl(ing.image)} alt="" className="nf-ingredients__img img-fill" loading="lazy" decoding="async" />
            {meta?.tag && <span className="nf-ingredients__tag">{meta.tag}</span>}
          </span>
          <span className="nf-ingredients__body">
            <span className="nf-ingredients__name">{ing.name}</span>
            {meta?.sci && <span className="nf-ingredients__sci">{meta.sci}</span>}
            <span className="nf-ingredients__more">
              Discover
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </span>
        </a>
      </li>
    )
  }

  return (
    <section className="nf-section nf-ingredients" aria-labelledby="ingredients-marquee-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="nf-section-head">
          <h2 id="ingredients-marquee-heading" className="nf-section-title">
            Nature&rsquo;s Finest Ingredients
          </h2>
          <p className="nf-section-sub">The botanicals behind every NEFOL formula.</p>
        </header>
      </div>

      <div className="nf-ingredients__viewport">
        <ul className="nf-ingredients__track" style={{ '--nf-marquee-duration': duration } as CSSProperties}>
          {INGREDIENTS.map((ing) => card(ing, 0))}
          {INGREDIENTS.map((ing) => card(ing, 1))}
        </ul>
      </div>

      <div className="nf-ingredients__all">
        <a href="#/user/ingredients">
          Explore all ingredients
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}

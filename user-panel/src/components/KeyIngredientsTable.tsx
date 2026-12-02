import { ChevronRight } from 'lucide-react'
import type { IngredientTile } from '../constants/ingredientImageMap'
import { INGREDIENT_META } from '../constants/ingredientMeta'

type Props = {
  ingredients: IngredientTile[]
  /** Turns an `/IMAGES/...` path into a loadable URL. */
  resolveImage: (path: string) => string
}

/** Hide a broken thumbnail but keep its row. */
const hideThumb = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = 'hidden'
}

const pageHref = (id: string) => `#/user/ingredients/${id}`

/**
 * Product page "Key Ingredients": one row per ingredient with its benefit. A row whose ingredient
 * has its own page links to it. Benefits come from the product's "Ingredient Benefits"; when the
 * product doesn't name one, the ingredient's standard benefits are shown instead.
 */
export default function KeyIngredientsTable({ ingredients, resolveImage }: Props) {
  if (ingredients.length === 0) return null

  return (
    <section className="nf-key-ingredients w-full border-t py-10 sm:py-14 mt-8" style={{ borderColor: 'var(--nf-border)', background: 'var(--nf-surface)' }}>
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
        <div className="mb-6 sm:mb-8 text-center">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold uppercase tracking-wide" style={{ color: 'var(--nf-heading)' }}>
            Key Ingredients
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm sm:text-base" style={{ color: 'var(--nf-text-muted)' }}>
            What's inside and what each ingredient does for you. Tap an ingredient to learn more.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--nf-border)' }}>
          <table className="w-full border-collapse text-left">
            <thead style={{ background: 'var(--nf-primary-light)' }}>
              <tr>
                <th scope="col" className="w-[44%] sm:w-[36%] px-3 sm:px-5 py-3 text-[11px] sm:text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--nf-heading)' }}>
                  Ingredient
                </th>
                <th scope="col" className="px-3 sm:px-5 py-3 text-[11px] sm:text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--nf-heading)' }}>
                  Benefits
                </th>
                <th scope="col" className="w-8 sm:w-12 p-0">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ingredients.map(({ name, benefit, image, id }) => {
                const meta = id ? INGREDIENT_META[id] : undefined
                const text = benefit || meta?.benefits.slice(0, 3).join(', ') || ''
                const linked = Boolean(id)
                return (
                  <tr
                    key={image}
                    className={`nf-key-ingredients__row border-t${linked ? ' is-linked' : ''}`}
                    style={{ borderColor: 'var(--nf-border)' }}
                    onClick={linked ? () => { window.location.hash = pageHref(id) } : undefined}
                  >
                    <td className="px-3 sm:px-5 py-3 sm:py-4 align-middle">
                      <div className="nf-key-ingredients__cell items-center gap-2.5 sm:gap-3">
                        <img
                          src={resolveImage(image)}
                          alt=""
                          className="h-9 w-9 sm:h-11 sm:w-11 flex-shrink-0 rounded-full object-cover"
                          style={{ background: 'var(--nf-surface-soft)', boxShadow: 'inset 0 0 0 1px var(--nf-border)' }}
                          loading="lazy"
                          decoding="async"
                          onError={hideThumb}
                        />
                        {linked ? (
                          <a
                            href={pageHref(id)}
                            className="nf-key-ingredients__name min-w-0 text-sm sm:text-base font-semibold leading-snug break-words"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {name}
                          </a>
                        ) : (
                          <span className="min-w-0 text-sm sm:text-base font-semibold leading-snug break-words" style={{ color: 'var(--nf-text)' }}>
                            {name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 sm:px-5 py-3 sm:py-4 align-middle text-[13px] sm:text-sm leading-relaxed first-letter:uppercase" style={{ color: 'var(--nf-text-muted)' }}>
                      {text || '—'}
                    </td>
                    <td className="pr-2 sm:pr-4 align-middle text-right">
                      {linked && <ChevronRight aria-hidden="true" className="nf-key-ingredients__chevron ml-auto h-4 w-4 sm:h-5 sm:w-5" />}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-5 text-center">
          <a href="#/user/ingredients" className="nf-key-ingredients__all inline-flex items-center gap-1 text-sm font-semibold">
            Explore all ingredients
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  )
}

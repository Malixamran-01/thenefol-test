import React, { useEffect, useState } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { getOptimizedImage } from '../utils/imageOptimizer'
import { NEFOL_HASH_ROUTE_CHANGE } from '../utils/hashRouteEvents'
import { INGREDIENT_META } from '../constants/ingredientMeta'
import { ingredients } from './Ingredients'

const idFromHash = () => (window.location.hash || '').match(/^#\/user\/ingredients\/([^?#/]+)/)?.[1] ?? ''

const LISTING_HASH = '#/user/ingredients'

/** "**bold**" spans inside one line → <strong>. */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  )
}

/**
 * Ingredient article text: a line that is only "**Heading**" becomes a heading, every other line a
 * paragraph (with "**Label**: text" kept bold inline).
 */
function ArticleText({ text, skipTitle = false }: { text: string; skipTitle?: boolean }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  // The in-depth text opens with "**NAME - COMPREHENSIVE DETAILED INFORMATION**"; the page has its own title.
  if (skipTitle && /^\*\*.*detailed information.*\*\*$/i.test(lines[0] || '')) lines.shift()
  return (
    <>
      {lines.map((line, i) => {
        const heading = line.match(/^\*\*([^*]+?)\*\*:?$/)
        return heading ? <h3 key={i}>{heading[1]}</h3> : <p key={i}>{inline(line)}</p>
      })}
    </>
  )
}

export default function IngredientDetail() {
  const [id, setId] = useState(idFromHash)

  useEffect(() => {
    const sync = () => setId(idFromHash())
    window.addEventListener('hashchange', sync)
    window.addEventListener(NEFOL_HASH_ROUTE_CHANGE, sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener(NEFOL_HASH_ROUTE_CHANGE, sync)
    }
  }, [])

  const ingredient = ingredients.find((ing) => ing.id === id)
  const meta = ingredient ? INGREDIENT_META[ingredient.id] : undefined

  // Came here from a product page or the listing → go back there; opened directly → the listing.
  const handleBack = () => {
    if (window.history.length > 1) window.history.back()
    else window.location.hash = LISTING_HASH
  }

  if (!ingredient) {
    return (
      <main className="nf-ing-detail min-h-screen px-4 py-16">
        <div className="mx-auto max-w-md text-center">
          <h1 className="text-2xl font-semibold" style={{ color: 'var(--nf-heading)' }}>Ingredient not found</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--nf-text-muted)' }}>
            We couldn't find that ingredient. Browse the full list instead.
          </p>
          <a href={LISTING_HASH} className="nf-ing-detail__btn nf-ing-detail__btn--primary mt-6">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All ingredients
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="nf-ing-detail min-h-screen">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-5 sm:mb-6 flex flex-wrap items-center gap-1 text-xs sm:text-sm" style={{ color: 'var(--nf-text-muted)' }}>
          <a href="#/user/" className="nf-ing-detail__crumb">Home</a>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <a href={LISTING_HASH} className="nf-ing-detail__crumb">Ingredients</a>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span aria-current="page" style={{ color: 'var(--nf-text)' }}>{ingredient.name}</span>
        </nav>

        {/* Hero */}
        <section className="nf-ing-detail__card grid overflow-hidden md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[420px]" style={{ background: 'var(--nf-primary-lighter)' }}>
            <img
              src={getOptimizedImage(ingredient.image)}
              alt={ingredient.name}
              className="absolute inset-0 h-full w-full object-cover"
              onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
            />
          </div>

          <div className="p-5 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--nf-primary)' }}>
                Ingredient
              </span>
              {meta && <span className="nf-ing-detail__chip">{meta.tag}</span>}
            </div>

            <h1 className="mt-3 text-3xl sm:text-4xl font-semibold leading-tight" style={{ color: 'var(--nf-heading)' }}>
              {ingredient.name}
            </h1>
            {meta && (
              <p className="mt-2 text-sm italic" style={{ color: 'var(--nf-text-muted)' }}>
                {meta.sci} <span className="not-italic" aria-hidden="true">·</span> <span className="not-italic">{meta.origin}</span>
              </p>
            )}

            {meta && (
              <>
                <p className="mt-5 text-base leading-relaxed" style={{ color: 'var(--nf-text)' }}>{meta.snippet}</p>

                <ul className="mt-5 flex flex-wrap gap-2" aria-label="Key benefits">
                  {meta.benefits.map((b) => (
                    <li key={b} className="nf-ing-detail__benefit">{b}</li>
                  ))}
                </ul>

                <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
                  {meta.stats.map(([val, label]) => (
                    <div key={label} className="nf-ing-detail__stat">
                      <dt className="order-2 mt-1 text-[10px] sm:text-[11px] uppercase tracking-wider" style={{ color: 'var(--nf-text-muted)' }}>{label}</dt>
                      <dd className="order-1 text-sm sm:text-lg font-semibold leading-tight" style={{ color: 'var(--nf-primary-dark)' }}>{val}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </div>
        </section>

        {/* Article */}
        <div className="mt-8 sm:mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="nf-ing-detail__card nf-ing-detail__prose p-5 sm:p-8 lg:p-10">
            {ingredient.description && (
              <section>
                <h2>Overview</h2>
                <ArticleText text={ingredient.description} />
              </section>
            )}
            {ingredient.detailedInfo && (
              <section className="mt-10">
                <h2>In depth</h2>
                <ArticleText text={ingredient.detailedInfo} skipTitle />
              </section>
            )}
          </article>

          {meta && (
            <aside className="lg:sticky lg:top-24 self-start space-y-4">
              <div className="nf-ing-detail__card p-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--nf-heading)' }}>Efficacy profile</h2>
                <div className="mt-4 space-y-3">
                  {meta.bars.map(([label, pct]) => (
                    <div key={label}>
                      <div className="flex justify-between text-xs" style={{ color: 'var(--nf-text-muted)' }}>
                        <span>{label}</span>
                        <span>{pct}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--nf-primary-light)' }}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--nf-primary)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="nf-ing-detail__card p-5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--nf-heading)' }}>Find it in our range</h2>
                <p className="mt-2 text-sm" style={{ color: 'var(--nf-text-muted)' }}>
                  Discover products made with {ingredient.name}.
                </p>
                <a href="#/user/shop" className="nf-ing-detail__btn nf-ing-detail__btn--primary mt-4 w-full">Shop now</a>
              </div>
            </aside>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={handleBack} className="nf-ing-detail__btn nf-ing-detail__btn--secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <a href={LISTING_HASH} className="nf-ing-detail__btn nf-ing-detail__btn--primary">All ingredients</a>
        </div>
      </div>
    </main>
  )
}

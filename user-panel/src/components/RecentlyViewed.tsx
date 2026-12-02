import { useState, useEffect, useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getApiBase } from '../utils/apiBase'
import { getHeaders } from '../utils/session'
import { useAuth } from '../contexts/AuthContext'
import { useProductReviewStats } from '../hooks/useProductReviewStats'
import { mapProductRow } from '../hooks/useProducts'
import JustLandedProductCard from './JustLandedProductCard'
import type { Product } from '../types'

interface RecentlyViewedProps {
  limit?: number
  className?: string
  /** Product the shopper is on now: left out, since its card would only link back to this page */
  excludeSlug?: string
}

const PER_PAGE = 4

const readLocalViewed = (): string[] => {
  try {
    const list = JSON.parse(localStorage.getItem('recently_viewed') || '[]')
    return Array.isArray(list) ? list.map(String) : []
  } catch {
    return []
  }
}

/**
 * Products the shopper looked at recently, as the site's standard product cards (open the product,
 * add to cart, wishlist). Swipe row on phones, 4-up pages with arrows from tablet up.
 */
export default function RecentlyViewed({ limit = 8, className = '', excludeSlug }: RecentlyViewedProps) {
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const { isAuthenticated } = useAuth()

  const products: Product[] = useMemo(
    () =>
      rows
        .map(mapProductRow)
        .filter((p) => p.slug && p.title && p.slug !== excludeSlug)
        .slice(0, limit),
    [rows, excludeSlug, limit]
  )

  const { stats: reviewStats } = useProductReviewStats(useMemo(() => products.map((p) => p.slug), [products]))

  const totalPages = Math.max(1, Math.ceil(products.length / PER_PAGE))
  const currentPage = Math.min(page, totalPages - 1)
  const canGoPrevious = currentPage > 0
  const canGoNext = currentPage < totalPages - 1

  const fetchRecentlyViewed = async () => {
    // One extra, so the list stays full after the current product is left out
    const want = limit + 1
    try {
      setLoading(true)
      const apiBase = getApiBase()

      if (isAuthenticated) {
        const response = await fetch(`${apiBase}/api/recommendations/recently-viewed?limit=${want}`, {
          credentials: 'include',
          headers: getHeaders(),
        })
        if (response.ok) {
          const data = await response.json()
          const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []
          if (list.length > 0) {
            setRows(list)
            return
          }
        }
      }

      const ids = readLocalViewed().slice(0, want)
      if (ids.length === 0) {
        setRows([])
        return
      }
      const fetched = await Promise.all(
        ids.map(async (id) => {
          try {
            const res = await fetch(`${apiBase}/api/products/${id}`, { credentials: 'include', headers: getHeaders() })
            return res.ok ? await res.json() : null
          } catch {
            return null
          }
        })
      )
      setRows(fetched.filter(Boolean))
    } catch (error) {
      console.error('Failed to fetch recently viewed:', error)
    } finally {
      setLoading(false)
    }
  }

  const syncLocalStorageToBackend = async () => {
    const apiBase = getApiBase()
    for (const productId of readLocalViewed().slice(0, 10)) {
      try {
        const response = await fetch(`${apiBase}/api/products/${productId}/view`, {
          method: 'POST',
          credentials: 'include',
          headers: getHeaders(),
          body: JSON.stringify({ source: 'localStorage_sync' }),
        })
        if (!response.ok && response.status !== 404) {
          console.error('Failed to sync product view:', response.status, response.statusText)
        }
      } catch {
        // Tracking only: ignore network errors
      }
    }
  }

  useEffect(() => {
    fetchRecentlyViewed()
    setPage(0)
    syncLocalStorageToBackend()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated])

  useEffect(() => {
    // The product page announces each view: move it to the front and refresh the list
    const handleProductView = (e: Event) => {
      const productId = (e as CustomEvent).detail?.productId
      if (!productId) return
      try {
        const updated = [String(productId), ...readLocalViewed().filter((id) => id !== String(productId))].slice(0, 20)
        localStorage.setItem('recently_viewed', JSON.stringify(updated))
      } catch {
        // Storage full or blocked: the list just won't update
      }
      setPage(0)
      fetchRecentlyViewed()
    }
    window.addEventListener('product-viewed', handleProductView)
    return () => window.removeEventListener('product-viewed', handleProductView)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading && products.length === 0) return null
  if (products.length === 0) return null

  const pageProducts = products.slice(currentPage * PER_PAGE, currentPage * PER_PAGE + PER_PAGE)

  return (
    <section className={`py-8 md:py-12 ${className}`} aria-labelledby="recently-viewed-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 id="recently-viewed-heading" className="mb-6 text-2xl font-serif md:text-3xl" style={{ color: 'var(--nf-heading)' }}>
          Recently Viewed
        </h2>

        {/* Phones: swipe row, the next card peeking in */}
        <div className="nefol-horizontal-carousel nf-recent__row md:hidden" aria-label="Recently viewed products">
          {products.map((product, i) => (
            <div key={product.slug} className="nefol-horizontal-carousel__slide nf-recent__slide h-full">
              {/* globalIndex past the homepage Best Seller range: no best-seller badge here */}
              <JustLandedProductCard product={product} globalIndex={1000 + i} csvProducts={[]} reviewStats={reviewStats} addToCart />
            </div>
          ))}
        </div>

        {/* Tablet and up: 4-up pages with side arrows */}
        <div className="relative hidden md:block">
          {totalPages > 1 && (
            <>
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={!canGoPrevious}
                className={`absolute left-0 top-1/2 z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-lg transition-all duration-300 ${
                  canGoPrevious ? 'hover:scale-110 hover:shadow-xl' : 'pointer-events-none opacity-0'
                }`}
                aria-label="Previous recently viewed products"
              >
                <ChevronLeft className="h-5 w-5" style={{ color: 'var(--nf-primary)' }} />
              </button>
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={!canGoNext}
                className={`absolute right-0 top-1/2 z-10 flex h-11 w-11 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-lg transition-all duration-300 ${
                  canGoNext ? 'hover:scale-110 hover:shadow-xl' : 'pointer-events-none opacity-0'
                }`}
                aria-label="Next recently viewed products"
              >
                <ChevronRight className="h-5 w-5" style={{ color: 'var(--nf-primary)' }} />
              </button>
            </>
          )}
          <div className="grid grid-cols-2 items-stretch gap-5 lg:grid-cols-4 lg:gap-6">
            {pageProducts.map((product, i) => (
              <div key={product.slug} className="h-full min-h-0">
                <JustLandedProductCard
                  product={product}
                  globalIndex={1000 + currentPage * PER_PAGE + i}
                  csvProducts={[]}
                  reviewStats={reviewStats}
                  layout="grid"
                  addToCart
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

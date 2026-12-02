import React, { Fragment, useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import SocialSneakPeek from '../components/SocialSneakPeek'
import ConcernAccordion from '../components/ConcernAccordion'
import CategoryShowcase from '../components/CategoryShowcase'
import BotanicalScience from '../components/BotanicalScience'
import ReviewsShowcase from '../components/ReviewsShowcase'
import IngredientMarquee from '../components/IngredientMarquee'
import JustLandedProductCard from '../components/JustLandedProductCard'
import NewArrivalsSection from '../components/NewArrivalsSection'
import GoogleReviewsSection from '../components/GoogleReviewsSection'
import { api } from '../services/api'
import { useCart } from '../contexts/CartContext'
import { useProducts } from '../hooks/useProducts'
import { useProductReviewStats } from '../hooks/useProductReviewStats'
import { getSessionId } from '../utils/session'
import { getApiBase, resolveMediaUrl } from '../utils/apiBase'
import { createImageErrorHandler } from '../utils/imageUtils'
import {
  getCarouselActiveIndex,
  scrollCarouselToIndex,
} from '../utils/carouselScroll'
import { sortProductList } from '../utils/justLandedProducts'
import { isNewArrival } from '../../../common/src/productBadges'
import { announcementLoop, parseAnnouncements } from '../../../common/src/announcements'
import { CONCERN_PANELS_SECTION, parseConcernPanelImages } from '../../../common/src/concernPanels'
import { SCIENCE_SECTION, parseScienceSection, type ScienceSectionMedia } from '../../../common/src/scienceSection'
export default function Home() {
  const { items: products, loading: productsLoading } = useProducts()
  const { addItem } = useCart()
  const homeFetchIdRef = useRef(0)
  const [csvProducts, setCsvProducts] = useState<any[]>([])

  useEffect(() => {
    const myId = ++homeFetchIdRef.current
    const fetchCsvProducts = async () => {
      try {
        const apiBase = getApiBase()
        const response = await fetch(`${apiBase}/api/products-csv`)
        if (myId !== homeFetchIdRef.current) return
        if (response.ok) {
          const data = await response.json()
          setCsvProducts((prev) => (prev === data ? prev : data))
        }
      } catch (error) {
        console.error('Failed to fetch CSV products:', error)
      }
    }
    void fetchCsvProducts()
    return () => {
      homeFetchIdRef.current += 1
    }
  }, [])
  const [justLandedIndex, setJustLandedIndex] = useState(0)
  const [justLandedSlide, setJustLandedSlide] = useState(0)
  const justLandedCarouselRef = useRef<HTMLDivElement>(null)
  
  // Get all product slugs for batch fetching review stats
  const productSlugs = useMemo(() => {
    return products.map(p => p.slug || '').filter(slug => slug)
  }, [products])
  
  // Fetch review stats for all products
  const { stats: reviewStats } = useProductReviewStats(productSlugs)

  // CMS Sections State
  const [announcements, setAnnouncements] = useState<string[]>([])
  const [justLandedOrderSlugs, setJustLandedOrderSlugs] = useState<string[] | null>(null)
  const [topMediaImages, setTopMediaImages] = useState<string[]>([])
  const [topMediaSettings, setTopMediaSettings] = useState<any>({
    animationType: 'fade',
    transitionDuration: 1000,
    autoPlay: true,
    autoPlayDelay: 7000,
    designStyle: 'modern',
    showDots: true,
    showArrows: true,
    loop: true
  })
  const [topMediaIndex, setTopMediaIndex] = useState(0)

  const [categoryImages, setCategoryImages] = useState<Record<string, string>>({
    'Body': '/IMAGES/body.webp',
    'Face': '/IMAGES/face.webp',
    'Hair': '/IMAGES/hair.webp',
    'Combos': '/IMAGES/combo.webp'
  })
  const [commitmentImages, setCommitmentImages] = useState<string[]>([])
  /** Shop by Concern panel photos from Admin → Homepage layout, keyed by concern slug */
  const [concernPhotos, setConcernPhotos] = useState<Record<string, string>>({})
  /** Science of Botanicals background video from Admin → Homepage layout */
  const [scienceMedia, setScienceMedia] = useState<ScienceSectionMedia>({ video: null, poster: null })
  const [completeKitImage, setCompleteKitImage] = useState<string>('')
  const [marketplaceLogos, setMarketplaceLogos] = useState<string[]>([])
  const [nefolCollection, setNefolCollection] = useState<any>({
    image: '',
    title: 'NEFOL COLLECTION',
    subtitle: 'ELEVATE YOUR SKINCARE WITH',
    description: 'Our premium collection combines the best of nature and science to deliver exceptional results for your skin.',
    buttonText: 'SHOP NOW',
    buttonLink: '/shop'
  })
  const [foreverFavorites, setForeverFavorites] = useState<any>({
    title: 'FOREVER FAVORITES',
    description: 'Discover our most loved products that have become staples in skincare routines worldwide.',
    luxurySkincare: {
      image: '',
      title: 'LUXURY SKINCARE',
      buttonText: 'SHOP NOW'
    },
    naturalBeauty: {
      image: '',
      title: 'NATURAL BEAUTY',
      buttonText: 'SHOP NOW'
    }
  })
  const [naturalBeauty, setNaturalBeauty] = useState<any>({
    image: '',
    title: 'NATURAL BEAUTY',
    subtitle: 'ELEVATE YOUR SKIN WITH',
    description: 'infused with premium natural ingredients',
    buttonText: 'SHOP NOW',
    buttonLink: '/shop'
  })


  const normalizeUrl = (url: string) => resolveMediaUrl(url)

  const getCmsApiBase = () => {
    const apiBase = getApiBase().replace(/\/$/, '')
    const normalized = apiBase.endsWith('/api') ? apiBase : `${apiBase}/api`
    return `${normalized}/cms`
  }

  const topMediaAutoPlay = topMediaSettings.autoPlay
  const topMediaAutoPlayDelay = topMediaSettings.autoPlayDelay
  const topMediaLoop = topMediaSettings.loop

  // Fetch all data on mount
  useEffect(() => {
    const myId = ++homeFetchIdRef.current

    const guard = () => myId === homeFetchIdRef.current

    const runTopMedia = async () => {
      try {
        const cmsBase = getCmsApiBase()
        const response = await fetch(`${cmsBase}/sections/home`)
        if (!guard() || !response.ok) return
        const sections = await response.json()
        const topMediaSection = sections.find((s: any) => s.section_type === 'top_media_carousel')
        if (!topMediaSection?.content) return
        const content = topMediaSection.content
        let mediaArray: string[] = []
        if (content.media && Array.isArray(content.media)) {
          mediaArray = content.media.map((item: any) =>
            normalizeUrl(typeof item === 'string' ? item : item.url)
          )
        } else if (content.images?.length) {
          mediaArray = content.images.map(normalizeUrl)
        }
        if (mediaArray.length > 0) {
          setTopMediaImages((prev) =>
            prev.length === mediaArray.length && prev.every((u, i) => u === mediaArray[i]) ? prev : mediaArray
          )
        }
        if (content.settings) {
          setTopMediaSettings((prev: typeof topMediaSettings) => {
            if (JSON.stringify(prev) === JSON.stringify(content.settings)) return prev
            return content.settings
          })
        }
      } catch (error) {
        console.error('Failed to fetch top media carousel from CMS:', error)
      }
    }

    const runCms = async () => {
      try {
        const cmsBase = getCmsApiBase()
        const response = await fetch(`${cmsBase}/sections/home`)
        if (!guard() || !response.ok) return
        const sections = await response.json()

        const categorySection = sections.find((s: any) => s.section_type === 'shop_categories')
        if (categorySection?.content?.categories) {
          const newCategoryImages: Record<string, string> = {}
          categorySection.content.categories.forEach((cat: any) => {
            if (cat.image) newCategoryImages[cat.name] = normalizeUrl(cat.image)
          })
          if (Object.keys(newCategoryImages).length > 0) {
            setCategoryImages((prev) => {
              const merged = { ...prev, ...newCategoryImages }
              if (JSON.stringify(prev) === JSON.stringify(merged)) return prev
              return merged
            })
          }
        }

        const concernPanelSection = sections.find((s: any) => s.section_type === CONCERN_PANELS_SECTION)
        const photos = Object.fromEntries(
          Object.entries(parseConcernPanelImages(concernPanelSection?.content)).map(([slug, url]) => [slug, normalizeUrl(url)])
        )
        setConcernPhotos((prev) => (JSON.stringify(prev) === JSON.stringify(photos) ? prev : photos))

        const science = parseScienceSection(sections.find((s: any) => s.section_type === SCIENCE_SECTION)?.content)
        const scienceNext = {
          video: science.video ? normalizeUrl(science.video) : null,
          poster: science.poster ? normalizeUrl(science.poster) : null,
        }
        setScienceMedia((prev) => (prev.video === scienceNext.video && prev.poster === scienceNext.poster ? prev : scienceNext))

        const commitmentSection = sections.find((s: any) => s.section_type === 'commitments')
        if (commitmentSection?.content?.images) {
          const images = Array.isArray(commitmentSection.content.images)
            ? commitmentSection.content.images.map(normalizeUrl)
            : []
          if (images.length > 0) {
            setCommitmentImages((prev) =>
              prev.length === images.length && prev.every((u, i) => u === images[i]) ? prev : images
            )
          }
        }

        const completeKitSection = sections.find((s: any) => s.section_type === 'complete_kit')
        if (completeKitSection?.content?.image) {
          const img = normalizeUrl(completeKitSection.content.image)
          setCompleteKitImage((prev) => (prev === img ? prev : img))
        }

        const marketplaceSection = sections.find((s: any) => s.section_type === 'marketplace_logos')
        if (marketplaceSection?.content?.logos) {
          const logos = Array.isArray(marketplaceSection.content.logos)
            ? marketplaceSection.content.logos.map(normalizeUrl)
            : []
          if (logos.length > 0) {
            setMarketplaceLogos((prev) =>
              prev.length === logos.length && prev.every((u, i) => u === logos[i]) ? prev : logos
            )
          }
        }

        const nefolCollectionSection = sections.find((s: any) => s.section_type === 'nefol_collection')
        if (nefolCollectionSection?.content) {
          const c = nefolCollectionSection.content
          setNefolCollection((prev: typeof nefolCollection) => {
            const next = {
              image: c.image ? normalizeUrl(c.image) : '',
              title: c.title || 'NEFOL COLLECTION',
              subtitle: c.subtitle || 'ELEVATE YOUR SKINCARE WITH',
              description:
                c.description ||
                'Our premium collection combines the best of nature and science to deliver exceptional results for your skin.',
              buttonText: c.buttonText || 'SHOP NOW',
              buttonLink: c.buttonLink || '/shop',
            }
            if (JSON.stringify(prev) === JSON.stringify(next)) return prev
            return next
          })
        }

        const foreverFavoritesSection = sections.find((s: any) => s.section_type === 'forever_favorites')
        if (foreverFavoritesSection?.content) {
          const imagesArray = foreverFavoritesSection.content.images || []
          const luxuryImg = foreverFavoritesSection.content.luxurySkincare?.image
          const naturalImg = foreverFavoritesSection.content.naturalBeauty?.image
          const luxuryImage = luxuryImg ? normalizeUrl(luxuryImg) : imagesArray[0] ? normalizeUrl(imagesArray[0]) : ''
          const naturalImage = naturalImg ? normalizeUrl(naturalImg) : imagesArray[1] ? normalizeUrl(imagesArray[1]) : ''
          setForeverFavorites((prev: typeof foreverFavorites) => {
            const next = {
              title: foreverFavoritesSection.content.title || 'FOREVER FAVORITES',
              description:
                foreverFavoritesSection.content.description ||
                'Discover our most loved products that have become staples in skincare routines worldwide.',
              luxurySkincare: {
                image: luxuryImage,
                title: foreverFavoritesSection.content.luxurySkincare?.title || 'LUXURY SKINCARE',
                buttonText: foreverFavoritesSection.content.luxurySkincare?.buttonText || 'SHOP NOW',
              },
              naturalBeauty: {
                image: naturalImage,
                title: foreverFavoritesSection.content.naturalBeauty?.title || 'NATURAL BEAUTY',
                buttonText: foreverFavoritesSection.content.naturalBeauty?.buttonText || 'SHOP NOW',
              },
            }
            if (JSON.stringify(prev) === JSON.stringify(next)) return prev
            return next
          })
        }

        const naturalBeautySection = sections.find((s: any) => s.section_type === 'natural_beauty')
        if (naturalBeautySection?.content) {
          const c = naturalBeautySection.content
          setNaturalBeauty((prev: typeof naturalBeauty) => {
            const next = {
              image: c.image ? normalizeUrl(c.image) : '',
              title: c.title || 'NATURAL BEAUTY',
              subtitle: c.subtitle || 'ELEVATE YOUR SKIN WITH',
              description: c.description || 'infused with premium natural ingredients',
              buttonText: c.buttonText || 'SHOP NOW',
              buttonLink: c.buttonLink || '/shop',
            }
            if (JSON.stringify(prev) === JSON.stringify(next)) return prev
            return next
          })
        }

        const scrollingTextSection = sections.find((s: any) => s.section_type === 'scrolling_text_banner')
        if (scrollingTextSection) {
          const next = parseAnnouncements(scrollingTextSection.content)
          setAnnouncements((prev) => (prev.join('|') === next.join('|') ? prev : next))
        }

        const justLandedSection = sections.find((s: any) => s.section_type === 'just_landed_products')
        const slugs = justLandedSection?.content?.productSlugs
        if (Array.isArray(slugs) && slugs.length > 0) {
          setJustLandedOrderSlugs(slugs.filter((s: unknown) => typeof s === 'string' && s.trim()))
        }
      } catch (error) {
        console.error('Failed to fetch CMS sections:', error)
      }
    }

    void Promise.allSettled([runTopMedia(), runCms()])
    return () => {
      homeFetchIdRef.current += 1
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only CMS bootstrap
  }, [])

  // Auto-rotate top media carousel
  useEffect(() => {
    if (topMediaImages.length === 0) return
    if (!topMediaAutoPlay) return

    const id = window.setInterval(() => {
      setTopMediaIndex((prev) => {
        if (topMediaLoop) {
          return (prev + 1) % topMediaImages.length
        }
        return prev < topMediaImages.length - 1 ? prev + 1 : prev
      })
    }, topMediaAutoPlayDelay || 7000)

    return () => window.clearInterval(id)
  }, [topMediaImages.length, topMediaAutoPlay, topMediaAutoPlayDelay, topMediaLoop])

  const newArrivals = useMemo(() => products.filter((p) => isNewArrival(p.details)), [products])

  const allFeaturedProducts = useMemo(
    () => sortProductList(products, justLandedOrderSlugs),
    [products, justLandedOrderSlugs]
  )
  
  // Get 4 products to display based on current index
  const productsPerPage = 4
  const maxIndex = Math.max(0, Math.ceil(allFeaturedProducts.length / productsPerPage) - 1)
  const currentIndex = Math.min(justLandedIndex, maxIndex)
  const featuredProducts = allFeaturedProducts.slice(
    currentIndex * productsPerPage,
    (currentIndex + 1) * productsPerPage
  )
  
  const canGoPrevious = currentIndex > 0
  const canGoNext = currentIndex < maxIndex
  
  const handlePrevious = () => {
    setJustLandedIndex(prev => Math.max(0, prev - 1))
  }
  
  const handleNext = () => {
    setJustLandedIndex(prev => Math.min(maxIndex, prev + 1))
  }

  const mobileJustLandedProducts = allFeaturedProducts

  const updateJustLandedSlide = useCallback(() => {
    const el = justLandedCarouselRef.current
    if (!el || el.children.length === 0) return
    setJustLandedSlide(getCarouselActiveIndex(el))
  }, [])

  const scrollJustLandedTo = (index: number) => {
    const el = justLandedCarouselRef.current
    if (!el || el.children.length === 0) return
    scrollCarouselToIndex(el, index)
    setJustLandedSlide(index)
  }

  return (
    <main className="min-h-screen bg-white overflow-x-hidden" style={{ fontFamily: 'var(--font-body-family, Inter, sans-serif)' }}>
      <style>{`
        :root {
          --arctic-blue-primary: var(--nf-primary);
          --arctic-blue-primary-hover: var(--nf-primary-hover);
          --arctic-blue-primary-dark: var(--nf-primary-dark);
          --arctic-blue-light: var(--nf-primary-light);
          --arctic-blue-lighter: var(--nf-primary-lighter);
          --arctic-blue-background: var(--nf-surface-soft);
        }
      `}</style>
      {/* Scrolling Text Banner - Between Navbar and Top Media Carousel */}
      {announcements.length > 0 && (() => {
        // Messages in order, separated by ✦, starting again after the last one. The half is
        // rendered twice and the strip moves by exactly one half, so the loop is seamless.
        const half = announcementLoop(announcements)
        const chars = half.reduce((n, m) => n + m.length, 0)
        const duration = `${Math.max(20, Math.round(chars * 0.28))}s`
        return (
        <section className="relative py-2 overflow-hidden" style={{ backgroundColor: 'var(--nf-announcement-bg)' }} aria-label="Announcements">
          <p className="sr-only">{announcements.join('. ')}</p>
          <div className="scrolling-text-wrapper" aria-hidden="true">
            <div className="scrolling-text-content" style={{ animationDuration: duration }}>
              {[0, 1].map((copy) =>
                half.map((message, i) => (
                  <Fragment key={`${copy}-${i}`}>
                    <span className="scrolling-text-item">{message}</span>
                    <span className="scrolling-text-separator">✦</span>
                  </Fragment>
                ))
              )}
            </div>
          </div>
          <style>{`
            .scrolling-text-wrapper {
              width: 100%;
              overflow: hidden;
              white-space: nowrap;
              position: relative;
            }
            .scrolling-text-content {
              display: inline-flex;
              align-items: center;
              will-change: transform;
              animation: scroll-left-to-right 40s linear infinite;
              font-weight: 600;
              font-size: 0.875rem;
              color: var(--nf-announcement-text);
              text-transform: uppercase;
              letter-spacing: 0.05em;
            }
            .scrolling-text-item {
              display: inline-block;
              padding: 0 2rem;
              white-space: nowrap;
              flex-shrink: 0;
            }
            .scrolling-text-separator {
              display: inline-block;
              padding: 0 1rem;
              flex-shrink: 0;
            }
            @keyframes scroll-left-to-right {
              0% {
                transform: translateX(0);
              }
              100% {
                transform: translateX(calc(-50%));
              }
            }
            @media (max-width: 640px) {
              .scrolling-text-content {
                font-size: 0.75rem;
              }
              .scrolling-text-item {
                padding: 0 1rem;
              }
            }
            @media (min-width: 641px) and (max-width: 1024px) {
              .scrolling-text-content {
                font-size: 0.875rem;
              }
              .scrolling-text-item {
                padding: 0 1.5rem;
              }
            }
          `}</style>
        </section>
        )
      })()}
      {/* Top Media Carousel (hero) - full-bleed, edge to edge, flush under the announcement strip */}
      {topMediaImages.length > 0 && (
        <section className="relative bg-[color:var(--nf-page-bg)] w-full">
          <div className="w-full">
            <div className="relative top-media-carousel-container">
              {topMediaImages[topMediaIndex] && (
                <>
                  {/\.(mp4|webm|ogg|mov|avi)(\?|$)/i.test(topMediaImages[topMediaIndex]) ? (
                    <video
                      src={topMediaImages[topMediaIndex]}
                      className="absolute inset-0 w-full h-full object-cover bg-black"
                      autoPlay
                      loop
                      muted
                      playsInline
                      preload="auto"
                      key={topMediaIndex}
                      style={{ objectFit: 'cover', width: '100%', height: '100%', minWidth: '100%', minHeight: '100%' }}
                    />
                  ) : (
                    <img 
                      src={topMediaImages[topMediaIndex]} 
                      alt="Top Media Carousel"
                      className="img-fill absolute inset-0 w-full h-full object-cover"
                      style={{ objectFit: 'cover', width: '100%', height: '100%', minWidth: '100%', minHeight: '100%' }}
                      key={topMediaIndex}
                      loading="eager"
                      fetchPriority="high"
                      onError={createImageErrorHandler(topMediaImages[topMediaIndex])}
                    />
                  )}
                </>
              )}
            </div>
          </div>
          <style>{`
            .top-media-carousel-container {
              aspect-ratio: 16/9;
              width: 100%;
              position: relative;
              display: block;
              max-width: 100%;
            }
          `}</style>
        </section>
      )}

      {/* New Arrivals - products badged New Arrival in Admin → Products */}
      <NewArrivalsSection products={newArrivals} csvProducts={csvProducts} reviewStats={reviewStats} />

      {/* Community - featured blog posts */}
      <SocialSneakPeek />

      {/* Shop by Concern - black-and-white slats that open in colour (Admin → Concerns) */}
      <ConcernAccordion photos={concernPhotos} />

      {/* What's Just Landed Section - neudeskin.com style */}
      <section className="nf-section">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="nf-section-head">
            <h2 className="nf-section-title">What's Just Landed</h2>
          </div>
          
          {productsLoading ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Loading products...</p>
            </div>
          ) : null}
        </div>

        {!productsLoading && allFeaturedProducts.length > 0 ? (
          <>
            {/* Mobile: horizontal swipe — use .nefol-horizontal-carousel (global .flex wraps items) */}
            <div className="md:hidden mx-auto w-full max-w-7xl px-4 sm:px-6">
              <div
                ref={justLandedCarouselRef}
                className="nefol-horizontal-carousel"
                aria-label="What's Just Landed products"
                onScroll={updateJustLandedSlide}
              >
                {mobileJustLandedProducts.map((product, index) => (
                  <div key={product.slug || index} className="nefol-horizontal-carousel__slide h-full">
                    <JustLandedProductCard
                      product={product}
                      globalIndex={index}
                      csvProducts={csvProducts}
                      reviewStats={reviewStats}
                      eagerImage={index === 0}
                    />
                  </div>
                ))}
              </div>
              {mobileJustLandedProducts.length > 1 && (
                <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Product slides">
                  {mobileJustLandedProducts.map((product, i) => (
                    <button
                      key={product.slug || i}
                      type="button"
                      role="tab"
                      aria-selected={i === justLandedSlide}
                      aria-label={`Show product ${i + 1} of ${mobileJustLandedProducts.length}`}
                      onClick={() => scrollJustLandedTo(i)}
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        i === justLandedSlide ? 'w-6 bg-[color:var(--nf-heading)]' : 'w-1.5 bg-[#DCE6EE]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Tablet/desktop: 4-column pages with side arrows */}
            <div className="relative mx-auto hidden max-w-7xl px-4 sm:px-6 lg:px-8 md:block">
                {allFeaturedProducts.length > productsPerPage && (
                  <>
                    <button
                      onClick={handlePrevious}
                      disabled={!canGoPrevious}
                      className={`absolute left-0 top-1/2 z-10 flex h-12 w-12 -translate-x-8 -translate-y-1/2 items-center justify-center rounded-full transition-all duration-300 ${
                        canGoPrevious
                          ? 'cursor-pointer bg-white shadow-lg hover:scale-110 hover:shadow-xl'
                          : 'cursor-not-allowed bg-gray-200 opacity-50'
                      }`}
                      style={{
                        backgroundColor: canGoPrevious ? '#fff' : '#e5e7eb',
                        color: canGoPrevious ? 'var(--nf-text)' : '#9ca3af',
                      }}
                      aria-label="Previous products"
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                      onClick={handleNext}
                      disabled={!canGoNext}
                      className={`absolute right-0 top-1/2 z-10 flex h-12 w-12 translate-x-8 -translate-y-1/2 items-center justify-center rounded-full transition-all duration-300 ${
                        canGoNext
                          ? 'cursor-pointer bg-white shadow-lg hover:scale-110 hover:shadow-xl'
                          : 'cursor-not-allowed bg-gray-200 opacity-50'
                      }`}
                      style={{
                        backgroundColor: canGoNext ? '#fff' : '#e5e7eb',
                        color: canGoNext ? 'var(--nf-text)' : '#9ca3af',
                      }}
                      aria-label="Next products"
                    >
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </>
                )}
                <div className="grid grid-cols-2 items-stretch gap-4 sm:gap-5 lg:grid-cols-4 lg:gap-6">
                  {featuredProducts.map((product, index) => (
                    <div key={product.slug || index} className="h-full min-h-0">
                    <JustLandedProductCard
                      product={product}
                      globalIndex={currentIndex * productsPerPage + index}
                      csvProducts={csvProducts}
                      reviewStats={reviewStats}
                      eagerImage={index < 4}
                    />
                    </div>
                  ))}
                </div>
              </div>
          </>
        ) : !productsLoading ? (
          <div className="mx-auto max-w-7xl px-4 text-center py-8 sm:px-6 lg:px-8">
            <p className="text-gray-500">No products available</p>
          </div>
        ) : null}
      </section>

      {/* Shop by Category - tall photo cards on a contrast band (images: Admin → Homepage layout) */}
      <CategoryShowcase images={categoryImages} />

      {/* Customer reviews - approved 5★ reviews picked in Admin → Product Reviews ("Show on homepage") */}
      <ReviewsShowcase />

      {/* Nefol Collection Section */}
      {nefolCollection.image && (
        <section className="nf-section bg-[color:var(--nf-page-bg)] relative overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 lg:gap-12 items-center">
              <div className="relative rounded-xl overflow-hidden w-full">
                <img 
                  src={nefolCollection.image}
                  alt="Nefol Collection"
                  className="w-full h-auto rounded-xl"
                  style={{ 
                    display: 'block',
                    objectFit: 'contain',
                    objectPosition: 'center',
                    maxWidth: '100%',
                    height: 'auto'
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              </div>
              <div className="text-left">
                <h2 className="nf-section-title nf-section-title--left mb-4">{nefolCollection.title}</h2>
                <h3 className="text-base sm:text-lg font-light mb-2 sm:mb-3 tracking-wide" style={{color: 'var(--nf-text-muted)', letterSpacing: '0.05em'}}>
                  {nefolCollection.subtitle}
                </h3>
                <p className="text-sm sm:text-base font-light mb-5 sm:mb-6 leading-relaxed" style={{color: 'var(--nf-text-muted)', letterSpacing: '0.02em'}}>
                  {nefolCollection.description}
                </p>
                  <button 
                    onClick={() => window.location.hash = `#/user${nefolCollection.buttonLink || '/shop'}`}
                    className="px-6 sm:px-8 py-3 text-white font-medium transition-all duration-300 text-xs sm:text-sm tracking-wide uppercase rounded-xl"
                    style={{ backgroundColor: 'var(--arctic-blue-primary)' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--arctic-blue-primary-hover)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--arctic-blue-primary)'
                    }}
                  >
                    {nefolCollection.buttonText}
                  </button>
              </div>
            </div>
          </div>
          
        </section>
      )}

      {/* Forever Favorites Section */}
      {(foreverFavorites.luxurySkincare.image || foreverFavorites.naturalBeauty.image) && (
        <section className="nf-section bg-[color:var(--nf-page-bg)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="nf-section-head">
              <h2 className="nf-section-title">{foreverFavorites.title}</h2>
              {foreverFavorites.description && <p className="nf-section-sub">{foreverFavorites.description}</p>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {foreverFavorites.luxurySkincare.image && (
                <div className="relative group cursor-pointer overflow-hidden rounded-xl" onClick={() => window.location.hash = '#/user/shop'}>
                  <img 
                    src={foreverFavorites.luxurySkincare.image}
                    alt="Luxury Skincare"
                    className="w-full h-52 sm:h-64 lg:h-72 object-cover rounded-xl transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end bg-gradient-to-t from-black/50 via-black/10 to-transparent p-4 pt-16 sm:p-5 sm:pt-16">
                    <h3 
                      className="text-white text-base sm:text-lg font-light tracking-[0.15em]" 
                      style={{
                        fontFamily: 'var(--font-heading-family)',
                        letterSpacing: '0.15em'
                      }}
                    >
                      {foreverFavorites.luxurySkincare.title}
                    </h3>
                  </div>
                </div>
              )}
              {foreverFavorites.naturalBeauty.image && (
                <div className="relative group cursor-pointer overflow-hidden rounded-xl" onClick={() => window.location.hash = '#/user/shop'}>
                  <img 
                    src={foreverFavorites.naturalBeauty.image}
                    alt="Natural Beauty"
                    className="w-full h-52 sm:h-64 lg:h-72 object-cover rounded-xl transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end bg-gradient-to-t from-black/50 via-black/10 to-transparent p-4 pt-16 sm:p-5 sm:pt-16">
                    <h3 
                      className="text-white text-base sm:text-lg font-light tracking-[0.15em]" 
                      style={{
                        fontFamily: 'var(--font-heading-family)',
                        letterSpacing: '0.15em'
                      }}
                    >
                      {foreverFavorites.naturalBeauty.title}
                    </h3>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Science of Botanicals - pinned background video (Admin → Homepage layout) with cards scrolling over it */}
      <BotanicalScience video={scienceMedia.video} poster={scienceMedia.poster} />

      {/* Ingredients - botanical cards drifting right to left (links to each ingredient page) */}
      <IngredientMarquee />

      {/* Happy customers - Google reviews chosen in Admin → Google reviews (hidden until connected) */}
      <GoogleReviewsSection />

      {/* Marketplace Logos Section - Moved to last before footer */}
      {marketplaceLogos.length > 0 && (
        <section className="nf-section bg-[color:var(--nf-page-bg)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="nf-section-head">
              <h2 className="nf-section-title">Also Available On</h2>
            </div>
            <div className="relative overflow-hidden w-full">
              <div className="flex items-center justify-center gap-x-8 gap-y-5 sm:gap-x-12 flex-wrap">
                {marketplaceLogos.map((logo, idx) => (
                  <img 
                    key={`logo-${idx}`}
                    src={logo} 
                    alt={`Marketplace ${idx + 1}`}
                    className="h-10 sm:h-12 md:h-14 w-auto object-contain opacity-70 hover:opacity-100 transition-opacity duration-200 flex-shrink-0"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

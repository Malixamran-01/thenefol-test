import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react'
import CartToast, { type ToastState } from './components/CartToast'
import DiscountPopup from './components/DiscountPopup'
import { Menu, X } from 'lucide-react'
import CartIcon from './components/CartIcon'
import ProfileAvatar from './components/ProfileAvatar'
import { useCart } from './contexts/CartContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { NefolSocialBanProvider, useNefolSocialBan } from './contexts/NefolSocialBanContext'
import { isNefolSocialRoute } from './utils/nefolSocialRoutes'
import { WishlistProvider, useWishlist } from './contexts/WishlistContext'
import { CartProvider } from './contexts/CartContext'
import { userSocketService } from './services/socket'
import LiveChatWidget from './components/LiveChatWidget'
import BlogFAB from './components/BlogFAB'
import BlogLayout from './components/BlogLayout'
import SearchButton from './components/SearchButton'
import BottomNavigation from './components/BottomNavigation'
import SwipeNavigation from './components/SwipeNavigation'
import JoinUsModal from './components/JoinUsModal'
import ErrorBoundary from './components/ErrorBoundary'
import { getApiBase, resolveMediaUrl } from './utils/apiBase'
import cmsService from './services/cms'
import { applySiteBranding } from './utils/siteBranding'
import { setBrandDefaults, setPageMeta, setCanonical, titleForRoute } from './utils/pageMeta'
import { applyTheme, parseThemeSetting } from './theme/applyTheme'
import { THEME_SETTING_KEY } from '../../common/src/theme'
import BrandWordmark from './components/BrandWordmark'
import SiteFooter from './components/SiteFooter'
import QuoteBanner from './components/QuoteBanner'
import {
  CREATOR_PROGRAM_BADGES_REFRESH,
} from './contexts/CreatorProgramBadgeContext'
import { useHashRouter } from './hooks/useHashRouter'
import { useStickyNav } from './hooks/useStickyNav'
import { useConcerns } from './hooks/useConcerns'
import ConcernThumb from './components/ConcernThumb'
import { safeWindowScrollTo } from './utils/safeScroll'
import {
  ROUTE_SHELL_ISOLATION,
  APPCONTENT_STUB,
  APPCONTENT_CHROME_ONLY,
  APPCONTENT_ROUTER_ONLY,
  CREATOR_PROGRAM_ROUTES_STUB,
  CREATOR_DASHBOARD_SKIP_BLOG_LAYOUT,
  CREATOR_DASHBOARD_ULTRA_MINIMAL,
  ROUTER_VIEW_DASHBOARD_HARD_STOP,
  ROUTER_VIEW_SKIP_DASHBOARD_TRACK_SCROLL,
} from './routeShellIsolation'

// Lazy load pages for code splitting (CreatorDashboard entry is lazy — heavy graph lives in CreatorDashboardImpl.tsx).
const CreatorDashboard = lazy(() => import('./pages/CreatorDashboard'))
const Home = lazy(() => import('./pages/Home'))
const Collab = lazy(() => import('./pages/Collab'))
const LoginPage = lazy(() => import('./pages/Login'))
const SignupPage = lazy(() => import('./pages/Signup'))
const Profile = lazy(() => import('./pages/Profile'))
const AuthorProfile = lazy(() => import('./pages/AuthorProfile'))
const AuthorOnboarding = lazy(() => import('./pages/AuthorOnboarding'))
const NefolCoins = lazy(() => import('./pages/NefolCoins'))
const CoinWithdrawal = lazy(() => import('./pages/CoinWithdrawal'))
const UserOrders = lazy(() => import('./pages/UserOrders'))
const SavedCards = lazy(() => import('./pages/SavedCards'))
const ManageAddress = lazy(() => import('./pages/ManageAddress'))
const OrderDetails = lazy(() => import('./pages/OrderDetails'))
const CancelOrder = lazy(() => import('./pages/CancelOrder'))
const Wishlist = lazy(() => import('./pages/Wishlist'))
const AboutUs = lazy(() => import('./pages/AboutUs'))
const FAQ = lazy(() => import('./pages/FAQ'))
const BlueTeaBenefits = lazy(() => import('./pages/BlueTeaBenefits'))
const USP = lazy(() => import('./pages/USP'))
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'))
const RefundPolicy = lazy(() => import('./pages/RefundPolicy'))
const ShippingPolicy = lazy(() => import('./pages/ShippingPolicy'))
const TermsOfService = lazy(() => import('./pages/TermsOfService'))
const CreatorAgreement = lazy(() => import('./pages/CreatorAgreement'))
const Face = lazy(() => import('./pages/Face'))
const Body = lazy(() => import('./pages/Body'))
const Hair = lazy(() => import('./pages/Hair'))
const Orders = lazy(() => import('./pages/Orders'))
const Account = lazy(() => import('./pages/Account'))
const Community = lazy(() => import('./pages/Community'))
const Notifications = lazy(() => import('./pages/Notifications'))
const PrivacySecurity = lazy(() => import('./pages/PrivacySecurity'))
const PaymentMethods = lazy(() => import('./pages/PaymentMethods'))
const LoyaltyRewards = lazy(() => import('./pages/LoyaltyRewards'))
const Combos = lazy(() => import('./pages/Combos'))
const Cart = lazy(() => import('./pages/Cart'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const ConcernPage = lazy(() => import('./pages/ConcernPage'))
const ConcernsIndexPage = lazy(() => import('./pages/ConcernPage').then((m) => ({ default: m.ConcernsIndexPage })))
const ResetPasswordPage = lazy(() => import('./pages/ResetPassword'))

function AppContent() {
  const { items: cartItems } = useCart()
  const { items: wishlistItems } = useWishlist()
  const { user, isAuthenticated, logout } = useAuth()
  const { blocked: nefolSocialBanned } = useNefolSocialBan()
  const [showSearch, setShowSearch] = useState(false)
  const [showJoinUs, setShowJoinUs] = useState(false)
  const [affiliateUnlocked, setAffiliateUnlocked] = useState(false)
  const [showWishlist, setShowWishlist] = useState(false)
  const [showCart, setShowCart] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [affiliateId, setAffiliateId] = useState<string | null>(null)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  // Use separate state for desktop & mobile "Collections" dropdown
  const [showDesktopCollections, setShowDesktopCollections] = useState(false)
  const [showMobileCollections, setShowMobileCollections] = useState(false)
  const [showDesktopConcerns, setShowDesktopConcerns] = useState(false)
  const [showMobileConcerns, setShowMobileConcerns] = useState(false)
  // Shop by Concern menu: only concerns switched on for the menu that have products
  const { concerns: allConcerns } = useConcerns()
  const navConcerns = allConcerns.filter((c) => c.show_in_nav && c.product_count > 0)
  const [cartToast, setCartToast] = useState<ToastState | null>(null)
  const desktopCollectionsRef = useRef<HTMLDivElement>(null)
  const { currentPath, currentHash, navigate } = useHashRouter()
  const { compact: navCompact, hidden: navHiddenOnScroll } = useStickyNav()

  // Brand name / homepage title & meta (from CMS → Homepage Layout Manager)
  const [brandingVersion, setBrandingVersion] = useState(0)
  useEffect(() => {
    let cancelled = false
    cmsService.getSettings().then((settings) => {
      if (cancelled) return
      // Theme Customizer (admin) — CSS tokens; cached locally for the next visit
      applyTheme(parseThemeSetting(settings[THEME_SETTING_KEY]))
      const { brand, title, description } = applySiteBranding(settings)
      setBrandDefaults({ name: brand, homeTitle: title, homeDescription: description })
      setBrandingVersion((v) => v + 1)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Admin saved a new theme → repaint without a reload
  useEffect(() => {
    const unsubscribe = userSocketService.subscribe('cms-update', (msg: any) => {
      const data = msg?.data
      if (data?.setting_key === THEME_SETTING_KEY) applyTheme(parseThemeSetting(data.setting_value))
    })
    return () => { unsubscribe() }
  }, [])

  // Per-page browser tab title. Product / blog / author pages set their own once data loads.
  useEffect(() => {
    const title = titleForRoute(currentPath, cartItems.length)
    if (title === undefined) return
    setPageMeta(title)
    setCanonical(null)
  }, [currentPath, cartItems.length, brandingVersion])

  // Fetch affiliate unlocked status when Join Us modal opens (if user logged in)
  useEffect(() => {
    if (!showJoinUs || !isAuthenticated || !user?.email) {
      if (!showJoinUs) setAffiliateUnlocked(false)
      return
    }
    const controller = new AbortController()
    fetch(`${getApiBase()}/api/collab/affiliate-unlocked?email=${encodeURIComponent(user.email)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => setAffiliateUnlocked(!!d?.unlocked))
      .catch(() => setAffiliateUnlocked(false))
    return () => controller.abort()
  }, [showJoinUs, isAuthenticated, user?.email])

  const isEditorPage = currentPath === '/user/blog/edit-image' || currentPath === '/user/blog/request'

  // Blog layout routes — show side panel, hide e-commerce header/footer/bottom-nav
  const isBlogLayoutRoute =
    currentPath === '/user/blog' ||
    (currentPath.startsWith('/user/blog/') &&
      currentPath !== '/user/blog/request' &&
      currentPath !== '/user/blog/edit-image') ||
    currentPath.startsWith('/user/author/') ||
    currentPath === '/user/collab' ||
    currentPath === '/user/affiliate' ||
    currentPath === '/user/affiliate-partner' ||
    currentPath === '/user/referral-history'

  // Capture referral parameter from URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const refParam = urlParams.get('ref')
    if (refParam) {
      console.log('🎯 Referral link detected:', refParam)
      setAffiliateId(refParam)
      // Store in localStorage for persistence across page navigation
      localStorage.setItem('affiliate_ref', refParam)
    } else {
      // Check if we have a stored affiliate ref
      const storedRef = localStorage.getItem('affiliate_ref')
      if (storedRef) {
        setAffiliateId(storedRef)
        console.log('🎯 Using stored affiliate ref:', storedRef)
      }
    }
  }, [])

  const cartToastTimeoutRef = useRef<number | undefined>(undefined)
  const dismissToast = useCallback(() => {
    if (cartToastTimeoutRef.current !== undefined) {
      window.clearTimeout(cartToastTimeoutRef.current)
      cartToastTimeoutRef.current = undefined
    }
    setCartToast(null)
  }, [])

  // Initialize socket connection for real-time updates
  useEffect(() => {
    console.log('🔌 Initializing user socket connection...')
    userSocketService.connect(user?.id?.toString())

    // Listen for real-time notifications
    const unsubscribeNotification = userSocketService.subscribe('notification', (data: any) => {
      console.log('📬 Notification received:', data)
      const nt = data?.notification_type as string | undefined
      if (typeof nt === 'string' && nt.startsWith('collab_task_')) {
        window.dispatchEvent(new CustomEvent('blog-notifications-refresh'))
        window.dispatchEvent(new CustomEvent(CREATOR_PROGRAM_BADGES_REFRESH))
      }
      if (data.message && !(typeof nt === 'string' && nt.startsWith('collab_task_'))) {
        alert(`Notification: ${data.message}`)
      }
    })

    // Listen for cart sync
    const unsubscribeCartSync = userSocketService.subscribe('cart-sync', (data: any) => {
      console.log('🛒 Cart sync received:', data)
    })

    // Listen for order updates
    const unsubscribeOrderUpdate = userSocketService.subscribe('order-update', (data: any) => {
      console.log('📦 Order update received:', data)
      if (data.message) {
        alert(`Order Update: ${data.message}`)
      }
    })

    // Listen for product updates (when admin changes products)
    const unsubscribeProductUpdate = userSocketService.subscribe('products-updated', (data: any) => {
      console.log('🛍️ Product updated:', data)
      // Refresh product data if on product page
      window.dispatchEvent(new CustomEvent('product-updated', { detail: data }))
      // Also dispatch to refresh all pages
      window.dispatchEvent(new CustomEvent('refresh-products', { detail: data }))
    })

    // Also listen for the new event name
    const unsubscribeProductUpdateAlt = userSocketService.subscribe('product-updated', (data: any) => {
      console.log('🛍️ Product updated (alt):', data)
      window.dispatchEvent(new CustomEvent('product-updated', { detail: data }))
      window.dispatchEvent(new CustomEvent('refresh-products', { detail: data }))
    })

    // Listen for product creation
    const unsubscribeProductCreated = userSocketService.subscribe('products-created', (data: any) => {
      console.log('✨ New product created:', data)
      // Refresh product list
      window.dispatchEvent(new CustomEvent('product-created', { detail: data }))
    })

    // Listen for product deletion
    const unsubscribeProductDeleted = userSocketService.subscribe('products-deleted', (data: any) => {
      console.log('🗑️ Product deleted:', data)
      // Refresh product list
      window.dispatchEvent(new CustomEvent('product-deleted', { detail: data }))
    })

    // Listen for discount updates
    const unsubscribeDiscountUpdate = userSocketService.subscribe('discounts-updated', (data: any) => {
      console.log('💰 Discount updated:', data)
      window.dispatchEvent(new CustomEvent('discount-updated', { detail: data }))
    })

    // Listen for CMS updates (when admin updates homepage layout)
    const unsubscribeCMSUpdate = userSocketService.subscribe('cms-updated', (data: any) => {
      console.log('📝 CMS updated via socket:', data)
    })

    // Listen for cart add success events for lightweight toast
    const handleCartAdded = (event: Event) => {
      const custom = event as CustomEvent
      const title = custom.detail?.title as string | undefined
      const image = custom.detail?.image as string | undefined
      const id = Date.now()
      setCartToast({
        kind: 'cart',
        message: title ? `${title} added to cart` : 'Item added to cart',
        title,
        image: image ? resolveMediaUrl(image) : undefined,
        duration: 4000,
        id,
      })
      // Auto-hide after 4 seconds (only if still showing same toast) - increased for better visibility
      if (cartToastTimeoutRef.current !== undefined) {
        window.clearTimeout(cartToastTimeoutRef.current)
      }
      cartToastTimeoutRef.current = window.setTimeout(() => {
        cartToastTimeoutRef.current = undefined
        setCartToast((prev) => (prev && prev.id === id ? null : prev))
      }, 4000) as unknown as number
    }

    const handleBlogBookmarked = (event: Event) => {
      const custom = event as CustomEvent
      const isSaved = custom.detail?.saved as boolean
      const id = Date.now()
      setCartToast({
        kind: 'info',
        message: isSaved ? 'Post saved' : 'Post removed from saved',
        duration: 2500,
        id,
      })
      if (cartToastTimeoutRef.current !== undefined) {
        window.clearTimeout(cartToastTimeoutRef.current)
      }
      cartToastTimeoutRef.current = window.setTimeout(() => {
        cartToastTimeoutRef.current = undefined
        setCartToast((prev) => (prev && prev.id === id ? null : prev))
      }, 2500) as unknown as number
    }

    window.addEventListener('cart:item-added', handleCartAdded)
    window.addEventListener('blog:bookmarked', handleBlogBookmarked)

    return () => {
      unsubscribeNotification()
      unsubscribeCartSync()
      unsubscribeOrderUpdate()
      unsubscribeProductUpdate()
      unsubscribeProductUpdateAlt()
      unsubscribeProductCreated()
      unsubscribeProductDeleted()
      unsubscribeDiscountUpdate()
      unsubscribeCMSUpdate()
      window.removeEventListener('cart:item-added', handleCartAdded)
      window.removeEventListener('blog:bookmarked', handleBlogBookmarked)
      if (cartToastTimeoutRef.current !== undefined) {
        window.clearTimeout(cartToastTimeoutRef.current)
        cartToastTimeoutRef.current = undefined
      }
    }
  }, [user?.id])

  // Close desktop collections dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!showDesktopCollections) return
      const target = event.target as Node | null
      if (desktopCollectionsRef.current && target && !desktopCollectionsRef.current.contains(target)) {
        setShowDesktopCollections(false)
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => {
      document.removeEventListener('click', handleClickOutside)
    }
  }, [showDesktopCollections])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      // Redirect to search page with query
      navigate(`#/user/search?q=${encodeURIComponent(searchQuery)}`)
      setSearchQuery('')
      setShowSearch(false)
    }
  }

  const routerInner = APPCONTENT_CHROME_ONLY ? (
    <div className="m-4 rounded-lg border border-dashed border-slate-400 p-8 text-center text-slate-700">
      AppContent: chrome only — RouterView omitted
    </div>
  ) : (
    <RouterViewEntry
      affiliateId={affiliateId}
      currentPath={currentPath}
      currentHash={currentHash}
      navigate={navigate}
    />
  )

  const routerWithSuspense = (
    <Suspense fallback={<PageLoader />}>{routerInner}</Suspense>
  )

  /** Page background behind every section: store = page bg (white), Nefol Social = its own bg */
  const useSocialShellBg = isBlogLayoutRoute
  const appShellStyle = {
    backgroundColor: useSocialShellBg ? 'var(--nf-social-bg)' : 'var(--nf-page-bg)',
    color: useSocialShellBg ? 'var(--nf-social-text)' : 'var(--nf-text)',
    fontFamily: 'var(--font-body-family)',
  } as const

  if (APPCONTENT_ROUTER_ONLY) {
    return (
      <div
        className="min-h-screen w-full overflow-x-hidden"
        style={appShellStyle}
      >
        {routerWithSuspense}
      </div>
    )
  }

  return (
    <div className={`min-h-screen w-full overflow-x-hidden ${useSocialShellBg ? 'nf-scope-social' : ''}`} style={appShellStyle}>
      {isEditorPage ? (
        routerWithSuspense
      ) : isBlogLayoutRoute ? (
        /* ── Blog section: side panel layout, no e-commerce chrome ── */
        routerWithSuspense
      ) : (
        <>
          {/* Fixed (not sticky): html/body/#root use overflow-x: hidden, which breaks position: sticky */}
          <header
            className={`fixed inset-x-0 top-0 z-50 w-full transition-[transform,box-shadow] duration-300 ease-out ${
              navHiddenOnScroll && !showMobileMenu && !showSearch ? 'max-md:-translate-y-full' : 'translate-y-0'
            } ${navCompact ? 'shadow-[0_6px_24px_-12px_rgba(0,0,0,0.45)]' : ''}`}
            style={{
              paddingLeft: 'env(safe-area-inset-left)',
              paddingRight: 'env(safe-area-inset-right)',
              backgroundColor: 'var(--nf-header-bg)',
              color: 'var(--nf-header-text)',
              borderBottom: '1px solid var(--nf-header-border)',
            }}
          >
            <div className={`flex !flex-nowrap items-center justify-between gap-4 lg:gap-6 relative w-full px-4 sm:px-6 md:px-8 lg:px-12 max-w-[1920px] mx-auto transition-[height] duration-300 ease-out ${navCompact ? 'h-14 sm:h-16' : 'h-16 sm:h-20'}`}>
              {/* Mobile/Tablet Layout: Hamburger, Logo (centered), Account */}
              <div className="flex items-center gap-3 md:hidden">
                {/* Hamburger Menu */}
                <button
                  onClick={() => setShowMobileMenu(!showMobileMenu)}
                  className="w-8 h-8 flex items-center justify-center transition-colors duration-300"
                  aria-label="Menu"
                  style={{ color: 'var(--nf-header-link)' }}
                >
                  {showMobileMenu ? (
                    <X className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              
              {/* Logo - Centered on mobile, left-aligned on desktop */}
              <div className="absolute left-1/2 transform -translate-x-1/2 md:relative md:left-0 md:transform-none flex-shrink-0 md:flex-none">
                <a
                  href="#/user/"
                  className="flex items-center justify-center md:justify-start"
                  aria-label="Go to homepage"
                >
                  <BrandWordmark
                    className={`transition-[font-size] duration-300 ease-out ${
                      navCompact ? 'text-[24px] sm:text-[26px] md:text-[20px] lg:text-[24px]' : 'text-[28px] sm:text-[30px] md:text-[22px] lg:text-[28px]'
                    }`}
                  />
                </a>
              </div>
              
              {/* Main Navigation - Premium Typography */}
              <nav
                className="hidden min-w-0 items-center gap-3 lg:gap-5 xl:gap-8 2xl:gap-12 md:flex !flex-nowrap relative justify-center md:justify-start"
                style={{ maxWidth: '100%', overflow: 'visible' }}
              >
                <a
                  href="#/user/"
                  className="text-[11px] lg:text-xs xl:text-sm font-light tracking-[0.08em] xl:tracking-[0.15em] uppercase transition-colors duration-300 relative group whitespace-nowrap flex-shrink-0"
                  style={{ fontFamily: 'var(--font-heading-family)' }}
                >
                  Home
                  <span className="absolute -bottom-1 left-0 w-0 h-px transition-all duration-500 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </a>
                
                <a
                  href="#/user/shop"
                  className="text-[11px] lg:text-xs xl:text-sm font-light tracking-[0.08em] xl:tracking-[0.15em] uppercase transition-colors duration-300 relative group whitespace-nowrap flex-shrink-0"
                  style={{ fontFamily: 'var(--font-heading-family)' }}
                >
                  Shop
                  <span className="absolute -bottom-1 left-0 w-0 h-px transition-all duration-500 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </a>

                {/* Collections Dropdown - Desktop */}
                <div 
                  ref={desktopCollectionsRef}
                  className="relative"
                  onMouseEnter={() => {
                    // Only auto-open on desktop (hover)
                    if (window.innerWidth >= 768) {
                      setShowDesktopCollections(true)
                    }
                  }}
                  onMouseLeave={() => {
                    // Only auto-close on desktop (hover)
                    if (window.innerWidth >= 768) {
                      setShowDesktopCollections(false)
                    }
                  }}
                >
                  <button 
                    className="text-[11px] lg:text-xs xl:text-sm font-light tracking-[0.08em] xl:tracking-[0.15em] uppercase transition-colors duration-300 flex !flex-nowrap items-center relative whitespace-nowrap group flex-shrink-0"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setShowDesktopCollections((prev) => !prev)
                    }}
                    style={{ fontFamily: 'var(--font-heading-family)' }}
                  >
                    Collections
                    <svg 
                      className={`hidden lg:block ml-2 w-3 h-3 transform transition-transform duration-300 ${showDesktopCollections ? 'rotate-180' : ''}`} 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                    </svg>
                    <span className="absolute -bottom-1 left-0 w-0 h-px transition-all duration-500 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                  </button>
                  {showDesktopCollections && (
                    <div 
                      className="absolute top-full left-1/2 -translate-x-1/2 pt-2 w-64 bg-transparent"
                      style={{ 
                        zIndex: 9999,
                      }}
                      onMouseEnter={() => {
                        if (window.innerWidth >= 768) {
                          setShowDesktopCollections(true)
                        }
                      }}
                      onMouseLeave={() => {
                        if (window.innerWidth >= 768) {
                          setShowDesktopCollections(false)
                        }
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div 
                        className="w-64 shadow-2xl transition-all duration-300"
                        style={{
                          backgroundColor: 'var(--nf-header-bg)',
                          boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.06)',
                          border: '1px solid rgba(220, 229, 231, 0.9)',
                        }}
                      >
                      <div className="py-6">
                        <a 
                          href="#/user/face" 
                          className="block px-8 py-3 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent hover:bg-opacity-10 hover:bg-white"
                          onClick={(e) => {
                            setShowDesktopCollections(false)
                            e.stopPropagation()
                          }}
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-header-text)' }}
                        >
                          Face Care
                        </a>
                        <a 
                          href="#/user/hair" 
                          className="block px-8 py-3 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent hover:bg-opacity-10 hover:bg-white"
                          onClick={(e) => {
                            setShowDesktopCollections(false)
                            e.stopPropagation()
                          }}
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-header-text)' }}
                        >
                          Hair Care
                        </a>
                        <a 
                          href="#/user/body" 
                          className="block px-8 py-3 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent hover:bg-opacity-10 hover:bg-white"
                          onClick={(e) => {
                            setShowDesktopCollections(false)
                            e.stopPropagation()
                          }}
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-header-text)' }}
                        >
                          Body Care
                        </a>
                        <a 
                          href="#/user/combos" 
                          className="block px-8 py-3 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent hover:bg-opacity-10 hover:bg-white"
                          onClick={(e) => {
                            setShowDesktopCollections(false)
                            e.stopPropagation()
                          }}
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-header-text)' }}
                        >
                          Combos
                        </a>
                      </div>
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Shop by Concern (Contact stays in the footer) */}
                <div
                  className="relative"
                  onMouseEnter={() => { if (window.innerWidth >= 768 && navConcerns.length > 0) setShowDesktopConcerns(true) }}
                  onMouseLeave={() => { if (window.innerWidth >= 768) setShowDesktopConcerns(false) }}
                >
                  <a
                    href="#/user/concerns"
                    className="text-[11px] lg:text-xs xl:text-sm font-light tracking-[0.08em] xl:tracking-[0.15em] uppercase transition-colors duration-300 flex !flex-nowrap items-center relative whitespace-nowrap group flex-shrink-0"
                    onClick={() => setShowDesktopConcerns(false)}
                    aria-haspopup={navConcerns.length > 0 ? 'true' : undefined}
                    aria-expanded={navConcerns.length > 0 ? showDesktopConcerns : undefined}
                    style={{ fontFamily: 'var(--font-heading-family)' }}
                  >
                    {/* Short label on tablets so the header stays on one row */}
                    <span className="lg:hidden">Concerns</span>
                    <span className="hidden lg:inline">Shop by Concern</span>
                    {navConcerns.length > 0 && (
                      <svg className={`hidden lg:block ml-2 w-3 h-3 transform transition-transform duration-300 ${showDesktopConcerns ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    )}
                    <span className="absolute -bottom-1 left-0 w-0 h-px transition-all duration-500 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                  </a>
                  {showDesktopConcerns && navConcerns.length > 0 && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3" style={{ zIndex: 9999 }} onClick={(e) => e.stopPropagation()}>
                      <div
                        className="w-[34rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl shadow-2xl"
                        style={{ backgroundColor: 'var(--nf-header-bg)', border: '1px solid var(--nf-header-border)', color: 'var(--nf-header-text)' }}
                      >
                        <div className="px-6 pb-2 pt-5 text-[11px] uppercase tracking-[0.18em] opacity-60">What would you like to work on?</div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 px-3 pb-3">
                          {navConcerns.map((c) => (
                            <a
                              key={c.slug}
                              href={`#/user/concern/${c.slug}`}
                              className="flex !flex-nowrap items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-black/5"
                              onClick={() => setShowDesktopConcerns(false)}
                            >
                              <ConcernThumb concern={c} className="h-10 w-10" />
                              <span className="min-w-0">
                                <span className="block truncate text-[13px] leading-snug">{c.name}</span>
                                <span className="block text-[11px] opacity-60">{c.product_count} product{c.product_count === 1 ? '' : 's'}</span>
                              </span>
                            </a>
                          ))}
                        </div>
                        <a
                          href="#/user/concerns"
                          className="flex items-center justify-between border-t px-6 py-3 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors hover:bg-black/5"
                          onClick={() => setShowDesktopConcerns(false)}
                          style={{ borderColor: 'var(--nf-header-border)', color: 'var(--nf-header-link)' }}
                        >
                          <span>Explore all concerns</span>
                          <span aria-hidden="true">→</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
                <a
                  href="#/user/ingredients"
                  className="text-[11px] lg:text-xs xl:text-sm font-light tracking-[0.08em] xl:tracking-[0.15em] uppercase transition-colors duration-300 relative group whitespace-nowrap flex-shrink-0"
                  style={{ fontFamily: 'var(--font-heading-family)' }}
                >
                  Ingredients
                  <span className="absolute -bottom-1 left-0 w-0 h-px transition-all duration-500 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </a>
                <a
                  href="#/user/blog"
                  className="text-[11px] lg:text-xs xl:text-sm font-light tracking-[0.08em] xl:tracking-[0.15em] uppercase transition-colors duration-300 relative group whitespace-nowrap flex-shrink-0"
                  style={{ fontFamily: 'var(--font-heading-family)' }}
                >
                  Social
                  <span className="absolute -bottom-1 left-0 w-0 h-px transition-all duration-500 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </a>
              </nav>
              
              {/* Right Side Icons - Desktop: Search, Wishlist, Socials, Cart, Account | Mobile/Tablet: Account, Cart */}
              <div className="flex !flex-nowrap flex-shrink-0 items-center gap-3 lg:gap-4 xl:gap-6" style={{ color: 'var(--nf-header-link)' }}>
                {/* Desktop: Search Icon */}
                <button 
                  onClick={() => {
                    const event = new CustomEvent('open-search')
                    window.dispatchEvent(event)
                  }}
                  className="hidden md:flex w-8 h-8 items-center justify-center transition-colors duration-300 relative group"
                  aria-label="Search"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-px transition-all duration-300 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </button>
                
                {/* Desktop: Wishlist Icon */}
                <button 
                  onClick={() => window.location.hash = '#/user/wishlist'}
                  className="hidden md:flex w-8 h-8 items-center justify-center transition-colors duration-300 relative group"
                  aria-label="Wishlist"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  {wishlistItems.length > 0 && (
                    <span className="absolute -top-1 -right-1 text-[10px] font-light rounded-full w-4 h-4 flex items-center justify-center" style={{ fontFamily: 'sans-serif', backgroundColor: 'var(--nf-menu-bg)', color: 'var(--nf-menu-text)' }}>
                      {wishlistItems.length}
                    </span>
                  )}
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-px transition-all duration-300 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </button>
                
                {/* Account Icon - Visible on all screens */}
                <button
                  onClick={() => window.location.hash = isAuthenticated ? '#/user/profile' : '#/user/login'}
                  className="w-8 h-8 flex items-center justify-center transition-colors duration-300 relative group overflow-hidden rounded-full"
                  aria-label="Account"
                  style={{ touchAction: 'manipulation' }}
                >
                  {isAuthenticated && user ? (
                    <ProfileAvatar
                      profilePhoto={user.profile_photo}
                      name={user.name}
                      size="nav"
                      className="border border-slate-200"
                    />
                  ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  )}
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-px transition-all duration-300 group-hover:w-full hidden md:block" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </button>
                
                {/* Cart Icon - Hidden on mobile, visible on desktop */}
                <button
                  onClick={() => window.location.hash = '#/user/cart'}
                  className="hidden md:flex w-8 h-8 items-center justify-center transition-colors duration-300 relative group"
                  aria-label="Cart"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  {cartItems.length > 0 && (
                    <span className="absolute -top-1 -right-1 text-[10px] font-semibold rounded-full w-5 h-5 flex items-center justify-center" style={{ fontFamily: 'sans-serif', backgroundColor: 'var(--nf-header-badge-bg)', color: '#FFFFFF' }}>
                      {cartItems.length}
                    </span>
                  )}
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-px transition-all duration-300 group-hover:w-full" style={{ backgroundColor: 'var(--nf-header-link)' }}></span>
                </button>
              </div>
            </div>
          </header>
          {/* Reserves the header's full (uncompacted) height so content never jumps */}
          <div aria-hidden="true" className="h-16 sm:h-20" />

          {/* Mobile Menu - Premium Design */}
          {showMobileMenu && (
            <div
              className="md:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
              onClick={() => {
                setShowMobileMenu(false)
                setShowMobileCollections(false)
              }}
            >
              <div
                className="fixed top-20 left-0 right-0 bottom-0 shadow-2xl overflow-y-auto"
                style={{ maxHeight: 'calc(100vh - 80px)', backgroundColor: 'var(--nf-menu-bg)' }}
              >
                <nav className="flex flex-col px-6 py-12" style={{ backgroundColor: 'var(--nf-menu-bg)' }}>
                  <a 
                    href="#/user/" 
                    className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 transition-colors duration-300"
                    style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                    onClick={() => setShowMobileMenu(false)}
                  >
                    Home
                  </a>
                  <a
                    href="#/user/shop"
                    className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 transition-colors duration-300"
                    style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                    onClick={() => setShowMobileMenu(false)}
                  >
                    Shop
                  </a>
                  <div>
                    <button
                      className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 w-full flex items-center justify-between transition-colors duration-300"
                      style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setShowMobileCollections((prev) => !prev)
                      }}
                    >
                      Collections
                      <svg 
                        className={`w-4 h-4 transform transition-transform duration-300 ${showMobileCollections ? 'rotate-180' : ''}`} 
                        fill="none" 
                        stroke="currentColor" 
                        viewBox="0 0 24 24"
                        style={{ color: 'var(--nf-menu-text)' }}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {showMobileCollections && (
                      <div className="bg-slate-50" onClick={(e) => e.stopPropagation()}>
                        <a 
                          href="#/user/face" 
                          className="block py-3 px-8 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent"
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-menu-text)' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            setShowMobileMenu(false)
                            setShowMobileCollections(false)
                          }}
                        >
                          Face Care
                        </a>
                        <a 
                          href="#/user/hair" 
                          className="block py-3 px-8 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent"
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-menu-text)' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            setShowMobileMenu(false)
                            setShowMobileCollections(false)
                          }}
                        >
                          Hair Care
                        </a>
                        <a 
                          href="#/user/body" 
                          className="block py-3 px-8 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent"
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-menu-text)' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            setShowMobileMenu(false)
                            setShowMobileCollections(false)
                          }}
                        >
                          Body Care
                        </a>
                        <a 
                          href="#/user/combos" 
                          className="block py-3 px-8 text-xs font-light tracking-[0.1em] uppercase transition-all duration-300 border-l-2 border-transparent border-b border-slate-100"
                          style={{ letterSpacing: '0.1em', color: 'var(--nf-menu-text)' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            setShowMobileMenu(false)
                            setShowMobileCollections(false)
                          }}
                        >
                          Combos
                        </a>
                      </div>
                    )}
                  </div>
                  {/* Shop by Concern */}
                  {navConcerns.length > 0 ? (
                    <div>
                      <button
                        className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 w-full flex items-center justify-between transition-colors duration-300"
                        style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                        aria-expanded={showMobileConcerns}
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setShowMobileConcerns((prev) => !prev)
                        }}
                      >
                        Shop by Concern
                        <svg className={`w-4 h-4 transform transition-transform duration-300 ${showMobileConcerns ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--nf-menu-text)' }}>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                      {showMobileConcerns && (
                        <div className="border-b border-slate-100 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="grid grid-cols-2 gap-2">
                            {navConcerns.map((c) => (
                              <a
                                key={c.slug}
                                href={`#/user/concern/${c.slug}`}
                                className="flex !flex-nowrap items-center gap-2.5 rounded-lg border px-2.5 py-2"
                                style={{ borderColor: 'var(--nf-border)', color: 'var(--nf-menu-text)' }}
                                onClick={() => { setShowMobileMenu(false); setShowMobileConcerns(false) }}
                              >
                                <ConcernThumb concern={c} className="h-9 w-9" textClass="text-sm" />
                                <span className="min-w-0 text-xs leading-tight">{c.name}</span>
                              </a>
                            ))}
                          </div>
                          <a
                            href="#/user/concerns"
                            className="mt-3 block text-xs font-medium tracking-[0.1em] uppercase"
                            style={{ letterSpacing: '0.1em', color: 'var(--nf-primary)' }}
                            onClick={() => { setShowMobileMenu(false); setShowMobileConcerns(false) }}
                          >
                            Explore all concerns →
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <a
                      href="#/user/concerns"
                      className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 transition-colors duration-300"
                      style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                      onClick={() => setShowMobileMenu(false)}
                    >
                      Shop by Concern
                    </a>
                  )}
                  <a
                    href="#/user/ingredients"
                    className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 transition-colors duration-300"
                    style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                    onClick={() => setShowMobileMenu(false)}
                  >
                    Ingredients
                  </a>
                  <a
                    href="#/user/blog"
                    className="py-4 text-sm font-light tracking-[0.15em] uppercase border-b border-slate-100 transition-colors duration-300"
                    style={{ letterSpacing: '0.15em', fontFamily: 'var(--font-heading-family)', color: 'var(--nf-menu-text)' }}
                    onClick={() => setShowMobileMenu(false)}
                  >
                    NEFOL Social
                  </a>
                </nav>
              </div>
            </div>
          )}

        <div className="main-content-wrapper">
          {routerWithSuspense}
        </div>

      {/* Random quote banner as the last section of every page (kept out of checkout to avoid distraction) */}
      {currentPath !== '/user/checkout' && <QuoteBanner routeKey={currentPath} />}

      <SiteFooter />

      {/* Global toast: Added to cart card, or a short note */}
      <CartToast toast={cartToast} onClose={dismissToast} />

      {/* Search Modal */}
      {showSearch && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20">
          <div
            className="w-full max-w-2xl rounded-xl p-6 shadow-2xl"
            style={{ backgroundColor: 'var(--color-card-bg)', color: 'var(--color-text-body)' }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold" style={{ color: 'var(--color-text-body)', fontFamily: 'var(--font-heading-family)' }}>
                Search Products
              </h2>
              <button
                onClick={() => setShowSearch(false)}
                className="text-2xl"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSearch} className="mb-6">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search for products, ingredients, or categories..."
                  className="flex-1 rounded-lg px-4 py-3"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-lg px-6 py-3 font-semibold transition-colors"
                  style={{
                    backgroundColor: 'var(--color-button-primary-bg)',
                    color: 'var(--color-button-primary-text)',
                  }}
                >
                  Search
                </button>
              </div>
            </form>
            <div className="text-center" style={{ color: 'var(--color-text-body)' }}>
              <p>Search functionality will be implemented with backend integration</p>
            </div>
          </div>
        </div>
      )}

      {/* Join Us modal — Collab vs Affiliate */}
      <JoinUsModal
        isOpen={showJoinUs}
        onClose={() => setShowJoinUs(false)}
        onSelectCollab={() => { setShowJoinUs(false); navigate('#/user/collab') }}
        onSelectAffiliate={() => {
          setShowJoinUs(false)
          sessionStorage.setItem('affiliate_referrer', 'home')
          navigate('#/user/collab?tab=affiliate')
        }}
        affiliateUnlocked={affiliateUnlocked}
      />

          {(() => {
            const isBlogPage = currentPath === '/user/blog' || currentPath.startsWith('/user/blog/')
            const isBlogRequestForm = currentPath === '/user/blog/request'
            // The chat only opens from the blog menu; elsewhere it would start a session nobody can reach
            return isBlogPage && !isBlogRequestForm && !nefolSocialBanned ? (
              <>
                <BlogFAB />
                <LiveChatWidget />
              </>
            ) : null
          })()}
          <SearchButton />
          <BottomNavigation routePath={currentPath} />
          <SwipeNavigation />
          <DiscountPopup />
        </>
      )}
    </div>
  )
}

// Lightweight hash-based router to avoid external deps - lazy load all pages
const Shop = lazy(() => import('./pages/Shop'))
const Skincare = lazy(() => import('./pages/Skincare'))
const Ingredients = lazy(() => import('./pages/Ingredients'))
const IngredientDetail = lazy(() => import('./pages/IngredientDetail'))
const Blog = lazy(() => import('./pages/Blog'))
const BlogDetail = lazy(() => import('./pages/BlogDetail'))
const BlogCommentPage = lazy(() => import('./pages/BlogCommentPage'))
const BlogActivityPage = lazy(() => import('./pages/BlogActivityPage'))
const BlogExplorePage = lazy(() => import('./pages/BlogExplorePage'))
const AskCommunityPage = lazy(() => import('./pages/AskCommunityPage'))
const AskCommunityNewPage = lazy(() => import('./pages/AskCommunityNewPage'))
const AskCommunityThreadPage = lazy(() => import('./pages/AskCommunityThreadPage'))
const NefolSocialSettings = lazy(() => import('./pages/NefolSocialSettings'))
const MyBlogsPage = lazy(() => import('./pages/MyBlogsPage'))
const BlogRequestForm = lazy(() => import('./pages/BlogRequestForm'))
const ImageEditorPage = lazy(() => import('./pages/ImageEditorPage'))
const Contact = lazy(() => import('./pages/Contact'))
const ProductPage = lazy(() => import('./pages/Product'))
const CategoryPage = lazy(() => import('./pages/Category'))
const Affiliate = lazy(() => import('./pages/Affiliate'))
const Reports = lazy(() => import('./pages/Reports'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Confirmation = lazy(() => import('./pages/Confirmation'))
const OffersPage = lazy(() => import('./pages/Offers'))
const BestSellersPage = lazy(() => import('./pages/BestSellers'))
const GiftingPage = lazy(() => import('./pages/Gifting'))
const StoreLocatorPage = lazy(() => import('./pages/StoreLocator'))
const ShadeFinderPage = lazy(() => import('./pages/ShadeFinder'))
const SkinQuizPage = lazy(() => import('./pages/SkinQuiz'))
const TrackOrderPage = lazy(() => import('./pages/TrackOrder'))
const SustainabilityPage = lazy(() => import('./pages/Sustainability'))
const PressMediaPage = lazy(() => import('./pages/PressMedia'))
const Forms = lazy(() => import('./pages/Forms'))
const NefolSocialBannedPage = lazy(() => import('./pages/NefolSocialBannedPage'))

// Loading fallback component - minimal to avoid showing during page transitions
const PageLoader = () => null

/** Isolation: visible label when `CREATOR_PROGRAM_ROUTES_STUB` replaces real creator/collab pages. */
function CreatorProgramRouteStub({ label }: { label: string }) {
  return (
    <div
      className="p-8 text-center text-base text-slate-800"
      data-creator-program-stub
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      Creator Program stub — {label}
    </div>
  )
}

interface RouterViewProps {
  affiliateId?: string | null
  currentPath: string
  /** Full `#/...` for blog chrome (query params); from `useHashRouter`. */
  currentHash: string
  navigate: (path: string) => void
}

/** No hooks — may bypass entire `RouterView` for dashboard bisect only. */
function RouterViewEntry({ affiliateId, currentPath, currentHash, navigate }: RouterViewProps) {
  if (ROUTER_VIEW_DASHBOARD_HARD_STOP && currentPath === '/user/blog/dashboard') {
    return (
      <div
        className="p-6 text-slate-800"
        data-router-view-dashboard-hard-stop
        style={{ fontFamily: 'system-ui, sans-serif' }}
      >
        RouterView hard stop — /user/blog/dashboard (RouterView never mounted)
      </div>
    )
  }
  return (
    <RouterView
      affiliateId={affiliateId}
      currentPath={currentPath}
      currentHash={currentHash}
      navigate={navigate}
    />
  )
}

function RouterView({ affiliateId, currentPath, currentHash, navigate }: RouterViewProps) {
  const { isAuthenticated } = useAuth()
  const { loading: banLoading, blocked: socialBanned } = useNefolSocialBan()
  const RequiredAuth = (component: JSX.Element): JSX.Element | null => {
    if (!isAuthenticated) {
      if (!currentHash.startsWith('#/user/login')) {
        sessionStorage.setItem('post_login_redirect', currentHash)
        navigate('#/user/login')
      }
      return null
    }
    return component
  }

  // Scroll to top whenever the route changes
  React.useEffect(() => {
    if (ROUTER_VIEW_SKIP_DASHBOARD_TRACK_SCROLL && currentPath === '/user/blog/dashboard') {
      return
    }
    // Defer past layout; synchronous scroll inside hash/route churn has caused Safari stack issues.
    const id = window.requestAnimationFrame(() => {
      safeWindowScrollTo({ top: 0, left: 0, behavior: 'auto' })
      if (document.documentElement) {
        document.documentElement.scrollTop = 0
      }
      if (document.body) {
        document.body.scrollTop = 0
      }
    })
    return () => window.cancelAnimationFrame(id)
  }, [currentPath])
  
  // Track page views whenever the route changes
  React.useEffect(() => {
    if (ROUTER_VIEW_SKIP_DASHBOARD_TRACK_SCROLL && currentPath === '/user/blog/dashboard') {
      return
    }
    const path = currentHash.replace('#', '') || '/user/'
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      userSocketService.trackPageView(path)
    })
    return () => {
      cancelled = true
    }
  }, [currentPath, currentHash])
  
  const pathWithoutQuery = currentPath

  const onNefolSocial = isNefolSocialRoute(pathWithoutQuery)
  if (isAuthenticated && onNefolSocial && banLoading) {
    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center bg-[color:var(--nf-surface-soft)]">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-[color:var(--nf-heading)] border-t-transparent"
          aria-label="Loading"
        />
      </div>
    )
  }
  if (isAuthenticated && onNefolSocial && socialBanned) {
    return <NefolSocialBannedPage />
  }

  /** Dashboard path only: strip BlogLayout + ErrorBoundary (Safari bisect). */
  if (CREATOR_DASHBOARD_SKIP_BLOG_LAYOUT && pathWithoutQuery === '/user/blog/dashboard') {
    if (CREATOR_PROGRAM_ROUTES_STUB) {
      return (
        <div
          className="min-h-screen w-full bg-white p-6 text-slate-800"
          data-dashboard-no-blog-layout
        >
          <CreatorProgramRouteStub label="blog dashboard (no BlogLayout)" />
        </div>
      )
    }
    if (CREATOR_DASHBOARD_ULTRA_MINIMAL) {
      return (
        <div
          className="min-h-screen w-full bg-white p-6 text-center text-base text-slate-800"
          data-dashboard-ultra-minimal
          style={{ fontFamily: 'system-ui, sans-serif' }}
        >
          Ultra minimal dashboard route — no CreatorDashboard, no Suspense, no lazy chunk
        </div>
      )
    }
    return (
      <div className="min-h-screen w-full bg-white" data-dashboard-no-blog-layout>
        <CreatorDashboard />
      </div>
    )
  }

  if (CREATOR_PROGRAM_ROUTES_STUB) {
    const p = pathWithoutQuery
    if (p === '/user/blog/dashboard') {
      return (
        <BlogLayout currentHash={currentHash}>
          <ErrorBoundary name="CreatorDashboard">
            <CreatorProgramRouteStub label="blog dashboard" />
          </ErrorBoundary>
        </BlogLayout>
      )
    }
    if (p === '/user/collab') {
      return (
        <BlogLayout currentHash={currentHash}>
          <CreatorProgramRouteStub label="Collab" />
        </BlogLayout>
      )
    }
    if (p === '/user/affiliate-partner' || p === '/user/referral-history') {
      return (
        <BlogLayout currentHash={currentHash}>
          {RequiredAuth(
            <CreatorProgramRouteStub
              label={p === '/user/affiliate-partner' ? 'affiliate-partner' : 'referral-history'}
            />
          )}
        </BlogLayout>
      )
    }
  }

  if (currentPath.startsWith('/user/product/')) return <ProductPage />
  if (currentPath.startsWith('/p/')) return <ProductPage />
  if (currentPath.startsWith('/user/category/')) return <CategoryPage />
  if (pathWithoutQuery.startsWith('/user/concern/')) {
    const concernSlug = decodeURIComponent(pathWithoutQuery.slice('/user/concern/'.length).split('/')[0] || '')
    return <ConcernPage slug={concernSlug} />
  }
  if (pathWithoutQuery === '/user/blog/edit-image') return RequiredAuth(<ImageEditorPage />)
  if (pathWithoutQuery === '/user/blog/activity') return <BlogLayout currentHash={currentHash}><BlogActivityPage /></BlogLayout>
  if (pathWithoutQuery === '/user/blog/explore') return <BlogLayout currentHash={currentHash}><BlogExplorePage /></BlogLayout>
  if (pathWithoutQuery === '/user/blog/ask-community') {
    return <BlogLayout currentHash={currentHash}><AskCommunityPage /></BlogLayout>
  }
  if (pathWithoutQuery === '/user/blog/ask-community/new') {
    return RequiredAuth(<BlogLayout currentHash={currentHash}><AskCommunityNewPage /></BlogLayout>)
  }
  // Thread by title slug (/questions/<slug>) or legacy numeric ID
  const askCommunityThreadMatch = pathWithoutQuery.match(/^\/user\/blog\/ask-community\/([^/]+)$/)
  if (askCommunityThreadMatch) {
    return (
      <BlogLayout currentHash={currentHash}>
        <AskCommunityThreadPage key={askCommunityThreadMatch[1]} questionRef={askCommunityThreadMatch[1]} />
      </BlogLayout>
    )
  }
  if (pathWithoutQuery === '/user/blog/dashboard') {
    return (
      <BlogLayout currentHash={currentHash}>
        <ErrorBoundary name="CreatorDashboard">
          <CreatorDashboard />
        </ErrorBoundary>
      </BlogLayout>
    )
  }
  if (pathWithoutQuery === '/user/blog/my-blogs') return RequiredAuth(<BlogLayout currentHash={currentHash}><MyBlogsPage /></BlogLayout>)
  if (pathWithoutQuery === '/user/blog/settings') return <BlogLayout currentHash={currentHash}><NefolSocialSettings /></BlogLayout>
  if (/^\/user\/blog\/[^/]+\/comment\/[^/]+/.test(pathWithoutQuery)) {
    return (
      <BlogLayout currentHash={currentHash}>
        <BlogCommentPage />
      </BlogLayout>
    )
  }

  if (
    currentPath.startsWith('/user/blog/') &&
    currentPath !== '/user/blog' &&
    pathWithoutQuery !== '/user/blog/request' &&
    !pathWithoutQuery.startsWith('/user/blog/ask-community')
  ) {
    return (
      <BlogLayout currentHash={currentHash}>
        <BlogDetail />
      </BlogLayout>
    )
  }
  if (currentPath.startsWith('/user/author/') && currentPath !== '/user/author/onboarding') {
    return (
      <BlogLayout currentHash={currentHash}>
        <AuthorProfile />
      </BlogLayout>
    )
  }
  if (pathWithoutQuery === '/user/author/onboarding') return RequiredAuth(<BlogLayout currentHash={currentHash}><AuthorOnboarding /></BlogLayout>)
  if (currentPath.startsWith('/user/ingredients/') && currentPath !== '/user/ingredients') {
    return <IngredientDetail />
  }
  if (currentPath.startsWith('/user/confirmation')) return <Confirmation />
  if (currentPath.startsWith('/user/order/')) return <OrderDetails />
  if (currentPath.startsWith('/user/cancel-order/')) return <CancelOrder />
  
  switch (pathWithoutQuery) {
    case '/user/product':
    case '/user/':
    case '/user':
      return <Home />
    case '/user/shop': return <Shop />
    case '/user/concerns': return <ConcernsIndexPage />
    case '/user/skincare': return <Skincare />
    case '/user/ingredients': return <Ingredients />
    case '/user/blog': return <BlogLayout currentHash={currentHash}><Blog /></BlogLayout>
    case '/user/blog/request': return RequiredAuth(<BlogRequestForm />)
    case '/user/contact': return <Contact />
    case '/user/checkout': return <Checkout affiliateId={affiliateId} />
    case '/user/collab':
      return (
        <BlogLayout currentHash={currentHash}>
          <Collab />
        </BlogLayout>
      )
    case '/user/affiliate':
      return <BlogLayout currentHash={currentHash}>{RequiredAuth(<Affiliate />)}</BlogLayout>
    case '/user/affiliate-partner':
      return (
        <BlogLayout currentHash={currentHash}>
          {RequiredAuth(<Collab initialProgramTab="revenue" />)}
        </BlogLayout>
      )
    case '/user/referral-history':
      return (
        <BlogLayout currentHash={currentHash}>
          {RequiredAuth(<Collab initialProgramTab="revenue" />)}
        </BlogLayout>
      )

    case '/user/reports': return <Reports />
    case '/user/profile': return <Profile />
    case '/user/nefol-coins': return <NefolCoins />
    case '/user/coin-withdrawal': return <CoinWithdrawal />
    case '/user/user-orders': return <UserOrders />
    case '/user/saved-cards': return <SavedCards />
    case '/user/manage-address': return <ManageAddress />
    case '/user/wishlist': return <Wishlist />
    case '/user/login': return <LoginPage />
    case '/user/signup': return <SignupPage />
    case '/user/about': return <AboutUs />
    case '/user/faq': return <FAQ />
    case '/user/blue-tea-benefits': return <BlueTeaBenefits />
    case '/user/usp': return <USP />
    case '/user/privacy-policy': return <PrivacyPolicy />
    case '/user/refund-policy': return <RefundPolicy />
    case '/user/shipping-policy': return <ShippingPolicy />
    case '/user/terms-of-service': return <TermsOfService />
    case '/user/creator-agreement': return <CreatorAgreement />
    case '/user/face': return <Face />
    case '/user/body': return <Body />
    case '/user/hair': return <Hair />
    case '/user/orders': return <Orders />
    case '/user/account': return <Account />
    case '/user/community': return <Community />
    case '/user/notifications': return <Notifications />
    case '/user/privacy-security': return <PrivacySecurity />
    case '/user/payment-methods': return <PaymentMethods />
    case '/user/loyalty-rewards': return <LoyaltyRewards />
    case '/user/combos': return <Combos />
    case '/user/gifting': return <GiftingPage />
    case '/user/cart': return <Cart />
    case '/user/search': return <SearchPage />
    case '/user/reset-password': return <ResetPasswordPage />
    case '/user/offers': return <OffersPage />
    case '/user/best-sellers': return <BestSellersPage />
    case '/user/store-locator': return <StoreLocatorPage />
    case '/user/shade-finder': return <ShadeFinderPage />
    case '/user/skin-quiz': return <SkinQuizPage />
    case '/user/track-order': return <TrackOrderPage />
    case '/user/sustainability': return <SustainabilityPage />
    case '/user/press': return <PressMediaPage />
    case '/user/forms': return <Forms />
    default:
      return <Home />
  }
}

export default function App() {
  if (ROUTE_SHELL_ISOLATION) {
    return (
      <AuthProvider>
        <NefolSocialBanProvider>
          <CartProvider>
            <WishlistProvider>
              <div className="p-8 text-center text-lg text-slate-800">Hello</div>
            </WishlistProvider>
          </CartProvider>
        </NefolSocialBanProvider>
      </AuthProvider>
    )
  }

  if (APPCONTENT_STUB) {
    return (
      <AuthProvider>
        <NefolSocialBanProvider>
          <CartProvider>
            <WishlistProvider>
              <div className="p-8 text-center text-lg text-slate-800">Hello from AppContent</div>
            </WishlistProvider>
          </CartProvider>
        </NefolSocialBanProvider>
      </AuthProvider>
    )
  }

  return (
    <AuthProvider>
      <NefolSocialBanProvider>
        <CartProvider>
          <WishlistProvider>
            <AppContent />
          </WishlistProvider>
        </CartProvider>
      </NefolSocialBanProvider>
    </AuthProvider>
  )
}
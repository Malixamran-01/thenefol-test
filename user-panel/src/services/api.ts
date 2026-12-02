/**
 * Comprehensive API Service Layer for NEFOL User Panel
 * This service handles all backend communication with proper error handling,
 * authentication, and data transformation.
 */

import { getApiBase } from '../utils/apiBase'

// Types
export interface User {
  id: number
  name: string
  email: string
  phone: string
  address: {
    street: string
    area?: string
    landmark?: string
    city: string
    state: string
    zip: string
    address_type?: 'home' | 'work' | 'other'
  }
  profile_photo?: string
  loyalty_points: number
  total_orders: number
  member_since: string
  is_verified: boolean
  email_edited?: boolean
  phone_edited?: boolean
}

export interface Product {
  id: number
  slug: string
  title: string
  category: string
  price: string
  list_image: string
  description: string
  details: any
  created_at: string
  updated_at: string
}

export interface Order {
  id: number
  order_number: string
  customer_name: string
  customer_email: string
  shipping_address: any
  billing_address?: any
  items: any[]
  subtotal: number
  shipping: number
  tax: number
  total: number
  status: string
  payment_method: string
  payment_type: string
  created_at: string
  tracking_number?: string
  estimated_delivery?: string
}

export interface Review {
  id: number
  order_id: string
  product_id: number
  /** Not returned by the public reviews endpoint (kept private) */
  customer_email?: string
  customer_name: string
  rating: number
  title: string
  review_text: string
  images: any[]
  is_verified: boolean
  is_featured: boolean
  /** Reviewer's profile photo when the review email belongs to an account that set one */
  customer_avatar?: string | null
  points_awarded: number
  status: string
  created_at: string
}

export interface Discount {
  id: number
  name: string
  code: string
  type: 'percentage' | 'fixed' | 'free_shipping'
  value: number
  min_amount: number
  max_amount: number
  usage_limit: number
  valid_from: string
  valid_until: string
  is_active: boolean
}

// API Configuration - get at runtime to ensure correct URL based on current hostname
const getApiBaseUrl = () => getApiBase()

// Author profile/cover image upload limits (matches backend)
export const PROFILE_IMAGE_MAX = 500 * 1024 // 500KB
export const COVER_IMAGE_MAX = 2 * 1024 * 1024 // 2MB
export const IMAGE_MIN = 1024 // 1KB

/** Upload author profile image (1KB–500KB). Use for avatars. */
export async function uploadAuthorProfileImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Profile image must be JPG, PNG, GIF or WebP.')
  if (file.size < IMAGE_MIN) throw new Error('Profile image must be at least 1KB.')
  if (file.size > PROFILE_IMAGE_MAX) throw new Error('Profile image must be 500KB or smaller.')
  const formData = new FormData()
  formData.append('file', file)
  const token = localStorage.getItem('token')
  const res = await fetch(`${getApiBaseUrl()}/api/upload/profile-image`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || data.message || 'Upload failed')
  return data?.url || data?.data?.url || ''
}

/** Upload author cover image (1KB–2MB). Use for banners. */
export async function uploadAuthorCoverImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Cover image must be JPG, PNG, GIF or WebP.')
  if (file.size < IMAGE_MIN) throw new Error('Cover image must be at least 1KB.')
  if (file.size > COVER_IMAGE_MAX) throw new Error('Cover image must be 2MB or smaller.')
  const formData = new FormData()
  formData.append('file', file)
  const token = localStorage.getItem('token')
  const res = await fetch(`${getApiBaseUrl()}/api/upload/cover-image`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || data.message || 'Upload failed')
  return data?.url || data?.data?.url || ''
}

// Utility functions
const getAuthHeaders = () => {
  const token = localStorage.getItem('token')
  return {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  }
}

const handleResponse = async (response: Response) => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
    const error = new Error(errorData.error || errorData.message || `HTTP ${response.status}`) as any
    error.status = response.status
    error.response = { status: response.status, data: errorData }
    throw error
  }
  return response.json()
}

// Authentication API
export const authAPI = {
  async login(email: string, password: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    return handleResponse(response)
  },

  async signup(userData: {
    name: string
    email: string
    password: string
    phone: string
    address: any
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    })
    return handleResponse(response)
  },

  async sendOTP(phone: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    })
    return handleResponse(response)
  },

  async verifyOTPSignup(data: {
    phone: string
    otp: string
    name: string
    email?: string
    address?: any
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/verify-otp-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async sendOTPLogin(phone: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/send-otp-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    })
    return handleResponse(response)
  },

  async verifyOTPLogin(data: {
    phone: string
    otp: string
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/verify-otp-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async requestPasswordReset(data: { phone?: string; email?: string }) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/request-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async resetPassword(data: { email: string; token: string; newPassword: string }) {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async logout() {
    // Clear local storage
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }
}

// User Profile API
export const userAPI = {
  async getProfile(): Promise<User> {
    const response = await fetch(`${getApiBaseUrl()}/api/users/profile`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async updateProfile(data: Partial<User>): Promise<User> {
    const response = await fetch(`${getApiBaseUrl()}/api/users/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async getSavedCards() {
    const response = await fetch(`${getApiBaseUrl()}/api/users/saved-cards`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getAddresses() {
    const response = await fetch(`${getApiBaseUrl()}/api/users/addresses`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async createAddress(addressData: any) {
    const response = await fetch(`${getApiBaseUrl()}/api/users/addresses`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(addressData)
    })
    return handleResponse(response)
  },

  async updateAddress(addressId: number, addressData: any) {
    const response = await fetch(`${getApiBaseUrl()}/api/users/addresses/${addressId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(addressData)
    })
    return handleResponse(response)
  },

  async deleteAddress(addressId: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/users/addresses/${addressId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async setDefaultAddress(addressId: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/users/addresses/${addressId}/default`, {
      method: 'PUT',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

// Products API
export const productsAPI = {
  async getAll(): Promise<Product[]> {
    const response = await fetch(`${getApiBaseUrl()}/api/products`)
    return handleResponse(response)
  },

  async getBySlug(slug: string): Promise<Product> {
    const response = await fetch(`${getApiBaseUrl()}/api/products/slug/${slug}`)
    return handleResponse(response)
  },

  async getById(id: number): Promise<Product> {
    const response = await fetch(`${getApiBaseUrl()}/api/products/${id}`)
    return handleResponse(response)
  },

  async getByCategory(category: string): Promise<Product[]> {
    const response = await fetch(`${getApiBaseUrl()}/api/products/category/${category}`)
    return handleResponse(response)
  },

  async search(query: string): Promise<Product[]> {
    const response = await fetch(`${getApiBaseUrl()}/api/products/search?q=${encodeURIComponent(query)}`)
    return handleResponse(response)
  }
}

// Cart API (Backend Integration)
export type CartSegmentPricing = {
  segment_id: number | null
  segment_name: string | null
  discount_percent: number
  discount_amount: number
  /** Admin must enable per segment; otherwise 0% at checkout */
  segment_discount_enabled?: boolean
  min_lifetime_spend: number | null
  min_orders: number | null
}

export type CartResponse = {
  items: any[]
  segment_pricing: CartSegmentPricing | null
}

function normalizeCartResponse(raw: unknown): CartResponse {
  if (Array.isArray(raw)) {
    return { items: raw, segment_pricing: null }
  }
  if (raw && typeof raw === 'object' && Array.isArray((raw as CartResponse).items)) {
    const o = raw as CartResponse
    return {
      items: o.items,
      segment_pricing: o.segment_pricing ?? null,
    }
  }
  return { items: [], segment_pricing: null }
}

export const cartAPI = {
  async getCart(): Promise<CartResponse> {
    const response = await fetch(`${getApiBaseUrl()}/api/cart`, {
      headers: getAuthHeaders()
    })
    const data = await handleResponse(response)
    return normalizeCartResponse(data)
  },

  async addToCart(productId: number, quantity: number = 1) {
    console.log('🌐 API: Adding to cart', { productId, quantity, headers: getAuthHeaders() })
    const response = await fetch(`${getApiBaseUrl()}/api/cart`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ product_id: productId, quantity })
    })
    console.log('🌐 API: Cart response status:', response.status)
    return handleResponse(response)
  },

  async updateCartItem(cartItemId: number, quantity: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/cart/${cartItemId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ quantity })
    })
    return handleResponse(response)
  },

  async removeFromCart(cartItemId: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/cart/${cartItemId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async clearCart() {
    const response = await fetch(`${getApiBaseUrl()}/api/cart`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

// Wishlist API
export const wishlistAPI = {
  async getWishlist() {
    const response = await fetch(`${getApiBaseUrl()}/api/wishlist`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async addToWishlist(productId: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/wishlist`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ product_id: productId })
    })
    return handleResponse(response)
  },

  async removeFromWishlist(productId: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/wishlist/${productId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

// Orders API
export const ordersAPI = {
  async getAll(): Promise<Order[]> {
    // Try user-specific endpoint first (for regular users)
    try {
      const userResponse = await fetch(`${getApiBaseUrl()}/api/user/orders`, {
        headers: getAuthHeaders()
      })
      if (userResponse.ok) {
        return handleResponse(userResponse)
      }
    } catch (err) {
      // If user endpoint fails, fall back to admin endpoint
    }
    
    // Fall back to admin endpoint (for staff/admin)
    const response = await fetch(`${getApiBaseUrl()}/api/orders`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getById(orderId: string): Promise<Order> {
    const response = await fetch(`${getApiBaseUrl()}/api/orders/${orderId}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async createOrder(orderData: {
    order_number?: string // Optional - backend will auto-generate if not provided
    customer_name: string
    customer_email: string
    shipping_address: any
    items: any[]
    subtotal: number
    shipping: number
    tax: number
    total: number
    payment_method: string
    payment_type: string
    status: string
    affiliate_id?: string | null
    discount_code?: string | null
    discount_amount?: number
    coins_used?: number
    billing_address?: any
    /** Informational; server recomputes from logged-in user + subtotal */
    segment_discount?: number
    customer_segment_label?: string | null
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/orders`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(orderData)
    })
    return handleResponse(response)
  },

  async updateOrderStatus(orderId: string, status: string, additionalData?: any) {
    const response = await fetch(`${getApiBaseUrl()}/api/orders/${orderId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, ...additionalData })
    })
    return handleResponse(response)
  },

  async updatePaymentCancelled(orderNumber: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/user/orders/${orderNumber}/payment-cancelled`, {
      method: 'PUT',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

// Reviews API
export const reviewsAPI = {
  async getProductReviews(productId: number): Promise<Review[]> {
    // Validate productId before making API call
    if (!productId || typeof productId !== 'number' || productId <= 0) {
      console.warn('Invalid productId provided to getProductReviews:', productId)
      return Promise.resolve([])
    }
    
    const response = await fetch(`${getApiBaseUrl()}/api/product-reviews/product/${productId}`)
    return handleResponse(response)
  },

  async getTestimonials(): Promise<any[]> {
    const response = await fetch(`${getApiBaseUrl()}/api/testimonials`)
    return handleResponse(response)
  },

  async createReview(reviewData: {
    order_id?: string
    product_id: number
    customer_email: string
    customer_name: string
    rating: number
    title?: string
    review_text?: string
    images?: any[]
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/product-reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reviewData)
    })
    return handleResponse(response)
  },

  async createProductReview(reviewData: {
    order_id?: string
    product_id: number
    customer_email: string
    customer_name: string
    rating: number
    title?: string
    review_text?: string
    images?: any[]
  }) {
    return this.createReview(reviewData)
  },

  async updateReviewStatus(reviewId: number, status: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/product-reviews/${reviewId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status })
    })
    return handleResponse(response)
  }
}

// Discounts API
export const discountsAPI = {
  async getAll(): Promise<Discount[]> {
    const response = await fetch(`${getApiBaseUrl()}/api/discounts`)
    return handleResponse(response)
  },

  async applyDiscount(code: string, amount: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/discounts/apply`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ code, amount })
    })
    return handleResponse(response)
  }
}

// Payment API
export const paymentAPI = {
  async getPaymentGateways() {
    const response = await fetch(`${getApiBaseUrl()}/api/payment/gateways`)
    return handleResponse(response)
  },

  async createPaymentGateway(gatewayData: any) {
    const response = await fetch(`${getApiBaseUrl()}/api/payment/gateways`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(gatewayData)
    })
    return handleResponse(response)
  },

  // Razorpay APIs
  async createRazorpayOrder(orderData: {
    amount: number
    currency?: string
    order_number: string
    customer_name: string
    customer_email: string
    customer_phone: string
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/payment/razorpay/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    })
    return handleResponse(response)
  },

  async verifyRazorpayPayment(paymentData: {
    razorpay_order_id: string
    razorpay_payment_id: string
    razorpay_signature: string
    order_number: string
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/payment/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(paymentData)
    })
    return handleResponse(response)
  }
}

// Analytics API
export const analyticsAPI = {
  async getPersonalizedContent() {
    const response = await fetch(`${getApiBaseUrl()}/api/ai-personalization/content`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getCashbackBalance() {
    const response = await fetch(`${getApiBaseUrl()}/api/cashback/balance`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

// Cancellations API
export const cancellationsAPI = {
  async requestCancellation(data: {
    order_number: string
    reason: string
    cancellation_type?: 'full' | 'partial'
    items_to_cancel?: any[]
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/cancellations/request`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async cancelOrder(data: {
    order_number: string
    reason: string
    cancellation_type?: 'full' | 'partial'
    items_to_cancel?: any[]
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/cancellations/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async getUserCancellations() {
    const response = await fetch(`${getApiBaseUrl()}/api/cancellations`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getCancellationDetails(id: string | number) {
    const response = await fetch(`${getApiBaseUrl()}/api/cancellations/${id}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

// Videos API
export const videosAPI = {
  async getAll() {
    const response = await fetch(`${getApiBaseUrl()}/api/videos`)
    return handleResponse(response)
  },

  async getById(id: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/videos/${id}`)
    return handleResponse(response)
  }
}

// Live Chat API
export const liveChatAPI = {
  async createSession(data: { userId?: string | number, customerName?: string, customerEmail?: string, customerPhone?: string }) {
    const response = await fetch(`${getApiBaseUrl()}/api/live-chat/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async getMessages(sessionId: number | string) {
    const params = new URLSearchParams({ sessionId: String(sessionId) }).toString()
    const response = await fetch(`${getApiBaseUrl()}/api/live-chat/messages?${params}`)
    return handleResponse(response)
  },

  async sendMessage(data: { sessionId: number | string, sender: 'customer' | 'agent', senderName?: string, message: string, type?: string }) {
    const response = await fetch(`${getApiBaseUrl()}/api/live-chat/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async createSupportRequest(data: { sessionId: number | string, subject: string, description: string, priority?: 'low' | 'medium' | 'high' }) {
    const response = await fetch(`${getApiBaseUrl()}/api/live-chat/support-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  }
}

// Recommendations API
export const recommendationsAPI = {
  async trackProductView(productId: number | string, data?: { viewDuration?: number, source?: string }) {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/products/${productId}/view`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data || {})
      })
      // Silently handle 404s (product doesn't exist) - this is expected for deleted products
      if (response.status === 404) {
        return { success: true, message: 'Product not found, view not tracked' }
      }
      return handleResponse(response)
    } catch (err) {
      // Silently ignore tracking errors - they shouldn't break the user experience
      return { success: false, error: 'Tracking failed' }
    }
  },

  async getRecentlyViewed(limit: number = 10) {
    const response = await fetch(`${getApiBaseUrl()}/api/recommendations/recently-viewed?limit=${limit}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getRelatedProducts(productId: number | string, limit: number = 8) {
    const response = await fetch(`${getApiBaseUrl()}/api/recommendations/related/${productId}?limit=${limit}`)
    return handleResponse(response)
  },

  async getRecommendations(type: string = 'based_on_browsing', limit: number = 8) {
    const response = await fetch(`${getApiBaseUrl()}/api/recommendations?type=${type}&limit=${limit}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async trackSearch(query: string, resultsCount: number = 0) {
    const response = await fetch(`${getApiBaseUrl()}/api/search/track`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ query, resultsCount })
    })
    return handleResponse(response)
  },

  async getPopularSearches(limit: number = 10) {
    const response = await fetch(`${getApiBaseUrl()}/api/search/popular?limit=${limit}`)
    return handleResponse(response)
  }
}

// Product Collections API
export const collectionsAPI = {
  async getCollections(type: 'offers' | 'new_arrivals' | 'best_sellers' | 'recommendations', published: boolean = true) {
    const response = await fetch(`${getApiBaseUrl()}/api/collections?type=${type}&published=${published}`)
    return handleResponse(response)
  },

  async getRecommendationPosts(published: boolean = true) {
    const response = await fetch(`${getApiBaseUrl()}/api/recommendation-posts?published=${published}`)
    return handleResponse(response)
  }
}

// WhatsApp Subscription API
export const whatsappAPI = {
  async subscribe(phone: string, name?: string, source?: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/whatsapp/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, name, source })
    })
    return handleResponse(response)
  },

  async unsubscribe(phone: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/whatsapp/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    })
    return handleResponse(response)
  }
}

// Export all APIs
export const api = {
  auth: authAPI,
  user: userAPI,
  products: productsAPI,
  cart: cartAPI,
  wishlist: wishlistAPI,
  orders: ordersAPI,
  reviews: reviewsAPI,
  discounts: discountsAPI,
  payment: paymentAPI,
  analytics: analyticsAPI,
  cancellations: cancellationsAPI,
  videos: videosAPI,
  liveChat: liveChatAPI,
  recommendations: recommendationsAPI,
  collections: collectionsAPI,
  whatsapp: whatsappAPI
}

// Product Questions API
export const productQuestionsAPI = {
  async getProductQuestions(productId: number) {
    const response = await fetch(`${getApiBaseUrl()}/api/product-questions/product/${productId}`)
    return handleResponse(response)
  },

  async createQuestion(questionData: {
    product_id: number
    customer_name: string
    customer_email: string
    customer_phone?: string
    question: string
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/product-questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(questionData)
    })
    return handleResponse(response)
  }
}

// Blog Activity API
export const blogActivityAPI = {
  async followAuthor(authorId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/${authorId}/follow`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async unfollowAuthor(authorId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/${authorId}/follow`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async subscribeToAuthor(authorId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/${authorId}/subscribe`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async unsubscribeFromAuthor(authorId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/${authorId}/subscribe`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getAuthorStats(authorId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/${authorId}/stats`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  // ── Notifications ──────────────────────────────────────────────────────────
  async getNotifications(limit = 30, offset = 0) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getUnreadNotificationCount() {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications/unread-count`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async markAllNotificationsRead() {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications/read-all`,
      { method: 'POST', headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async markNotificationRead(id: number) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications/${id}/read`,
      { method: 'POST', headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getMuteStatus() {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications/mute-status`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async muteNotifications(duration: '1h' | '3h' | '8h' | '1d' | '1w' | 'forever') {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications/mute`,
      {
        method: 'POST',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration }),
      }
    )
    return handleResponse(response)
  },

  async unmuteNotifications() {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/notifications/unmute`,
      { method: 'POST', headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getAuthorFollowers(authorId: string, limit = 50, offset = 0) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/authors/${authorId}/followers?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getAuthorFollowing(authorId: string, limit = 50, offset = 0) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/authors/${authorId}/following?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getAuthorSubscribers(authorId: string, limit = 50, offset = 0) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/authors/${authorId}/subscribers?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getAuthorActivity(authorId: string, limit: number = 20, offset: number = 0) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/authors/${authorId}/activity?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getMyPosts() {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/posts/my`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getPostForEdit(postId: string | number) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/posts/${postId}/for-edit`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getPostReposts(postId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/posts/${postId}/reposts`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async repostPost(postId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/posts/${postId}/repost`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async unrepostPost(postId: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/posts/${postId}/unrepost`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getDashboard() {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/dashboard`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async recordProfileView(authorId: string | number) {
    try {
      await fetch(`${getApiBaseUrl()}/api/blog/authors/${authorId}/view`, { method: 'POST' })
    } catch { /* fire-and-forget */ }
  },

  async recordPostRead(postId: string | number) {
    try {
      await fetch(`${getApiBaseUrl()}/api/blog/posts/${postId}/read`, { method: 'POST' })
    } catch { /* fire-and-forget */ }
  },

  async searchPosts(params: {
    q?: string
    category?: string
    tag?: string
    sort?: 'latest' | 'popular' | 'featured'
    featured?: boolean
    limit?: number
    offset?: number
  } = {}) {
    const qs = new URLSearchParams()
    if (params.q)        qs.set('q',        params.q)
    if (params.category) qs.set('category', params.category)
    if (params.tag)      qs.set('tag',      params.tag)
    if (params.sort)     qs.set('sort',     params.sort)
    if (params.featured) qs.set('featured', '1')
    qs.set('limit',  String(params.limit  ?? 20))
    qs.set('offset', String(params.offset ?? 0))
    const response = await fetch(`${getApiBaseUrl()}/api/blog/posts?${qs}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async searchAuthors(q: string = '', limit: number = 20, offset: number = 0) {
    const qs = new URLSearchParams({ q, limit: String(limit), offset: String(offset) })
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/search?${qs}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async getPersonalizedFeed(limit: number = 30, offset: number = 0) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/feed?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getAuthorSuggestions(limit: number = 10) {
    const response = await fetch(
      `${getApiBaseUrl()}/api/blog/authors/suggestions?limit=${limit}`,
      { headers: getAuthHeaders() }
    )
    return handleResponse(response)
  },

  async getAuthor(identifier: string) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/${identifier}`, {
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async createAuthorProfile(data: {
    username: string
    display_name: string
    bio?: string
    profile_image?: string
    cover_image?: string
    website?: string
    location?: string
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/create`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async updateAuthorProfile(data: {
    username?: string
    display_name?: string
    pen_name?: string
    real_name?: string
    bio?: string
    profile_image?: string
    cover_image?: string
    website?: string
    location?: string
    writing_categories?: string[]
    writing_languages?: string[]
    social_links?: Record<string, string>
    email_visible?: boolean
  }) {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/update`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    })
    return handleResponse(response)
  },

  async deleteAuthorProfile() {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/delete`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  },

  async restoreAuthorProfile() {
    const response = await fetch(`${getApiBaseUrl()}/api/blog/authors/restore`, {
      method: 'POST',
      headers: getAuthHeaders()
    })
    return handleResponse(response)
  }
}

/**
 * Creator Program badges — see GET /api/collab/badge-summary.
 * Form decisions (collab/affiliate) + unopened brand tasks (hierarchical red dots; not blog Activity).
 */
export const creatorProgramAPI = {
  async getBadgeSummary(): Promise<{
    total: number
    collab: number
    /** Unopened brand tasks (Creator Program → Collab → Brand tasks) */
    tasks: number
    affiliate: number
    revenue: number
    collabApprovalUnread: number
    affiliateApprovalUnread: number
    /** Informational only; not added to the Affiliate tab badge */
    affiliatePending: number
  }> {
    const response = await fetch(`${getApiBaseUrl()}/api/collab/badge-summary`, {
      headers: getAuthHeaders(),
    })
    const data = (await handleResponse(response)) as Record<string, unknown>
    return {
      total: Number(data?.total) || 0,
      collab: Number(data?.collab) || 0,
      tasks: Number(data?.tasks) || 0,
      affiliate: Number(data?.affiliate) || 0,
      revenue: Number(data?.revenue) || 0,
      collabApprovalUnread: Number(data?.collabApprovalUnread) || 0,
      affiliateApprovalUnread: Number(data?.affiliateApprovalUnread) || 0,
      affiliatePending: Number(data?.affiliatePending) || 0,
    }
  },

  async ackBadge(scope: 'collab' | 'affiliate'): Promise<void> {
    const response = await fetch(`${getApiBaseUrl()}/api/collab/badge-ack`, {
      method: 'POST',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope }),
    })
    await handleResponse(response)
  },

  async markBrandTaskSeen(taskId: number): Promise<void> {
    const response = await fetch(`${getApiBaseUrl()}/api/collab/tasks/${taskId}/seen`, {
      method: 'POST',
      headers: getAuthHeaders(),
    })
    await handleResponse(response)
  },
}

export default api

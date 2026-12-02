/**
 * Pre-footer "quote banner" (user-panel QuoteBanner): a quote on the left and an image on the right,
 * shown above the footer on every storefront page. Each page view picks one at random from the
 * active banners, managed in Admin → Homepage layout.
 */

/** cms_sections.section_type on the home page; content is `{ items: QuoteBanner[] }` */
export const QUOTE_BANNERS_SECTION = 'quote_banners'
export const MAX_QUOTE_BANNERS = 12

export type QuoteBanner = {
  id: string
  /** Square image, ideally 1600×1600 with the subject in the middle */
  image: string
  quote: string
  /** Optional credit shown under the quote, e.g. "Seneca" */
  attribution: string
  active: boolean
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

export function parseQuoteBanners(content: unknown): QuoteBanner[] {
  const items = (content as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  return items
    .map((raw, i): QuoteBanner => {
      const r = (raw || {}) as Record<string, unknown>
      return {
        id: str(r.id) || `qb-${i}`,
        image: str(r.image),
        quote: str(r.quote),
        attribution: str(r.attribution),
        active: r.active !== false,
      }
    })
    .slice(0, MAX_QUOTE_BANNERS)
}

/** Banners the storefront may show: active, with both an image and a quote */
export const showableQuoteBanners = (items: QuoteBanner[]) => items.filter((b) => b.active && b.image && b.quote)

/** Shown while no banner of your own is ready (images are the storefront's ingredient photos) */
export const DEFAULT_QUOTE_BANNERS: QuoteBanner[] = [
  {
    id: 'default-rose',
    image: '/IMAGES/rose extract ROS.webp',
    quote: 'Beauty begins the moment you decide to be yourself.',
    attribution: 'Coco Chanel',
    active: true,
  },
  {
    id: 'default-centella',
    image: '/IMAGES/centella asiatica.webp',
    quote: 'Look deep into nature, and then you will understand everything better.',
    attribution: 'Albert Einstein',
    active: true,
  },
  {
    id: 'default-chamomile',
    image: '/IMAGES/Chamomile.webp',
    quote: 'To love oneself is the beginning of a lifelong romance.',
    attribution: 'Oscar Wilde',
    active: true,
  },
  {
    id: 'default-saffron',
    image: '/IMAGES/Saffron.webp',
    quote: 'Adopt the pace of nature: her secret is patience.',
    attribution: 'Ralph Waldo Emerson',
    active: true,
  },
]

/** What the storefront rotates through: your banners, or the defaults when none is ready */
export const quoteBannersToShow = (items: QuoteBanner[]) => {
  const own = showableQuoteBanners(items)
  return own.length ? own : DEFAULT_QUOTE_BANNERS
}

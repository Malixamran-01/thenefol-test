/**
 * Homepage Shop by Concern panels (user-panel ConcernAccordion). Photos are optional: Admin → Homepage
 * layout stores one per concern slug in the CMS section below; without one a panel shows a product photo.
 */

/** cms_sections.section_type on the home page; content is `{ images: { [concernSlug]: url } }` */
export const CONCERN_PANELS_SECTION = 'concern_panel_images'

/** Panels shown on the homepage (concerns in menu order that have products). */
export const CONCERN_PANELS_MAX = 6

export type ConcernPanelImages = Record<string, string>

/** Reads the section's content defensively: only non-empty string URLs keyed by slug. */
export function parseConcernPanelImages(content: unknown): ConcernPanelImages {
  const images = (content as { images?: unknown } | null)?.images
  if (!images || typeof images !== 'object' || Array.isArray(images)) return {}
  const out: ConcernPanelImages = {}
  for (const [slug, url] of Object.entries(images as Record<string, unknown>)) {
    if (typeof url === 'string' && url.trim()) out[slug] = url.trim()
  }
  return out
}

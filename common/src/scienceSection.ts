/**
 * Homepage "Science of Botanicals" section (user-panel BotanicalScience): a looping background video
 * uploaded in Admin → Homepage layout. Without one, the storefront shows an ambient animated backdrop.
 */

/** cms_sections.section_type on the home page; content is `{ video?: string, poster?: string }` */
export const SCIENCE_SECTION = 'science_video'

export type ScienceSectionMedia = { video: string | null; poster: string | null }

export function parseScienceSection(content: unknown): ScienceSectionMedia {
  const c = (content || {}) as { video?: unknown; poster?: unknown }
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  return { video: str(c.video), poster: str(c.poster) }
}

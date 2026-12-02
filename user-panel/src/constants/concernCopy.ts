/**
 * Short blurbs for the homepage Shop by Concern panels, used only while a concern has no description
 * in Admin → Concerns. Keyed by concern slug; anything not listed gets a generic line.
 */
const CONCERN_COPY: Record<string, string> = {
  'uv-protection': 'Everyday defence against UV rays, sunburn and tanning, in light textures you will actually reapply.',
  'hair-fall': 'Root-strengthening care that helps reduce breakage and supports fuller, denser-looking hair.',
  'tan-removal': 'Gentle brightening care that helps fade tan and restore your skin’s even, natural tone.',
  'dullness-and-pigmentation': 'Botanical brighteners that help even out dark spots and bring back a healthy glow.',
  'dry-and-frizzy-hair': 'Nourishing care that smooths frizz and restores softness, shine and manageability.',
  'dryness-and-hydration': 'Deep, lasting hydration that replenishes the skin barrier and keeps skin supple.',
  'oily-skin-and-open-pores': 'Lightweight, balancing care that controls excess oil and refines the look of pores.',
  'acne-and-breakouts': 'Clarifying care that calms breakouts and helps keep skin clear without stripping it.',
  'anti-ageing': 'Firming, nourishing care that softens the look of fine lines and restores bounce.',
  'dandruff-and-scalp-care': 'Soothing scalp care that helps reduce flaking and itch for a calm, healthy scalp.',
}

export function concernBlurb(slug: string, name: string, description: string | null): string {
  return description?.trim() || CONCERN_COPY[slug] || `Targeted NEFOL care for ${name.toLowerCase()}, made with nature’s finest ingredients.`
}

/**
 * Dev-only layout guides for image slots. Open the site with `?guides` before the hash
 * (http://localhost:2003/?guides#/user/concerns) and every empty concern image is replaced by a labelled
 * grid at the size the admin asks for. The visible percentages then show exactly how each slot crops it.
 * Never active in production builds.
 */
export const IMAGE_GUIDES =
  import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('guides')

/**
 * Dev-only `?banners`: concern pages show banner files from user-panel/dev-preview/concern-banners
 * (git-ignored; named `<slug>-desktop.webp` and `<slug>-phone.webp`) in place of the live ones, to check
 * artwork before uploading it. `?banners=1920` uses the `<slug>-desktop-1920.webp` files instead.
 * Add `&guides` to also show sample headline text over the banner.
 */
const bannerParam =
  import.meta.env.DEV && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('banners') : null
export const LOCAL_BANNERS = bannerParam !== null

export function localConcernBanner(slug: string, kind: 'desktop' | 'phone'): string {
  const file = kind === 'desktop' && bannerParam === '1920' ? `${slug}-desktop-1920` : `${slug}-${kind}`
  return `/dev-preview/concern-banners/${file}.webp`
}

type GuideKind = 'tile' | 'banner' | 'bannerMobile'

const SPEC: Record<GuideKind, { w: number; h: number; label: string }> = {
  tile: { w: 800, h: 800, label: 'Tile image · 1:1 · 800×800' },
  banner: { w: 1920, h: 640, label: 'Banner (desktop) · 3:1 · 1920×640' },
  bannerMobile: { w: 1080, h: 1080, label: 'Banner (mobile) · 1:1 · 1080×1080' },
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** SVG data URI: 10% grid with percentage labels, thirds, centre mark, and the slot's name and size. */
export function guideImage(kind: GuideKind, name: string): string {
  const { w, h, label } = SPEC[kind]
  const u = Math.min(w, h) / 100 // one "unit" for strokes and type
  const parts: string[] = []

  parts.push(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b4a58"/><stop offset="1" stop-color="#7a6a4f"/></linearGradient></defs>`,
    `<rect width="${w}" height="${h}" fill="url(#g)"/>`
  )

  // 10% grid with labels along the top and left edges
  for (let i = 1; i < 10; i++) {
    const x = (w * i) / 10
    const y = (h * i) / 10
    const major = i === 5
    const stroke = major ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)'
    parts.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${stroke}" stroke-width="${u * (major ? 0.35 : 0.2)}"/>`,
      `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${stroke}" stroke-width="${u * (major ? 0.35 : 0.2)}"/>`,
      `<text x="${x + u}" y="${u * 3.4}" font-size="${u * 2.6}" fill="#fff" fill-opacity="0.85" font-family="Arial">${i * 10}%</text>`,
      `<text x="${u}" y="${y - u}" font-size="${u * 2.6}" fill="#fff" fill-opacity="0.85" font-family="Arial">${i * 10}%</text>`
    )
  }

  // Rule-of-thirds in gold
  for (const f of [1 / 3, 2 / 3]) {
    parts.push(
      `<line x1="${w * f}" y1="0" x2="${w * f}" y2="${h}" stroke="#E7C27A" stroke-opacity="0.75" stroke-dasharray="${u * 1.5} ${u}" stroke-width="${u * 0.3}"/>`,
      `<line x1="0" y1="${h * f}" x2="${w}" y2="${h * f}" stroke="#E7C27A" stroke-opacity="0.75" stroke-dasharray="${u * 1.5} ${u}" stroke-width="${u * 0.3}"/>`
    )
  }

  // Tile images are also shown as circles (concern rail, navbar): draw the circle they keep
  if (kind === 'tile') {
    parts.push(`<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - u * 0.3}" fill="none" stroke="#7FD3FF" stroke-width="${u * 0.45}" stroke-dasharray="${u * 2} ${u}"/>`)
  }

  // Centre mark
  parts.push(
    `<circle cx="${w / 2}" cy="${h / 2}" r="${u * 2.2}" fill="none" stroke="#fff" stroke-width="${u * 0.4}"/>`,
    `<circle cx="${w / 2}" cy="${h / 2}" r="${u * 0.6}" fill="#fff"/>`
  )

  // Labels
  const labelSize = u * (kind === 'banner' ? 6 : 4.4)
  parts.push(
    `<text x="${w / 2}" y="${h / 2 - u * 6}" text-anchor="middle" font-size="${labelSize}" font-weight="700" fill="#fff" font-family="Arial">${esc(name)}</text>`,
    `<text x="${w / 2}" y="${h / 2 + u * 9}" text-anchor="middle" font-size="${labelSize * 0.62}" fill="#fff" fill-opacity="0.9" font-family="Arial">${esc(label)}</text>`
  )

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join('')}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

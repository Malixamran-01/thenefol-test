import type { Pool } from 'pg'

/**
 * The storefront reads product text (descriptions, ingredients, GST %, …) from the uploaded
 * "product description page.csv". Edits made in Admin → Products are saved to the database, so
 * without this overlay the CSV's original text came back on every page load (and after every
 * restart). Here every CSV row that belongs to a product gets that product's saved values on top.
 */

type CsvRow = Record<string, string>
type DbProduct = { slug?: string | null; title?: string | null; category?: string | null; details?: any }

const normalizeHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Same header aliases as the admin product import (admin-panel/src/utils/productImport.ts). */
const FIELD_ALIASES: Record<string, string[]> = {
  title: ['productname', 'name', 'title'],
  productTitle: ['producttitle'],
  brand: ['brandname', 'brand'],
  sku: ['sku'],
  hsn: ['hsncode', 'hsn'],
  subtitle: ['subtitletagline', 'subtitle', 'tagline'],
  category: ['productcategory', 'category'],
  subCategory: ['productsubcategory', 'subcategory'],
  productType: ['producttype'],
  skinHairType: ['skinhairtype', 'skintype', 'hairtype'],
  netQuantity: ['netquantitycontent', 'netquantity'],
  unitCount: ['unitcountpackof', 'unitcount', 'packof'],
  packageContent: ['packagecontentdetails', 'packagecontent'],
  innerPackaging: ['innerpackagingtype', 'innerpackaging'],
  outerPackaging: ['outerpackagingtype', 'outerpackaging'],
  netWeight: ['netweightproductonly', 'netweight'],
  grossWeight: ['netweightwithpacking', 'grossweight'],
  deadWeight: ['deadweightpackagingonly', 'deadweight'],
  dimensions: ['productdimentionincm', 'productdimensionincm', 'productdimensions', 'dimensions'],
  shelfLife: ['shelflifeexpiry', 'shelflife'],
  gst: ['gst', 'gstpercent', 'gstrate'],
  countryOfOrigin: ['countryoforigin', 'origin'],
  keyIngredients: ['keyingredients', 'ingredients'],
  ingredientBenefits: ['ingredientbenefits'],
  howToUse: ['howtousesteps', 'howtouse'],
  longDescription: ['productdescriptionlong', 'longdescription', 'productdescription', 'description'],
  bulletHighlights: ['bullethighlightsshortdesc', 'bullethighlights', 'highlights', 'shortdescription'],
  imageLinks: ['imagelinks', 'images', 'imageurls'],
  videoLinks: ['videolinks', 'videos'],
  platformCategoryMapping: ['platformcategorymapping'],
  hazardous: ['hazardousfragileyn', 'hazardous', 'fragile'],
  badges: ['specialattributesbadges', 'badges'],
}

const FIELD_BY_HEADER = new Map<string, string>()
for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
  for (const alias of aliases) FIELD_BY_HEADER.set(alias, field)
}

const text = (v: unknown) => (v == null ? '' : String(v).trim())

const slugify = (s: string) => s.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')

const parseDetails = (d: unknown): Record<string, unknown> => {
  if (!d) return {}
  if (typeof d === 'string') {
    try { return JSON.parse(d) || {} } catch { return {} }
  }
  return typeof d === 'object' ? (d as Record<string, unknown>) : {}
}

/** The product's saved value for a CSV field, or '' when it has none (then the CSV text stays). */
function savedValue(field: string, product: DbProduct, details: Record<string, unknown>): string {
  switch (field) {
    case 'title': return text(product.title)
    case 'category': return text(product.category)
    case 'gst': return text(details.gstPercent) || text(details.gst) || text(details['GST %'])
    default: return text(details[field])
  }
}

/**
 * CSV rows with each matching product's saved values written over the CSV cells. A product's
 * value wins only when it is non-empty, so products saved before a field existed keep the CSV text.
 * Matched rows also get `Slug` set to the product's slug, so the storefront still finds the row
 * after the product is renamed. Rows that match no product are returned unchanged.
 */
export function overlayCatalogOnCsv(rows: CsvRow[], products: DbProduct[]): CsvRow[] {
  const bySlug = new Map<string, DbProduct>()
  const bySku = new Map<string, DbProduct>()
  const byTitle = new Map<string, DbProduct>()
  for (const p of products) {
    const slug = text(p.slug)
    if (slug && !bySlug.has(slug)) bySlug.set(slug, p)
    const sku = text(parseDetails(p.details).sku).toLowerCase()
    if (sku && !bySku.has(sku)) bySku.set(sku, p)
    const title = text(p.title).toLowerCase()
    if (title && !byTitle.has(title)) byTitle.set(title, p)
  }

  return rows.map((row) => {
    const name = text(row['Product Name'])
    const product =
      bySlug.get(text(row['Slug'])) ||
      bySku.get(text(row['SKU'] ?? row['sku']).toLowerCase()) ||
      (name ? bySlug.get(slugify(name)) || byTitle.get(name.toLowerCase()) : undefined)
    if (!product) return row

    const details = parseDetails(product.details)
    const out: CsvRow = { ...row }
    for (const header of Object.keys(row)) {
      const field = FIELD_BY_HEADER.get(normalizeHeader(header))
      if (!field) continue
      const value = savedValue(field, product, details)
      if (value) out[header] = value
    }
    if (text(product.slug)) out['Slug'] = text(product.slug)
    return out
  })
}

/** CSV rows as the storefront should see them: the file, with saved product edits applied. */
export async function applySavedProductEdits(pool: Pick<Pool, 'query'>, rows: CsvRow[]): Promise<CsvRow[]> {
  if (rows.length === 0) return rows
  const { rows: products } = await pool.query('SELECT slug, title, category, details FROM products')
  return overlayCatalogOnCsv(rows, products)
}

import { describe, expect, it } from 'vitest'
import { applySavedProductEdits, overlayCatalogOnCsv } from './productCsvOverlay'

const csvRow = {
  'Product Name': 'Blue Tea Face Wash',
  'Slug': '',
  'SKU': 'NF-FW-01',
  'Product Category': 'Face Care',
  'Subtitle / Tagline': 'Original tagline',
  'GST %': '18',
  'Key Ingredients': 'Aprajita (Blue Tea), Green Tea',
  'Product Description (Long)': 'Original description',
  'How to Use (Steps)': 'Original steps',
}

describe('overlayCatalogOnCsv', () => {
  it('replaces CSV text with the product’s saved edits', () => {
    const [row] = overlayCatalogOnCsv([csvRow], [{
      slug: 'blue-tea-face-wash',
      title: 'Blue Tea Brightening Face Wash',
      category: 'Face Care',
      details: { sku: 'NF-FW-01', gstPercent: '5', subtitle: 'New tagline', longDescription: 'Edited description' },
    }])
    expect(row['Product Name']).toBe('Blue Tea Brightening Face Wash')
    expect(row['GST %']).toBe('5')
    expect(row['Subtitle / Tagline']).toBe('New tagline')
    expect(row['Product Description (Long)']).toBe('Edited description')
    // Renamed product is still found by the storefront through its slug
    expect(row['Slug']).toBe('blue-tea-face-wash')
  })

  it('keeps the CSV text for fields the product has no saved value for', () => {
    const [row] = overlayCatalogOnCsv([csvRow], [{ slug: 'blue-tea-face-wash', title: 'Blue Tea Face Wash', details: { sku: 'NF-FW-01', howToUse: '' } }])
    expect(row['How to Use (Steps)']).toBe('Original steps')
    expect(row['Key Ingredients']).toBe('Aprajita (Blue Tea), Green Tea')
    expect(row['GST %']).toBe('18')
  })

  it('reads JSON-string details and the older gst key', () => {
    const [row] = overlayCatalogOnCsv([csvRow], [{ slug: 'x', title: 'Other', details: JSON.stringify({ sku: 'nf-fw-01', gst: '12' }) }])
    expect(row['GST %']).toBe('12')
  })

  it('matches by slug derived from the product name when SKU is missing', () => {
    const [row] = overlayCatalogOnCsv([{ ...csvRow, SKU: '' }], [{ slug: 'blue-tea-face-wash', title: 'Renamed', details: { keyIngredients: 'Saffron' } }])
    expect(row['Key Ingredients']).toBe('Saffron')
  })

  it('leaves rows that match no product unchanged', () => {
    const rows = overlayCatalogOnCsv([csvRow], [{ slug: 'something-else', title: 'Something else', details: { sku: 'OTHER' } }])
    expect(rows[0]).toEqual(csvRow)
  })
})

describe('applySavedProductEdits', () => {
  it('loads products once and overlays them', async () => {
    const queries: string[] = []
    const db = {
      async query(sql: string): Promise<any> {
        queries.push(sql)
        return { rows: [{ slug: 'blue-tea-face-wash', title: 'Blue Tea Face Wash', details: { sku: 'NF-FW-01', gstPercent: '5' } }] }
      },
    }
    const rows = await applySavedProductEdits(db, [csvRow])
    expect(rows[0]['GST %']).toBe('5')
    expect(queries).toHaveLength(1)
  })

  it('skips the database when the CSV is empty', async () => {
    const db = { async query(): Promise<any> { throw new Error('should not query') } }
    expect(await applySavedProductEdits(db, [])).toEqual([])
  })
})

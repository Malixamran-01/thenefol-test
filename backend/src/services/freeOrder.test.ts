import { describe, expect, it } from 'vitest'
import { freeOrderPaymentMethod } from './freeOrder'
import { priceOrderGst } from './productGst'
import { generateAmazonInvoiceHTML } from '../utils/amazonInvoiceTemplate'
import { apportionDiscount, computeGst } from './gstCalc'

const fakeDb = {
  async query(sql: string, params: any[] = []): Promise<any> {
    if (/FROM products WHERE id = ANY/.test(sql)) {
      const all = [
        { id: 1, slug: 'serum', details: { gst: '18' } },
        { id: 2, slug: 'oil', details: { gst: '5' } },
      ]
      return { rows: all.filter((p) => params[0].includes(p.id)) }
    }
    if (/FROM products WHERE slug = ANY/.test(sql)) return { rows: [] }
    if (/FROM product_gst_schedules/.test(sql)) return { rows: [] }
    throw new Error(`unexpected query: ${sql}`)
  },
}

describe('free orders: payment method', () => {
  it('records what covered the order', () => {
    expect(freeOrderPaymentMethod(500, 0)).toBe('coupon')
    expect(freeOrderPaymentMethod(0, 5000)).toBe('coins')
    expect(freeOrderPaymentMethod(200, 3000)).toBe('coupon+coins')
  })
})

describe('order-level discount and GST (s.15(3)(a))', () => {
  it('splits a discount by line value, to the paisa, never above a line', () => {
    expect(apportionDiscount([600, 400], 100)).toEqual([60, 40])
    expect(apportionDiscount([100, 200], 1000)).toEqual([100, 200])
    expect(apportionDiscount([33.33, 33.33, 33.34], 10).reduce((a, b) => a + b, 0)).toBeCloseTo(10, 2)
    expect(apportionDiscount([0, 50], 20)).toEqual([0, 20])
  })

  it('takes the discount out of the taxable value before GST', () => {
    const s = computeGst([{ unitPrice: 118, quantity: 1, rate: 18, discount: 59 }])
    expect(s.taxable).toBe(50)
    expect(s.gst).toBe(9)
  })

  it('a 100% coupon leaves no taxable value and no GST on the order', async () => {
    const items = [
      { product_id: 1, price: 590, quantity: 1 },
      { product_id: 2, price: 210, quantity: 2 },
    ]
    const { items: out, summary } = await priceOrderGst(fakeDb as any, items, new Date(), 1010)
    expect(summary.taxable).toBe(0)
    expect(summary.gst).toBe(0)
    expect(out.map((i) => i.order_discount)).toEqual([590, 420])
  })

  it('a partial coupon lowers GST in proportion', async () => {
    const { summary } = await priceOrderGst(fakeDb as any, [{ product_id: 1, price: 118, quantity: 2 }], new Date(), 118)
    expect(summary.gst).toBe(18)
  })
})

describe('free-of-cost invoice', () => {
  const base = {
    order_number: 'N-2',
    invoice_number: 'N09-2',
    created_at: '2026-11-21T10:00:00Z',
    shipping: 0,
    shipping_address: { firstName: 'A', state: 'Uttar Pradesh' },
    items: [{ title: 'Serum', price: '590', quantity: 1, gst_rate: 18, gst_amount: 0, taxable_value: 0, order_discount: 590 }],
    discount_code: 'FREE100',
    discount_amount: 590,
    payment_method: 'coupon',
  }

  it('shows the value, the coupon "(Free of cost)" and a ₹0 total', () => {
    const html = generateAmazonInvoiceHTML(base, {}, { rate: 18, type: 'CGST+SGST' }, '', '', '₹')
    expect(html).toContain('Subtotal (incl. GST)</span><span>₹590.00')
    expect(html).toMatch(/Coupon \(FREE100\) <em class="foc">\(Free of cost\)<\/em><\/span><span>−₹590\.00/)
    expect(html).toMatch(/Grand Total <span class="foc-tag">Free of cost<\/span><\/span><span class="amt">₹0\.00/)
    expect(html).toContain('Zero (supplied free of cost)')
    expect(html).toContain('Free of cost −₹590.00')
  })

  it('marks coins "(Free of cost)" too when they cover the rest', () => {
    const html = generateAmazonInvoiceHTML(
      { ...base, discount_amount: 290, coins_used: 3000, payment_method: 'coupon+coins' },
      {}, { rate: 18, type: 'IGST' }, '', '', '₹'
    )
    expect(html).toMatch(/Nefol Coins \(3000\) <em class="foc">\(Free of cost\)<\/em>/)
  })

  it('says nothing about free of cost on a paid order', () => {
    const html = generateAmazonInvoiceHTML(
      { ...base, discount_amount: 90, items: [{ ...base.items[0], order_discount: 90 }], payment_method: 'razorpay' },
      {}, { rate: 18, type: 'IGST' }, '', '', '₹'
    )
    expect(html).not.toContain('Free of cost')
    expect(html).toContain('₹500.00')
  })
})

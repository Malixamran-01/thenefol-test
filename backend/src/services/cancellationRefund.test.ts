import { beforeEach, describe, expect, it, vi } from 'vitest'

const razorpay = {
  payments: {
    fetch: vi.fn(),
    refund: vi.fn(),
  },
}
vi.mock('../config/razorpay', () => ({ getRazorpay: () => razorpay }))

import { refundCancellation } from './cancellationRefund'

type Row = Record<string, any>

/** Tiny stand-in for one order_cancellations row joined to its order */
function fakeDb(row: Row) {
  const state = { ...row }
  const updates: { sql: string; params: any[] }[] = []
  const db = {
    state,
    updates,
    async query(sql: string, params: any[] = []): Promise<any> {
      if (/^\s*SELECT/i.test(sql)) return { rows: [state] }
      updates.push({ sql, params })
      // Claim: only succeeds from pending / failed with no refund id
      if (/SET refund_status = 'processing', refund_error = NULL/.test(sql)) {
        const ok = !state.razorpay_refund_id && ['pending', 'failed'].includes(state.refund_status)
        if (ok) state.refund_status = 'processing'
        return { rowCount: ok ? 1 : 0, rows: ok ? [{ id: state.id }] : [] }
      }
      const status = sql.match(/SET refund_status = '(\w+)'/)?.[1]
      if (status) state.refund_status = status
      if (/SET refund_status = \$2, razorpay_refund_id = \$3/.test(sql)) {
        state.refund_status = params[1]
        state.razorpay_refund_id = params[2]
        state.refund_amount = params[3]
      }
      if (/refund_error = \$2/.test(sql)) state.refund_error = params[1]
      return { rowCount: 1, rows: [] }
    },
  }
  return db
}

const paidOnline = {
  id: 7,
  order_number: 'NF-100',
  refund_amount: '500.00',
  refund_status: 'pending',
  razorpay_refund_id: null,
  razorpay_payment_id: 'pay_123',
  payment_method: 'razorpay',
  payment_status: 'paid',
}

describe('refundCancellation', () => {
  beforeEach(() => {
    razorpay.payments.fetch.mockReset()
    razorpay.payments.refund.mockReset()
  })

  it('refunds an online payment through Razorpay and records the refund id', async () => {
    razorpay.payments.fetch.mockResolvedValue({ status: 'captured', amount: 50000, amount_refunded: 0 })
    razorpay.payments.refund.mockResolvedValue({ id: 'rfnd_1', status: 'pending' })
    const db = fakeDb(paidOnline)

    const out = await refundCancellation(db as any, 7)

    expect(out).toEqual({ status: 'processing', refundId: 'rfnd_1', amount: 500 })
    expect(razorpay.payments.refund).toHaveBeenCalledWith(
      'pay_123',
      expect.objectContaining({ amount: 50000, notes: { cancellation_id: '7', order_number: 'NF-100' } })
    )
    expect(db.state.razorpay_refund_id).toBe('rfnd_1')
    expect(db.state.refund_status).toBe('processing')
  })

  it('never asks for more than Razorpay still holds (order part-paid with coins)', async () => {
    razorpay.payments.fetch.mockResolvedValue({ status: 'captured', amount: 42000, amount_refunded: 2000 })
    razorpay.payments.refund.mockResolvedValue({ id: 'rfnd_2', status: 'pending' })

    const out = await refundCancellation(fakeDb(paidOnline) as any, 7)

    expect(razorpay.payments.refund.mock.calls[0][1].amount).toBe(40000)
    expect(out).toMatchObject({ status: 'processing', amount: 400 })
  })

  it('does not refund twice', async () => {
    const db = fakeDb({ ...paidOnline, refund_status: 'processing', razorpay_refund_id: 'rfnd_old' })

    const out = await refundCancellation(db as any, 7)

    expect(out.status).toBe('skipped')
    expect(razorpay.payments.fetch).not.toHaveBeenCalled()
    expect(razorpay.payments.refund).not.toHaveBeenCalled()
  })

  it('marks it failed with Razorpay’s reason, so it can be retried', async () => {
    razorpay.payments.fetch.mockResolvedValue({ status: 'captured', amount: 50000, amount_refunded: 0 })
    razorpay.payments.refund.mockRejectedValue({ error: { description: 'Insufficient balance' } })
    const db = fakeDb(paidOnline)

    const out = await refundCancellation(db as any, 7)

    expect(out).toEqual({ status: 'failed', error: 'Insufficient balance' })
    expect(db.state.refund_status).toBe('failed')
    expect(db.state.refund_error).toBe('Insufficient balance')

    // Retry after topping up the balance
    razorpay.payments.refund.mockResolvedValue({ id: 'rfnd_3', status: 'pending' })
    expect((await refundCancellation(db as any, 7)).status).toBe('processing')
  })

  it('refuses a payment that was never captured', async () => {
    razorpay.payments.fetch.mockResolvedValue({ status: 'authorized', amount: 50000, amount_refunded: 0 })

    const out = await refundCancellation(fakeDb(paidOnline) as any, 7)

    expect(out.status).toBe('failed')
    expect(razorpay.payments.refund).not.toHaveBeenCalled()
  })

  it('treats a payment already refunded in Razorpay as done', async () => {
    razorpay.payments.fetch.mockResolvedValue({ status: 'refunded', amount: 50000, amount_refunded: 50000 })
    const db = fakeDb(paidOnline)

    const out = await refundCancellation(db as any, 7)

    expect(out.status).toBe('processed')
    expect(db.state.refund_status).toBe('processed')
    expect(razorpay.payments.refund).not.toHaveBeenCalled()
  })

  it('flags collected cash on delivery for a manual payout', async () => {
    const db = fakeDb({ ...paidOnline, razorpay_payment_id: null, payment_method: 'cod', payment_status: 'paid' })

    const out = await refundCancellation(db as any, 7)

    expect(out).toMatchObject({ status: 'manual', amount: 500 })
    expect(db.state.refund_status).toBe('manual')
  })

  it('has nothing to refund for an unpaid cash-on-delivery order', async () => {
    const db = fakeDb({ ...paidOnline, razorpay_payment_id: null, payment_method: 'cod', payment_status: 'pending' })

    const out = await refundCancellation(db as any, 7)

    expect(out.status).toBe('not_required')
    expect(db.state.refund_status).toBe('not_required')
  })
})

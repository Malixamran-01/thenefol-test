// Refund for one order cancellation: through Razorpay for online payments, flagged for a manual payout
// when cash was collected (COD), and nothing to do when nothing was paid. Safe to call more than once.
import { Pool } from 'pg'
import { getRazorpay } from '../config/razorpay'

export type RefundOutcome =
  /** Refund created on Razorpay; the webhook (refund.processed / refund.failed) settles it */
  | { status: 'processing'; refundId: string; amount: number }
  /** Razorpay already shows the payment fully refunded */
  | { status: 'processed'; amount: number; note: string }
  /** Nothing was paid online or in cash (unpaid COD, unpaid order, coins only) */
  | { status: 'not_required'; note: string }
  /** Cash was collected (COD): staff must pay the customer back and mark it refunded */
  | { status: 'manual'; amount: number; note: string }
  /** A refund for this cancellation is already under way or done */
  | { status: 'skipped'; note: string }
  | { status: 'failed'; error: string }

const toPaise = (rupees: unknown) => Math.round(Number(rupees || 0) * 100)

/** Readable message from a Razorpay SDK error ({ error: { description } }) or any Error */
export function razorpayErrorMessage(err: any): string {
  return String(err?.error?.description || err?.description || err?.message || 'Refund request failed').slice(0, 500)
}

/**
 * Starts the refund for a cancellation. The row is claimed first (refund_status → processing) so two
 * clicks or two code paths can never refund the same cancellation twice; the amount is capped at what
 * Razorpay still holds for the payment, so orders part-paid with coins never ask for too much.
 */
export async function refundCancellation(pool: Pool, cancellationId: number): Promise<RefundOutcome> {
  const { rows } = await pool.query(
    `SELECT oc.id, oc.order_number, oc.refund_amount, oc.refund_status, oc.razorpay_refund_id,
            o.razorpay_payment_id, o.payment_method, o.payment_status
       FROM order_cancellations oc
       JOIN orders o ON o.id = oc.order_id
      WHERE oc.id = $1`,
    [cancellationId]
  )
  if (!rows.length) return { status: 'failed', error: 'Cancellation not found' }
  const c = rows[0]

  if (c.razorpay_refund_id || c.refund_status === 'processed') {
    return { status: 'skipped', note: 'A refund already exists for this cancellation' }
  }

  // No online payment to refund
  const paidOnline = !!c.razorpay_payment_id && String(c.payment_method || '').toLowerCase() !== 'cod'
  if (!paidOnline) {
    const cashCollected = String(c.payment_status || '').toLowerCase() === 'paid' && Number(c.refund_amount) > 0
    if (cashCollected) {
      await pool.query(
        `UPDATE order_cancellations
            SET refund_status = 'manual', refund_method = 'manual', refund_error = NULL, updated_at = now()
          WHERE id = $1 AND refund_status IN ('pending', 'failed')`,
        [cancellationId]
      )
      return {
        status: 'manual',
        amount: Number(c.refund_amount),
        note: 'Cash on delivery was collected. Pay the customer back by bank transfer or UPI, then mark it refunded.',
      }
    }
    await pool.query(
      `UPDATE order_cancellations
          SET refund_status = 'not_required', refund_error = NULL, updated_at = now()
        WHERE id = $1 AND refund_status IN ('pending', 'failed')`,
      [cancellationId]
    )
    return { status: 'not_required', note: 'Nothing was paid for this order, so there is nothing to refund.' }
  }

  // Claim the row. A claim left behind by a crash (processing, no refund id, 10+ minutes old) may be retaken.
  const claim = await pool.query(
    `UPDATE order_cancellations
        SET refund_status = 'processing', refund_error = NULL, updated_at = now()
      WHERE id = $1
        AND razorpay_refund_id IS NULL
        AND (refund_status IN ('pending', 'failed')
             OR (refund_status = 'processing' AND updated_at < now() - interval '10 minutes'))
      RETURNING id`,
    [cancellationId]
  )
  if (!claim.rowCount) return { status: 'skipped', note: 'A refund for this cancellation is already being processed' }

  const fail = async (error: string): Promise<RefundOutcome> => {
    await pool.query(
      `UPDATE order_cancellations SET refund_status = 'failed', refund_error = $2, updated_at = now() WHERE id = $1`,
      [cancellationId, error]
    )
    return { status: 'failed', error }
  }

  try {
    const razorpay = getRazorpay()
    const payment: any = await razorpay.payments.fetch(c.razorpay_payment_id)
    const paid = Number(payment?.amount || 0)
    const alreadyRefunded = Number(payment?.amount_refunded || 0)
    const refundable = paid - alreadyRefunded

    if (payment?.status !== 'captured' && payment?.status !== 'refunded') {
      return fail(`The Razorpay payment is "${payment?.status || 'unknown'}", not captured, so it cannot be refunded.`)
    }
    if (refundable <= 0) {
      await pool.query(
        `UPDATE order_cancellations
            SET refund_status = 'processed', refund_method = 'razorpay', updated_at = now()
          WHERE id = $1`,
        [cancellationId]
      )
      return { status: 'processed', amount: alreadyRefunded / 100, note: 'Razorpay already shows this payment fully refunded.' }
    }

    const amount = Math.min(toPaise(c.refund_amount), refundable)
    if (amount <= 0) return fail('The refund amount for this cancellation is zero.')

    const refund: any = await razorpay.payments.refund(c.razorpay_payment_id, {
      amount,
      speed: 'normal',
      receipt: `cancel-${cancellationId}`,
      notes: { cancellation_id: String(cancellationId), order_number: String(c.order_number) },
    } as any)

    const settled = refund?.status === 'processed'
    await pool.query(
      `UPDATE order_cancellations
          SET refund_status = $2, razorpay_refund_id = $3, refund_id = $3, refund_method = 'razorpay',
              refund_amount = $4, refund_error = NULL, updated_at = now()
        WHERE id = $1`,
      [cancellationId, settled ? 'processed' : 'processing', refund.id, amount / 100]
    )
    return { status: 'processing', refundId: refund.id, amount: amount / 100 }
  } catch (err: any) {
    console.error(`Refund for cancellation ${cancellationId} failed:`, err)
    return fail(razorpayErrorMessage(err))
  }
}

/**
 * The approved cancellation to refund through when staff cancel an order: approves a pending customer
 * request if there is one, otherwise records a full cancellation. Returns its id.
 */
export async function approvedCancellationForOrder(
  pool: Pool,
  order: { id: number; order_number: string; total: unknown },
  reason: string
): Promise<number> {
  const { rows: existing } = await pool.query(
    `SELECT id, status FROM order_cancellations WHERE order_id = $1 AND status IN ('pending', 'approved') ORDER BY id DESC LIMIT 1`,
    [order.id]
  )
  if (existing.length) {
    if (existing[0].status === 'pending') {
      await pool.query(
        `UPDATE order_cancellations SET status = 'approved', processed_at = now(), updated_at = now() WHERE id = $1`,
        [existing[0].id]
      )
    }
    return existing[0].id
  }
  const { rows } = await pool.query(
    `INSERT INTO order_cancellations (order_id, order_number, user_id, cancellation_reason, cancellation_type, refund_amount, status)
     VALUES ($1, $2, NULL, $3, 'full', $4, 'approved')
     RETURNING id`,
    [order.id, order.order_number, reason, Number(order.total || 0)]
  )
  return rows[0].id
}

/** One line for staff describing the outcome (admin toasts and API messages) */
export function describeRefund(outcome: RefundOutcome): string {
  switch (outcome.status) {
    case 'processing':
      return `Refund of ₹${outcome.amount.toFixed(2)} started on Razorpay (${outcome.refundId}).`
    case 'processed':
      return outcome.note
    case 'not_required':
      return outcome.note
    case 'manual':
      return `₹${outcome.amount.toFixed(2)} to refund by hand. ${outcome.note}`
    case 'skipped':
      return outcome.note
    case 'failed':
      return `Refund failed: ${outcome.error}`
  }
}

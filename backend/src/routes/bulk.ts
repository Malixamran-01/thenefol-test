import { Request, Response } from 'express'
import { Pool } from 'pg'
import { sendError, sendSuccess, validateRequired } from '../utils/apiHelpers'
import { approvedCancellationForOrder, refundCancellation } from '../services/cancellationRefund'

export async function bulkUpdateOrderStatus(pool: Pool, req: Request, res: Response) {
  try {
    const { orderIds, status } = req.body || {}
    const validationError = validateRequired({ orderIds, status }, ['orderIds', 'status'])
    if (validationError) return sendError(res, 400, validationError)
    const ids = Array.isArray(orderIds) ? orderIds : []
    if (ids.length === 0) return sendError(res, 400, 'orderIds must be non-empty array')
    // Orders being cancelled now (not ones already cancelled) also get a cancellation record and a refund
    const { rows: toCancel } =
      status === 'cancelled'
        ? await pool.query(
            `select id, order_number, total from orders where id = any($1::int[]) and status <> 'cancelled'`,
            [ids]
          )
        : { rows: [] as any[] }

    const { rows } = await pool.query(
      `update orders set status = $2, updated_at = now() where id = any($1::int[]) returning id, status`,
      [ids, status]
    )

    const refunds: Record<string, number> = {}
    const failures: { order_number: string; error: string }[] = []
    for (const order of toCancel) {
      try {
        const cancellationId = await approvedCancellationForOrder(pool, order, 'Cancelled by admin (bulk)')
        const outcome = await refundCancellation(pool, cancellationId)
        refunds[outcome.status] = (refunds[outcome.status] || 0) + 1
        if (outcome.status === 'failed') failures.push({ order_number: order.order_number, error: outcome.error })
      } catch (err: any) {
        refunds.failed = (refunds.failed || 0) + 1
        failures.push({ order_number: order.order_number, error: String(err?.message || err) })
      }
    }

    sendSuccess(res, { updated: rows.length, ...(toCancel.length ? { refunds, refund_failures: failures } : {}) })
  } catch (err) {
    sendError(res, 500, 'Bulk update order status failed', err)
  }
}

export async function bulkGenerateShippingLabels(pool: Pool, req: Request, res: Response) {
  try {
    const { orderIds } = req.body || {}
    if (!Array.isArray(orderIds) || orderIds.length === 0) return sendError(res, 400, 'orderIds required')
    // Stub: just acknowledge request
    sendSuccess(res, { queued: orderIds.length })
  } catch (err) {
    sendError(res, 500, 'Bulk shipping label generation failed', err)
  }
}

export async function bulkDownloadInvoices(pool: Pool, req: Request, res: Response) {
  try {
    const { orderIds } = req.body || {}
    if (!Array.isArray(orderIds) || orderIds.length === 0) return sendError(res, 400, 'orderIds required')
    // Stub: return links list placeholder
    const links = orderIds.map((id: number) => ({ orderId: id, url: `/invoices/${id}.pdf` }))
    sendSuccess(res, { links })
  } catch (err) {
    sendError(res, 500, 'Bulk invoice download failed', err)
  }
}

export async function bulkUpdateProductPrices(pool: Pool, req: Request, res: Response) {
  try {
    const { items } = req.body || {}
    if (!Array.isArray(items) || items.length === 0) return sendError(res, 400, 'items required')
    let updated = 0
    for (const it of items) {
      if (!it?.productId || it.price === undefined) continue
      await pool.query(`update products set price = $2, updated_at = now() where id = $1`, [it.productId, String(it.price)])
      updated++
    }
    sendSuccess(res, { updated })
  } catch (err) {
    sendError(res, 500, 'Bulk product price update failed', err)
  }
}



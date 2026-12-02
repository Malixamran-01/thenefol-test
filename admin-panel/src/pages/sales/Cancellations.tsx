import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useToast } from '../../components/ToastProvider'
import { getApiBaseUrl } from '../../utils/apiUrl'

type Cancellation = {
  id: number
  order_number: string
  customer_name: string | null
  customer_email: string | null
  cancellation_reason: string
  cancellation_type: 'full' | 'partial'
  refund_amount: string
  refund_status: 'pending' | 'processing' | 'processed' | 'failed' | 'rejected' | 'manual' | 'not_required'
  refund_error: string | null
  refund_method: string | null
  razorpay_refund_id: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  admin_notes: string | null
  order_status: string
  payment_method: string | null
  paid_online: boolean
  created_at: string
}

type Tab = 'requests' | 'attention' | 'all'
type Dialog = { kind: 'reject' | 'mark'; row: Cancellation } | null

const REFUND_LABEL: Record<Cancellation['refund_status'], { text: string; cls: string }> = {
  pending: { text: 'Not started', cls: 'bg-slate-100 text-slate-700' },
  processing: { text: 'Processing on Razorpay', cls: 'bg-blue-50 text-blue-700' },
  processed: { text: 'Refunded', cls: 'bg-emerald-50 text-emerald-700' },
  failed: { text: 'Failed', cls: 'bg-red-50 text-red-700' },
  rejected: { text: 'Rejected', cls: 'bg-slate-100 text-slate-600' },
  manual: { text: 'Pay back by hand', cls: 'bg-amber-50 text-amber-800' },
  not_required: { text: 'Nothing to refund', cls: 'bg-slate-100 text-slate-600' },
}

const STATUS_LABEL: Record<Cancellation['status'], string> = {
  pending: 'Awaiting decision',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Withdrawn',
}

const rupees = (v: string | number) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const needsAttention = (c: Cancellation) => c.status === 'approved' && ['failed', 'manual', 'pending'].includes(c.refund_status)

/**
 * Cancellation requests and their refunds. Approving a request cancels the order and refunds it through
 * Razorpay; failed refunds can be retried; cash-on-delivery refunds are paid by hand and recorded here.
 */
export default function Cancellations() {
  const { notify } = useToast()
  const apiBase = getApiBaseUrl()
  const [rows, setRows] = useState<Cancellation[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('requests')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dialogText, setDialogText] = useState('')

  const headers = useMemo((): Record<string, string> => {
    const token = localStorage.getItem('auth_token')
    return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${apiBase}/cancellations/admin/all`, { headers })
      if (!res.ok) throw new Error(`Could not load cancellations (${res.status})`)
      const data = await res.json()
      setRows(Array.isArray(data) ? data : [])
    } catch (e: any) {
      notify('error', e?.message || 'Could not load cancellations')
    } finally {
      setLoading(false)
    }
  }, [apiBase, headers, notify])

  useEffect(() => {
    load()
  }, [load])

  const counts = useMemo(
    () => ({
      requests: rows.filter((r) => r.status === 'pending').length,
      attention: rows.filter(needsAttention).length,
      all: rows.length,
    }),
    [rows]
  )

  const visible = useMemo(() => {
    if (tab === 'requests') return rows.filter((r) => r.status === 'pending')
    if (tab === 'attention') return rows.filter(needsAttention)
    return rows
  }, [rows, tab])

  /** PUT an action; shows the server's message either way and reloads */
  const act = async (row: Cancellation, path: string, body: Record<string, unknown> = {}) => {
    setBusyId(row.id)
    try {
      const res = await fetch(`${apiBase}/cancellations/${row.id}/${path}`, { method: 'PUT', headers, body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
      notify('success', data?.message || 'Done')
      return true
    } catch (e: any) {
      notify('error', e?.message || 'Something went wrong')
      return false
    } finally {
      setBusyId(null)
      load()
    }
  }

  const approve = (row: Cancellation) => {
    const how = row.paid_online
      ? `${rupees(row.refund_amount)} will be refunded to the customer's original payment method through Razorpay.`
      : 'This order was not paid online; if cash was collected you will be asked to pay it back by hand.'
    if (!window.confirm(`Approve the cancellation of order ${row.order_number}?\n\nThe order will be cancelled. ${how}`)) return
    act(row, 'approve')
  }

  const retry = (row: Cancellation) => {
    if (!window.confirm(`Start the refund of ${rupees(row.refund_amount)} for order ${row.order_number} on Razorpay?`)) return
    act(row, 'refund')
  }

  const submitDialog = async () => {
    if (!dialog) return
    const text = dialogText.trim()
    if (!text) return
    const ok =
      dialog.kind === 'reject'
        ? await act(dialog.row, 'reject', { admin_notes: text })
        : await act(dialog.row, 'mark-refunded', { reference: text })
    if (ok) {
      setDialog(null)
      setDialogText('')
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'requests', label: 'Requests' },
    { id: 'attention', label: 'Refunds to sort out' },
    { id: 'all', label: 'All' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Cancellations & refunds</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Approving a request cancels the order and refunds online payments through Razorpay to the customer's original
            payment method. Cash-on-delivery money is paid back by hand and recorded here.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.label}
            <span className={`ml-2 rounded-full px-1.5 text-xs ${tab === t.id ? 'bg-white/20' : 'bg-white'}`}>{counts[t.id]}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3 text-right">Refund</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Refund status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">Loading…</td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  {tab === 'requests' ? 'No requests waiting.' : tab === 'attention' ? 'No refunds need attention.' : 'No cancellations yet.'}
                </td>
              </tr>
            ) : (
              visible.map((c) => {
                const refund = REFUND_LABEL[c.refund_status] || REFUND_LABEL.pending
                const busy = busyId === c.id
                return (
                  <tr key={c.id} className="align-top">
                    <td className="px-4 py-3">
                      <Link to={`/loginasadmin/orders/${encodeURIComponent(c.order_number)}`} className="font-medium text-slate-900 hover:underline">
                        {c.order_number}
                      </Link>
                      <div className="mt-0.5 text-xs text-slate-500">{new Date(c.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-900">{c.customer_name || '—'}</div>
                      <div className="text-xs text-slate-500">{c.customer_email}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-slate-700">
                      <span className="line-clamp-3">{c.cancellation_reason}</span>
                      {c.cancellation_type === 'partial' && <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 text-xs text-slate-600">Some items</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-medium text-slate-900">{rupees(c.refund_amount)}</div>
                      <div className="text-xs text-slate-500">{c.paid_online ? 'Paid online' : String(c.payment_method || '').toLowerCase() === 'cod' ? 'Cash on delivery' : c.payment_method || '—'}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{STATUS_LABEL[c.status] || c.status}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${refund.cls}`}>{refund.text}</span>
                      {c.razorpay_refund_id && <div className="mt-1 font-mono text-[11px] text-slate-500">{c.razorpay_refund_id}</div>}
                      {c.refund_status === 'failed' && c.refund_error && <div className="mt-1 max-w-[16rem] text-xs text-red-700">{c.refund_error}</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {c.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => approve(c)}
                              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                              {c.paid_online ? 'Approve & refund' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => { setDialog({ kind: 'reject', row: c }); setDialogText('') }}
                              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {c.status === 'approved' && c.paid_online && ['failed', 'pending'].includes(c.refund_status) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => retry(c)}
                            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {c.refund_status === 'failed' ? 'Retry refund' : 'Refund now'}
                          </button>
                        )}
                        {c.status === 'approved' && !c.paid_online && ['manual', 'failed', 'pending'].includes(c.refund_status) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => { setDialog({ kind: 'mark', row: c }); setDialogText('') }}
                            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                          >
                            Mark refunded
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDialog(null)}>
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2 className="text-lg font-semibold text-slate-900">
              {dialog.kind === 'reject' ? `Reject the request for ${dialog.row.order_number}` : `Record the refund for ${dialog.row.order_number}`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {dialog.kind === 'reject'
                ? 'Tell the customer why. They will be able to cancel again later.'
                : `Pay ${rupees(dialog.row.refund_amount)} back by bank transfer or UPI first, then enter the transfer reference (UTR or UPI transaction ID).`}
            </p>
            <textarea
              autoFocus
              value={dialogText}
              onChange={(e) => setDialogText(e.target.value)}
              rows={dialog.kind === 'reject' ? 3 : 2}
              className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
              placeholder={dialog.kind === 'reject' ? 'Reason for rejecting' : 'e.g. UTR 412345678901'}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button
                type="button"
                onClick={submitDialog}
                disabled={!dialogText.trim() || busyId === dialog.row.id}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {dialog.kind === 'reject' ? 'Reject request' : 'Mark refunded'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

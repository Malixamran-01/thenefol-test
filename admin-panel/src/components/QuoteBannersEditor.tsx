import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { uploadFile } from '../utils/upload'
import { useToast } from './ToastProvider'
import {
  DEFAULT_QUOTE_BANNERS,
  MAX_QUOTE_BANNERS,
  QUOTE_BANNERS_SECTION,
  parseQuoteBanners,
  showableQuoteBanners,
  type QuoteBanner,
} from '../../../common/src/quoteBanners'

const newId = () => `qb-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const blank = (): QuoteBanner => ({ id: newId(), image: '', quote: '', attribution: '', active: true })

/**
 * Quote banners shown above the footer on every storefront page: quote on the left, square image on the
 * right. Every page view shows one active banner, picked at random.
 */
export default function QuoteBannersEditor({ apiBase }: { apiBase: string }) {
  const { notify } = useToast()
  const [items, setItems] = useState<QuoteBanner[]>([])
  const [saved, setSaved] = useState('[]')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadTarget = useRef<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${apiBase}/cms/sections/home`)
      const sections = res.ok ? await res.json() : []
      const section = Array.isArray(sections) ? sections.find((s: any) => s.section_type === QUOTE_BANNERS_SECTION) : null
      const parsed = parseQuoteBanners(section?.content)
      setItems(parsed)
      setSaved(JSON.stringify(parsed))
    } catch (e) {
      console.error(e)
      notify('error', 'Failed to load the quote banners')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBase])

  const dirty = JSON.stringify(items) !== saved
  const update = (id: string, patch: Partial<QuoteBanner>) =>
    setItems((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)))
  const move = (index: number, by: number) =>
    setItems((prev) => {
      const next = [...prev]
      const [b] = next.splice(index, 1)
      next.splice(index + by, 0, b)
      return next
    })

  const pickImage = (id: string) => {
    uploadTarget.current = id
    fileInput.current?.click()
  }

  const upload = async (file: File | undefined) => {
    const id = uploadTarget.current
    if (!file || !id) return
    if (!file.type.startsWith('image/')) {
      notify('error', 'Please choose an image (JPG, PNG or WebP)')
      return
    }
    setUploadingId(id)
    try {
      update(id, { image: await uploadFile(file, apiBase) })
    } catch (e) {
      console.error(e)
      notify('error', 'Image upload failed')
    } finally {
      setUploadingId(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const save = async () => {
    const incomplete = items.filter((b) => b.active && (!b.image || !b.quote))
    if (incomplete.length) {
      notify('error', `${incomplete.length} visible banner${incomplete.length > 1 ? 's need' : ' needs'} both an image and a quote (or hide ${incomplete.length > 1 ? 'them' : 'it'}).`)
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`${apiBase}/cms/sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          page_slug: 'home',
          section_type: QUOTE_BANNERS_SECTION,
          title: 'Quote banners above the footer',
          content: { items },
          order_index: 90,
          is_active: true,
        }),
      })
      if (!res.ok) throw new Error('Failed to save')
      setSaved(JSON.stringify(items))
      notify('success', 'Quote banners saved')
    } catch (e) {
      console.error(e)
      notify('error', 'Failed to save the quote banners')
    } finally {
      setSaving(false)
    }
  }

  const live = showableQuoteBanners(items).length

  return (
    <div className="mt-3">
      <p className="text-sm text-slate-600">
        Shown just above the footer on every page: the quote on the left, the image on the right. Each time a page opens,
        one visible banner is picked at random. Use square images (1600×1600) and keep the subject in the middle, as the
        edges may be cropped on wide screens. Quotes read best under about 30 words.
      </p>
      <p className="mt-1 text-xs font-medium text-slate-500">
        {live > 0
          ? `${live} of ${items.length} showing on the site`
          : `None of yours is ready yet, so the site shows the ${DEFAULT_QUOTE_BANNERS.length} default quotes (${DEFAULT_QUOTE_BANNERS.map((b) => b.attribution).join(', ')}) with ingredient photos. Adding your own replaces them.`}
      </p>

      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading…</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {items.map((b, i) => (
            <li
              key={b.id}
              className={`flex flex-col gap-3 rounded-lg border bg-white p-3 sm:flex-row ${b.active ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-70'}`}
            >
              <button
                type="button"
                onClick={() => pickImage(b.id)}
                disabled={uploadingId !== null}
                className="relative flex aspect-square w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-500 hover:border-slate-400"
                aria-label={b.image ? 'Replace image' : 'Upload image'}
              >
                {b.image ? (
                  <img src={b.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1">
                    <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    Add image
                  </span>
                )}
                {uploadingId === b.id && (
                  <span className="absolute inset-0 flex items-center justify-center bg-white/80 font-medium text-slate-700">Uploading…</span>
                )}
              </button>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <textarea
                  value={b.quote}
                  onChange={(e) => update(b.id, { quote: e.target.value })}
                  rows={3}
                  placeholder="Quote or saying, e.g. “Beauty begins the moment you decide to be yourself.”"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={b.attribution}
                  onChange={(e) => update(b.id, { attribution: e.target.value })}
                  placeholder="Attribution (optional), e.g. Coco Chanel"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex shrink-0 gap-1 sm:flex-col">
                <IconButton label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton label="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1}>
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                <IconButton label={b.active ? 'Hide from site' : 'Show on site'} onClick={() => update(b.id, { active: !b.active })}>
                  {b.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </IconButton>
                <IconButton label="Delete" danger onClick={() => setItems((prev) => prev.filter((x) => x.id !== b.id))}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, blank()])}
          disabled={loading || items.length >= MAX_QUOTE_BANNERS}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Add banner {items.length >= MAX_QUOTE_BANNERS ? `(max ${MAX_QUOTE_BANNERS})` : ''}
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty || uploadingId !== null}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save banners'}
        </button>
        <button
          type="button"
          onClick={load}
          disabled={loading || saving}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" />
          Reload
        </button>
        {dirty && <span className="text-xs font-medium text-amber-700">Unsaved changes</span>}
      </div>
    </div>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 text-slate-600 disabled:opacity-30 ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-50'}`}
    >
      {children}
    </button>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { uploadFile } from '../utils/upload'
import { useToast } from './ToastProvider'
import {
  CONCERN_PANELS_MAX,
  CONCERN_PANELS_SECTION,
  parseConcernPanelImages,
  type ConcernPanelImages,
} from '../../../common/src/concernPanels'

type ConcernRow = { id: number; slug: string; name: string; show_in_nav: boolean; product_count: number }

/**
 * Photos for the homepage Shop by Concern panels. Each concern can have its own photo; without one
 * the storefront shows a product photo from that concern. Saved as a home-page CMS section.
 */
export default function ConcernPanelPhotosEditor({ apiBase }: { apiBase: string }) {
  const { notify } = useToast()
  const [concerns, setConcerns] = useState<ConcernRow[]>([])
  const [images, setImages] = useState<ConcernPanelImages>({})
  const [saved, setSaved] = useState<ConcernPanelImages>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null)
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({})

  const load = async () => {
    setLoading(true)
    try {
      const [concernRes, sectionRes] = await Promise.all([
        fetch(`${apiBase}/concerns`),
        fetch(`${apiBase}/cms/sections/home`),
      ])
      const rows: ConcernRow[] = concernRes.ok ? await concernRes.json() : []
      setConcerns((Array.isArray(rows) ? rows : []).filter((c) => c.show_in_nav && c.product_count > 0))
      const sections = sectionRes.ok ? await sectionRes.json() : []
      const section = Array.isArray(sections) ? sections.find((s: any) => s.section_type === CONCERN_PANELS_SECTION) : null
      const parsed = parseConcernPanelImages(section?.content)
      setImages(parsed)
      setSaved(parsed)
    } catch (e) {
      console.error(e)
      notify('error', 'Failed to load concern photos')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBase])

  const dirty = useMemo(() => JSON.stringify(images) !== JSON.stringify(saved), [images, saved])

  const upload = async (slug: string, file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('error', 'Please choose an image file')
      return
    }
    setUploadingSlug(slug)
    try {
      const url = await uploadFile(file, apiBase)
      setImages((prev) => ({ ...prev, [slug]: url }))
    } catch (e) {
      console.error(e)
      notify('error', 'Upload failed')
    } finally {
      setUploadingSlug(null)
      const input = fileInputs.current[slug]
      if (input) input.value = ''
    }
  }

  const remove = (slug: string) =>
    setImages((prev) => {
      const next = { ...prev }
      delete next[slug]
      return next
    })

  const save = async () => {
    setSaving(true)
    try {
      // Drop photos of concerns that no longer exist
      const known = new Set(concerns.map((c) => c.slug))
      const clean = Object.fromEntries(Object.entries(images).filter(([slug]) => known.has(slug)))
      const res = await fetch(`${apiBase}/cms/sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          page_slug: 'home',
          section_type: CONCERN_PANELS_SECTION,
          title: 'Shop by Concern — panel photos',
          content: { images: clean },
          order_index: 3,
          is_active: true,
        }),
      })
      if (!res.ok) throw new Error('Failed to save')
      setImages(clean)
      setSaved(clean)
      notify('success', 'Shop by Concern photos saved')
    } catch (e) {
      console.error(e)
      notify('error', 'Failed to save concern photos')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-slate-600">
        Tall black-and-white panels on the homepage that open in colour on hover. Upload a portrait photo
        (about 3:4, at least 900×1200) for any concern; without one, the panel shows a product photo from that
        concern. The homepage shows the first {CONCERN_PANELS_MAX} concerns in the order set in Catalog → Concerns.
      </p>

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading concerns…</p>
      ) : concerns.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No concerns to show yet. Concerns appear here once they are switched on for the menu and have products.
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {concerns.map((c, i) => {
            const url = images[c.slug]
            const onHomepage = i < CONCERN_PANELS_MAX
            const busy = uploadingSlug === c.slug
            return (
              <li key={c.slug} className={`flex flex-col rounded-lg border bg-white p-2 ${onHomepage ? 'border-slate-200' : 'border-dashed border-slate-200 opacity-70'}`}>
                <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-slate-100">
                  {url ? (
                    <img src={url} alt={c.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-slate-500">
                      <ImagePlus className="h-6 w-6 text-slate-400" aria-hidden="true" />
                      Product photo (default)
                    </div>
                  )}
                  {busy && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-xs font-medium text-slate-700">
                      Uploading…
                    </div>
                  )}
                </div>
                <p className="mt-2 truncate text-sm font-medium text-slate-900" title={c.name}>
                  {i + 1}. {c.name}
                </p>
                <p className="text-[11px] text-slate-500">{onHomepage ? 'Shown on homepage' : `Not shown (first ${CONCERN_PANELS_MAX} only)`}</p>
                <div className="mt-2 flex gap-1.5">
                  <input
                    ref={(el) => { fileInputs.current[c.slug] = el }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => upload(c.slug, e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputs.current[c.slug]?.click()}
                    className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {url ? 'Replace' : 'Upload'}
                  </button>
                  {url && (
                    <button
                      type="button"
                      onClick={() => remove(c.slug)}
                      aria-label={`Remove photo for ${c.name}`}
                      className="rounded-md border border-slate-300 px-2 py-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save photos'}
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

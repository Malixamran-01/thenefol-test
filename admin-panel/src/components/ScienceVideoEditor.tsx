import { useEffect, useRef, useState } from 'react'
import { Film, RefreshCw, Save, Trash2, Upload } from 'lucide-react'
import { MAX_VIDEO_BYTES, VIDEO_ACCEPT, uploadMedia } from '../utils/upload'
import { useToast } from './ToastProvider'
import { SCIENCE_SECTION, parseScienceSection, type ScienceSectionMedia } from '../../../common/src/scienceSection'

const EMPTY: ScienceSectionMedia = { video: null, poster: null }

/**
 * Background video for the homepage "Science of Botanicals" section. It plays muted on a loop behind the
 * text, pinned while the cards scroll over it. Without one, the storefront shows an animated backdrop.
 */
export default function ScienceVideoEditor({ apiBase }: { apiBase: string }) {
  const { notify } = useToast()
  const [media, setMedia] = useState<ScienceSectionMedia>(EMPTY)
  const [saved, setSaved] = useState<ScienceSectionMedia>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${apiBase}/cms/sections/home`)
      const sections = res.ok ? await res.json() : []
      const section = Array.isArray(sections) ? sections.find((s: any) => s.section_type === SCIENCE_SECTION) : null
      const parsed = parseScienceSection(section?.content)
      setMedia(parsed)
      setSaved(parsed)
    } catch (e) {
      console.error(e)
      notify('error', 'Failed to load the science section video')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBase])

  const dirty = media.video !== saved.video || media.poster !== saved.poster

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('video/')) {
      notify('error', 'Please choose a video file (MP4 or WebM)')
      return
    }
    if (file.size > MAX_VIDEO_BYTES) {
      notify('error', 'That video is too large. Keep it under 200 MB (ideally under 15 MB).')
      return
    }
    setProgress(0)
    try {
      const { url, poster } = await uploadMedia(file, apiBase, setProgress)
      setMedia({ video: url, poster })
    } catch (e) {
      console.error(e)
      notify('error', 'Upload failed')
    } finally {
      setProgress(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch(`${apiBase}/cms/sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          page_slug: 'home',
          section_type: SCIENCE_SECTION,
          title: 'Science of Botanicals — background video',
          content: { video: media.video, poster: media.poster },
          order_index: 4,
          is_active: true,
        }),
      })
      if (!res.ok) throw new Error('Failed to save')
      setSaved(media)
      notify('success', 'Science section video saved')
    } catch (e) {
      console.error(e)
      notify('error', 'Failed to save the video')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-slate-600">
        Full-screen background behind the &ldquo;Nature Decoded&rdquo; section. It plays muted on a loop while the cards
        scroll over it. Use a 16:9 MP4 on a black background, 8–12 seconds that loops seamlessly, ideally under 15 MB.
        Keep the main subject on the right half; the left side sits behind the text. Without a video, the section shows a
        soft animated glow instead.
      </p>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="relative aspect-video w-full max-w-md overflow-hidden rounded-lg bg-slate-900">
          {loading ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">Loading…</div>
          ) : media.video ? (
            <video src={media.video} poster={media.poster || undefined} className="h-full w-full object-cover" muted loop playsInline autoPlay controls />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-slate-400">
              <Film className="h-7 w-7" aria-hidden="true" />
              No video yet (animated glow shown)
            </div>
          )}
          {progress !== null && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/80 text-xs font-medium text-white">
              Uploading… {progress}%
              <div className="h-1 w-40 overflow-hidden rounded bg-white/20">
                <div className="h-full bg-white" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInput}
            type="file"
            accept={VIDEO_ACCEPT}
            className="hidden"
            onChange={(e) => upload(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={progress !== null}
            onClick={() => fileInput.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {media.video ? 'Replace video' : 'Upload video'}
          </button>
          {media.video && (
            <button
              type="button"
              onClick={() => setMedia(EMPTY)}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty || progress !== null}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save video'}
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

import { useEffect, useRef, useState } from 'react'
import { Button, Card, CardTitle, Notice } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useEvents } from '../../lib/events'
import { useUploadPhotos, type UploadProgress } from '../../lib/photos'

/** 사진 올리기 버튼 + 고른 사진 미리보기 + 일정 연결 + 진행 상황 */
export function PhotoUploader({ fixedEventId, label = '사진 올리기' }: { fixedEventId?: string; label?: string }) {
  const { profile } = useAuth()
  const events = useEvents()
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [eventId, setEventId] = useState(fixedEventId ?? '')
  const [progress, setProgress] = useState<UploadProgress | null>(null)
  const [result, setResult] = useState<{ total: number; failed: number } | null>(null)
  const upload = useUploadPhotos(profile?.id)

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])

  function pick(list: FileList | null) {
    const picked = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'))
    if (picked.length === 0) return
    setResult(null)
    setFiles(picked.slice(0, 30))
  }

  async function start() {
    setProgress({ done: 0, total: files.length, failed: 0 })
    const r = await upload.mutateAsync({ files, eventId: eventId || null, onProgress: setProgress })
    setResult(r)
    setFiles([])
    setProgress(null)
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ''
        }}
      />
      {files.length === 0 ? (
        <div className="flex flex-col gap-2">
          <Button onClick={() => input.current?.click()} className="self-start">
            + {label}
          </Button>
          {result && result.failed === 0 && <Notice tone="success">사진 {result.total}장을 올렸어요.</Notice>}
          {result && result.failed > 0 && (
            <Notice>
              {result.total}장 중 {result.failed}장을 올리지 못했어요. 다시 시도해 주세요.
            </Notice>
          )}
        </div>
      ) : (
        <Card>
          <CardTitle accent="coral">사진 {files.length}장 올리기</CardTitle>
          <ul className="mb-3 grid grid-cols-5 gap-1">
            {previews.map((u, i) => (
              <li key={u} className="relative aspect-square overflow-hidden rounded-lg bg-navy/5">
                <img src={u} alt="" className="size-full object-cover" />
                {!progress && (
                  <button
                    type="button"
                    aria-label="빼기"
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-black/50 text-xs text-white"
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!fixedEventId && (
            <label className="mb-3 flex flex-col gap-1.5">
              <span className="text-sm font-semibold">연결할 일정 (선택)</span>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                disabled={!!progress}
                className="h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 text-base outline-none focus:border-navy/40"
              >
                <option value="">일정 없음</option>
                {events.data?.slice().reverse().map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.start_date})
                  </option>
                ))}
              </select>
            </label>
          )}
          {progress && (
            <div className="mb-3">
              <div className="h-2 overflow-hidden rounded-full bg-navy/10">
                <div className="h-full bg-coral transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-navy/55">
                {progress.done} / {progress.total}장 올리는 중… 화면을 닫지 말아 주세요.
              </p>
            </div>
          )}
          {upload.isError && <Notice>사진을 올리지 못했어요. 잠시 후 다시 해 주세요.</Notice>}
          <div className="flex gap-2">
            <Button onClick={() => void start()} disabled={!!progress}>
              {progress ? '올리는 중…' : `${files.length}장 올리기`}
            </Button>
            {!progress && (
              <Button variant="soft" onClick={() => setFiles([])}>
                취소
              </Button>
            )}
          </div>
        </Card>
      )}
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, Notice } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers } from '../../lib/prayers'
import { useEvents } from '../../lib/events'
import { useDeletePhoto, useSignedUrls, useUpdatePhoto, type Photo } from '../../lib/photos'
import { shortDateFromIso } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'

/** 사진 크게 보기 — 올린 사람, 날짜, 연결된 일정, 캡션, 삭제 */
export function PhotoViewer({ photos, index, onIndex, onClose }: { photos: Photo[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const photo = photos[index]
  const { profile, isLeader } = useAuth()
  const members = useMembers()
  const events = useEvents()
  const signed = useSignedUrls(photo ? [photo.storage_path] : [])
  const thumb = useSignedUrls(photo?.thumb_path ? [photo.thumb_path] : [])
  const del = useDeletePhoto()
  const update = useUpdatePhoto()
  const [editing, setEditing] = useState(false)
  const [caption, setCaption] = useState(photo?.caption ?? '')
  const [eventId, setEventId] = useState(photo?.event_id ?? '')
  const touchX = useRef<number | null>(null)

  const hasPrev = index > 0
  const hasNext = index < photos.length - 1

  useEffect(() => {
    setEditing(false)
    setCaption(photo?.caption ?? '')
    setEventId(photo?.event_id ?? '')
  }, [photo?.id, photo?.caption, photo?.event_id])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (editing) return
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && hasPrev) onIndex(index - 1)
      if (e.key === 'ArrowRight' && hasNext) onIndex(index + 1)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [index, hasPrev, hasNext, onClose, onIndex, editing])

  if (!photo) return null
  const canEdit = photo.uploaded_by === profile?.id || isLeader
  const uploader = members.data?.find((m) => m.id === photo.uploaded_by)?.display_name ?? ''
  const event = events.data?.find((e) => e.id === photo.event_id)
  const src = signed.data?.[photo.storage_path] ?? (photo.thumb_path ? thumb.data?.[photo.thumb_path] : undefined)

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0f1424] text-white" role="dialog" aria-modal="true" aria-label="사진 보기">
      <div className="flex items-center justify-between px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <span className="px-2 text-sm text-white/60">
          {index + 1} / {photos.length}
        </span>
        <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label="닫기">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-2"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          touchX.current = null
          if (dx > 50 && hasPrev) onIndex(index - 1)
          if (dx < -50 && hasNext) onIndex(index + 1)
        }}
      >
        {src ? (
          <img src={src} alt={photo.caption ?? ''} className="max-h-full max-w-full rounded-lg object-contain" />
        ) : (
          <p className="text-sm text-white/50">불러오는 중…</p>
        )}
        {hasPrev && (
          <button type="button" onClick={() => onIndex(index - 1)} aria-label="이전 사진" className="absolute left-2 hidden size-11 place-items-center rounded-full bg-black/30 hover:bg-black/50 sm:grid">
            <Icon name="chevron" className="size-6 rotate-180" />
          </button>
        )}
        {hasNext && (
          <button type="button" onClick={() => onIndex(index + 1)} aria-label="다음 사진" className="absolute right-2 hidden size-11 place-items-center rounded-full bg-black/30 hover:bg-black/50 sm:grid">
            <Icon name="chevron" className="size-6" />
          </button>
        )}
      </div>

      <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
        {editing ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 text-navy">
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, 500))}
              placeholder="사진 설명 (선택)"
              className="h-11 rounded-xl border border-navy/10 bg-cream/40 px-3 outline-none focus:border-navy/40"
              autoFocus
            />
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="h-11 rounded-xl border border-navy/10 bg-cream/40 px-3 outline-none"
            >
              <option value="">연결된 일정 없음</option>
              {events.data?.slice().reverse().map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.start_date})
                </option>
              ))}
            </select>
            {update.isError && <Notice>{errorMessage(update.error)}</Notice>}
            <div className="flex gap-2">
              <Button
                disabled={update.isPending}
                onClick={() =>
                  update.mutate({ id: photo.id, caption, eventId: eventId || null }, { onSuccess: () => setEditing(false) })
                }
              >
                저장
              </Button>
              <Button variant="soft" onClick={() => setEditing(false)}>
                취소
              </Button>
            </div>
          </div>
        ) : (
          <>
            {photo.caption && <p className="mb-1.5 whitespace-pre-wrap break-words">{photo.caption}</p>}
            <p className="text-sm text-white/60">
              {uploader && `${uploader} · `}
              {shortDateFromIso(photo.created_at)}
              {event && (
                <>
                  {' · '}
                  <Link to={`/events/${event.id}`} onClick={onClose} className="text-mustard underline underline-offset-2">
                    {event.title}
                  </Link>
                </>
              )}
            </p>
            {canEdit && (
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setEditing(true)} className="h-9 rounded-full bg-white/10 px-4 text-sm hover:bg-white/20">
                  설명·일정 수정
                </button>
                <button
                  type="button"
                  disabled={del.isPending}
                  onClick={() => {
                    if (!window.confirm('이 사진을 지울까요? 되돌릴 수 없어요.')) return
                    del.mutate(photo, {
                      onSuccess: () => {
                        if (photos.length <= 1) onClose()
                        else if (index >= photos.length - 1) onIndex(index - 1)
                      },
                    })
                  }}
                  className="h-9 rounded-full bg-coral/80 px-4 text-sm hover:bg-coral"
                >
                  삭제
                </button>
              </div>
            )}
            {del.isError && <p className="mt-2 text-sm text-coral">{errorMessage(del.error)}</p>}
          </>
        )}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Card, Empty, Notice, PageTitle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useAuth } from '../../auth/AuthProvider'
import { STORAGE_LIMIT, usePhotos, useStorageUsage, type Photo } from '../../lib/photos'
import { useEvents, type EventRow } from '../../lib/events'
import { bytesKo, dateRangeKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { PhotoGrid } from './PhotoGrid'
import { PhotoViewer } from './PhotoViewer'
import { PhotoUploader } from './PhotoUploader'

const PAGE = 60

export default function Photos() {
  const [tab, setTab] = useState<'all' | 'albums'>('all')
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<number | null>(null)
  const photos = usePhotos()
  const { isLeader } = useAuth()
  const shown = photos.data?.slice(0, limit) ?? []

  return (
    <>
      <PageTitle>앨범</PageTitle>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 rounded-full bg-white p-1 shadow-soft" role="tablist">
          {(['all', 'albums'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`h-10 rounded-full font-display text-[15px] transition ${tab === t ? 'bg-navy text-white' : 'text-navy/60'}`}
            >
              {t === 'all' ? '전체' : '일정별'}
            </button>
          ))}
        </div>

        {photos.isError && <Notice>{errorMessage(photos.error)}</Notice>}
        {photos.isPending && <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>}

        {tab === 'all' && photos.data && (
          <PhotoUploader>
            {({ open: pick, panel }) => (
              <>
                {panel}
                {photos.data.length === 0 ? (
                  // 빈 앨범: 카드 어디를 눌러도 사진 추가
                  <button type="button" onClick={pick} className="rounded-card bg-white shadow-soft transition active:scale-[0.99]">
                    <Empty color="coral" title="첫 사진을 기다리고 있어요">
                      <span className="mt-3 inline-grid size-12 place-items-center rounded-full bg-coral text-white shadow-soft">
                        <Icon name="plus" className="size-6 stroke-[2.6]" />
                      </span>
                    </Empty>
                  </button>
                ) : (
                  <Card className="p-3">
                    <PhotoGrid photos={shown} onOpen={setOpen} onAdd={pick} />
                    {photos.data.length > limit && (
                      <div className="mt-2 flex justify-center">
                        <button type="button" onClick={() => setLimit(limit + PAGE)} className="h-10 rounded-full px-4 text-sm text-navy/60 hover:bg-cream">
                          더 보기
                        </button>
                      </div>
                    )}
                    {open !== null && <PhotoViewer photos={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
                  </Card>
                )}
              </>
            )}
          </PhotoUploader>
        )}

        {tab === 'albums' && photos.data && <Albums photos={photos.data} />}

        {isLeader && <StorageUsage />}
      </div>
    </>
  )
}

/** 일정별: 일정 제목이 쭉 있고, 눌러서 펼치면 그 일정 사진과 + 칸 */
function Albums({ photos }: { photos: Photo[] }) {
  const events = useEvents()
  const [openId, setOpenId] = useState<string | null>(null)
  const byEvent = useMemo(() => {
    const m = new Map<string, Photo[]>()
    for (const p of photos) if (p.event_id) m.set(p.event_id, [...(m.get(p.event_id) ?? []), p])
    return m
  }, [photos])
  // 최근 일정이 위로
  const list = useMemo(() => (events.data ?? []).slice().reverse(), [events.data])
  const noEvent = photos.filter((p) => !p.event_id).length

  if (events.isPending) return <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
  if (list.length === 0) {
    return (
      <Card>
        <Empty color="blue" title="아직 일정이 없어요">
          일정을 등록하면 여기에 일정별 앨범이 생겨요.
        </Empty>
      </Card>
    )
  }

  return (
    <>
      <ul className="flex flex-col gap-2">
          {list.map((e) => (
            <AlbumRow
              key={e.id}
              event={e}
              photos={byEvent.get(e.id) ?? []}
              open={openId === e.id}
              onToggle={() => setOpenId(openId === e.id ? null : e.id)}
            />
          ))}
      </ul>
      {noEvent > 0 && <p className="text-center text-xs text-navy/45">일정에 연결되지 않은 사진 {noEvent}장은 [전체]에서 볼 수 있어요.</p>}
    </>
  )
}

function AlbumRow({ event, photos, open, onToggle }: { event: EventRow; photos: Photo[]; open: boolean; onToggle: () => void }) {
  const [viewing, setViewing] = useState<number | null>(null)
  return (
    <li className="rounded-2xl bg-white shadow-soft">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2 py-2.5 pr-3 pl-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-display text-lg leading-tight">{event.title}</span>
            <span className="shrink-0 text-xs text-navy/40">사진 {photos.length}장</span>
          </span>
          <span className="mt-0.5 block text-xs leading-tight text-navy/45">{dateRangeKo(event.start_date, event.end_date, true)}</span>
        </span>
        <Icon name="chevron" className={`size-5 shrink-0 text-navy/40 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="px-3 pb-3">
          <PhotoUploader fixedEventId={event.id}>
            {({ open: pick, panel }) => (
              <div className="flex flex-col gap-3">
                {panel}
                <PhotoGrid photos={photos} onOpen={setViewing} onAdd={pick} cols={4} />
              </div>
            )}
          </PhotoUploader>
          {viewing !== null && <PhotoViewer photos={photos} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />}
        </div>
      )}
    </li>
  )
}

function StorageUsage() {
  const usage = useStorageUsage(true)
  if (!usage.data) return null
  const ratio = Math.min(usage.data.bytes / STORAGE_LIMIT, 1)
  const warn = ratio >= 0.8
  return (
    <Card>
      <p className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold">사진 저장 공간</span>
        <span className={warn ? 'font-semibold text-[#b5462a]' : 'text-navy/55'}>
          {bytesKo(usage.data.bytes)} / 1GB
        </span>
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-navy/10">
        <div className={`h-full ${warn ? 'bg-coral' : 'bg-green'}`} style={{ width: `${Math.max(ratio * 100, 1)}%` }} />
      </div>
      {warn && <p className="mt-2 text-xs text-[#b5462a]">무료 공간이 80%를 넘었어요. 오래된 사진 정리가 필요해요.</p>}
    </Card>
  )
}

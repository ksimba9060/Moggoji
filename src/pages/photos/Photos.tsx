import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Card, Empty, Notice, PageTitle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useAuth } from '../../auth/AuthProvider'
import { STORAGE_LIMIT, usePhotos, useSignedUrls, useStorageUsage, type Photo } from '../../lib/photos'
import { useEvents } from '../../lib/events'
import { bytesKo, dateKo } from '../../lib/format'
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
                  <>
                    <PhotoGrid photos={shown} onOpen={setOpen} onAdd={pick} />
                    {photos.data.length > limit && (
                      <button type="button" onClick={() => setLimit(limit + PAGE)} className="mx-auto h-10 rounded-full px-4 text-sm text-navy/60 hover:bg-white">
                        더 보기
                      </button>
                    )}
                    {open !== null && <PhotoViewer photos={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
                  </>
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

function Albums({ photos }: { photos: Photo[] }) {
  const events = useEvents()
  const albums = useMemo(() => {
    const byEvent = new Map<string, Photo[]>()
    for (const p of photos) {
      if (!p.event_id) continue
      byEvent.set(p.event_id, [...(byEvent.get(p.event_id) ?? []), p])
    }
    return (events.data ?? [])
      .filter((e) => byEvent.has(e.id))
      .map((e) => ({ event: e, photos: byEvent.get(e.id)! }))
      .reverse()
  }, [photos, events.data])
  const covers = useSignedUrls(albums.map((a) => a.photos[0].thumb_path ?? a.photos[0].storage_path))
  const noEvent = photos.filter((p) => !p.event_id).length

  if (albums.length === 0) {
    return (
      <Card>
        <Empty color="blue" title="일정에 연결된 사진이 아직 없어요">
          사진을 올릴 때 일정을 고르면 여기에 모여요.
        </Empty>
      </Card>
    )
  }

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {albums.map(({ event, photos: ps }) => {
          const cover = covers.data?.[ps[0].thumb_path ?? ps[0].storage_path]
          return (
            <li key={event.id}>
              <Link to={`/events/${event.id}`} className="block overflow-hidden rounded-card bg-white shadow-soft">
                <div className="aspect-square bg-navy/5">{cover && <img src={cover} alt="" className="size-full object-cover" loading="lazy" />}</div>
                <div className="p-3">
                  <p className="truncate font-display">{event.title}</p>
                  <p className="text-xs text-navy/50">
                    {dateKo(event.start_date)} · {ps.length}장
                  </p>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {noEvent > 0 && <p className="text-center text-xs text-navy/45">일정에 연결되지 않은 사진 {noEvent}장은 [전체]에서 볼 수 있어요.</p>}
    </>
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

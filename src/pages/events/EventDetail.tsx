import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Card, CardTitle, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useDeleteEvent, useEvent } from '../../lib/events'
import { usePhotos } from '../../lib/photos'
import { dateRangeKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { EventForm } from './EventForm'
import { AddPhotoTile, PhotoGrid } from '../photos/PhotoGrid'
import { Icon, type IconName } from '../../components/Icon'
import { PhotoViewer } from '../photos/PhotoViewer'
import { PhotoUploader } from '../photos/PhotoUploader'

export default function EventDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isLeader } = useAuth()
  const event = useEvent(id)
  const photos = usePhotos(id)
  const del = useDeleteEvent()
  const [editing, setEditing] = useState(false)
  const [open, setOpen] = useState<number | null>(null)

  if (event.isPending || event.isError || !event.data) {
    return (
      <>
        <PageTitle>목장 일정</PageTitle>
        {event.isPending ? (
          <p className="py-10 text-center text-sm text-navy/40">불러오는 중…</p>
        ) : event.isError ? (
          <Notice>{errorMessage(event.error)}</Notice>
        ) : (
          <Card>
            <Empty color="blue" title="일정을 찾을 수 없어요">
              <div className="mt-4">
                <Button to="/events">일정 목록으로</Button>
              </div>
            </Empty>
          </Card>
        )}
      </>
    )
  }
  const e = event.data

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>{editing ? '일정 수정' : '목장 일정'}</PageTitle>

      {/* 일정 정보 — 수정을 누르면 이 자리에서 바로 고쳐요 */}
      {editing ? (
        <EventForm initial={e} onCancel={() => setEditing(false)} onDone={() => setEditing(false)} />
      ) : (
        <Card>
          <h2 className="mb-4 font-display text-2xl leading-snug break-keep">{e.title}</h2>
          <dl className="flex flex-col gap-3">
            <InfoRow icon="calendar" label="날짜">
              {dateRangeKo(e.start_date, e.end_date, true)}
            </InfoRow>
            {e.place && (
              <InfoRow icon="pin" label="장소">
                {e.place}
              </InfoRow>
            )}
            {e.description && (
              <InfoRow icon="note" label="설명">
                <span className="whitespace-pre-wrap break-words leading-relaxed">{e.description}</span>
              </InfoRow>
            )}
          </dl>
        </Card>
      )}

      {/* 사진은 정보 아래에 작게 */}
      <Card>
        <CardTitle accent="coral" action={photos.data && photos.data.length > 0 ? <span className="text-sm text-navy/45">{photos.data.length}장</span> : undefined}>
          사진
        </CardTitle>
        <PhotoUploader fixedEventId={e.id}>
          {({ open: pick, panel }) => (
            <div className="flex flex-col gap-3">
              {panel}
              {photos.data && photos.data.length > 0 ? (
                <PhotoGrid photos={photos.data} onOpen={setOpen} onAdd={pick} cols={4} />
              ) : (
                <ul className="grid grid-cols-4 gap-1">
                  <li>
                    <AddPhotoTile onClick={pick} label="사진 추가" />
                  </li>
                </ul>
              )}
            </div>
          )}
        </PhotoUploader>
      </Card>
      {open !== null && photos.data && <PhotoViewer photos={photos.data} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}

      {isLeader && !editing && (
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setEditing(true)}>
            일정 수정
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={del.isPending}
            onClick={() => {
              if (!window.confirm(`'${e.title}' 일정을 지울까요? 연결된 사진은 지워지지 않고 앨범 [전체]에 남아요.`)) return
              del.mutate(e.id, { onSuccess: () => navigate('/events', { replace: true }) })
            }}
          >
            일정 삭제
          </Button>
        </div>
      )}
      {del.isError && <Notice>{errorMessage(del.error)}</Notice>}
    </div>
  )
}

function InfoRow({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="flex shrink-0 items-start pt-0.5 text-blue" aria-label={label} title={label}>
        <Icon name={icon} className="size-5" />
      </dt>
      <dd className="min-w-0 flex-1 text-[15px] text-navy/85">{children}</dd>
    </div>
  )
}

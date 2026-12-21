import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Card, CardTitle, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useDeleteEvent, useEvent } from '../../lib/events'
import { usePhotos } from '../../lib/photos'
import { dateRangeKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { EventForm } from './EventForm'
import { PhotoGrid } from '../photos/PhotoGrid'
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
      {editing ? (
        <>
          <PageTitle>일정 수정</PageTitle>
          <EventForm initial={e} onCancel={() => setEditing(false)} onDone={() => setEditing(false)} />
        </>
      ) : (
        <>
          <div>
            <PageTitle sub={`${dateRangeKo(e.start_date, e.end_date, true)}${e.place ? ` · ${e.place}` : ''}`}>{e.title}</PageTitle>
            {e.description && (
              <Card>
                <p className="whitespace-pre-wrap break-words leading-relaxed">{e.description}</p>
              </Card>
            )}
          </div>
          {isLeader && (
            <div className="flex gap-2">
              <Button variant="soft" onClick={() => setEditing(true)}>
                일정 수정
              </Button>
              <Button
                variant="danger"
                disabled={del.isPending}
                onClick={() => {
                  if (!window.confirm(`'${e.title}' 일정을 지울까요? 연결된 사진은 지워지지 않고 [전체] 사진첩에 남아요.`)) return
                  del.mutate(e.id, { onSuccess: () => navigate('/events', { replace: true }) })
                }}
              >
                일정 삭제
              </Button>
            </div>
          )}
          {del.isError && <Notice>{errorMessage(del.error)}</Notice>}
        </>
      )}

      <Card>
        <CardTitle accent="coral" action={photos.data && photos.data.length > 0 ? <span className="text-sm text-navy/45">{photos.data.length}장</span> : undefined}>
          사진
        </CardTitle>
        <div className="mb-3">
          <PhotoUploader fixedEventId={e.id} label="이 일정에 사진 올리기" />
        </div>
        {photos.data && photos.data.length === 0 && <Empty color="coral" title="아직 사진이 없어요" />}
        {photos.data && photos.data.length > 0 && <PhotoGrid photos={photos.data} onOpen={setOpen} />}
      </Card>
      {open !== null && photos.data && <PhotoViewer photos={photos.data} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}

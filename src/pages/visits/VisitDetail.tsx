import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Card, Empty, Notice, PageTitle, Sheet } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers } from '../../lib/prayers'
import { useDeleteVisit, useVisits, visitRounds } from '../../lib/visits'
import { dateKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { VisitForm } from './VisitForm'

/** 심방 한 건 자세히 — 대상, 날짜, 리더, 내용. 쓴 리더는 수정·삭제, 예정이면 '일지 쓰기' */
export default function VisitDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const visits = useVisits()
  const members = useMembers()
  const del = useDeleteVisit()
  const [editing, setEditing] = useState<'edit' | 'write' | null>(null)

  const visit = visits.data?.find((v) => v.id === id)
  const rounds = useMemo(() => visitRounds(visits.data ?? []), [visits.data])
  const byId = useMemo(() => new Map((members.data ?? []).map((m) => [m.id, m])), [members.data])
  const nameOf = (mid: string) => byId.get(mid)?.display_name ?? '알 수 없음'
  const flock = (members.data ?? []).filter((m) => m.role !== 'leader' && (m.active || visit?.memberIds.includes(m.id)))

  if (visits.isPending) {
    return (
      <>
        <PageTitle>심방 일지</PageTitle>
        <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
      </>
    )
  }
  if (!visit) {
    return (
      <>
        <PageTitle>심방 일지</PageTitle>
        {visits.isError ? (
          <Notice>{errorMessage(visits.error)}</Notice>
        ) : (
          <Card>
            <Empty color="coral" title="심방 기록을 찾을 수 없어요" />
          </Card>
        )}
      </>
    )
  }

  const planned = visit.status === 'planned'
  const mine = visit.written_by === profile?.id
  const round = rounds.get(visit.id)

  return (
    <>
      <PageTitle>심방 일지</PageTitle>
      <div className="flex flex-col gap-4">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <h2 className="font-display text-2xl leading-tight">{visit.memberIds[0] ? nameOf(visit.memberIds[0]) : '알 수 없음'}</h2>
            {planned ? (
              <span className="rounded-md bg-mustard/25 px-2 py-0.5 text-xs font-semibold text-[#7a5d10]">예정</span>
            ) : (
              round && <span className="text-sm text-navy/45">{round}회차</span>
            )}
          </div>
          <dl className="mb-4 grid grid-cols-[4.5rem_1fr] gap-y-1.5 text-[15px]">
            <dt className="text-navy/45">날짜</dt>
            <dd>{dateKo(visit.visit_date, true)}</dd>
            {visit.place && (
              <>
                <dt className="text-navy/45">장소</dt>
                <dd>{visit.place}</dd>
              </>
            )}
            <dt className="text-navy/45">리더</dt>
            <dd>{nameOf(visit.written_by)}</dd>
          </dl>
          <div className="border-t border-navy/5 pt-4">
            {visit.content ? (
              <p className="whitespace-pre-wrap break-words leading-relaxed">{visit.content}</p>
            ) : (
              <p className="text-sm text-navy/45">{planned ? '아직 일지를 쓰지 않았어요.' : '내용이 없어요.'}</p>
            )}
          </div>
        </Card>

        {mine && (
          <div className="flex items-center gap-2">
            {planned && <Button onClick={() => setEditing('write')}>일지 쓰기</Button>}
            <span className="flex-1" />
            <Button variant="outline" size="sm" onClick={() => setEditing('edit')}>
              수정
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={del.isPending}
              onClick={() => {
                if (window.confirm('이 심방 기록을 지울까요?')) del.mutate(visit.id, { onSuccess: () => navigate('/leader/visits', { replace: true }) })
              }}
            >
              삭제
            </Button>
          </div>
        )}
        {del.isError && <Notice>{errorMessage(del.error)}</Notice>}
      </div>

      {editing && (
        <Sheet onClose={() => setEditing(null)}>
          <VisitForm
            initial={visit}
            startAs={editing === 'write' ? 'done' : undefined}
            members={flock}
            onCancel={() => setEditing(null)}
            onDone={() => setEditing(null)}
          />
        </Sheet>
      )}
    </>
  )
}

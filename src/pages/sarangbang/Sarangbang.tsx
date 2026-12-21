import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { Button, Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers } from '../../lib/prayers'
import { useSarangbangs, useTerms } from '../../lib/sarangbang'
import { dateRangeKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { RoomCard } from './RoomCard'

/** 사랑방 편성표 — 목원은 현재 편성만, 리더는 지난 편성도 */
export default function SarangbangPage() {
  const { profile, isLeader } = useAuth()
  const terms = useTerms()
  const members = useMembers()
  const [params, setParams] = useSearchParams()
  const current = terms.data?.find((t) => t.is_current)
  const termId = (isLeader && params.get('term')) || current?.id
  const term = terms.data?.find((t) => t.id === termId)
  const rooms = useSarangbangs(term?.id)
  const nameOf = useMemo(() => {
    const m = new Map(members.data?.map((x) => [x.id, x.display_name]))
    return (id: string) => m.get(id) ?? '알 수 없음'
  }, [members.data])

  return (
    <>
      <PageTitle sub={term ? `${term.name} · ${dateRangeKo(term.start_date, term.end_date, true)}` : undefined}>사랑방</PageTitle>
      <div className="flex flex-col gap-4">
        {isLeader && terms.data && terms.data.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={termId ?? ''}
              onChange={(e) => setParams(e.target.value === current?.id ? {} : { term: e.target.value }, { replace: true })}
              className="h-11 flex-1 rounded-full border border-navy/10 bg-white px-4 shadow-soft outline-none"
              aria-label="편성 고르기"
            >
              {terms.data.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.is_current ? ' (현재)' : ''}
                </option>
              ))}
            </select>
            <Button variant="soft" to={`/leader/sarangbang${termId ? `?term=${termId}` : ''}`}>
              편성 관리
            </Button>
          </div>
        )}

        {(terms.isError || rooms.isError) && <Notice>{errorMessage(terms.error ?? rooms.error)}</Notice>}

        {terms.data && !term && (
          <Card>
            <Empty color="green" title="아직 편성 전이에요">
              {isLeader && (
                <div className="mt-4">
                  <Button to="/leader/sarangbang">편성 만들기</Button>
                </div>
              )}
            </Empty>
          </Card>
        )}

        {rooms.data?.length === 0 && term && (
          <Card>
            <Empty color="green" title="아직 사랑방이 없어요" />
          </Card>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {rooms.data?.map((r) => (
            <RoomCard key={r.id} room={r} nameOf={nameOf} myId={profile?.id} />
          ))}
        </div>
      </div>
    </>
  )
}

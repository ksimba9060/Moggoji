import { useMemo } from 'react'
import { Button, Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers } from '../../lib/prayers'
import { roundNumbers, useSarangbangs, useTerms } from '../../lib/sarangbang'
import { dateKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { RoomBox } from './RoomBox'

/** 사랑방 편성표 — 지금 사랑방을 양옆 두 칸으로 */
export default function SarangbangPage() {
  const { profile, isLeader } = useAuth()
  const terms = useTerms()
  const members = useMembers()
  const current = terms.data?.find((t) => t.is_current)
  const rooms = useSarangbangs(current?.id)
  const memberMap = useMemo(() => new Map(members.data?.map((m) => [m.id, m])), [members.data])
  // 목원은 현재 차수만 볼 수 있어서, 차수 번호는 리더에게만 정확해요
  const round = isLeader && current && terms.data ? roundNumbers(terms.data).get(current.id) : undefined

  return (
    <>
      <PageTitle sub={current ? `${round ? `${round}차 · ` : ''}${dateKo(current.start_date, true)}부터` : undefined}>사랑방</PageTitle>
      <div className="flex flex-col gap-4">
        {(terms.isError || rooms.isError) && <Notice>{errorMessage(terms.error ?? rooms.error)}</Notice>}

        {terms.isPending || (current && rooms.isPending) ? (
          <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
        ) : !current || (rooms.data?.length ?? 0) === 0 ? (
          <Card>
            <Empty color="green" title="아직 편성 전이에요">
              {isLeader && (
                <div className="mt-4">
                  <Button to="/leader/sarangbang">편성하기</Button>
                </div>
              )}
            </Empty>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {rooms.data?.map((r) => (
              <RoomBox key={r.id} room={r} members={memberMap} myId={profile?.id} />
            ))}
          </div>
        )}

        {isLeader && current && (
          <Button variant="outline" className="self-start" to="/leader/sarangbang">
            편성 관리
          </Button>
        )}
      </div>
    </>
  )
}

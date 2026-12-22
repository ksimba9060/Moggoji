import { useMemo } from 'react'
import { Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers } from '../../lib/prayers'
import { useSarangbangs, useTerms } from '../../lib/sarangbang'
import { errorMessage } from '../../lib/supabase'
import { RoomBox } from './RoomBox'

/** 사랑방 편성표 — 지금 사랑방을 양옆 두 칸으로 */
export default function SarangbangPage() {
  const { profile } = useAuth()
  const terms = useTerms()
  const members = useMembers()
  const current = terms.data?.find((t) => t.is_current)
  const rooms = useSarangbangs(current?.id)
  const memberMap = useMemo(() => new Map(members.data?.map((m) => [m.id, m])), [members.data])

  return (
    <>
      <PageTitle>사랑방</PageTitle>
      <div className="flex flex-col gap-4">
        {(terms.isError || rooms.isError) && <Notice>{errorMessage(terms.error ?? rooms.error)}</Notice>}

        {terms.isPending || (current && rooms.isPending) ? (
          <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
        ) : !current || (rooms.data?.length ?? 0) === 0 ? (
          <Card>
            <Empty color="green" title="아직 편성 전이에요" />
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {rooms.data?.map((r) => (
              <RoomBox key={r.id} room={r} members={memberMap} myId={profile?.id} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button, Card, Empty, Notice, PageTitle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useMembers } from '../../lib/prayers'
import { roundNumbers, useDeleteRound, useSarangbangs, useTerms } from '../../lib/sarangbang'
import { dateKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { RoomBox } from './RoomBox'
import { RoundForm } from './RoundForm'

/** 리더: 사랑방 편성 — 새 편성, 현재 사랑방(양옆 2칸), 사랑 구성표 */
export default function SarangbangManage() {
  const terms = useTerms()
  const members = useMembers()
  const current = terms.data?.find((t) => t.is_current)
  const rooms = useSarangbangs(current?.id)
  const del = useDeleteRound()
  const [mode, setMode] = useState<'view' | 'new' | 'edit'>('view')
  const memberMap = useMemo(() => new Map(members.data?.map((m) => [m.id, m])), [members.data])
  const round = current && terms.data ? roundNumbers(terms.data).get(current.id) : undefined

  return (
    <>
      <PageTitle>사랑방 편성</PageTitle>
      <div className="flex flex-col gap-4">
        {(terms.isError || rooms.isError) && <Notice>{errorMessage(terms.error ?? rooms.error)}</Notice>}

        {mode === 'view' && (
          <Button className="self-start" onClick={() => setMode('new')}>
            + 새 편성
          </Button>
        )}

        {mode !== 'view' && members.data && (
          <RoundForm
            key={mode}
            members={members.data}
            term={mode === 'edit' ? current : undefined}
            rooms={mode === 'edit' ? rooms.data : undefined}
            onCancel={() => setMode('view')}
            onDone={() => {
              setMode('view')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}

        {mode === 'view' && (
          <section>
            <div className="mb-2 flex items-end justify-between gap-2 px-1">
              <div>
                <h2 className="font-display text-lg">현재 사랑방</h2>
                {current && (
                  <p className="text-xs text-navy/50">
                    {round ? `${round}차 · ` : ''}
                    {dateKo(current.start_date, true)}부터
                  </p>
                )}
              </div>
              {current && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => setMode('edit')} className="rounded-full px-3 py-1 text-sm text-navy/60 hover:bg-white">
                    수정
                  </button>
                  <button
                    type="button"
                    disabled={del.isPending}
                    onClick={() => {
                      if (window.confirm(`${round ?? ''}차 편성을 지울까요? 이 차수의 사랑방이 모두 지워져요.`)) del.mutate(current.id)
                    }}
                    className="rounded-full px-3 py-1 text-sm text-[#b5462a] hover:bg-coral/10"
                  >
                    삭제
                  </button>
                </div>
              )}
            </div>
            {del.isError && <Notice>{errorMessage(del.error)}</Notice>}

            {terms.isPending || (current && rooms.isPending) ? (
              <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
            ) : !current || (rooms.data?.length ?? 0) === 0 ? (
              <Card>
                <Empty color="green" title="아직 편성된 사랑방이 없어요" />
              </Card>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {rooms.data?.map((r) => (
                  <RoomBox key={r.id} room={r} members={memberMap} />
                ))}
              </div>
            )}
          </section>
        )}

        {mode === 'view' && (
          <Link
            to="/leader/sarangbang/table"
            className="flex h-13 items-center gap-3 rounded-card bg-white px-5 shadow-soft transition hover:bg-white/80"
          >
            <Icon name="table" className="size-5 text-navy/70" />
            <span className="flex-1">사랑 구성표</span>
            <Icon name="chevron" className="size-4 text-navy/30" />
          </Link>
        )}
      </div>
    </>
  )
}

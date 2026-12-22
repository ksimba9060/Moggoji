import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Empty, Notice, PageTitle, Sheet } from '../../components/ui'
import { Fab, FolderTabs } from '../../components/FolderTabs'
import { useMembers } from '../../lib/prayers'
import { roundNumbers, useDeleteRound, useSarangbangs, useTerms } from '../../lib/sarangbang'
import { dateKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { RoomBox } from './RoomBox'
import { RoundForm } from './RoundForm'
import { SarangTableView } from './SarangTable'

type Tab = 'current' | 'table'
const TABS = [
  ['current', '현재 사랑방'],
  ['table', '구성표'],
] as const

/** 리더: 사랑방 편성 — 탭(현재 사랑방 / 구성표) + 오른쪽 아래 새 편성 버튼 */
export default function SarangbangManage() {
  const terms = useTerms()
  const members = useMembers()
  const current = terms.data?.find((t) => t.is_current)
  const rooms = useSarangbangs(current?.id)
  const del = useDeleteRound()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'table' ? 'table' : 'current'
  const [mode, setMode] = useState<'view' | 'new' | 'edit'>('view')
  const memberMap = useMemo(() => new Map(members.data?.map((m) => [m.id, m])), [members.data])
  const round = current && terms.data ? roundNumbers(terms.data).get(current.id) : undefined

  return (
    <>
      <PageTitle>사랑방 편성</PageTitle>
      <FolderTabs tabs={TABS} value={tab} onChange={(key) => setParams(key === 'table' ? { tab: 'table' } : {}, { replace: true })} label="보기">
        {tab === 'current' ? (
          <>
            <div className="flex items-center justify-between gap-2 px-1 pt-1">
              <p className="text-sm text-navy/55">
                {current ? (
                  <>
                    {round ? `${round}차 · ` : ''}
                    {dateKo(current.start_date, true)}부터
                  </>
                ) : (
                  '현재 편성 없음'
                )}
              </p>
              {current && (
                <div className="-my-1 flex gap-1">
                  <button type="button" onClick={() => setMode('edit')} className="rounded-full px-3 py-1 text-sm text-navy/60 hover:bg-navy/5">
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
            {(terms.isError || rooms.isError) && <Notice>{errorMessage(terms.error ?? rooms.error)}</Notice>}
            {del.isError && <Notice>{errorMessage(del.error)}</Notice>}

            {terms.isPending || (current && rooms.isPending) ? (
              <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
            ) : !current || (rooms.data?.length ?? 0) === 0 ? (
              <Empty color="green" title="아직 편성된 사랑방이 없어요" />
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {rooms.data?.map((r) => (
                  <RoomBox key={r.id} room={r} members={memberMap} flat />
                ))}
              </div>
            )}
          </>
        ) : (
          <SarangTableView />
        )}
      </FolderTabs>

      <Fab icon="plus" label="새 편성" onClick={() => setMode('new')} />

      {mode !== 'view' && members.data && (
        <Sheet onClose={() => setMode('view')}>
          <RoundForm
            key={mode}
            members={members.data}
            term={mode === 'edit' ? current : undefined}
            rooms={mode === 'edit' ? rooms.data : undefined}
            onCancel={() => setMode('view')}
            onDone={() => {
              setMode('view')
              setParams({}, { replace: true })
            }}
          />
        </Sheet>
      )}
    </>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Badge, Button, Card, CardTitle, Empty, Field, Notice, PageTitle } from '../../components/ui'
import { useMembers } from '../../lib/prayers'
import {
  suggestNextTerm,
  useAssignMember,
  useCreateTerm,
  useDeleteSarangbang,
  useDeleteTerm,
  useSarangbangs,
  useSaveSarangbang,
  useSetCurrentTerm,
  useTerms,
  type Sarangbang,
  type Term,
} from '../../lib/sarangbang'
import { dateRangeKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'
import { RoomCard } from './RoomCard'

/** 리더: 사랑방 편성 관리 */
export default function SarangbangManage() {
  const terms = useTerms()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const current = terms.data?.find((t) => t.is_current)
  const termId = params.get('term') ?? current?.id ?? terms.data?.[0]?.id
  const term = terms.data?.find((t) => t.id === termId)

  useEffect(() => {
    if (terms.data && terms.data.length === 0) setCreating(true)
  }, [terms.data])

  return (
    <>
      <PageTitle>사랑방 편성</PageTitle>
      <div className="flex flex-col gap-4">
        {terms.isError && <Notice>{errorMessage(terms.error)}</Notice>}

        {terms.data && terms.data.length > 0 && !creating && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={termId ?? ''}
              onChange={(e) => setParams({ term: e.target.value }, { replace: true })}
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
            <Button onClick={() => setCreating(true)}>+ 새 편성</Button>
          </div>
        )}

        {creating && (
          <NewTermForm
            terms={terms.data ?? []}
            onCancel={terms.data && terms.data.length > 0 ? () => setCreating(false) : undefined}
            onCreated={(id) => {
              setCreating(false)
              setParams({ term: id }, { replace: true })
            }}
          />
        )}

        {term && !creating && <TermEditor key={term.id} term={term} onDeleted={() => setParams({}, { replace: true })} />}
      </div>
    </>
  )
}

function NewTermForm({ terms, onCancel, onCreated }: { terms: Term[]; onCancel?: () => void; onCreated: (id: string) => void }) {
  const today = useToday()
  const latest = terms[0]
  const s = suggestNextTerm(today, latest)
  const [name, setName] = useState(s.name)
  const [start, setStart] = useState(s.start)
  const [end, setEnd] = useState(s.end)
  const [copyFrom, setCopyFrom] = useState(latest?.id ?? '')
  const create = useCreateTerm()

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    create.mutate({ name, start, end, copyFrom: copyFrom || null }, { onSuccess: onCreated })
  }

  return (
    <Card>
      <CardTitle accent="green">새 편성 만들기</CardTitle>
      <form className="flex flex-col gap-3" onSubmit={onSubmit}>
        <Field label="편성 이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="시작" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <Field label="끝" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {terms.length > 0 && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">시작 방법</span>
            <select
              value={copyFrom}
              onChange={(e) => setCopyFrom(e.target.value)}
              className="h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 text-base outline-none focus:border-navy/40"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  '{t.name}' 편성을 복사해서 시작
                </option>
              ))}
              <option value="">빈 편성으로 시작</option>
            </select>
          </label>
        )}
        {create.isError && <Notice>{errorMessage(create.error)}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? '만드는 중…' : '만들기'}
          </Button>
          {onCancel && (
            <Button variant="soft" onClick={onCancel}>
              취소
            </Button>
          )}
        </div>
      </form>
    </Card>
  )
}

function TermEditor({ term, onDeleted }: { term: Term; onDeleted: () => void }) {
  const rooms = useSarangbangs(term.id)
  const members = useMembers()
  const setCurrent = useSetCurrentTerm()
  const delTerm = useDeleteTerm()
  const saveRoom = useSaveSarangbang()
  const assign = useAssignMember()
  const [selected, setSelected] = useState<string | null>(null)

  const nameOf = useMemo(() => {
    const m = new Map(members.data?.map((x) => [x.id, x.display_name]))
    return (id: string) => m.get(id) ?? '알 수 없음'
  }, [members.data])
  const active = (members.data ?? []).filter((m) => m.active)
  const placed = new Set((rooms.data ?? []).flatMap((r) => [...r.memberIds, ...(r.leader_id ? [r.leader_id] : [])]))
  const unassigned = active.filter((m) => !placed.has(m.id)).sort((a, b) => a.display_name.localeCompare(b.display_name, 'ko'))
  const anyError = setCurrent.error ?? delTerm.error ?? saveRoom.error ?? assign.error

  function moveTo(roomId: string | null) {
    if (!selected) return
    assign.mutate({ termId: term.id, memberId: selected, sarangbangId: roomId }, { onSuccess: () => setSelected(null) })
  }

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-2 font-display text-lg">
              {term.name} {term.is_current && <Badge tone="green">현재 편성</Badge>}
            </p>
            <p className="text-sm text-navy/55">{dateRangeKo(term.start_date, term.end_date, true)}</p>
          </div>
          <div className="flex gap-2">
            {!term.is_current && (
              <Button disabled={setCurrent.isPending} onClick={() => setCurrent.mutate(term.id)}>
                현재 편성으로 지정
              </Button>
            )}
            <Button
              variant="danger"
              disabled={delTerm.isPending}
              onClick={() => {
                const warn = term.is_current ? '\n현재 편성이라 지우면 목원들에게 편성표가 안 보여요.' : ''
                if (window.confirm(`'${term.name}' 편성을 지울까요? 사랑방과 배치가 모두 지워져요.${warn}`))
                  delTerm.mutate(term.id, { onSuccess: onDeleted })
              }}
            >
              편성 삭제
            </Button>
          </div>
        </div>
      </Card>

      {anyError && <Notice>{errorMessage(anyError)}</Notice>}

      <div className="grid gap-3 sm:grid-cols-2">
        {rooms.data?.map((r) => (
          <RoomCard
            key={r.id}
            room={r}
            nameOf={nameOf}
            selectedMember={selected}
            onMemberClick={(id) => setSelected(selected === id ? null : id)}
            actions={<RoomSettings room={r} candidates={active} />}
          />
        ))}
      </div>

      <Button
        variant="soft"
        className="self-start"
        disabled={saveRoom.isPending}
        onClick={() =>
          saveRoom.mutate({
            termId: term.id,
            name: `${(rooms.data?.length ?? 0) + 1}사랑방`,
            leaderId: null,
            sortOrder: (rooms.data?.length ?? 0) + 1,
          })
        }
      >
        + 사랑방 추가
      </Button>

      <Card>
        <CardTitle accent="coral" action={unassigned.length > 0 ? <span className="text-sm text-navy/45">{unassigned.length}명</span> : undefined}>
          미배치 목원
        </CardTitle>
        {unassigned.length === 0 ? (
          <p className="text-sm text-navy/55">모든 목원이 배치됐어요.</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {unassigned.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSelected(selected === m.id ? null : m.id)}
                  className={`rounded-full px-3 py-1 text-sm ${selected === m.id ? 'bg-navy text-white' : 'bg-coral/10'}`}
                >
                  {m.display_name}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-navy/45">이름을 누르면 어느 사랑방으로 보낼지 고를 수 있어요.</p>
      </Card>

      {rooms.data?.length === 0 && (
        <Card>
          <Empty color="green" title="사랑방을 먼저 추가해 주세요" />
        </Card>
      )}

      {selected && (
        <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+5rem)] lg:pb-6">
          <div className="mx-auto max-w-2xl rounded-card bg-navy p-4 text-white shadow-xl">
            <p className="mb-3 font-display">{nameOf(selected)}님을 어디로 보낼까요?</p>
            <div className="flex flex-wrap gap-2">
              {rooms.data?.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  disabled={assign.isPending || r.memberIds.includes(selected)}
                  onClick={() => moveTo(r.id)}
                  className="h-10 rounded-full bg-white px-4 font-display text-navy disabled:opacity-40"
                >
                  {r.name}
                </button>
              ))}
              {placed.has(selected) && (
                <button type="button" disabled={assign.isPending} onClick={() => moveTo(null)} className="h-10 rounded-full bg-coral px-4 font-display">
                  빼기
                </button>
              )}
              <button type="button" onClick={() => setSelected(null)} className="h-10 rounded-full px-4 text-white/70">
                취소
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/** 사랑방 이름·사랑장 바꾸기, 삭제 */
function RoomSettings({ room, candidates }: { room: Sarangbang; candidates: { id: string; display_name: string; role: string }[] }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(room.name)
  const [leaderId, setLeaderId] = useState(room.leader_id ?? '')
  const save = useSaveSarangbang()
  const del = useDeleteSarangbang()
  const sorted = [...candidates].sort((a, b) => (a.role === b.role ? a.display_name.localeCompare(b.display_name, 'ko') : a.role === 'leader' ? -1 : 1))

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded-full px-3 py-1 text-sm text-navy/50 hover:bg-cream">
        설정
      </button>
    )
  }
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 p-3 sm:items-center" onClick={() => setOpen(false)}>
      <div className="w-full max-w-sm rounded-card bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <p className="mb-3 font-display text-lg">사랑방 설정</p>
        <div className="flex flex-col gap-3">
          <Field label="이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">사랑장</span>
            <select
              value={leaderId}
              onChange={(e) => setLeaderId(e.target.value)}
              className="h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 text-base outline-none"
            >
              <option value="">정하지 않음</option>
              {sorted.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                  {m.role === 'leader' ? ' (리더)' : ''}
                </option>
              ))}
            </select>
          </label>
          {(save.isError || del.isError) && <Notice>{errorMessage(save.error ?? del.error)}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={save.isPending || !name.trim()}
              onClick={() =>
                save.mutate({ id: room.id, termId: room.term_id, name, leaderId: leaderId || null }, { onSuccess: () => setOpen(false) })
              }
            >
              저장
            </Button>
            <Button variant="soft" onClick={() => setOpen(false)}>
              닫기
            </Button>
            <Button
              variant="danger"
              disabled={del.isPending}
              onClick={() => {
                if (window.confirm(`'${room.name}'을(를) 지울까요? 배치된 목원은 미배치로 돌아가요.`)) del.mutate(room.id)
              }}
            >
              삭제
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

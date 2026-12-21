import { useId, useState, type FormEvent } from 'react'
import { Button, Card, CardTitle, Field, Notice } from '../../components/ui'
import { Icon } from '../../components/Icon'
import type { MemberLite } from '../../lib/prayers'
import { useSaveRound, type Sarangbang, type Term } from '../../lib/sarangbang'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'

type RoomDraft = { leader: string; members: string[] }

const emptyRoom = (): RoomDraft => ({ leader: '', members: ['', '', ''] })

/**
 * 사랑방 편성 한 번(차수) 입력.
 * 시작 날짜는 맨 위에 한 번, 그 아래로 [사랑장 + 사랑원] 세트가 기본 두 개.
 * 이름은 직접 쓰고(목원 이름 자동 완성), 저장할 때 목원과 맞춰 봐요.
 */
export function RoundForm({
  members,
  term,
  rooms,
  onDone,
  onCancel,
}: {
  members: MemberLite[]
  /** 수정할 때: 그 차수와 사랑방 */
  term?: Term
  rooms?: Sarangbang[]
  onDone: (termId: string) => void
  onCancel: () => void
}) {
  const today = useToday()
  const listId = useId()
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.display_name ?? ''
  const [start, setStart] = useState(term?.start_date ?? today)
  const [drafts, setDrafts] = useState<RoomDraft[]>(() =>
    rooms && rooms.length > 0
      ? rooms.map((r) => {
          const names = r.memberIds.filter((id) => id !== r.leader_id).map(nameOf)
          while (names.length < 3) names.push('')
          return { leader: nameOf(r.leader_id), members: names }
        })
      : [emptyRoom(), emptyRoom()],
  )
  const [error, setError] = useState<string | null>(null)
  const save = useSaveRound()
  const active = members.filter((m) => m.active)

  function update(i: number, next: RoomDraft) {
    setDrafts(drafts.map((d, j) => (j === i ? next : d)))
    setError(null)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!start) return setError('시작 날짜를 골라 주세요.')
    const byName = new Map(active.map((m) => [m.display_name, m.id]))
    const unknown: string[] = []
    const lookup = (name: string) => {
      const id = byName.get(name.trim())
      if (!id) unknown.push(name.trim())
      return id ?? ''
    }
    const filled = drafts.filter((d) => d.leader.trim() || d.members.some((m) => m.trim()))
    if (filled.length === 0) return setError('사랑방을 하나 이상 입력해 주세요.')
    for (const d of filled) {
      if (!d.leader.trim()) return setError('사랑장 이름을 모두 입력해 주세요.')
      if (!d.members.some((m) => m.trim())) return setError(`${d.leader.trim()} 사랑방에 사랑원을 한 명 이상 입력해 주세요.`)
    }
    const input = filled.map((d) => ({
      leaderId: lookup(d.leader),
      memberIds: d.members.filter((m) => m.trim()).map(lookup),
    }))
    if (unknown.length > 0) return setError(`등록된 목원 중에 없는 이름이에요: ${[...new Set(unknown)].join(', ')}`)
    const all = input.flatMap((r) => [r.leaderId, ...r.memberIds])
    const dup = all.find((id, i) => all.indexOf(id) !== i)
    if (dup) return setError(`${nameOf(dup)}님이 두 번 들어갔어요.`)
    setError(null)
    save.mutate({ termId: term?.id, start, rooms: input }, { onSuccess: onDone })
  }

  return (
    <Card>
      <CardTitle accent="green">{term ? '편성 수정' : '새 편성'}</CardTitle>
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        <Field label="시작 날짜" type="date" value={start} onChange={(e) => setStart(e.target.value)} />

        <datalist id={listId}>
          {active.map((m) => (
            <option key={m.id} value={m.display_name} />
          ))}
        </datalist>

        {drafts.map((d, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-2xl bg-cream/60 p-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-[15px]">사랑방 {i + 1}</p>
              {drafts.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}
                  className="rounded-full px-2 py-0.5 text-xs text-navy/45 hover:bg-white"
                >
                  빼기
                </button>
              )}
            </div>
            <NameInput label="사랑장" list={listId} value={d.leader} onChange={(v) => update(i, { ...d, leader: v })} strong />
            {d.members.map((m, k) => (
              <NameInput
                key={k}
                label={`사랑원 ${k + 1}`}
                list={listId}
                value={m}
                onChange={(v) => update(i, { ...d, members: d.members.map((x, y) => (y === k ? v : x)) })}
              />
            ))}
            <button
              type="button"
              onClick={() => update(i, { ...d, members: [...d.members, ''] })}
              className="flex h-9 items-center justify-center gap-1 rounded-xl border border-dashed border-navy/20 text-sm text-navy/55 hover:bg-white"
            >
              <Icon name="plus" className="size-4" /> 사랑원 추가
            </button>
          </div>
        ))}

        <Button variant="outline" onClick={() => setDrafts([...drafts, emptyRoom()])}>
          <Icon name="plus" className="size-4" /> 사랑방 추가하기
        </Button>

        {(error || save.isError) && <Notice>{error ?? errorMessage(save.error)}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? '저장 중…' : '저장'}
          </Button>
          <Button variant="soft" onClick={onCancel}>
            취소
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** 한 줄짜리 이름 칸 (라벨은 왼쪽) */
function NameInput({ label, list, value, onChange, strong }: { label: string; list: string; value: string; onChange: (v: string) => void; strong?: boolean }) {
  return (
    <label className="flex items-center gap-2">
      <span className={`w-16 shrink-0 text-sm ${strong ? 'font-semibold' : 'text-navy/60'}`}>{label}</span>
      <input
        list={list}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="이름"
        maxLength={20}
        autoComplete="off"
        className="h-10 min-w-0 flex-1 rounded-xl border border-navy/10 bg-white px-3 text-base outline-none focus:border-navy/40"
      />
    </label>
  )
}

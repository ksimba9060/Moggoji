import { useMemo, useState, type FormEvent } from 'react'
import { Button, Card, CardTitle, Field, Notice } from '../../components/ui'
import { Icon } from '../../components/Icon'
import type { MemberLite } from '../../lib/prayers'
import { byAge, useSaveRound, type Sarangbang, type Term } from '../../lib/sarangbang'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'

type RoomDraft = { leader: string; members: string[] }

const emptyRoom = (): RoomDraft => ({ leader: '', members: ['', '', ''] })

/**
 * 사랑방 편성 한 번(차수) 입력.
 * 시작 날짜 → 아직 안 정한 목원 명단 → [사랑장 + 사랑원] 세트(기본 두 개).
 * 칸마다 드롭다운(나이순)으로 고르고, 고른 사람은 명단과 다른 칸 목록에서 빠져요.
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
  const [start, setStart] = useState(term?.start_date ?? today)
  const [drafts, setDrafts] = useState<RoomDraft[]>(() =>
    rooms && rooms.length > 0
      ? rooms.map((r) => {
          const ids = r.memberIds.filter((id) => id !== r.leader_id)
          while (ids.length < 3) ids.push('')
          return { leader: r.leader_id ?? '', members: ids }
        })
      : [emptyRoom(), emptyRoom()],
  )
  const [error, setError] = useState<string | null>(null)
  const save = useSaveRound()

  const active = useMemo(() => members.filter((m) => m.active).sort(byAge), [members])
  // 사랑장 후보: 역할이 목자·사랑장(리더)인 사람만 / 사랑원 후보·명단: 그 외 목원
  const heads = useMemo(() => active.filter((m) => m.role === 'leader'), [active])
  const flock = useMemo(() => active.filter((m) => m.role !== 'leader'), [active])
  const chosen = new Set(drafts.flatMap((d) => [d.leader, ...d.members]).filter(Boolean))
  const pool = flock.filter((m) => !chosen.has(m.id))

  function update(i: number, next: RoomDraft) {
    setDrafts(drafts.map((d, j) => (j === i ? next : d)))
    setError(null)
  }

  /** 이 칸에서 고를 수 있는 사람: 다른 칸에서 안 고른 사람 + 지금 이 칸 값 */
  const optionsFor = (list: MemberLite[], current: string) => list.filter((m) => m.id === current || !chosen.has(m.id))

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!start) return setError('시작 날짜를 골라 주세요.')
    const filled = drafts.filter((d) => d.leader || d.members.some(Boolean))
    if (filled.length === 0) return setError('사랑방을 하나 이상 만들어 주세요.')
    if (filled.some((d) => !d.leader)) return setError('사랑장을 모두 골라 주세요.')
    if (filled.some((d) => !d.members.some(Boolean))) return setError('사랑방마다 사랑원을 한 명 이상 골라 주세요.')
    setError(null)
    save.mutate(
      { termId: term?.id, start, rooms: filled.map((d) => ({ leaderId: d.leader, memberIds: d.members.filter(Boolean) })) },
      { onSuccess: onDone },
    )
  }

  return (
    <Card>
      <CardTitle accent="green">{term ? '편성 수정' : '새 편성'}</CardTitle>
      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        <Field label="시작 날짜" type="date" value={start} onChange={(e) => setStart(e.target.value)} />

        <div>
          <p className="mb-1.5 text-sm font-semibold">
            아직 안 정한 목원 <span className="font-normal text-navy/45">{pool.length}명</span>
          </p>
          {pool.length === 0 ? (
            <p className="text-sm text-navy/45">모든 목원을 배정했어요.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {pool.map((m) => (
                <li key={m.id} className="rounded-full bg-cream px-3 py-1 text-sm">
                  {m.display_name}
                </li>
              ))}
            </ul>
          )}
        </div>

        {drafts.map((d, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-2xl border border-navy/15 p-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-[15px]">사랑방 {i + 1}</p>
              {drafts.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}
                  className="rounded-full px-2 py-0.5 text-xs text-navy/45 hover:bg-cream"
                >
                  빼기
                </button>
              )}
            </div>
            <PersonSelect label="사랑장" strong value={d.leader} options={optionsFor(heads, d.leader)} onChange={(v) => update(i, { ...d, leader: v })} />
            {d.members.map((m, k) => (
              <PersonSelect
                key={k}
                label={`사랑원 ${k + 1}`}
                value={m}
                options={optionsFor(flock, m)}
                onChange={(v) => update(i, { ...d, members: d.members.map((x, y) => (y === k ? v : x)) })}
              />
            ))}
            <button
              type="button"
              onClick={() => update(i, { ...d, members: [...d.members, ''] })}
              className="flex h-9 items-center justify-center gap-1 rounded-xl border border-dashed border-navy/20 text-sm text-navy/55 hover:bg-cream/50"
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

/** 한 줄짜리 목원 고르기 (라벨은 왼쪽, 목록은 나이순) */
function PersonSelect({
  label,
  value,
  options,
  onChange,
  strong,
}: {
  label: string
  value: string
  options: MemberLite[]
  onChange: (v: string) => void
  strong?: boolean
}) {
  return (
    <label className="flex items-center gap-2">
      <span className={`w-16 shrink-0 text-sm ${strong ? 'font-semibold' : 'text-navy/60'}`}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 min-w-0 flex-1 rounded-xl border border-navy/10 bg-white px-3 text-base outline-none focus:border-navy/40 ${value ? '' : 'text-navy/35'}`}
      >
        <option value="">선택</option>
        {options.map((m) => (
          <option key={m.id} value={m.id} className="text-navy">
            {m.display_name}
          </option>
        ))}
      </select>
    </label>
  )
}

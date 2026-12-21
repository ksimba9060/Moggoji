import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Badge, Button, Card, CardTitle, Empty, Field, Notice, PageTitle, TextArea } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers, type MemberLite } from '../../lib/prayers'
import { useDeleteVisit, useSaveVisit, useVisits, type Visit } from '../../lib/visits'
import { dateKo } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'

type Period = 'all' | '1m' | '3m' | 'year' | 'custom'

function minusMonths(today: string, n: number) {
  const [y, m, d] = today.split('-').map(Number)
  const x = new Date(Date.UTC(y, m - 1 - n, d))
  return x.toISOString().slice(0, 10)
}

/** 리더 전용: 심방 일지 */
export default function Visits() {
  const { profile } = useAuth()
  const visits = useVisits()
  const members = useMembers()
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const memberFilter = params.get('member') ?? ''
  const [period, setPeriod] = useState<Period>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [writing, setWriting] = useState(false)
  const [editing, setEditing] = useState<Visit | null>(null)

  // 심방 대상은 일반 목원만 (목자·사랑장 제외)
  const flock = useMemo(() => (members.data ?? []).filter((m) => m.role !== 'leader'), [members.data])

  const nameOf = useMemo(() => {
    const m = new Map(members.data?.map((x) => [x.id, x.display_name]))
    return (id: string) => m.get(id) ?? '알 수 없음'
  }, [members.data])

  const range = useMemo(() => {
    if (period === '1m') return [minusMonths(today, 1), today]
    if (period === '3m') return [minusMonths(today, 3), today]
    if (period === 'year') return [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`]
    if (period === 'custom') return [from || '0000-01-01', to || '9999-12-31']
    return null
  }, [period, from, to, today])

  // 목원별로 날짜 순(같은 날은 쓴 순서) 몇 번째 심방인지: rounds.get(visitId)?.get(memberId)
  const rounds = useMemo(() => {
    const sorted = [...(visits.data ?? [])].sort((a, b) => a.visit_date.localeCompare(b.visit_date) || a.created_at.localeCompare(b.created_at))
    const count = new Map<string, number>()
    const out = new Map<string, Map<string, number>>()
    for (const v of sorted) {
      const per = new Map<string, number>()
      for (const m of v.memberIds) {
        const n = (count.get(m) ?? 0) + 1
        count.set(m, n)
        per.set(m, n)
      }
      out.set(v.id, per)
    }
    return out
  }, [visits.data])

  const list = (visits.data ?? []).filter(
    (v) => (!memberFilter || v.memberIds.includes(memberFilter)) && (!range || (v.visit_date >= range[0] && v.visit_date <= range[1])),
  )

  function setMember(id: string) {
    setParams(id ? { member: id } : {}, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const showForm = writing || editing

  return (
    <>
      <PageTitle>심방 일지</PageTitle>
      <div className="flex flex-col gap-4">
        {showForm ? (
          <VisitForm
            key={editing?.id ?? 'new'}
            initial={editing ?? undefined}
            members={flock.filter((m) => m.active || editing?.memberIds.includes(m.id))}
            defaultMember={memberFilter}
            onDone={() => {
              setWriting(false)
              setEditing(null)
            }}
          />
        ) : (
          <Button className="self-start" onClick={() => setWriting(true)}>
            + 심방 기록
          </Button>
        )}

        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <select
              value={memberFilter}
              onChange={(e) => setMember(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-full border border-navy/10 bg-cream/40 px-4 outline-none"
              aria-label="목원 고르기"
            >
              <option value="">모든 목원</option>
              {flock.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
            </select>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
              className="h-11 rounded-full border border-navy/10 bg-cream/40 px-4 outline-none"
              aria-label="기간"
            >
              <option value="all">전체 기간</option>
              <option value="1m">최근 1개월</option>
              <option value="3m">최근 3개월</option>
              <option value="year">올해</option>
              <option value="custom">직접 고르기</option>
            </select>
          </div>
          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="부터" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <Field label="까지" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
        </Card>

        {visits.data && (
          <p className="-my-1 px-1 text-right text-sm text-navy/55">
            {memberFilter ? `${nameOf(memberFilter)} 심방` : '전체 심방'} 총 <b className="text-navy">{list.length}회</b>
          </p>
        )}

        {visits.isError && <Notice>{errorMessage(visits.error)}</Notice>}
        {visits.isPending && <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>}
        {visits.data && list.length === 0 && (
          <Card>
            <Empty color="coral" title={visits.data.length === 0 ? '아직 심방 기록이 없어요' : '조건에 맞는 기록이 없어요'} />
          </Card>
        )}

        <ul className="flex flex-col gap-3">
          {list.map((v) => (
            <VisitCard
              key={v.id}
              visit={v}
              round={rounds.get(v.id)}
              nameOf={nameOf}
              mine={v.written_by === profile?.id}
              onMember={setMember}
              onEdit={() => {
                setWriting(false)
                setEditing(v)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          ))}
        </ul>
      </div>
    </>
  )
}

function VisitCard({
  visit,
  round,
  nameOf,
  mine,
  onMember,
  onEdit,
}: {
  visit: Visit
  /** 목원별로 몇 번째 심방인지 */
  round?: Map<string, number>
  nameOf: (id: string) => string
  mine: boolean
  onMember: (id: string) => void
  onEdit: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const del = useDeleteVisit()
  const long = visit.content.length > 160 || visit.content.split('\n').length > 4

  return (
    <li>
      <Card>
        <div className="mb-2 flex flex-wrap items-baseline gap-1.5">
          <span className="font-display">{dateKo(visit.visit_date, true)}</span>
          {visit.place && <span className="text-sm text-navy/50">· {visit.place}</span>}
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {visit.memberIds.map((id) => (
            <button key={id} type="button" onClick={() => onMember(id)} className="rounded-md bg-coral/10 px-2 py-0.5 text-sm hover:bg-coral/20">
              {nameOf(id)}
              {round?.get(id) && <span className="ml-1 text-xs text-navy/45">{round.get(id)}회차</span>}
            </button>
          ))}
        </div>
        <p className={`whitespace-pre-wrap break-words leading-relaxed ${!expanded && long ? 'line-clamp-4' : ''}`}>{visit.content}</p>
        {long && (
          <button type="button" onClick={() => setExpanded(!expanded)} className="mt-1 text-sm text-navy/50">
            {expanded ? '접기' : '더 보기'}
          </button>
        )}
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-navy/45">
            작성 {nameOf(visit.written_by)} {mine && <Badge>나</Badge>}
          </span>
          {mine && (
            <div className="flex gap-1.5">
              <button type="button" onClick={onEdit} className="rounded-full px-3 py-1 text-sm text-navy/60 hover:bg-cream">
                수정
              </button>
              <button
                type="button"
                disabled={del.isPending}
                onClick={() => {
                  if (window.confirm('이 심방 기록을 지울까요?')) del.mutate(visit.id)
                }}
                className="rounded-full px-3 py-1 text-sm text-[#b5462a] hover:bg-coral/10"
              >
                삭제
              </button>
            </div>
          )}
        </div>
        {del.isError && <Notice>{errorMessage(del.error)}</Notice>}
      </Card>
    </li>
  )
}

function VisitForm({
  initial,
  members,
  defaultMember,
  onDone,
}: {
  initial?: Visit
  members: MemberLite[]
  defaultMember: string
  onDone: () => void
}) {
  const today = useToday()
  const [date, setDate] = useState(initial?.visit_date ?? today)
  const [picked, setPicked] = useState<string[]>(initial?.memberIds ?? (defaultMember ? [defaultMember] : []))
  const [query, setQuery] = useState('')
  const [content, setContent] = useState(initial?.content ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveVisit()
  const sorted = [...members].sort((a, b) => a.display_name.localeCompare(b.display_name, 'ko'))

  const q = query.trim()
  const suggestions = q ? sorted.filter((m) => m.name.includes(q) && !picked.includes(m.id)).slice(0, 8) : []

  function add(id: string) {
    if (!picked.includes(id)) setPicked([...picked, id])
    setQuery('')
    setError(null)
  }

  /** 입력한 이름으로 추가 (Enter) — 정확히 같은 이름, 아니면 후보가 하나일 때 */
  function addTyped() {
    if (!q) return
    const exact = sorted.find((m) => m.name === q)
    if (exact) return add(exact.id)
    if (suggestions.length === 1) return add(suggestions[0].id)
    setError(suggestions.length === 0 ? `'${q}' 목원을 찾을 수 없어요.` : '아래 이름 중에서 골라 주세요.')
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    // 이름만 써 두고 바로 저장을 눌러도 그 목원을 넣어요
    let ids = picked
    if (q) {
      const hit = sorted.find((m) => m.name === q) ?? (suggestions.length === 1 ? suggestions[0] : undefined)
      if (!hit) return setError(suggestions.length === 0 ? `'${q}' 목원을 찾을 수 없어요.` : '아래 이름 중에서 골라 주세요.')
      ids = picked.includes(hit.id) ? picked : [...picked, hit.id]
    }
    if (ids.length === 0) return setError('심방한 목원 이름을 입력해 주세요.')
    if (!content.trim()) return setError('내용을 입력해 주세요.')
    setError(null)
    save.mutate({ id: initial?.id, date, place: initial?.place ?? '', content, memberIds: ids }, { onSuccess: onDone })
  }

  return (
    <Card>
      <CardTitle accent="coral">{initial ? '심방 기록 수정' : '심방 기록'}</CardTitle>
      <form className="flex flex-col gap-3" onSubmit={onSubmit} noValidate>
        <div className="grid grid-cols-2 gap-2">
          <Field label="날짜" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          <Field
            label="심방한 목원"
            placeholder="이름 입력"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                addTyped()
              }
            }}
            maxLength={20}
            autoComplete="off"
          />
        </div>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((m) => (
              <button key={m.id} type="button" onClick={() => add(m.id)} className="rounded-full border border-navy/15 bg-white px-3 py-1 text-sm hover:bg-cream">
                + {m.display_name}
              </button>
            ))}
          </div>
        )}
        {picked.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {picked.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setPicked(picked.filter((x) => x !== id))}
                aria-label={`${members.find((m) => m.id === id)?.display_name ?? ''} 빼기`}
                className="flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-sm text-white"
              >
                {members.find((m) => m.id === id)?.display_name ?? '알 수 없음'}
                <span className="text-white/60">×</span>
              </button>
            ))}
          </div>
        )}
        <TextArea label="내용" value={content} onChange={(e) => setContent(e.target.value.slice(0, 5000))} rows={6} placeholder="나눈 이야기, 기도 제목, 챙길 일 등" />
        {(error || save.isError) && <Notice>{error ?? errorMessage(save.error)}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? '저장 중…' : '저장'}
          </Button>
          <Button variant="soft" onClick={onDone}>
            취소
          </Button>
        </div>
      </form>
    </Card>
  )
}

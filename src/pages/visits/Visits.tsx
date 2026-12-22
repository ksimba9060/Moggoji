import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Card, Empty, Field, Notice, PageTitle, Sheet } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useMembers, type MemberLite } from '../../lib/prayers'
import { byAge } from '../../lib/sarangbang'
import { visitRounds, useVisits, type Visit } from '../../lib/visits'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'
import { VisitForm } from './VisitForm'

type Period = 'all' | '1m' | '6m' | '1y' | 'custom'
type View = 'all' | 'member' | 'leader'

/** 한 쪽에 2열 × 10행 */
const PAGE = 20

function minusMonths(today: string, n: number) {
  const [y, m, d] = today.split('-').map(Number)
  const x = new Date(Date.UTC(y, m - 1 - n, d))
  return x.toISOString().slice(0, 10)
}

const DOW = ['일', '월', '화', '수', '목', '금', '토']
function shortDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return `${y}. ${m}. ${day}. (${DOW[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]})`
}

/** 리더 전용: 심방 일지 — 전체 / 목원별 / 리더별 */
export default function Visits() {
  const visits = useVisits()
  const members = useMembers()
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const view = (params.get('view') as View) || 'all'
  const memberId = params.get('member') ?? ''
  const leaderId = params.get('leader') ?? ''
  const [period, setPeriod] = useState<Period>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(0)
  const [writing, setWriting] = useState(false)

  const all = members.data ?? []
  const byId = useMemo(() => new Map(all.map((m) => [m.id, m])), [all])
  const nameOf = (id: string) => byId.get(id)?.display_name ?? '알 수 없음'
  // 심방 대상: 일반 목원(나이순) / 리더: 목자·사랑장(가나다순)
  const flock = useMemo(() => all.filter((m) => m.role !== 'leader' && m.active).sort(byAge), [all])
  const leaders = useMemo(
    () => all.filter((m) => m.role === 'leader' && m.active).sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    [all],
  )

  const range = useMemo(() => {
    if (period === '1m') return [minusMonths(today, 1), today]
    if (period === '6m') return [minusMonths(today, 6), today]
    if (period === '1y') return [minusMonths(today, 12), today]
    if (period === 'custom') return [from || '0000-01-01', to || '9999-12-31']
    return null
  }, [period, from, to, today])

  const rounds = useMemo(() => visitRounds(visits.data ?? []), [visits.data])
  const inRange = (visits.data ?? []).filter((v) => !range || (v.visit_date >= range[0] && v.visit_date <= range[1]))
  const done = inRange.filter((v) => v.status === 'done')

  // 지금 보여 줄 일지 목록 (전체 / 고른 목원 / 고른 리더)
  const list = memberId
    ? inRange.filter((v) => v.memberIds.includes(memberId))
    : leaderId
      ? inRange.filter((v) => v.written_by === leaderId)
      : view === 'all'
        ? inRange
        : null

  function go(next: Record<string, string>, push = false) {
    setParams(next, { replace: !push })
    setPage(0)
    window.scrollTo({ top: 0 })
  }

  const countOf = (pred: (v: Visit) => boolean) => done.filter(pred).length
  const plannedCount = (list ?? inRange).filter((v) => v.status === 'planned').length

  return (
    <>
      <PageTitle>심방 일지</PageTitle>
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-1 rounded-full bg-cream p-1" role="tablist" aria-label="보기">
            {(
              [
                ['all', '전체'],
                ['member', '목원별'],
                ['leader', '리더별'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                onClick={() => go(key === 'all' ? {} : { view: key })}
                className={`h-9 rounded-full text-sm transition ${view === key ? 'bg-white font-semibold shadow-soft' : 'text-navy/55'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as Period)
              setPage(0)
            }}
            className="h-11 rounded-full border border-navy/10 bg-white px-4 outline-none"
            aria-label="기간"
          >
            <option value="all">전체 기간</option>
            <option value="1m">1개월</option>
            <option value="6m">6개월</option>
            <option value="1y">1년</option>
            <option value="custom">직접 고르기</option>
          </select>
          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="부터" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <Field label="까지" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
        </Card>

        {visits.isError && <Notice>{errorMessage(visits.error)}</Notice>}

        {visits.isPending || members.isPending ? (
          <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
        ) : list ? (
          <>
            <p className="-my-1 flex items-baseline justify-between gap-2 px-1 text-sm text-navy/55">
              <span className="font-display text-lg text-navy">
                {memberId ? nameOf(memberId) : leaderId ? nameOf(leaderId) : ''}
              </span>
              <span>
                {memberId ? '심방' : leaderId ? '심방' : '전체 심방'} 총{' '}
                <b className="text-navy">{list.filter((v) => v.status === 'done').length}회</b>
                {plannedCount > 0 && <span className="text-navy/40"> · 예정 {plannedCount}</span>}
              </span>
            </p>
            {list.length === 0 ? (
              <Card>
                <Empty color="coral" title="심방 기록이 없어요" />
              </Card>
            ) : (
              <>
                <ul className="grid grid-cols-2 gap-2">
                  {list.slice(page * PAGE, page * PAGE + PAGE).map((v) => (
                    <li key={v.id}>
                      <VisitTile visit={v} round={rounds.get(v.id)} nameOf={nameOf} />
                    </li>
                  ))}
                </ul>
                <Pager page={page} pages={Math.ceil(list.length / PAGE)} onPage={(p) => { setPage(p); window.scrollTo({ top: 0 }) }} />
              </>
            )}
          </>
        ) : view === 'member' ? (
          <PeopleGrid
            people={flock}
            cols={2}
            count={(m) => countOf((v) => v.memberIds.includes(m.id))}
            onPick={(m) => go({ view: 'member', member: m.id }, true)}
          />
        ) : (
          <PeopleGrid
            people={leaders}
            cols={1}
            sub={(m) => m.leader_title ?? '리더'}
            count={(m) => countOf((v) => v.written_by === m.id)}
            onPick={(m) => go({ view: 'leader', leader: m.id }, true)}
          />
        )}
      </div>

      {/* 연필: 하단바 바로 위 오른쪽 */}
      <button
        type="button"
        aria-label="심방 기록하기"
        onClick={() => setWriting(true)}
        className="fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-navy text-white shadow-lg transition active:scale-95 lg:right-8 lg:bottom-8"
      >
        <Icon name="pencil" className="size-6" />
      </button>

      {writing && (
        <Sheet onClose={() => setWriting(false)}>
          <VisitForm
            members={flock}
            defaultMember={memberId || undefined}
            onCancel={() => setWriting(false)}
            onDone={() => setWriting(false)}
          />
        </Sheet>
      )}
    </>
  )
}

/** 일지 한 칸: 대상 목원, 날짜, 심방한 리더 (누르면 자세히) */
function VisitTile({ visit, round, nameOf }: { visit: Visit; round?: number; nameOf: (id: string) => string }) {
  const planned = visit.status === 'planned'
  return (
    <Link
      to={`/leader/visits/${visit.id}`}
      className={`flex h-full flex-col gap-1 rounded-2xl bg-white p-3.5 shadow-soft transition active:scale-[0.99] ${planned ? 'ring-1 ring-mustard/60' : ''}`}
    >
      <span className="flex items-center gap-1.5">
        <span className="truncate font-display text-[16px] leading-tight">{visit.memberIds[0] ? nameOf(visit.memberIds[0]) : '알 수 없음'}</span>
        {planned ? (
          <span className="shrink-0 rounded-md bg-mustard/25 px-1.5 py-0.5 text-[11px] font-semibold text-[#7a5d10]">예정</span>
        ) : (
          round && <span className="shrink-0 text-[11px] text-navy/40">{round}회차</span>
        )}
      </span>
      <span className="text-xs text-navy/60">{shortDate(visit.visit_date)}</span>
      <span className="truncate text-xs text-navy/40">리더 {nameOf(visit.written_by)}</span>
    </Link>
  )
}

/** 목원별(2열) / 리더별(1열): 이름 크게, 심방 회차 작게 */
function PeopleGrid({
  people,
  cols,
  count,
  sub,
  onPick,
}: {
  people: MemberLite[]
  cols: 1 | 2
  count: (m: MemberLite) => number
  sub?: (m: MemberLite) => string
  onPick: (m: MemberLite) => void
}) {
  if (people.length === 0) {
    return (
      <Card>
        <Empty color="coral" title="아직 없어요" />
      </Card>
    )
  }
  return (
    <ul className={`grid gap-2 ${cols === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {people.map((m) => (
        <li key={m.id}>
          <button
            type="button"
            onClick={() => onPick(m)}
            className="flex w-full items-center gap-2 rounded-2xl bg-white px-4 py-3.5 text-left shadow-soft transition active:scale-[0.99]"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-lg leading-tight">{m.display_name}</span>
              {sub && <span className="text-xs text-navy/45">{sub(m)}</span>}
            </span>
            <span className="shrink-0 text-xs text-navy/45">심방 {count(m)}회</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** ‹ 1 2 3 › */
function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  // 많아지면 현재 쪽 근처만
  const start = Math.max(0, Math.min(page - 2, pages - 5))
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i)
  return (
    <nav className="flex items-center justify-center gap-1" aria-label="쪽 넘기기">
      <button type="button" aria-label="이전 쪽" disabled={page === 0} onClick={() => onPage(page - 1)} className="grid size-9 place-items-center rounded-full disabled:opacity-25">
        <Icon name="chevron" className="size-4 rotate-180" />
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? 'page' : undefined}
          onClick={() => onPage(n)}
          className={`size-9 rounded-full text-sm ${n === page ? 'bg-navy font-semibold text-white' : 'text-navy/60 hover:bg-white'}`}
        >
          {n + 1}
        </button>
      ))}
      <button type="button" aria-label="다음 쪽" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} className="grid size-9 place-items-center rounded-full disabled:opacity-25">
        <Icon name="chevron" className="size-4" />
      </button>
    </nav>
  )
}

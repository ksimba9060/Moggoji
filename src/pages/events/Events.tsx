import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AddButton, Card, Empty, Notice, PageTitle, Sheet } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { splitEvents, useEvents, type EventRow } from '../../lib/events'
import { dateRangeKo, monthDay } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'
import { EventForm } from './EventForm'
import { clampMonth, DATE_MAX, DATE_MIN, MonthCalendar } from './MonthCalendar'

type Filter = 'all' | 'upcoming' | 'past'
const FILTERS: { key: Filter; label: string; title: string }[] = [
  { key: 'all', label: '전체', title: '전체 일정' },
  { key: 'upcoming', label: '다가오는', title: '다가오는 일정' },
  { key: 'past', label: '지난', title: '지난 일정' },
]

export default function Events() {
  const { isLeader } = useAuth()
  const events = useEvents()
  const today = useToday()
  const navigate = useNavigate()
  const [month, setMonth] = useState(() => clampMonth(today.slice(0, 7)))
  const [filter, setFilter] = useState<Filter>('all')
  // 새 일정 창: 열려 있으면 시작일(달력에서 누른 날, + 버튼이면 오늘)
  const [adding, setAdding] = useState<string | null>(null)

  const all = events.data ?? []
  const { upcoming, past } = splitEvents(all, today)
  const list = filter === 'all' ? all : filter === 'upcoming' ? upcoming : past
  const current = FILTERS.find((f) => f.key === filter)!

  return (
    <>
      <PageTitle>목장 일정</PageTitle>
      <div className="flex flex-col gap-4">
        <Card className="p-3">
          <MonthCalendar
            month={month}
            onMonth={setMonth}
            events={all}
            today={today}
            onPickDate={isLeader ? (d) => setAdding(d) : undefined}
            onOpenEvent={(id) => navigate(`/events/${id}`)}
          />
        </Card>

        {events.isError && <Notice>{errorMessage(events.error)}</Notice>}

        <section>
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <h2 className="font-display text-lg">{current.title}</h2>
            {isLeader && <AddButton label="일정 추가" tone="blue" onClick={() => setAdding(today < DATE_MIN ? DATE_MIN : today > DATE_MAX ? DATE_MAX : today)} />}
          </div>
          <div className="mb-3 flex gap-1.5 px-1" role="tablist" aria-label="일정 보기">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={`h-8 rounded-full px-3.5 text-sm transition ${
                  filter === f.key ? 'bg-navy font-semibold text-white' : 'bg-white text-navy/60 shadow-soft'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {events.isPending ? (
            <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
          ) : list.length === 0 ? (
            <Card>
              <Empty color="blue" title={filter === 'past' ? '지난 일정이 없어요' : filter === 'upcoming' ? '다가오는 일정이 없어요' : '아직 일정이 없어요'} />
            </Card>
          ) : (
            <EventList events={list} today={today} />
          )}
        </section>
      </div>

      {adding && (
        <Sheet onClose={() => setAdding(null)}>
          <EventForm
            defaultDate={adding}
            onCancel={() => setAdding(null)}
            onDone={() => {
              // 새 일정이 보이도록 그 달로 이동
              setMonth(clampMonth(adding.slice(0, 7)))
              setAdding(null)
            }}
          />
        </Sheet>
      )}
    </>
  )
}

/** 일정 목록 — 지난 일정은 흐리게 */
/** plain: 흰 카드 안에 넣을 때 (칸마다 카드 대신 구분선) */
export function EventList({ events, today, muted, plain }: { events: EventRow[]; today: string; muted?: boolean; plain?: boolean }) {
  return (
    <ul className={plain ? 'flex flex-col gap-3' : 'flex flex-col gap-2'}>
      {events.map((e) => {
        const md = monthDay(e.start_date)
        const ended = (e.end_date ?? e.start_date) < today
        const dim = muted || ended
        const ongoing = e.start_date <= today && (e.end_date ?? e.start_date) >= today
        const isToday = e.start_date === today && !e.end_date
        return (
          <li key={e.id}>
            <Link
              to={`/events/${e.id}`}
              className={`flex items-center gap-4 transition ${plain ? '' : 'rounded-card bg-white p-4 shadow-soft hover:shadow-md'} ${dim ? 'opacity-70' : ''}`}
            >
              <div className={`flex w-14 shrink-0 flex-col items-center rounded-2xl py-2 ${dim ? 'bg-navy/5' : 'bg-blue/10'}`}>
                <span className="text-xs text-navy/55">{md.month}월</span>
                <span className="font-display text-2xl leading-none">{md.day}</span>
                <span className="text-xs text-navy/55">{md.dow}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-display text-[17px]">
                  <span className="truncate">{e.title}</span>
                  {ongoing && <span className="shrink-0 rounded-full bg-blue px-2 py-0.5 text-[11px] text-white">{isToday ? '오늘' : '진행 중'}</span>}
                </p>
                <p className="truncate text-sm text-navy/55">
                  {dateRangeKo(e.start_date, e.end_date, md.year !== Number(today.slice(0, 4)))}
                  {e.place && ` · ${e.place}`}
                </p>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { splitEvents, useEvents, type EventRow } from '../../lib/events'
import { dateRangeKo, monthDay } from '../../lib/format'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'
import { EventForm } from './EventForm'

export default function Events() {
  const { isLeader } = useAuth()
  const events = useEvents()
  const today = useToday()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const { upcoming, past } = splitEvents(events.data ?? [], today)

  return (
    <>
      <PageTitle>목장 일정</PageTitle>
      <div className="flex flex-col gap-4">
        {isLeader &&
          (adding ? (
            <EventForm onCancel={() => setAdding(false)} onDone={(id) => navigate(`/events/${id}`)} />
          ) : (
            <Button className="self-start" onClick={() => setAdding(true)}>
              + 일정 추가
            </Button>
          ))}

        {events.isError && <Notice>{errorMessage(events.error)}</Notice>}
        {events.isPending && <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>}

        {events.data && (
          <section>
            <h2 className="mb-2 px-1 font-display text-lg">다가오는 일정</h2>
            {upcoming.length === 0 ? (
              <Card>
                <Empty color="blue" title="다가오는 일정이 없어요" />
              </Card>
            ) : (
              <EventList events={upcoming} today={today} />
            )}
          </section>
        )}

        {past.length > 0 && (
          <section>
            <button type="button" onClick={() => setShowPast(!showPast)} className="mb-2 flex items-center gap-1 px-1 font-display text-lg text-navy/70">
              지난 일정 <span className="text-sm text-navy/40">{past.length}</span>
              <span className="ml-1 text-sm text-navy/40">{showPast ? '접기' : '펼치기'}</span>
            </button>
            {showPast && <EventList events={past} today={today} muted />}
          </section>
        )}
      </div>
    </>
  )
}

export function EventList({ events, today, muted }: { events: EventRow[]; today: string; muted?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {events.map((e) => {
        const md = monthDay(e.start_date)
        const ongoing = e.start_date <= today && (e.end_date ?? e.start_date) >= today
        return (
          <li key={e.id}>
            <Link to={`/events/${e.id}`} className={`flex items-center gap-4 rounded-card bg-white p-4 shadow-soft transition hover:shadow-md ${muted ? 'opacity-70' : ''}`}>
              <div className={`flex w-14 shrink-0 flex-col items-center rounded-2xl py-2 ${muted ? 'bg-navy/5' : 'bg-blue/10'}`}>
                <span className="text-xs text-navy/55">{md.month}월</span>
                <span className="font-display text-2xl leading-none">{md.day}</span>
                <span className="text-xs text-navy/55">{md.dow}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-display text-[17px]">
                  <span className="truncate">{e.title}</span>
                  {ongoing && <span className="shrink-0 rounded-full bg-blue px-2 py-0.5 text-[11px] text-white">진행 중</span>}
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

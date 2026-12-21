import { Icon } from '../../components/Icon'
import type { EventRow } from '../../lib/events'

const DOW = ['일', '월', '화', '수', '목', '금', '토']

/** 달력이 보여 주는 기간: 2026년 12월 ~ 2028년 12월 */
export const CAL_FIRST = '2026-12'
export const CAL_LAST = '2028-12'
export const clampMonth = (m: string) => (m < CAL_FIRST ? CAL_FIRST : m > CAL_LAST ? CAL_LAST : m)
/** 일정 날짜로 고를 수 있는 범위 */
export const DATE_MIN = '2026-12-01'
export const DATE_MAX = '2028-12-31'

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

/** 'YYYY-MM' 달을 n개월 옮기기 */
export function shiftMonth(month: string, n: number) {
  const [y, m] = month.split('-').map(Number)
  const x = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}`
}

/** 그 달 달력에 들어갈 날짜들 (일요일 시작, 앞뒤 달 날짜 포함, 항상 꽉 찬 주) */
function monthCells(month: string) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1))
  const start = new Date(Date.UTC(y, m - 1, 1 - first.getUTCDay()))
  const last = new Date(Date.UTC(y, m, 0))
  const total = Math.ceil((first.getUTCDay() + last.getUTCDate()) / 7) * 7
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000)
    return {
      date: ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
      day: d.getUTCDate(),
      dow: d.getUTCDay(),
      inMonth: d.getUTCMonth() === m - 1,
    }
  })
}

type Props = {
  month: string
  onMonth: (month: string) => void
  events: EventRow[]
  today: string
  /** 날짜 칸을 눌렀을 때 (리더: 그 날 일정 추가). 없으면 날짜 칸은 눌리지 않아요. */
  onPickDate?: (date: string) => void
  onOpenEvent: (id: string) => void
}

/** 노션처럼 칸 안에 일정 이름이 보이는 월간 달력 */
export function MonthCalendar({ month, onMonth, events, today, onPickDate, onOpenEvent }: Props) {
  const [y, m] = month.split('-').map(Number)
  const cells = monthCells(month)
  const on = (date: string) => events.filter((e) => e.start_date <= date && (e.end_date ?? e.start_date) >= date)

  return (
    <div>
      <div className="mb-2 flex items-center justify-between px-1">
        <button
          type="button"
          aria-label="이전 달"
          disabled={month <= CAL_FIRST}
          onClick={() => onMonth(clampMonth(shiftMonth(month, -1)))}
          className="grid size-9 place-items-center rounded-full text-navy/60 hover:bg-cream disabled:opacity-20 disabled:hover:bg-transparent"
        >
          <Icon name="chevron" className="size-5 rotate-180" />
        </button>
        <button
          type="button"
          onClick={() => onMonth(clampMonth(today.slice(0, 7)))}
          className="font-display text-lg"
          title="이번 달로"
        >
          {y}년 {m}월
        </button>
        <button
          type="button"
          aria-label="다음 달"
          disabled={month >= CAL_LAST}
          onClick={() => onMonth(clampMonth(shiftMonth(month, 1)))}
          className="grid size-9 place-items-center rounded-full text-navy/60 hover:bg-cream disabled:opacity-20 disabled:hover:bg-transparent"
        >
          <Icon name="chevron" className="size-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-semibold">
        {DOW.map((d, i) => (
          <div key={d} className={`pb-1.5 ${i === 0 ? 'text-coral' : i === 6 ? 'text-blue' : 'text-navy/45'}`}>
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 border-t border-l border-navy/5">
        {cells.map((c) => {
          const list = on(c.date)
          const isToday = c.date === today
          const pickable = onPickDate && c.date >= DATE_MIN && c.date <= DATE_MAX
          return (
            <div
              key={c.date}
              {...(pickable
                ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-label': `${c.date} 일정 추가`,
                    onClick: () => onPickDate(c.date),
                    onKeyDown: (ev: React.KeyboardEvent) => ev.key === 'Enter' && onPickDate(c.date),
                  }
                : {})}
              className={`flex min-h-[4.5rem] min-w-0 flex-col items-stretch gap-0.5 border-r border-b border-navy/5 p-0.5 text-left ${
                c.inMonth ? '' : 'bg-navy/[0.02]'
              } ${pickable ? 'cursor-pointer transition hover:bg-cream/60 active:bg-cream' : ''}`}
            >
              <span
                className={`mx-auto grid size-6 shrink-0 place-items-center rounded-full text-xs ${
                  isToday
                    ? 'bg-navy font-semibold text-white'
                    : !c.inMonth
                      ? 'text-navy/25'
                      : c.dow === 0
                        ? 'text-coral'
                        : c.dow === 6
                          ? 'text-blue'
                          : 'text-navy/75'
                }`}
              >
                {c.day}
              </span>
              {list.slice(0, 2).map((e) => (
                <span
                  key={e.id}
                  role="link"
                  tabIndex={0}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onOpenEvent(e.id)
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter') {
                      ev.stopPropagation()
                      onOpenEvent(e.id)
                    }
                  }}
                  className={`line-clamp-2 cursor-pointer rounded px-0.5 py-px text-[10px] leading-[1.25] font-semibold break-all ${
                    c.inMonth ? 'bg-blue/15 text-blue' : 'bg-navy/5 text-navy/35'
                  }`}
                >
                  {e.title}
                </span>
              ))}
              {list.length > 2 && <span className="px-1 text-[10px] text-navy/45">+{list.length - 2}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

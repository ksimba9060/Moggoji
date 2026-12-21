import { Icon } from '../../components/Icon'
import { FIRST_WEEK, LAST_WEEK, addWeeks, currentWeek, weekLabel, weekNumber } from '../../lib/week'

/** ‹ 2027년 1월 3일 주일 · 1주차 › */
export function WeekNav({ week, onChange }: { week: string; onChange: (w: string) => void }) {
  const thisWeek = currentWeek()
  const prev = addWeeks(week, -1)
  const next = addWeeks(week, 1)
  const canPrev = prev >= FIRST_WEEK
  const canNext = next <= LAST_WEEK && next <= thisWeek

  return (
    <div className="mb-4 flex items-center gap-2 rounded-full bg-white p-1.5 shadow-soft">
      <button
        type="button"
        aria-label="지난주"
        disabled={!canPrev}
        onClick={() => onChange(prev)}
        className="grid size-10 place-items-center rounded-full hover:bg-cream disabled:opacity-25"
      >
        <Icon name="chevron" className="size-5 rotate-180" />
      </button>
      <div className="flex-1 text-center">
        <p className="font-display text-[15px] leading-tight">{weekLabel(week)}</p>
        <p className="text-xs text-navy/50">
          {weekNumber(week)}주차{week === thisWeek ? ' · 이번 주' : ''}
        </p>
      </div>
      {week !== thisWeek ? (
        <button
          type="button"
          onClick={() => onChange(thisWeek)}
          className="h-10 rounded-full bg-mustard/25 px-3 font-display text-sm text-[#7a5a10]"
        >
          이번 주
        </button>
      ) : (
        <button
          type="button"
          aria-label="다음 주"
          disabled={!canNext}
          onClick={() => onChange(next)}
          className="grid size-10 place-items-center rounded-full hover:bg-cream disabled:opacity-25"
        >
          <Icon name="chevron" className="size-5" />
        </button>
      )}
    </div>
  )
}

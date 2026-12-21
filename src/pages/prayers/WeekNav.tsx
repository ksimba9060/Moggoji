import { Icon } from '../../components/Icon'
import { FIRST_WEEK, LAST_WEEK, addWeeks, weekLabel } from '../../lib/week'

/** ‹ 2027년 1월 3일 주일 › */
export function WeekNav({ week, thisWeek, onChange }: { week: string; thisWeek: string; onChange: (w: string) => void }) {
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
      <p className="flex-1 text-center font-display text-[15px]">{weekLabel(week)}</p>
      <button
        type="button"
        aria-label="다음 주"
        disabled={!canNext}
        onClick={() => onChange(next)}
        className="grid size-10 place-items-center rounded-full hover:bg-cream disabled:opacity-25"
      >
        <Icon name="chevron" className="size-5" />
      </button>
    </div>
  )
}

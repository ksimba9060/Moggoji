import { useState, type FormEvent } from 'react'
import { Button, Card, CardTitle, Field, Notice, TextArea } from '../../components/ui'
import { useSaveEvent, type EventInput, type EventRow } from '../../lib/events'
import { errorMessage } from '../../lib/supabase'
import { todayKST } from '../../lib/week'
import { DATE_MAX, DATE_MIN } from './MonthCalendar'

/** 리더: 일정 등록/수정 */
export function EventForm({
  initial,
  defaultDate,
  onDone,
  onCancel,
}: {
  initial?: EventRow
  /** 새 일정의 시작일 (달력에서 누른 날) */
  defaultDate?: string
  onDone: (id: string) => void
  onCancel: () => void
}) {
  const [v, setV] = useState<EventInput>({
    title: initial?.title ?? '',
    start_date: initial?.start_date ?? defaultDate ?? todayKST(),
    end_date: initial?.end_date ?? '',
    place: initial?.place ?? '',
    description: initial?.description ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const save = useSaveEvent()
  const set = (k: keyof EventInput) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!v.title.trim()) return setError('제목을 입력해 주세요.')
    if (!v.start_date) return setError('시작일을 골라 주세요.')
    if (v.end_date && v.end_date < v.start_date) return setError('끝나는 날이 시작일보다 앞이에요.')
    if (v.start_date < DATE_MIN || (v.end_date || v.start_date) > DATE_MAX) return setError('일정은 2026년 12월부터 2028년 12월까지만 등록할 수 있어요.')
    setError(null)
    save.mutate({ id: initial?.id, input: v }, { onSuccess: onDone })
  }

  return (
    <Card>
      <CardTitle accent="blue">{initial ? '일정 수정' : '새 일정'}</CardTitle>
      <form className="flex flex-col gap-3" onSubmit={onSubmit} noValidate>
        <Field label="제목" placeholder="예: 목장 엠티" value={v.title} onChange={set('title')} maxLength={100} autoFocus={!initial && !defaultDate} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="시작일" type="date" value={v.start_date} min={DATE_MIN} max={DATE_MAX} onChange={set('start_date')} />
          <Field label="끝나는 날 (선택)" type="date" value={v.end_date ?? ''} min={v.start_date} max={DATE_MAX} onChange={set('end_date')} />
        </div>
        <Field label="장소 (선택)" placeholder="예: 가평 ○○펜션" value={v.place ?? ''} onChange={set('place')} maxLength={100} />
        <TextArea label="설명 (선택)" placeholder="준비물, 모이는 시간 등" value={v.description ?? ''} onChange={set('description')} rows={4} />
        {(error || save.isError) && <Notice>{error ?? errorMessage(save.error)}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? '저장 중…' : initial ? '저장' : '등록'}
          </Button>
          <Button variant="soft" onClick={onCancel}>
            취소
          </Button>
        </div>
      </form>
    </Card>
  )
}

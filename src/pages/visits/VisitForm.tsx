import { useState, type FormEvent } from 'react'
import { Button, CardTitle, Field, Notice, TextArea } from '../../components/ui'
import type { MemberLite } from '../../lib/prayers'
import { useSaveVisit, type Visit } from '../../lib/visits'
import { errorMessage } from '../../lib/supabase'
import { useToday } from '../../lib/week'

type Status = 'planned' | 'done'

/**
 * 심방 작성·수정 (아래에서 올라오는 창 안에)
 *  - 예정: 날짜·목원만, 내용은 선택 (앞으로의 날짜 가능)
 *  - 완료: 내용 필수, 오늘까지의 날짜
 */
export function VisitForm({
  initial,
  startAs,
  defaultMember,
  members,
  onDone,
  onCancel,
}: {
  initial?: Visit
  /** 예정 일지를 '일지 쓰기'로 열 때처럼 상태를 미리 정해 둘 때 */
  startAs?: Status
  /** 목원별 화면에서 열었을 때 그 목원 */
  defaultMember?: string
  members: MemberLite[]
  onDone: (id: string) => void
  onCancel: () => void
}) {
  const today = useToday()
  const [status, setStatus] = useState<Status | null>(startAs ?? initial?.status ?? null)
  const [date, setDate] = useState(initial?.visit_date ?? today)
  const [picked, setPicked] = useState<string>(initial?.memberIds[0] ?? defaultMember ?? '')
  const [query, setQuery] = useState('')
  const [content, setContent] = useState(initial?.content ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveVisit()
  const sorted = [...members].sort((a, b) => a.display_name.localeCompare(b.display_name, 'ko'))
  const pickedName = members.find((m) => m.id === picked)?.display_name

  const q = query.trim()
  const suggestions = q ? sorted.filter((m) => m.name.includes(q) && m.id !== picked).slice(0, 8) : []

  function pick(id: string) {
    setPicked(id)
    setQuery('')
    setError(null)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!status) return setError('예정인지 완료인지 골라 주세요.')
    // 이름만 써 두고 바로 저장을 눌러도 그 목원으로
    let memberId = picked
    if (q) {
      const hit = sorted.find((m) => m.name === q) ?? (suggestions.length === 1 ? suggestions[0] : undefined)
      if (!hit) return setError(suggestions.length === 0 ? `'${q}' 목원을 찾을 수 없어요.` : '아래 이름 중에서 골라 주세요.')
      memberId = hit.id
    }
    if (!memberId) return setError('심방할 목원 이름을 입력해 주세요.')
    if (!date) return setError('날짜를 골라 주세요.')
    if (status === 'done' && date > today) return setError('완료한 심방은 오늘까지의 날짜만 고를 수 있어요.')
    if (status === 'done' && !content.trim()) return setError('심방 내용을 입력해 주세요.')
    setError(null)
    save.mutate({ id: initial?.id, date, status, content, memberId }, { onSuccess: onDone })
  }

  return (
    <div className="rounded-card bg-white p-5">
      <CardTitle accent="coral">{initial ? (startAs === 'done' && initial.status === 'planned' ? '심방 일지 쓰기' : '심방 수정') : '심방 기록'}</CardTitle>
      <form className="flex flex-col gap-3" onSubmit={onSubmit} noValidate>
        <div>
          <p className="mb-1.5 text-sm font-semibold">상태</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="심방 상태">
            {(
              [
                ['planned', '예정', '날짜만 잡아 두기'],
                ['done', '완료', '일지까지 쓰기'],
              ] as const
            ).map(([key, label, hint]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={status === key}
                onClick={() => {
                  setStatus(key)
                  setError(null)
                }}
                className={`flex flex-col items-start rounded-2xl border px-4 py-2.5 text-left transition ${
                  status === key ? 'border-navy bg-navy text-white' : 'border-navy/15 bg-white text-navy hover:bg-cream/50'
                }`}
              >
                <span className="font-display">{label}</span>
                <span className={`text-xs ${status === key ? 'text-white/70' : 'text-navy/45'}`}>{hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field
            label="날짜"
            type="date"
            value={date}
            max={status === 'done' ? today : undefined}
            onChange={(e) => setDate(e.target.value)}
          />
          <Field
            label="심방할 목원"
            placeholder={pickedName ? '바꿀 이름 입력' : '이름 입력'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                const hit = sorted.find((m) => m.name === q) ?? (suggestions.length === 1 ? suggestions[0] : undefined)
                if (hit) pick(hit.id)
                else if (q) setError(suggestions.length === 0 ? `'${q}' 목원을 찾을 수 없어요.` : '아래 이름 중에서 골라 주세요.')
              }
            }}
            maxLength={20}
            autoComplete="off"
          />
        </div>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((m) => (
              <button key={m.id} type="button" onClick={() => pick(m.id)} className="rounded-full border border-navy/15 bg-white px-3 py-1 text-sm hover:bg-cream">
                + {m.display_name}
              </button>
            ))}
          </div>
        )}
        {pickedName && (
          <div className="flex">
            <button
              type="button"
              onClick={() => setPicked('')}
              aria-label={`${pickedName} 빼기`}
              className="flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-sm text-white"
            >
              {pickedName}
              <span className="text-white/60">×</span>
            </button>
          </div>
        )}

        <TextArea
          label={status === 'planned' ? '메모 (선택)' : '심방 내용'}
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 5000))}
          rows={status === 'planned' ? 3 : 6}
          placeholder={status === 'planned' ? '장소, 시간, 챙길 일 등' : '나눈 이야기, 기도 제목, 챙길 일 등'}
        />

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
    </div>
  )
}

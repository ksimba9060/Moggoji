import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Icon } from '../../components/Icon'
import { Notice } from '../../components/ui'
import { errorMessage, supabase } from '../../lib/supabase'
import { FIRST_WEEK, LAST_WEEK, addWeeks, weekStartOf } from '../../lib/week'

type Grade = 'A' | 'B' | 'C' | 'D' | 'E'

const gradeColor: Record<Grade, string> = {
  A: 'bg-green text-white',
  B: 'bg-blue text-white',
  C: 'bg-mustard text-navy',
  D: 'bg-coral text-white',
  E: 'bg-navy/15 text-navy/60',
}

function GradeBadge({ grade }: { grade?: Grade }) {
  if (!grade) return <span className="text-xs text-navy/30">—</span>
  return <span className={`inline-grid size-6 place-items-center rounded-full font-display text-xs ${gradeColor[grade]}`}>{grade}</span>
}

export type AttendanceRow = { member_id: string; week_start: string; worship: boolean; meeting: boolean; absence_reason?: string | null }
type Person = { id: string; display_name: string; birthday: string | null; active: boolean; created_at?: string | null }

/** 고른 기간(주일 from~to)의 출석 */
export function useAttendance(from: string, to: string) {
  return useQuery({
    queryKey: ['attendance', from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attendance')
        .select('member_id, week_start, worship, meeting, absence_reason')
        .gte('week_start', from)
        .lte('week_start', to)
      if (error) throw error
      return data as AttendanceRow[]
    },
  })
}

/** 체크하자마자 화면에 반영하고 서버에 저장 */
export function useSetAttendance(week: string) {
  const qc = useQueryClient()
  const key = ['attendance', week, week]
  return useMutation({
    mutationFn: async (v: { memberId: string; worship: boolean; meeting: boolean }) => {
      const { error } = await supabase.rpc('set_attendance', {
        p_member_id: v.memberId,
        p_week: week,
        p_worship: v.worship,
        p_meeting: v.meeting,
      })
      if (error) throw error
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<AttendanceRow[]>(key)
      const was = prev?.find((r) => r.member_id === v.memberId)
      // 둘 다 오면 사유 없음 / 둘 다 안 오면 사유가 있을 때만 줄을 남김
      const reason = v.worship && v.meeting ? null : (was?.absence_reason ?? null)
      const keep = v.worship || v.meeting || !!reason
      qc.setQueryData<AttendanceRow[]>(key, (old) => [
        ...(old ?? []).filter((r) => r.member_id !== v.memberId),
        ...(keep ? [{ member_id: v.memberId, week_start: week, worship: v.worship, meeting: v.meeting, absence_reason: reason }] : []),
      ])
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['attendance'] }),
  })
}

/** 불참 사유 (30자) — 모두 온 사람 말고는 늘 보임, 칸에서 나가면 저장 */
export function AbsenceReason({ memberId, week, value }: { memberId: string; week: string; value: string }) {
  const qc = useQueryClient()
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const save = useMutation({
    mutationFn: async (reason: string) => {
      const { error } = await supabase.rpc('set_absence_reason', { p_member_id: memberId, p_week: week, p_reason: reason })
      if (error) throw error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['attendance'] }),
  })
  return (
    <div className="px-3 pb-3">
      <input
        value={draft}
        maxLength={30}
        placeholder="불참 사유"
        aria-label="불참 사유"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft.trim() !== value && save.mutate(draft.trim())}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className="h-9 w-full rounded-xl border border-navy/10 bg-white px-3 text-sm outline-none placeholder:text-navy/30 focus:border-navy/40"
      />
      {save.isError && <p className="mt-1 text-xs text-coral">{errorMessage(save.error)}</p>}
    </div>
  )
}

/** 동그란 체크 */
export function CheckCircle({ checked, onClick, label, tone = 'navy' }: { checked: boolean; onClick: () => void; label: string; tone?: 'navy' | 'blue' | 'green' }) {
  const on = { navy: 'border-navy bg-navy', blue: 'border-blue bg-blue', green: 'border-green bg-green' }[tone]
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={`grid size-7 place-items-center rounded-full border-2 transition active:scale-90 ${checked ? `${on} text-white` : 'border-navy/20 bg-white'}`}
    >
      {checked && <Icon name="check" className="size-4 stroke-[3]" />}
    </button>
  )
}

/** 목원 한 줄 오른쪽: 모두 · 예배 · 모임 */
export function AttendanceChecks({ memberId, label, row, onSet }: { memberId: string; label: string; row?: AttendanceRow; onSet: (v: { memberId: string; worship: boolean; meeting: boolean }) => void }) {
  const worship = !!row?.worship
  const meeting = !!row?.meeting
  const all = worship && meeting
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <CheckCircle label={`${label} 모두`} checked={all} onClick={() => onSet({ memberId, worship: !all, meeting: !all })} />
      <CheckCircle label={`${label} 예배`} tone="blue" checked={worship} onClick={() => onSet({ memberId, worship: !worship, meeting })} />
      <CheckCircle label={`${label} 모임`} tone="green" checked={meeting} onClick={() => onSet({ memberId, worship, meeting: !meeting })} />
    </div>
  )
}

/** 출석 체크할 때 목록 위: 주일 고르기 + 칸 이름 */
export function AttendanceHeader({ week, onWeek, count }: { week: string; onWeek: (w: string) => void; count: { worship: number; meeting: number } }) {
  const [y, m, d] = week.split('-').map(Number)
  return (
    <div className="px-3 pt-1">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="지난 주일" disabled={week <= FIRST_WEEK} onClick={() => onWeek(addWeeks(week, -1))} className="grid size-8 place-items-center rounded-full hover:bg-cream disabled:opacity-25">
          <Icon name="chevron" className="size-4 rotate-180" />
        </button>
        <p className="flex flex-col items-center">
          <span className="font-display">
            {y}년 {m}월 {d}일 주일
          </span>
          <span className="text-xs text-navy/50">
            예배 {count.worship}명 · 모임 {count.meeting}명
          </span>
        </p>
        <button type="button" aria-label="다음 주일" disabled={week >= LAST_WEEK} onClick={() => onWeek(addWeeks(week, 1))} className="grid size-8 place-items-center rounded-full hover:bg-cream disabled:opacity-25">
          <Icon name="chevron" className="size-4" />
        </button>
      </div>
    </div>
  )
}

/** 그 주일 목장 모임 내용 (예: 빌립보서 11-12과) — 칸에서 나가면 저장 */
export function MeetingNote({ week }: { week: string }) {
  const qc = useQueryClient()
  const note = useQuery({
    queryKey: ['meeting_note', week],
    queryFn: async () => {
      const { data, error } = await supabase.from('meeting_notes').select('content').eq('week_start', week).maybeSingle()
      if (error) throw error
      return data?.content ?? ''
    },
  })
  const [draft, setDraft] = useState('')
  useEffect(() => {
    if (note.data !== undefined) setDraft(note.data)
  }, [note.data, week])
  const save = useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.rpc('set_meeting_note', { p_week: week, p_content: content })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['meeting_note', week] }),
  })
  const commit = () => {
    if (note.data === undefined || draft.trim() === note.data) return
    save.mutate(draft.trim())
  }
  return (
    <div className="flex flex-col gap-1 px-3 pb-3">
      <label className="flex items-center gap-2">
        <span className="shrink-0 text-sm font-semibold">내용</span>
        <input
          value={draft}
          maxLength={200}
          placeholder="오늘 목장에서 한 것 (예: 빌립보서 11-12과)"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          className="h-10 min-w-0 flex-1 rounded-xl border border-navy/10 bg-white px-3 text-sm outline-none placeholder:text-navy/30 focus:border-navy/40"
        />
      </label>
      {save.isError && <Notice>{errorMessage(save.error)}</Notice>}
      {save.isSuccess && draft.trim() === note.data && <span className="px-1 text-right text-xs text-navy/40">저장했어요.</span>}
    </div>
  )
}

/** 동그라미 바로 위 칸 이름 (목원 줄과 같은 여백이라 정확히 맞음) */
export function AttendanceColumns() {
  return (
    <div className="-mb-2 flex justify-end gap-2.5 px-3 text-center text-[11px] leading-none font-semibold text-navy/55">
      <span className="w-7">모두</span>
      <span className="w-7 text-blue">예배</span>
      <span className="w-7 text-[#4f7a2e]">모임</span>
    </div>
  )
}

/** 출석부: 주일마다 예배(파랑)·모임(초록) */
export function AttendanceBook({ people, thisWeek }: { people: Person[]; thisWeek: string }) {
  const SPAN = 5
  // 2027년 첫 주일 이전은 보여 주지 않음
  const minEnd = addWeeks(FIRST_WEEK, SPAN - 1)
  const latest = thisWeek < minEnd ? minEnd : thisWeek
  const [end, setEnd] = useState(latest)
  const weeks = useMemo(() => Array.from({ length: SPAN }, (_, i) => addWeeks(end, i - SPAN + 1)), [end])
  const data = useAttendance(weeks[0], weeks[SPAN - 1])
  const map = useMemo(() => {
    const m = new Map<string, AttendanceRow>()
    for (const r of data.data ?? []) m.set(`${r.member_id}|${r.week_start}`, r)
    return m
  }, [data.data])
  const rows = people.filter((p) => p.active)

  // 등급: 최근 6개월(26주) 중 출석 체크를 한 주일 기준, 예배+모임 모두 온 비율
  const sixStart = addWeeks(thisWeek, -25) < FIRST_WEEK ? FIRST_WEEK : addWeeks(thisWeek, -25)
  const six = useAttendance(sixStart, thisWeek)
  const grades = useMemo(() => {
    const checkedWeeks = [...new Set((six.data ?? []).map((r) => r.week_start))]
    const out = new Map<string, Grade>()
    for (const p of people) {
      const joined = p.created_at ? weekStartOf(p.created_at.slice(0, 10)) : ''
      const weeksFor = checkedWeeks.filter((w) => w >= joined)
      const mine = (six.data ?? []).filter((r) => r.member_id === p.id)
      if (weeksFor.length === 0) continue
      if (!mine.some((r) => r.worship || r.meeting)) {
        out.set(p.id, 'E')
        continue
      }
      const rate = mine.filter((r) => r.worship && r.meeting && r.week_start >= joined).length / weeksFor.length
      out.set(p.id, rate >= 0.75 ? 'A' : rate >= 0.5 ? 'B' : rate >= 0.25 ? 'C' : 'D')
    }
    return out
  }, [six.data, people])
  const short = (w: string) => `${Number(w.slice(5, 7))}/${Number(w.slice(8, 10))}`

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          aria-label="이전"
          disabled={end <= minEnd}
          onClick={() => setEnd(addWeeks(end, -SPAN) < minEnd ? minEnd : addWeeks(end, -SPAN))}
          className="grid size-8 place-items-center rounded-full hover:bg-cream disabled:opacity-25"
        >
          <Icon name="chevron" className="size-4 rotate-180" />
        </button>
        <span className="flex items-center gap-3 text-xs text-navy/60">
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-blue" /> 예배
          </span>
          <span className="flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-green" /> 모임
          </span>
        </span>
        <button
          type="button"
          aria-label="다음"
          disabled={end >= latest}
          onClick={() => setEnd(addWeeks(end, SPAN) > latest ? latest : addWeeks(end, SPAN))}
          className="grid size-8 place-items-center rounded-full hover:bg-cream disabled:opacity-25"
        >
          <Icon name="chevron" className="size-4" />
        </button>
      </div>

      {data.isError && <Notice>{errorMessage(data.error)}</Notice>}

      <div className="overflow-x-auto">
        <table className="w-max min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-navy/10 text-[11px] text-navy/50">
              <th className="sticky left-0 z-10 bg-white px-2 py-2 text-left font-semibold">이름</th>
              {weeks.map((w) => (
                <th key={w} className={`px-1 py-2 text-center font-semibold ${w === thisWeek ? 'text-navy' : ''}`}>
                  {short(w)}
                </th>
              ))}
              <th className="px-1 py-2 text-center font-semibold">합계</th>
              <th className="px-1 py-2 text-center font-semibold">등급</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              let ws = 0
              let ms = 0
              return (
                <tr key={p.id} className="border-b border-navy/5 last:border-0">
                  <td className="sticky left-0 z-10 bg-white px-2 py-2 font-semibold whitespace-nowrap">{p.display_name}</td>
                  {weeks.map((w) => {
                    const r = map.get(`${p.id}|${w}`)
                    if (r?.worship) ws++
                    if (r?.meeting) ms++
                    return (
                      <td key={w} className="px-1 py-2">
                        <span className="flex justify-center gap-0.5">
                          <span className={`size-2.5 rounded-full ${r?.worship ? 'bg-blue' : 'bg-navy/10'}`} />
                          <span className={`size-2.5 rounded-full ${r?.meeting ? 'bg-green' : 'bg-navy/10'}`} />
                        </span>
                      </td>
                    )
                  })}
                  <td className="px-1 py-2 text-center text-xs whitespace-nowrap text-navy/60">
                    <span className="text-blue">{ws}</span> · <span className="text-[#4f7a2e]">{ms}</span>
                  </td>
                  <td className="px-1 py-2 text-center">
                    <GradeBadge grade={grades.get(p.id)} />
                  </td>
                </tr>
              )
            })}
            <tr className="border-t border-navy/10 text-[11px] text-navy/55">
              <td className="sticky left-0 z-10 bg-white px-2 py-2 font-semibold">인원</td>
              {weeks.map((w) => {
                const list = (data.data ?? []).filter((r) => r.week_start === w)
                return (
                  <td key={w} className="px-1 py-2 text-center whitespace-nowrap">
                    <span className="text-blue">{list.filter((r) => r.worship).length}</span>
                    <span className="text-navy/30">/</span>
                    <span className="text-[#4f7a2e]">{list.filter((r) => r.meeting).length}</span>
                  </td>
                )
              })}
              <td />
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

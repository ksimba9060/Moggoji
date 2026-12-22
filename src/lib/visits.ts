import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

export type Visit = {
  id: string
  visit_date: string
  place: string | null
  /** planned: 예정 (일지 아직), done: 완료 */
  status: 'planned' | 'done'
  content: string
  written_by: string
  created_at: string
  updated_at: string
  memberIds: string[]
}

/** 심방 일지 전체 (리더만 RLS 통과) — 최신순 */
export function useVisits() {
  return useQuery({
    queryKey: ['visits'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('visits')
        .select('id, visit_date, place, status, content, written_by, created_at, updated_at, visit_members(member_id)')
        .order('visit_date', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw error
      return data.map(({ visit_members, ...v }) => ({
        ...v,
        memberIds: (visit_members as { member_id: string }[]).map((m) => m.member_id),
      })) as Visit[]
    },
  })
}

export function useSaveVisit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { id?: string; date: string; status: 'planned' | 'done'; content: string; memberId: string }) => {
      const { data, error } = await supabase.rpc('save_visit', {
        p_id: (v.id ?? null) as unknown as string,
        p_date: v.date,
        p_status: v.status,
        p_content: v.content,
        p_member_id: v.memberId,
      })
      if (error) throw error
      return data as string
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  })
}

export function useDeleteVisit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('visits').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  })
}

/** 목원별로 날짜 순(같은 날은 쓴 순서) 몇 번째 '완료' 심방인지: visitId → 회차 */
export function visitRounds(visits: Visit[]) {
  const sorted = visits.filter((v) => v.status === 'done').sort((a, b) => a.visit_date.localeCompare(b.visit_date) || a.created_at.localeCompare(b.created_at))
  const count = new Map<string, number>()
  const out = new Map<string, number>()
  for (const v of sorted) {
    const m = v.memberIds[0]
    if (!m) continue
    const n = (count.get(m) ?? 0) + 1
    count.set(m, n)
    out.set(v.id, n)
  }
  return out
}

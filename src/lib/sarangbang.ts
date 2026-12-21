import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

export type Term = { id: string; name: string; start_date: string; end_date: string; is_current: boolean }
export type Sarangbang = { id: string; term_id: string; name: string; leader_id: string | null; sort_order: number; memberIds: string[] }

/** 편성 기간 목록 — 목원은 현재 편성만, 리더는 전체(RLS) */
export function useTerms() {
  return useQuery({
    queryKey: ['terms'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sarangbang_terms')
        .select('id, name, start_date, end_date, is_current')
        .order('start_date', { ascending: false })
      if (error) throw error
      return data as Term[]
    },
  })
}

/** 한 편성의 사랑방들 + 배치된 목원 */
export function useSarangbangs(termId: string | undefined) {
  return useQuery({
    queryKey: ['sarangbangs', termId],
    enabled: !!termId,
    queryFn: async () => {
      const [rooms, links] = await Promise.all([
        supabase.from('sarangbangs').select('id, term_id, name, leader_id, sort_order').eq('term_id', termId!).order('sort_order').order('name'),
        supabase.from('sarangbang_members').select('sarangbang_id, member_id').eq('term_id', termId!),
      ])
      if (rooms.error) throw rooms.error
      if (links.error) throw links.error
      return rooms.data.map((r) => ({
        ...r,
        memberIds: links.data.filter((l) => l.sarangbang_id === r.id).map((l) => l.member_id),
      })) as Sarangbang[]
    },
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['terms'] })
    void qc.invalidateQueries({ queryKey: ['sarangbangs'] })
  }
}

export function useCreateTerm() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (v: { name: string; start: string; end: string; copyFrom: string | null }) => {
      const { data, error } = await supabase.rpc('admin_create_term', {
        p_name: v.name,
        p_start: v.start,
        p_end: v.end,
        p_copy_from: v.copyFrom ?? undefined,
      })
      if (error) throw error
      return data as string
    },
    onSuccess: invalidate,
  })
}

export function useSetCurrentTerm() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (termId: string) => {
      const { error } = await supabase.rpc('admin_set_current_term', { p_term: termId })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDeleteTerm() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (termId: string) => {
      const { error } = await supabase.from('sarangbang_terms').delete().eq('id', termId)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useAssignMember() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (v: { termId: string; memberId: string; sarangbangId: string | null }) => {
      const { error } = await supabase.rpc('admin_assign_member', {
        p_term: v.termId,
        p_member: v.memberId,
        p_sarangbang: v.sarangbangId as string,
      })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useSaveSarangbang() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (v: { id?: string; termId: string; name: string; leaderId: string | null; sortOrder?: number }) => {
      if (v.id) {
        const { error } = await supabase.from('sarangbangs').update({ name: v.name.trim(), leader_id: v.leaderId }).eq('id', v.id)
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('sarangbangs')
          .insert({ term_id: v.termId, name: v.name.trim(), leader_id: v.leaderId, sort_order: v.sortOrder ?? 0 })
        if (error) throw error
      }
    },
    onSuccess: invalidate,
  })
}

export function useDeleteSarangbang() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('sarangbangs').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** 오늘 기준 다음 편성 기간 제안: 1~6월 = 상반기, 7~12월 = 하반기 */
export function suggestNextTerm(today: string, latest?: Term) {
  let y = Number(today.slice(0, 4))
  let half: 1 | 2 = Number(today.slice(5, 7)) <= 6 ? 1 : 2
  if (latest) {
    // 마지막 편성 다음 반기
    y = Number(latest.end_date.slice(0, 4))
    half = Number(latest.end_date.slice(5, 7)) <= 6 ? 2 : 1
    if (half === 1) y += 1
  }
  return half === 1
    ? { name: `${y} 상반기`, start: `${y}-01-01`, end: `${y}-06-30` }
    : { name: `${y} 하반기`, start: `${y}-07-01`, end: `${y}-12-31` }
}

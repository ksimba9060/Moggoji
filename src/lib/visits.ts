import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

export type Visit = {
  id: string
  visit_date: string
  place: string | null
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
        .select('id, visit_date, place, content, written_by, created_at, updated_at, visit_members(member_id)')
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
    mutationFn: async (v: { id?: string; date: string; place: string; content: string; memberIds: string[] }) => {
      const { data, error } = await supabase.rpc('save_visit', {
        p_id: (v.id ?? null) as string,
        p_date: v.date,
        p_place: v.place,
        p_content: v.content,
        p_member_ids: v.memberIds,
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

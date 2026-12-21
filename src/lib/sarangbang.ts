import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

export type Term = { id: string; name: string; start_date: string; end_date: string | null; is_current: boolean }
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

/** 사랑방 한 칸 입력값: 사랑장 + 사랑원 */
export type RoomInput = { leaderId: string; memberIds: string[] }

/** 한 차수 저장 (termId 없으면 새 편성) — 사랑방 여러 개를 한 번에 */
export function useSaveRound() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (v: { termId?: string; start: string; rooms: RoomInput[] }) => {
      const { data, error } = await supabase.rpc('admin_save_round', {
        p_term: (v.termId ?? null) as unknown as string,
        p_start: v.start,
        p_rooms: v.rooms.map((r) => ({ leader_id: r.leaderId, member_ids: r.memberIds })),
      })
      if (error) throw error
      return data as string
    },
    onSuccess: invalidate,
  })
}

export function useDeleteRound() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (termId: string) => {
      const { error } = await supabase.rpc('admin_delete_round', { p_term: termId })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

/** 리더: 모든 차수의 사랑방 (사랑 구성표용) */
export function useAllRooms(enabled = true) {
  return useQuery({
    queryKey: ['sarangbangs', 'all'],
    enabled,
    queryFn: async () => {
      const [rooms, links] = await Promise.all([
        supabase.from('sarangbangs').select('id, term_id, name, leader_id, sort_order'),
        supabase.from('sarangbang_members').select('sarangbang_id, member_id'),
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

/** 나이순(생일 빠른 순), 생일 없으면 뒤로 → 이름순 */
export function byAge<T extends { display_name: string; birthday: string | null }>(a: T, b: T) {
  if (a.birthday && b.birthday && a.birthday !== b.birthday) return a.birthday < b.birthday ? -1 : 1
  if (!!a.birthday !== !!b.birthday) return a.birthday ? -1 : 1
  return a.display_name.localeCompare(b.display_name, 'ko')
}

/** 차수 번호 (시작일 순서로 1차, 2차, …) */
export function roundNumbers(terms: Term[]) {
  const sorted = [...terms].sort((a, b) => a.start_date.localeCompare(b.start_date))
  return new Map(sorted.map((t, i) => [t.id, i + 1]))
}

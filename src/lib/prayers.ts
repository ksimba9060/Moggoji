import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import { withGisu } from './format'

export type Prayer = {
  id: string
  member_id: string
  week_start: string
  content: string
  created_at: string
  updated_at: string
}

/** display_name 은 화면용 '이름 (기수)', name 은 원래 이름 */
export type MemberLite = { id: string; name: string; display_name: string; active: boolean; role: string; leader_title: string | null; birthday: string | null }

/** 목원 이름 목록 (이름 표시·미작성자 계산용) */
export function useMembers() {
  return useQuery({
    queryKey: ['members-lite'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('members').select('id, display_name, active, role, leader_title, birthday').order('display_name')
      if (error) throw error
      return data.map((m) => ({ ...m, name: m.display_name, display_name: withGisu(m.display_name, m.birthday) })) as MemberLite[]
    },
  })
}

/** 한 주의 기도제목 전체 */
export function useWeekPrayers(week: string) {
  return useQuery({
    queryKey: ['prayers', 'week', week],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_requests')
        .select('id, member_id, week_start, content, created_at, updated_at')
        .eq('week_start', week)
      if (error) throw error
      return data as Prayer[]
    },
  })
}

/** 내 기도제목 전체 (최신 주부터) */
export function useMyPrayers(memberId: string | undefined) {
  return useQuery({
    queryKey: ['prayers', 'mine', memberId],
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prayer_requests')
        .select('id, member_id, week_start, content, created_at, updated_at')
        .eq('member_id', memberId!)
        .order('week_start', { ascending: false })
      if (error) throw error
      return data as Prayer[]
    },
  })
}

/** 내 기도제목 저장 (같은 주에 다시 쓰면 수정) */
export function useSavePrayer(memberId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, week, content }: { id?: string; week: string; content: string }) => {
      if (!memberId) throw new Error('로그인이 필요해요.')
      const cols = 'id, member_id, week_start, content, created_at, updated_at'
      const q = id
        ? supabase.from('prayer_requests').update({ content: content.trim() }).eq('id', id).select(cols).single()
        : supabase.from('prayer_requests').insert({ member_id: memberId, week_start: week, content: content.trim() }).select(cols).single()
      const { data, error } = await q
      if (error) throw error
      return data as Prayer
    },
    onSuccess: (saved) => {
      // 저장하자마자 목록에 바로 보이도록 캐시에 먼저 넣고, 뒤에서 다시 불러와요
      qc.setQueryData<Prayer[]>(['prayers', 'week', saved.week_start], (old) => [
        ...(old ?? []).filter((p) => p.member_id !== saved.member_id),
        saved,
      ])
      return qc.invalidateQueries({ queryKey: ['prayers'] })
    },
  })
}

/** 처음 쓴 뒤 7일 안이면 고치거나 지울 수 있어요 (DB도 같은 규칙) */
export function canEditPrayer(p: Prayer) {
  return Date.now() - new Date(p.created_at).getTime() < 7 * 24 * 3600 * 1000
}

export function useDeletePrayer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prayer_requests').delete().eq('id', id)
      if (error) throw error
      return id
    },
    onSuccess: (id) => {
      qc.setQueriesData<Prayer[]>({ queryKey: ['prayers'] }, (old) => old?.filter((p) => p.id !== id))
      return qc.invalidateQueries({ queryKey: ['prayers'] })
    },
  })
}

export const PRAYER_MAX = 1000

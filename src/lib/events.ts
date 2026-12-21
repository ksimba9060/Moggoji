import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

export type EventRow = {
  id: string
  title: string
  start_date: string
  end_date: string | null
  place: string | null
  description: string | null
  created_at: string
}

export type EventInput = Pick<EventRow, 'title' | 'start_date' | 'end_date' | 'place' | 'description'>

const COLS = 'id, title, start_date, end_date, place, description, created_at'

export function useEvents() {
  return useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select(COLS).order('start_date', { ascending: true })
      if (error) throw error
      return data as EventRow[]
    },
  })
}

export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: ['events', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select(COLS).eq('id', id!).maybeSingle()
      if (error) throw error
      return data as EventRow | null
    },
  })
}

/** 끝난 날짜(없으면 시작일)가 오늘 이후면 '다가오는 일정' */
export function splitEvents(events: EventRow[], today: string) {
  const upcoming = events.filter((e) => (e.end_date ?? e.start_date) >= today)
  const past = events.filter((e) => (e.end_date ?? e.start_date) < today).reverse()
  return { upcoming, past }
}

function clean(input: EventInput): EventInput {
  return {
    title: input.title.trim(),
    start_date: input.start_date,
    end_date: input.end_date && input.end_date !== input.start_date ? input.end_date : null,
    place: input.place?.trim() || null,
    description: input.description?.trim() || null,
  }
}

export function useSaveEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: EventInput }) => {
      const row = clean(input)
      if (id) {
        const { error } = await supabase.from('events').update(row).eq('id', id)
        if (error) throw error
        return id
      }
      const { data, error } = await supabase.from('events').insert(row).select('id').single()
      if (error) throw error
      return data.id as string
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  })
}

export function useDeleteEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('events').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] })
      void qc.invalidateQueries({ queryKey: ['photos'] })
    },
  })
}

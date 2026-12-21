import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import { compressPhoto } from './image'

export type Photo = {
  id: string
  storage_path: string
  thumb_path: string | null
  event_id: string | null
  caption: string | null
  uploaded_by: string
  created_at: string
}

const COLS = 'id, storage_path, thumb_path, event_id, caption, uploaded_by, created_at'
const BUCKET = 'photos'

/** 사진 목록 (최신순). eventId를 주면 그 일정의 사진만 */
export function usePhotos(eventId?: string) {
  return useQuery({
    queryKey: ['photos', eventId ?? 'all'],
    queryFn: async () => {
      let q = supabase.from('photos').select(COLS).order('created_at', { ascending: false }).range(0, 1999)
      if (eventId) q = q.eq('event_id', eventId)
      const { data, error } = await q
      if (error) throw error
      return data as Photo[]
    },
  })
}

/** private 버킷이라 잠깐(1시간) 쓸 수 있는 주소를 받아서 보여 줍니다 */
export function useSignedUrls(paths: string[]) {
  const key = paths.join('|')
  return useQuery({
    queryKey: ['signed', key],
    enabled: paths.length > 0,
    staleTime: 50 * 60_000,
    gcTime: 55 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600)
      if (error) throw error
      const map: Record<string, string> = {}
      for (const d of data) if (d.path && d.signedUrl) map[d.path] = d.signedUrl
      return map
    },
  })
}

export type UploadProgress = { done: number; total: number; failed: number }

/** 여러 장 업로드: 압축 → Storage 업로드(본 + 썸네일) → photos 행 추가 */
export function useUploadPhotos(memberId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      files,
      eventId,
      onProgress,
    }: {
      files: File[]
      eventId: string | null
      onProgress?: (p: UploadProgress) => void
    }) => {
      if (!memberId) throw new Error('로그인이 필요해요.')
      const year = new Date().getFullYear()
      let done = 0
      let failed = 0
      for (const file of files) {
        try {
          const c = await compressPhoto(file)
          const id = crypto.randomUUID()
          const path = `${memberId}/${year}/${id}.${c.ext}`
          const thumbPath = `${memberId}/${year}/${id}_t.${c.ext}`
          const opts = { contentType: c.type, cacheControl: '31536000', upsert: false }
          const up1 = await supabase.storage.from(BUCKET).upload(path, c.main, opts)
          if (up1.error) throw up1.error
          const up2 = await supabase.storage.from(BUCKET).upload(thumbPath, c.thumb, opts)
          if (up2.error) throw up2.error
          const { error } = await supabase.from('photos').insert({
            storage_path: path,
            thumb_path: thumbPath,
            event_id: eventId,
            uploaded_by: memberId,
          })
          if (error) {
            await supabase.storage.from(BUCKET).remove([path, thumbPath])
            throw error
          }
        } catch (e) {
          console.error(e)
          failed++
        }
        done++
        onProgress?.({ done, total: files.length, failed })
      }
      return { total: files.length, failed }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['photos'] })
      void qc.invalidateQueries({ queryKey: ['storage-usage'] })
      void qc.invalidateQueries({ queryKey: ['storage-usage'] })
    },
  })
}

export function useDeletePhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: Photo) => {
      const { error } = await supabase.from('photos').delete().eq('id', p.id)
      if (error) throw error
      // 파일 지우기 (실패해도 목록에서는 이미 사라짐)
      await supabase.storage.from(BUCKET).remove([p.storage_path, ...(p.thumb_path ? [p.thumb_path] : [])])
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['photos'] })
      void qc.invalidateQueries({ queryKey: ['storage-usage'] })
      void qc.invalidateQueries({ queryKey: ['storage-usage'] })
    },
  })
}

export function useUpdatePhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, caption, eventId }: { id: string; caption: string | null; eventId: string | null }) => {
      const { error } = await supabase
        .from('photos')
        .update({ caption: caption?.trim() || null, event_id: eventId })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['photos'] }),
  })
}

export const STORAGE_LIMIT = 1024 * 1024 * 1024 // 무료 플랜 1GB

export function useStorageUsage(enabled: boolean) {
  return useQuery({
    queryKey: ['storage-usage'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_storage_usage')
      if (error) throw error
      return data as unknown as { bytes: number; files: number }
    },
  })
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'

/** 알림 상태: 켜짐 / 꺼짐 / 막힘(기기 설정에서 거부) / 안 됨(이 브라우저·홈 화면 추가 전) */
export type PushState = 'on' | 'off' | 'denied' | 'unsupported' | 'needs-install'

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function registration() {
  return navigator.serviceWorker.ready
}

export async function getPushState(): Promise<PushState> {
  // 아이폰은 '홈 화면에 추가'한 앱에서만 알림을 받을 수 있어요
  if (isIOS() && !isStandalone()) return 'needs-install'
  if (!supported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const sub = await (await registration()).pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

function keyBytes(base64url: string) {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

/** 알림 켜기: 권한 묻기 → 이 기기 구독 → 서버에 저장 */
export async function enablePush(): Promise<PushState> {
  const state = await getPushState()
  if (state === 'needs-install' || state === 'unsupported' || state === 'denied') return state
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'

  const { data: publicKey, error } = await supabase.rpc('push_public_key')
  if (error || !publicKey) throw error ?? new Error('알림 준비가 아직 안 됐어요. 잠시 뒤 다시 해 주세요.')

  const reg = await registration()
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }))
  const j = sub.toJSON()
  const { error: saveError } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: j.keys?.p256dh ?? '',
    p_auth: j.keys?.auth ?? '',
  })
  if (saveError) throw saveError
  return 'on'
}

/** 알림 끄기: 서버에서 지우고 이 기기 구독도 해제 */
export async function disablePush(): Promise<PushState> {
  if (!supported()) return 'unsupported'
  const sub = await (await registration()).pushManager.getSubscription()
  if (sub) {
    await supabase.rpc('delete_push_subscription', { p_endpoint: sub.endpoint })
    await sub.unsubscribe()
  }
  return 'off'
}

// ---------------------------------------------------------------------
// 받은 알림함
// ---------------------------------------------------------------------

export type Notice = { id: string; title: string; body: string; url: string; created_at: string; read_at: string | null }

export function useNotices() {
  return useQuery({
    queryKey: ['notices'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notices')
        .select('id, title, body, url, created_at, read_at')
        .order('created_at', { ascending: false })
        .limit(30)
      if (error) throw error
      return data as Notice[]
    },
    refetchOnWindowFocus: true,
    staleTime: 60_000,
  })
}

export function useMarkNoticesRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('mark_notices_read')
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notices'] }),
  })
}

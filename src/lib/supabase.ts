import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

// 프론트엔드에는 anon(publishable) 키만 들어갑니다. 이 키는 공개돼도 괜찮고,
// 실제 보호는 DB의 RLS 규칙이 맡습니다. service role / secret 키는 절대 여기 두지 않습니다.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

export const supabase = createClient<Database>(url ?? 'http://localhost', anonKey ?? 'missing', {
  auth: {
    persistSession: true, // 한 번 로그인하면 기기에서 계속 유지
    autoRefreshToken: true,
    storageKey: 'mokkoji-auth',
  },
})

export type ConnectionResult =
  | { ok: true; ms: number }
  | { ok: false; reason: 'not-configured' | 'bad-key' | 'unreachable'; detail?: string }

/** Supabase에 실제로 닿는지, 키가 맞는지 확인합니다. (설정 화면) */
export async function checkSupabaseConnection(): Promise<ConnectionResult> {
  if (!url || !anonKey) return { ok: false, reason: 'not-configured' }
  const started = performance.now()
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/auth/v1/health`, {
      headers: { apikey: anonKey },
    })
    if (res.status === 401 || res.status === 403) return { ok: false, reason: 'bad-key' }
    if (!res.ok) return { ok: false, reason: 'unreachable', detail: `HTTP ${res.status}` }
    return { ok: true, ms: Math.round(performance.now() - started) }
  } catch (e) {
    return { ok: false, reason: 'unreachable', detail: e instanceof Error ? e.message : String(e) }
  }
}

/** DB 함수(raise exception)에서 온 한글 메시지를 그대로 보여 주고, 그 밖의 오류는 일반 문구로 */
export function errorMessage(e: unknown, fallback = '잠시 후 다시 시도해 주세요.'): string {
  if (e && typeof e === 'object' && 'message' in e) {
    const msg = String((e as { message: unknown }).message)
    if (/[가-힣]/.test(msg)) return msg
  }
  return fallback
}

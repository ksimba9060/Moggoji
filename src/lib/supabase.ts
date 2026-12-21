import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// 프론트엔드에는 anon(publishable) 키만 들어갑니다. 이 키는 공개돼도 괜찮고,
// 실제 보호는 DB의 RLS 규칙이 맡습니다. service role 키는 절대 여기 두지 않습니다.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true, // 한 번 로그인하면 기기에서 계속 유지
        autoRefreshToken: true,
        storageKey: 'mokkoji-auth',
      },
    })
  : null

export type ConnectionResult =
  | { ok: true; ms: number }
  | { ok: false; reason: 'not-configured' | 'bad-key' | 'unreachable'; detail?: string }

/** 1단계 확인용: Supabase에 실제로 닿는지, 키가 맞는지 확인합니다. */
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

import { supabase } from './supabase'

export type LoginResult =
  | { ok: true; mustChangePin: boolean }
  | { ok: false; error: 'invalid' | 'locked' | 'server'; lockedUntil?: string }

type PinLoginResponse =
  | { ok: true; access_token: string; refresh_token: string; must_change_pin: boolean }
  | { ok: false; error: string; locked_until?: string }

const LAST_NAME_KEY = 'mokkoji-last-name'

/** 이름 + PIN → Edge Function(pin-login)이 확인 후 세션 발급 → 브라우저에 세션 저장 */
export async function pinLogin(name: string, pin: string): Promise<LoginResult> {
  const { data, error } = await supabase.functions.invoke<PinLoginResponse>('pin-login', {
    body: { name: name.trim(), pin },
  })
  if (error || !data) return { ok: false, error: 'server' }
  if (!data.ok) {
    if (data.error === 'locked') return { ok: false, error: 'locked', lockedUntil: data.locked_until }
    if (data.error === 'invalid') return { ok: false, error: 'invalid' }
    return { ok: false, error: 'server' }
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  })
  if (sessionError) return { ok: false, error: 'server' }

  try {
    localStorage.setItem(LAST_NAME_KEY, name.trim())
  } catch {
    /* 저장 못 해도 괜찮음 */
  }
  return { ok: true, mustChangePin: data.must_change_pin }
}

export function lastLoginName(): string {
  try {
    return localStorage.getItem(LAST_NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export async function logout() {
  await supabase.auth.signOut()
}

/** 너무 쉬운 PIN(같은 숫자 4개, 연속 숫자) — DB 함수와 같은 규칙 */
export function isWeakPin(pin: string) {
  const seq = '0123456789'
  const rev = '9876543210'
  return /^(\d)\1{3}$/.test(pin) || seq.includes(pin) || rev.includes(pin)
}

/** 리더가 쓸 임시 PIN (쉬운 번호 제외) */
export function randomTempPin(): string {
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    const pin = String(buf[0] % 10000).padStart(4, '0')
    if (!isWeakPin(pin)) return pin
  }
}

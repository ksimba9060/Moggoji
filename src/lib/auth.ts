import { supabase } from './supabase'

export type LoginResult =
  | { ok: true; mustChangePin: boolean }
  | { ok: false; error: 'invalid' | 'locked' | 'server'; lockedUntil?: string }

export type RegisterError = 'bad_code' | 'too_many' | 'name_taken' | 'bad_name' | 'bad_pin' | 'bad_phone' | 'bad_birthday' | 'bad_job' | 'bad_hometown' | 'bad_faith' | 'server'
export type RegisterResult = { ok: true } | { ok: false; error: RegisterError }

type PinLoginResponse =
  | { ok: true; access_token: string; refresh_token: string; must_change_pin: boolean }
  | { ok: false; error: string; locked_until?: string }

const LAST_NAME_KEY = 'mokkoji-last-name'

async function callPinLogin(body: Record<string, string>) {
  const { data, error } = await supabase.functions.invoke<PinLoginResponse>('pin-login', { body })
  if (error || !data) return { ok: false as const, error: 'server' }
  return data
}

/** 받은 토큰을 브라우저에 저장 → 이후 모든 요청은 로그인한 목원으로 (RLS 적용) */
async function startSession(name: string, accessToken: string, refreshToken: string) {
  const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
  if (error) return false
  try {
    localStorage.setItem(LAST_NAME_KEY, name.trim())
  } catch {
    /* 저장 못 해도 괜찮음 */
  }
  return true
}

/** 로그인: 이름 + 비밀번호 → Edge Function(pin-login)이 확인 후 세션 발급 */
export async function pinLogin(name: string, pin: string): Promise<LoginResult> {
  const data = await callPinLogin({ mode: 'login', name: name.trim(), pin })
  if (!data.ok) {
    if (data.error === 'locked') return { ok: false, error: 'locked', lockedUntil: 'locked_until' in data ? data.locked_until : undefined }
    if (data.error === 'invalid') return { ok: false, error: 'invalid' }
    return { ok: false, error: 'server' }
  }
  if (!(await startSession(name, data.access_token, data.refresh_token))) return { ok: false, error: 'server' }
  return { ok: true, mustChangePin: data.must_change_pin }
}

export type RegisterInput = {
  name: string
  pin: string
  code: string
  phone: string
  birthday: string
  job: string
  hometown: string
  faith: string
}

/** 처음 등록: 이름 + 전화번호 + 생일 + 새 비밀번호 + 목장 가입 코드 → 등록 후 바로 로그인 */
export async function pinRegister(input: RegisterInput): Promise<RegisterResult> {
  const { name, pin, code, phone, birthday, job, hometown, faith } = input
  const data = await callPinLogin({
    mode: 'register',
    name: name.trim(),
    pin,
    code: code.trim(),
    phone: phone.trim(),
    birthday,
    job: job.trim(),
    hometown: hometown.trim(),
    faith: faith.trim(),
  })
  if (!data.ok) {
    const known: RegisterError[] = ['bad_code', 'too_many', 'name_taken', 'bad_name', 'bad_pin', 'bad_phone', 'bad_birthday', 'bad_job', 'bad_hometown', 'bad_faith']
    return { ok: false, error: known.includes(data.error as RegisterError) ? (data.error as RegisterError) : 'server' }
  }
  if (!(await startSession(name, data.access_token, data.refresh_token))) return { ok: false, error: 'server' }
  return { ok: true }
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

/** 너무 쉬운 비밀번호(같은 숫자 4개, 연속 숫자) — DB 함수와 같은 규칙 */
export function isWeakPin(pin: string) {
  const seq = '0123456789'
  const rev = '9876543210'
  return /^(\d)\1{3}$/.test(pin) || seq.includes(pin) || rev.includes(pin)
}

/** 리더가 쓸 임시 비밀번호 (쉬운 번호 제외) */
export function randomTempPin(): string {
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    const pin = String(buf[0] % 10000).padStart(4, '0')
    if (!isWeakPin(pin)) return pin
  }
}

/** 입력하면서 010-1234-5678 형태로 하이픈을 넣어 줍니다 */
export function formatPhoneInput(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 11)
  if (d.length < 4) return d
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`
}

/** 휴대폰 번호 형식 확인 (비어 있으면 통과) — DB와 같은 규칙 */
export function isValidPhone(value: string) {
  const d = value.replace(/\D/g, '')
  return d === '' || /^01[016789]\d{7,8}$/.test(d)
}

// =====================================================================
// pin-login — 이름 + PIN 4자리로 등록/로그인하고 Supabase 세션을 발급합니다.
//
// mode: 'login'    → DB 함수 pin_login_verify 로 PIN 확인 (bcrypt, 5회 실패마다 잠금)
// mode: 'register' → DB 함수 pin_register 로 가입 코드 확인 후 새 목원 등록 (전화번호·생일·직업·본가·신앙생활 이력 포함)
//
// 1. 위 확인
// 2. 첫 로그인이면 이 목원의 Supabase Auth 계정을 만듭니다
//    (가상 이메일 m-{member_id}@mokkoji.invalid + 서버만 아는 랜덤 비밀번호)
// 3. 그 계정으로 로그인해 access/refresh 토큰을 돌려줍니다.
//    → 브라우저는 supabase.auth.setSession() 후 일반 로그인 사용자와 똑같이 동작(RLS 적용)
//
// 비밀키는 코드에 없습니다. Supabase가 Edge Function에 자동으로 넣어 주는
// SUPABASE_SECRET_KEYS(또는 legacy SUPABASE_SERVICE_ROLE_KEY)를 씁니다.
// verify_jwt = false (로그인 전이라 사용자 JWT가 없음, 검증은 이 코드가 직접 함)
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = [
  'https://ksimba9060.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
]

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function readKey(jsonEnv: string, legacyEnv: string): string {
  const raw = Deno.env.get(jsonEnv)
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, string>
      const key = keys['default'] ?? Object.values(keys)[0]
      if (key) return key
    } catch {
      /* fall through */
    }
  }
  const legacy = Deno.env.get(legacyEnv)
  if (legacy) return legacy
  throw new Error(`${jsonEnv} 환경 변수가 없습니다.`)
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SECRET_KEY = readKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
const PUBLISHABLE_KEY = readKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

const admin = createClient(SUPABASE_URL, SECRET_KEY, clientOptions)

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), 'Content-Type': 'application/json' },
  })
}

function randomPassword(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

type RegisterResult =
  | { status: 'ok'; member_id: string; is_leader: boolean }
  | { status: 'too_many' | 'bad_code' | 'bad_name' | 'bad_pin' | 'bad_phone' | 'bad_birthday' | 'bad_job' | 'bad_hometown' | 'bad_faith' | 'name_taken' }

type VerifyResult =
  | { status: 'ok'; member_id: string; auth_user_id: string | null; auth_password: string | null; must_change_pin: boolean }
  | { status: 'locked'; locked_until: string }
  | { status: 'invalid' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return json(req, { ok: false, error: 'method_not_allowed' }, 405)

  let name = ''
  let pin = ''
  let code = ''
  let phone = ''
  let birthday = ''
  let job = ''
  let hometown = ''
  let faith = ''
  let mode: 'login' | 'register' = 'login'
  try {
    const body = await req.json()
    name = String(body?.name ?? '').trim()
    pin = String(body?.pin ?? '')
    code = String(body?.code ?? '').trim()
    phone = String(body?.phone ?? '').trim()
    birthday = String(body?.birthday ?? '').trim()
    job = String(body?.job ?? '').trim().slice(0, 50)
    hometown = String(body?.hometown ?? '').trim().slice(0, 50)
    faith = String(body?.faith ?? '').trim().slice(0, 100)
    mode = body?.mode === 'register' ? 'register' : 'login'
  } catch {
    return json(req, { ok: false, error: 'bad_request' }, 400)
  }
  if (!name || name.length > 20) {
    return json(req, { ok: false, error: mode === 'register' ? 'bad_name' : 'invalid' })
  }
  if (!/^\d{4}$/.test(pin)) {
    return json(req, { ok: false, error: mode === 'register' ? 'bad_pin' : 'invalid' })
  }

  // 1. 등록 또는 PIN 확인
  let result: { status: 'ok'; member_id: string; auth_user_id: string | null; auth_password: string | null; must_change_pin: boolean }

  if (mode === 'register') {
    if (birthday && !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
      return json(req, { ok: false, error: 'bad_birthday' })
    }
    const { data, error } = await admin.rpc('pin_register', {
      p_name: name,
      p_pin: pin,
      p_code: code,
      p_phone: phone || null,
      p_birthday: birthday || null,
      p_job: job || null,
      p_hometown: hometown || null,
      p_faith: faith || null,
    })
    if (error) {
      console.error('pin_register', error)
      return json(req, { ok: false, error: 'server' }, 500)
    }
    const r = data as RegisterResult
    if (r.status !== 'ok') return json(req, { ok: false, error: r.status })
    result = { status: 'ok', member_id: r.member_id, auth_user_id: null, auth_password: null, must_change_pin: false }
  } else {
    const { data, error } = await admin.rpc('pin_login_verify', { p_name: name, p_pin: pin })
    if (error) {
      console.error('pin_login_verify', error)
      return json(req, { ok: false, error: 'server' }, 500)
    }
    const v = data as VerifyResult
    if (v.status === 'locked') {
      return json(req, { ok: false, error: 'locked', locked_until: v.locked_until })
    }
    if (v.status !== 'ok') {
      return json(req, { ok: false, error: 'invalid' })
    }
    result = v
  }

  // 2. 첫 로그인이면 Auth 계정 만들기
  const email = `m-${result.member_id}@mokkoji.invalid`
  let password = result.auth_password

  if (!result.auth_user_id || !password) {
    password = randomPassword()
    let userId: string

    const { data: existingId } = await admin.rpc('pin_login_find_auth_user', { p_email: email })
    if (existingId) {
      const { error: e } = await admin.auth.admin.updateUserById(existingId as string, { password, email_confirm: true })
      if (e) {
        console.error('updateUserById', e)
        return json(req, { ok: false, error: 'server' }, 500)
      }
      userId = existingId as string
    } else {
      const { data: created, error: e } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: { member_id: result.member_id },
      })
      if (e || !created.user) {
        console.error('createUser', e)
        return json(req, { ok: false, error: 'server' }, 500)
      }
      userId = created.user.id
    }

    const { error: linkError } = await admin.rpc('pin_login_link', {
      p_member_id: result.member_id,
      p_auth_user_id: userId,
      p_auth_password: password,
    })
    if (linkError) {
      console.error('pin_login_link', linkError)
      return json(req, { ok: false, error: 'server' }, 500)
    }
  }

  // 3. 세션 발급
  const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, clientOptions)
  const { data: signIn, error: signInError } = await userClient.auth.signInWithPassword({ email, password })
  if (signInError || !signIn.session) {
    console.error('signInWithPassword', signInError)
    return json(req, { ok: false, error: 'server' }, 500)
  }

  return json(req, {
    ok: true,
    access_token: signIn.session.access_token,
    refresh_token: signIn.session.refresh_token,
    must_change_pin: result.must_change_pin,
  })
})

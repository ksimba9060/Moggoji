// =====================================================================
// docs-sync — 온라인 목장 보고서를 목자 구글 문서로 보냅니다.
//
// 앱에서 (리더 로그인 필요)
//  POST { action: 'upload', week: 'YYYY-MM-DD' }
//    → 그 주일 보고서를 만들어 Apps Script 웹 앱으로 보내고, 문서에 다 쓰면 { ok: true }
//    → 아직 연결 전이면 409 { error: 'not_connected' }
//
// Apps Script에서 (x-sync-key 헤더 = Vault의 docs_sync_key)
//  POST { action: 'register', url }   setup 때 웹 앱 주소 등록
//  POST { action: 'week', week }      그 주일 보고서 (손으로 다시 쓰기용)
//
// 비밀값은 코드에 없음: 서비스 키는 Supabase 환경 변수, 연결 키·웹 앱 주소는 DB(Vault)에.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2'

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

const admin = createClient(Deno.env.get('SUPABASE_URL')!, readKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
})

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-sync-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } })

const isWeek = (w: unknown): w is string => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w)
const WEBAPP_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/

async function payload(week: string) {
  const { data, error } = await admin.rpc('docs_week_payload', { p_week: week })
  if (error) throw error
  return data
}

async function setState(patch: Record<string, unknown>) {
  await admin.from('docs_sync_state').update(patch).eq('id', 1)
}

/** 앱: 리더가 [업로드] */
async function upload(req: Request, body: Record<string, unknown>) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: user } = await admin.auth.getUser(token)
  if (!user?.user) return json({ error: '다시 로그인해 주세요.' }, 401)
  const { data: leader } = await admin.rpc('docs_is_leader', { p_uid: user.user.id })
  if (!leader) return json({ error: '리더만 할 수 있어요.' }, 403)
  if (!isWeek(body.week)) return json({ error: '주일 날짜가 필요해요.' }, 400)

  const { data: cfg, error: cfgErr } = await admin.rpc('docs_webapp_config')
  if (cfgErr) throw cfgErr
  const { url, key } = (cfg ?? {}) as { url?: string; key?: string }
  if (!url || !key) return json({ error: 'not_connected' }, 409)

  const week = await payload(body.week)
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, weeks: [week] }),
    redirect: 'follow',
  })
  let out: { ok?: boolean; error?: string } = {}
  try {
    out = JSON.parse(await res.text())
  } catch {
    out = { error: `구글 응답을 읽지 못했어요 (${res.status}).` }
  }
  const now = new Date().toISOString()
  if (!out.ok) {
    const message = out.error ?? `구글 응답 ${res.status}`
    await setState({ last_error: message, last_error_at: now })
    return json({ error: message }, 502)
  }
  await admin.from('docs_dirty_weeks').delete().eq('week_start', body.week)
  await setState({ last_ok_at: now, last_error: null, last_error_at: null })
  return json({ ok: true, at: now })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST만 받아요.' }, 405)

  let body: Record<string, unknown> = {}
  try {
    body = await req.json()
  } catch {
    return json({ error: 'JSON 본문이 필요해요.' }, 400)
  }

  try {
    if (body.action === 'upload') return await upload(req, body)

    // 여기부터는 Apps Script 전용
    const { data: ok, error: keyErr } = await admin.rpc('docs_check_key', { p_key: req.headers.get('x-sync-key') ?? '' })
    if (keyErr) throw keyErr
    if (!ok) return json({ error: '연결 키가 맞지 않아요.' }, 403)

    switch (body.action) {
      case 'register': {
        const url = String(body.url ?? '')
        if (!WEBAPP_RE.test(url)) return json({ error: '웹 앱 주소(…/exec)가 아니에요.' }, 400)
        const { error } = await admin.rpc('docs_set_webapp', { p_url: url })
        if (error) throw error
        await setState({ last_pull_at: new Date().toISOString() })
        return json({ ok: true })
      }
      case 'week': {
        if (!isWeek(body.week)) return json({ error: 'week가 필요해요.' }, 400)
        return json({ weeks: [await payload(body.week)] })
      }
      default:
        return json({ error: 'action은 upload, register, week 중 하나예요.' }, 400)
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

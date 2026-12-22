// =====================================================================
// docs-sync — 구글 Apps Script가 10분마다 불러서 바뀐 주일의 나눔지를 가져갑니다.
//
//  POST { action: 'pull' }
//    → { now, weeks: [payload...] }  바뀐 주일(docs_dirty_weeks) 최대 8개, 오래된 것부터
//  POST { action: 'ack', weeks: ['YYYY-MM-DD', ...], at: <pull 때 받은 now> }
//    → 문서에 다 쓴 주일 표시를 지움 (그 뒤에 또 바뀐 주일은 남겨 둠)
//  POST { action: 'error', message }
//    → 앱의 '구글 독스 동기화' 화면에 오류를 보여 줌
//  POST { action: 'week', week: 'YYYY-MM-DD' }
//    → 그 주일 하나 (수동으로 다시 쓰기용)
//
// 호출 확인: x-sync-key 헤더가 Vault의 docs_sync_key와 같아야 함 (목자만 앱에서 볼 수 있음)
// 비밀값은 코드에 없음: 서비스 키는 Supabase가 넣어 주는 환경 변수를 씀.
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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

const isWeek = (w: unknown): w is string => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w)

async function payload(week: string) {
  const { data, error } = await admin.rpc('docs_week_payload', { p_week: week })
  if (error) throw error
  return data
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST만 받아요.' }, 405)

  const { data: ok, error: keyErr } = await admin.rpc('docs_check_key', { p_key: req.headers.get('x-sync-key') ?? '' })
  if (keyErr) return json({ error: keyErr.message }, 500)
  if (!ok) return json({ error: '연결 키가 맞지 않아요.' }, 403)

  let body: Record<string, unknown> = {}
  try {
    body = await req.json()
  } catch {
    return json({ error: 'JSON 본문이 필요해요.' }, 400)
  }

  try {
    switch (body.action) {
      case 'pull': {
        const now = new Date().toISOString()
        const { data: dirty, error } = await admin
          .from('docs_dirty_weeks')
          .select('week_start')
          .order('week_start')
          .limit(8)
        if (error) throw error
        const weeks = []
        for (const d of dirty ?? []) weeks.push(await payload(d.week_start))
        await admin.from('docs_sync_state').update({ last_pull_at: now }).eq('id', 1)
        return json({ now, weeks })
      }
      case 'ack': {
        const weeks = Array.isArray(body.weeks) ? body.weeks.filter(isWeek) : []
        const at = typeof body.at === 'string' ? body.at : new Date().toISOString()
        if (weeks.length) {
          const { error } = await admin.from('docs_dirty_weeks').delete().in('week_start', weeks).lte('changed_at', at)
          if (error) throw error
        }
        await admin
          .from('docs_sync_state')
          .update({ last_ok_at: new Date().toISOString(), last_error: null, last_error_at: null })
          .eq('id', 1)
        return json({ ok: true })
      }
      case 'error': {
        const message = String(body.message ?? '알 수 없는 오류').slice(0, 300)
        await admin.from('docs_sync_state').update({ last_error: message, last_error_at: new Date().toISOString() }).eq('id', 1)
        return json({ ok: true })
      }
      case 'week': {
        if (!isWeek(body.week)) return json({ error: 'week가 필요해요.' }, 400)
        return json({ now: new Date().toISOString(), weeks: [await payload(body.week)] })
      }
      default:
        return json({ error: 'action은 pull, ack, error, week 중 하나예요.' }, 400)
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})

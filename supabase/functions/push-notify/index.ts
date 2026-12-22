// =====================================================================
// push-notify — 매일 정해진 시간에 pg_cron이 불러서 푸시 알림을 보냅니다.
//
//  POST { slot: 'morning' | 'night', dry?: boolean, today?: 'YYYY-MM-DD', setup?: boolean }
//   보낸 알림은 notices(알림함)에도 남아 앱의 종에서 볼 수 있음
//   - morning (오전 8시): 오늘 심방 예정 / 오늘 생일 / (일요일) 이번 주 생일 / 오늘 일정
//   - night  (오후 10시): 오늘 예정이던 심방이 아직 '예정'이면 일지 쓰기
//   - dry: 보내지 않고 보낼 내용만 돌려줌 (today로 날짜 바꿔 시험 가능)
//   - setup: 알림 키(VAPID)만 준비
//
// 호출 확인: x-cron-secret 헤더가 Vault의 push_cron_secret과 같아야 함 (pg_cron만 앎)
// 비밀값은 코드에 없음: VAPID 키는 처음 실행 때 여기서 만들어 Vault에 저장하고,
// 서비스 키는 Supabase가 넣어 주는 SUPABASE_SECRET_KEYS 를 씀.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const APP_URL = 'https://ksimba9060.github.io/Moggoji/'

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

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** 처음 한 번: VAPID 키 만들기 (개인 키는 Vault로만) */
async function ensureVapid(cfg: Record<string, string | null>) {
  if (cfg.vapid_public && cfg.vapid_private) return { pub: cfg.vapid_public, priv: cfg.vapid_private }
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const pub = b64url(await crypto.subtle.exportKey('raw', pair.publicKey))
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
  const { error } = await admin.rpc('push_store_vapid', { p_public: pub, p_private: jwk.d! })
  if (error) throw error
  const { data } = await admin.rpc('push_service_config')
  const again = data as Record<string, string | null>
  return { pub: again.vapid_public!, priv: again.vapid_private! }
}

function todayKST() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
}

type Due = { log_key: string; member_id: string; endpoint: string; p256dh: string; auth: string; title: string; body: string; url: string; tag: string }

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405)

  const { data: cfgData, error: cfgError } = await admin.rpc('push_service_config')
  if (cfgError) return json({ ok: false, error: 'config' }, 500)
  const cfg = cfgData as Record<string, string | null>
  if (!cfg.cron_secret || req.headers.get('x-cron-secret') !== cfg.cron_secret) return json({ ok: false, error: 'forbidden' }, 403)

  let body: { slot?: string; dry?: boolean; today?: string; setup?: boolean } = {}
  try {
    body = await req.json()
  } catch {
    /* 빈 본문 */
  }

  const vapid = await ensureVapid(cfg)
  if (body.setup) return json({ ok: true, public_key: vapid.pub })

  const slot = body.slot === 'night' ? 'night' : 'morning'
  const today = body.dry && body.today && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : todayKST()

  // 미리 보기: 알림함에 남기지 않고 내용만
  if (body.dry) {
    const { data, error } = await admin.rpc('push_due', { p_slot: slot, p_today: today })
    if (error) return json({ ok: false, error: 'due' }, 500)
    const items = (data ?? []) as Due[]
    return json({ ok: true, slot, today, count: items.length, items: items.map(({ title, body, url, member_id }) => ({ member_id, title, body, url })) })
  }

  // 알림함에 남기고(사람마다 한 번), 구독한 기기에 보낼 목록 받기
  const { data, error } = await admin.rpc('push_collect', { p_slot: slot, p_today: today })
  if (error) {
    console.error('push_collect', error)
    return json({ ok: false, error: 'collect' }, 500)
  }
  const due = (data ?? []) as Due[]

  webpush.setVapidDetails(APP_URL, vapid.pub, vapid.priv)
  let sent = 0
  let gone = 0
  await Promise.all(
    due.map(async (d) => {
      try {
        await webpush.sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify({ title: d.title, body: d.body, url: d.url, tag: d.tag }),
          { TTL: 12 * 3600 },
        )
        sent++
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          gone++
          await admin.rpc('push_drop_subscription', { p_endpoint: d.endpoint })
        } else {
          console.error('send', status, (e as Error).message)
        }
      }
    }),
  )
  return json({ ok: true, slot, today, due: due.length, sent, gone })
})

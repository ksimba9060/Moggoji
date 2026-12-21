import { useEffect, useState } from 'react'
import { checkSupabaseConnection, type ConnectionResult } from '../lib/supabase'

const messages: Record<Exclude<ConnectionResult, { ok: true }>['reason'], string> = {
  'not-configured': '.env(또는 GitHub Variables)에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY가 없어요.',
  'bad-key': 'Supabase에 닿았지만 키가 맞지 않아요. anon(publishable) 키를 다시 복사해 주세요.',
  unreachable: 'Supabase 주소에 닿지 못했어요. Project URL이 맞는지, 프로젝트가 일시정지 상태가 아닌지 확인해 주세요.',
}

/** 1단계 확인용 카드 — Supabase 연결 상태 */
export function ConnectionStatus() {
  const [result, setResult] = useState<ConnectionResult | null>(null)

  useEffect(() => {
    let alive = true
    checkSupabaseConnection().then((r) => alive && setResult(r))
    return () => {
      alive = false
    }
  }, [])

  const dot = result === null ? 'bg-navy/20' : result.ok ? 'bg-green' : 'bg-coral'

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-cream/70 px-4 py-3 text-sm">
      <span className={`mt-1.5 inline-block size-2.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <div>
        <p className="font-semibold">
          {result === null ? 'Supabase 연결 확인 중…' : result.ok ? 'Supabase 연결됨' : 'Supabase 연결 안 됨'}
        </p>
        <p className="text-navy/60">
          {result === null
            ? '잠시만요.'
            : result.ok
              ? `응답 시간 ${result.ms}ms`
              : `${messages[result.reason]}${result.detail ? ` (${result.detail})` : ''}`}
        </p>
      </div>
    </div>
  )
}

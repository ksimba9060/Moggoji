import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Button, Notice, PinField } from '../components/ui'
import { useAuth } from '../auth/AuthProvider'
import { isWeakPin } from '../lib/auth'
import { errorMessage, supabase } from '../lib/supabase'
import { timeKo } from '../lib/format'

type ChangeResult =
  | { status: 'ok' }
  | { status: 'invalid'; remaining?: number }
  | { status: 'locked'; locked_until: string }
  | { status: 'bad_new'; message: string }

export default function ChangePin() {
  const navigate = useNavigate()
  const { profile, refreshProfile, signOut } = useAuth()
  const forced = Boolean(profile?.must_change_pin)

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!/^\d{4}$/.test(current)) return setError('지금 비밀번호 4자리를 입력해 주세요.')
    if (!/^\d{4}$/.test(next)) return setError('새 비밀번호 4자리를 입력해 주세요.')
    if (isWeakPin(next)) return setError('같은 숫자나 연속된 숫자(예: 1111, 1234)는 쓸 수 없어요.')
    if (next === current) return setError('지금 비밀번호와 다른 번호로 바꿔 주세요.')
    if (next !== confirm) return setError('새 비밀번호 확인이 서로 달라요.')

    setBusy(true)
    setError(null)
    const { data, error: rpcError } = await supabase.rpc('change_my_pin', { p_current: current, p_new: next })
    setBusy(false)

    if (rpcError) return setError(errorMessage(rpcError))
    const r = data as unknown as ChangeResult
    if (r.status === 'ok') {
      setDone(true)
      await refreshProfile()
      setTimeout(() => navigate('/', { replace: true }), 900)
      return
    }
    setCurrent('')
    if (r.status === 'locked') setError(`여러 번 틀려서 잠겼어요. ${timeKo(r.locked_until)} 이후에 다시 해 주세요.`)
    else if (r.status === 'invalid') setError('지금 비밀번호가 맞지 않아요.')
    else setError(r.message)
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Logo className="h-14" />
          <h1 className="font-display text-2xl">비밀번호 바꾸기</h1>
          {forced && (
            <p className="text-sm text-navy/60">
              {profile?.display_name}님, 처음 오셨네요! 리더에게 받은 임시 비밀번호를 나만 아는 번호로 바꿔 주세요.
            </p>
          )}
        </div>
        <form className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-soft" onSubmit={onSubmit} noValidate>
          <PinField
            label={forced ? '임시 비밀번호' : '지금 비밀번호'}
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <PinField
            label="새 비밀번호"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            hint="같은 숫자 4개나 1234 같은 연속 숫자는 안 돼요."
          />
          <PinField label="새 비밀번호 한 번 더" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {error && <Notice>{error}</Notice>}
          {done && <Notice tone="success">비밀번호를 바꿨어요!</Notice>}
          <Button type="submit" className="mt-2 w-full" disabled={busy || done}>
            {busy ? '바꾸는 중…' : '비밀번호 바꾸기'}
          </Button>
          {forced ? (
            <Button variant="soft" className="w-full" onClick={() => void signOut()}>
              로그아웃
            </Button>
          ) : (
            <Button variant="soft" className="w-full" onClick={() => navigate(-1)}>
              취소
            </Button>
          )}
        </form>
      </div>
    </div>
  )
}

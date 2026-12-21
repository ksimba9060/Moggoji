import { useState, type FormEvent, type ReactNode } from 'react'
import { Button, Notice, PinField } from '../components/ui'
import { isWeakPin } from '../lib/auth'
import { errorMessage, supabase } from '../lib/supabase'
import { timeKo } from '../lib/format'

type ChangeResult =
  | { status: 'ok' }
  | { status: 'invalid'; remaining?: number }
  | { status: 'locked'; locked_until: string }
  | { status: 'bad_new'; message: string }

/** 비밀번호 바꾸기 입력칸 (내 정보 수정 화면, 첫 로그인 임시 비밀번호 변경 화면에서 같이 써요) */
export function ChangePinForm({
  currentLabel = '지금 비밀번호',
  onDone,
  extra,
  submitClassName = '',
}: {
  currentLabel?: string
  onDone?: () => void | Promise<void>
  /** 버튼 아래에 붙일 것 (예: 로그아웃) */
  extra?: ReactNode
  submitClassName?: string
}) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setDone(false)
    if (!/^\d{4}$/.test(current)) return setError(`${currentLabel} 4자리를 입력해 주세요.`)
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
      setCurrent('')
      setNext('')
      setConfirm('')
      await onDone?.()
      return
    }
    setCurrent('')
    if (r.status === 'locked') setError(`여러 번 틀려서 잠겼어요. ${timeKo(r.locked_until)} 이후에 다시 해 주세요.`)
    else if (r.status === 'invalid') setError(`${currentLabel}가 맞지 않아요.`)
    else setError(r.message)
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={onSubmit} noValidate>
      <PinField label={currentLabel} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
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
      <Button type="submit" className={submitClassName} disabled={busy}>
        {busy ? '바꾸는 중…' : '비밀번호 바꾸기'}
      </Button>
      {extra}
    </form>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Button, Field, Notice, PinField } from '../components/ui'
import { lastLoginName, pinLogin } from '../lib/auth'
import { timeKo } from '../lib/format'
import { useAuth } from '../auth/AuthProvider'

export default function Login() {
  const navigate = useNavigate()
  const { notice } = useAuth()
  const [name, setName] = useState(lastLoginName)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('이름을 입력해 주세요.')
    if (!/^\d{4}$/.test(pin)) return setError('비밀번호 4자리를 입력해 주세요.')

    setBusy(true)
    setError(null)
    const result = await pinLogin(name, pin)
    setBusy(false)

    if (result.ok) {
      navigate(result.mustChangePin ? '/change-pin' : '/', { replace: true })
      return
    }
    setPin('')
    if (result.error === 'locked') {
      setError(
        `비밀번호를 여러 번 틀려서 잠시 잠겼어요.${result.lockedUntil ? ` ${timeKo(result.lockedUntil)} 이후에` : ' 잠시 뒤'} 다시 해 주세요. 급하면 리더에게 비밀번호 초기화를 부탁해 주세요.`,
      )
    } else if (result.error === 'invalid') {
      setError('이름 또는 비밀번호가 맞지 않아요. 비밀번호를 잊었다면 리더에게 초기화를 부탁해 주세요.')
    } else {
      setError('지금은 로그인할 수 없어요. 잠시 후 다시 해 주세요.')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <Logo className="h-20" />
          <p className="mt-2 pl-[0.3em] font-display text-lg tracking-[0.3em]">목장</p>
        </div>
        <form className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-soft" onSubmit={onSubmit} noValidate>
          {notice && <Notice tone="info">{notice}</Notice>}
          <Field
            label="이름"
            placeholder="예: 김민지"
            autoComplete="username"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
          />
          <PinField
            label="비밀번호 4자리"
            placeholder="••••"
            autoComplete="current-password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
          {error && <Notice>{error}</Notice>}
          <Button type="submit" className="mt-2 w-full" disabled={busy}>
            {busy ? '확인 중…' : '들어가기'}
          </Button>
          <Link
            to="/join"
            className="mx-auto mt-1 rounded-full px-3 py-1.5 text-sm text-navy/60 underline decoration-navy/20 underline-offset-4 hover:text-navy"
          >
            목장에 처음 왔어요
          </Link>
        </form>
      </div>
    </div>
  )
}

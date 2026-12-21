import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Button, Field, Notice, PinField } from '../components/ui'
import { isWeakPin, lastLoginName, pinLogin, pinRegister, type RegisterError } from '../lib/auth'
import { timeKo } from '../lib/format'
import { useAuth } from '../auth/AuthProvider'

type Mode = 'login' | 'register'

const registerErrors: Record<RegisterError, string> = {
  bad_code: '가입 코드가 맞지 않아요. 목장 단톡방에서 확인해 주세요.',
  too_many: '가입 코드를 여러 번 틀려서 잠시 막혔어요. 15분 뒤에 다시 해 주세요.',
  name_taken: '이미 등록된 이름이에요. 본인이면 [로그인]에서 들어오세요. 동명이인이면 "김민지B"처럼 구분해서 등록해 주세요.',
  bad_name: '이름을 1~20자로 입력해 주세요.',
  bad_pin: '같은 숫자나 연속된 숫자(예: 1111, 1234)는 PIN으로 쓸 수 없어요.',
  server: '지금은 등록할 수 없어요. 잠시 후 다시 해 주세요.',
}

export default function Login() {
  const navigate = useNavigate()
  const { notice } = useAuth()
  const remembered = lastLoginName()
  const [mode, setMode] = useState<Mode>(remembered ? 'login' : 'register')
  const [name, setName] = useState(remembered)
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function switchMode(m: Mode) {
    setMode(m)
    setError(null)
    setPin('')
    setPin2('')
  }

  async function onLogin() {
    const result = await pinLogin(name, pin)
    if (result.ok) {
      navigate(result.mustChangePin ? '/change-pin' : '/', { replace: true })
      return
    }
    setPin('')
    if (result.error === 'locked') {
      setError(
        `PIN을 여러 번 틀려서 잠시 잠겼어요.${result.lockedUntil ? ` ${timeKo(result.lockedUntil)} 이후에` : ' 잠시 뒤'} 다시 해 주세요. 급하면 리더에게 PIN 초기화를 부탁해 주세요.`,
      )
    } else if (result.error === 'invalid') {
      setError('이름 또는 PIN이 맞지 않아요. 처음이라면 위의 [처음이에요]를 눌러 등록해 주세요.')
    } else {
      setError('지금은 로그인할 수 없어요. 잠시 후 다시 해 주세요.')
    }
  }

  async function onRegister() {
    const result = await pinRegister(name, pin, code)
    if (result.ok) {
      navigate('/', { replace: true })
      return
    }
    setError(registerErrors[result.error])
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('이름을 입력해 주세요.')
    if (!/^\d{4}$/.test(pin)) return setError('PIN 4자리를 입력해 주세요.')
    if (mode === 'register') {
      if (isWeakPin(pin)) return setError(registerErrors.bad_pin)
      if (pin !== pin2) return setError('PIN 확인이 서로 달라요.')
      if (!code.trim()) return setError('목장 가입 코드를 입력해 주세요.')
    }

    setBusy(true)
    setError(null)
    try {
      await (mode === 'login' ? onLogin() : onRegister())
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <Logo className="h-20" />
          <p className="mt-2 pl-[0.3em] font-display text-lg tracking-[0.3em]">목장</p>
        </div>

        <div className="mb-3 grid grid-cols-2 rounded-full bg-white/70 p-1 shadow-soft" role="tablist">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`h-10 rounded-full font-display text-[15px] transition ${
                mode === m ? 'bg-navy text-white' : 'text-navy/60'
              }`}
            >
              {m === 'login' ? '로그인' : '처음이에요'}
            </button>
          ))}
        </div>

        <form className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-soft" onSubmit={onSubmit} noValidate>
          {notice && <Notice tone="info">{notice}</Notice>}
          {mode === 'register' && (
            <p className="text-sm text-navy/60">
              이름과 나만 아는 PIN 4자리를 정해 주세요. 다음부터는 이 이름과 PIN으로 들어와요.
            </p>
          )}
          <Field
            label="이름"
            placeholder="실명 (예: 김민지)"
            autoComplete="username"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
          />
          <PinField
            label={mode === 'login' ? 'PIN 4자리' : '새 PIN 4자리'}
            placeholder="••••"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            hint={mode === 'register' ? '같은 숫자 4개나 1234 같은 연속 숫자는 안 돼요.' : undefined}
          />
          {mode === 'register' && (
            <>
              <PinField
                label="PIN 한 번 더"
                placeholder="••••"
                autoComplete="new-password"
                value={pin2}
                onChange={(e) => setPin2(e.target.value)}
              />
              <Field
                label="목장 가입 코드"
                placeholder="단톡방에 공유된 코드"
                autoComplete="off"
                autoCapitalize="off"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={20}
              />
            </>
          )}
          {error && <Notice>{error}</Notice>}
          <Button type="submit" className="mt-2 w-full" disabled={busy}>
            {busy ? '확인 중…' : mode === 'login' ? '들어가기' : '등록하고 들어가기'}
          </Button>
          {mode === 'login' && (
            <p className="text-center text-xs text-navy/50">PIN을 잊었다면 리더에게 초기화를 부탁해 주세요.</p>
          )}
        </form>
      </div>
    </div>
  )
}

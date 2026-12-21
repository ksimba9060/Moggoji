import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Button, Field, Notice, PinField } from '../components/ui'
import { ProfileExtraFields, profileExtraError, type ProfileExtra } from './ProfileFields'
import { formatPhoneInput, isValidPhone, isWeakPin, pinRegister, type RegisterError } from '../lib/auth'

const registerErrors: Record<RegisterError, string> = {
  bad_code: '가입 코드가 맞지 않아요. 목장 단톡방에서 확인해 주세요.',
  too_many: '가입 코드를 여러 번 틀려서 잠시 막혔어요. 15분 뒤에 다시 해 주세요.',
  name_taken: '이미 등록된 이름이에요. 본인이면 로그인 화면에서 들어오세요. 동명이인이면 "김민지B"처럼 구분해서 등록해 주세요.',
  bad_name: '이름을 1~20자로 입력해 주세요.',
  bad_pin: '같은 숫자나 연속된 숫자(예: 1111, 1234)는 비밀번호로 쓸 수 없어요.',
  bad_phone: '전화번호를 확인해 주세요. (예: 010-1234-5678)',
  bad_birthday: '생일을 확인해 주세요.',
  bad_job: '직업(학생이면 전공)을 입력해 주세요. (50자 이내)',
  bad_hometown: '본가를 입력해 주세요. (50자 이내)',
  bad_faith: '신앙생활 이력을 입력해 주세요. (100자 이내)',
  server: '지금은 등록할 수 없어요. 잠시 후 다시 해 주세요.',
}

/** 처음 온 목원 등록 — 이름·전화번호·생일·직업·본가·신앙생활 이력·비밀번호·가입 코드 */
export default function Join() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [birthday, setBirthday] = useState('')
  const [extra, setExtra] = useState<ProfileExtra>({ job: '', hometown: '', faith: '' })
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('이름을 입력해 주세요.')
    if (!phone.trim()) return setError('전화번호를 입력해 주세요.')
    if (!isValidPhone(phone)) return setError(registerErrors.bad_phone)
    if (!birthday) return setError('생일을 입력해 주세요.')
    const extraError = profileExtraError(extra)
    if (extraError) return setError(extraError)
    if (!/^\d{4}$/.test(pin)) return setError('비밀번호 4자리를 정해 주세요.')
    if (isWeakPin(pin)) return setError(registerErrors.bad_pin)
    if (pin !== pin2) return setError('비밀번호 확인이 서로 달라요.')
    if (!code.trim()) return setError('목장 가입 코드를 입력해 주세요.')

    setBusy(true)
    setError(null)
    const result = await pinRegister({ name, pin, code, phone, birthday, ...extra })
    setBusy(false)

    if (result.ok) {
      navigate('/', { replace: true })
      return
    }
    setError(registerErrors[result.error])
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Logo className="h-14" />
          <h1 className="font-display text-2xl">목장에 처음 왔어요</h1>
          <p className="text-sm text-navy/60">한 번만 등록하면 다음부터는 이름과 비밀번호로 들어와요.</p>
        </div>
        <form className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-soft" onSubmit={onSubmit} noValidate>
          <Field
            label="이름"
            placeholder="실명 (예: 김민지)"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
          />
          <Field
            label="전화번호"
            type="tel"
            inputMode="tel"
            placeholder="010-1234-5678"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
            hint="리더만 볼 수 있어요."
          />
          <Field
            label="생일"
            type="date"
            autoComplete="bday"
            value={birthday}
            min="1900-01-01"
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setBirthday(e.target.value)}
            hint="목장 식구들이 생일을 축하할 수 있게 보여요."
          />
          <ProfileExtraFields value={extra} onChange={setExtra} />
          <PinField
            label="비밀번호 4자리 정하기"
            placeholder="••••"
            autoComplete="new-password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            hint="같은 숫자 4개나 1234 같은 연속 숫자는 안 돼요."
          />
          <PinField
            label="비밀번호 한 번 더"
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
          {error && <Notice>{error}</Notice>}
          <Button type="submit" className="mt-2 w-full" disabled={busy}>
            {busy ? '등록 중…' : '등록하고 들어가기'}
          </Button>
          <Link
            to="/login"
            className="mx-auto mt-1 rounded-full px-3 py-1.5 text-sm text-navy/60 underline decoration-navy/20 underline-offset-4 hover:text-navy"
          >
            이미 등록했어요
          </Link>
        </form>
      </div>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, Card, CardTitle, Field, Notice, PageTitle } from '../components/ui'
import { useAuth } from '../auth/AuthProvider'
import { formatPhoneInput, isValidPhone } from '../lib/auth'
import { errorMessage, supabase } from '../lib/supabase'
import { ProfileExtraFields, profileExtraError, type ProfileExtra } from './ProfileFields'
import { Icon } from '../components/Icon'

export default function Settings() {
  const { profile } = useAuth()
  return (
    <>
      <PageTitle>내 정보 수정</PageTitle>
      <div className="flex flex-col gap-4">
        {profile && <MyInfoCard key={[profile.id, profile.phone, profile.birthday, profile.job, profile.hometown, profile.faith].join('|')} />}
        <Link
          to="/change-pin"
          className="flex h-13 items-center gap-3 rounded-card bg-white px-5 shadow-soft transition hover:bg-white/80"
        >
          <Icon name="lock" className="size-5 text-navy/70" />
          <span className="flex-1">비밀번호 변경</span>
          <Icon name="chevron" className="size-4 text-navy/30" />
        </Link>
      </div>
    </>
  )
}

function MyInfoCard() {
  const { profile, refreshProfile } = useAuth()
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [birthday, setBirthday] = useState(profile?.birthday ?? '')
  const [extra, setExtra] = useState<ProfileExtra>({
    job: profile?.job ?? '',
    hometown: profile?.hometown ?? '',
    faith: profile?.faith ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!phone.trim()) return setError('전화번호를 입력해 주세요.')
    if (!isValidPhone(phone)) return setError('전화번호를 확인해 주세요. (예: 010-1234-5678)')
    if (!birthday) return setError('생년월일을 입력해 주세요.')
    const extraError = profileExtraError(extra)
    if (extraError) return setError(extraError)
    setBusy(true)
    setError(null)
    const { error: rpcError } = await supabase.rpc('update_my_info', {
      p_phone: phone,
      p_birthday: birthday,
      p_job: extra.job.trim(),
      p_hometown: extra.hometown.trim(),
      p_faith: extra.faith.trim(),
    })
    setBusy(false)
    if (rpcError) return setError(errorMessage(rpcError))
    setSaved(true)
    await refreshProfile()
  }

  return (
    <Card>
      <CardTitle accent="mustard">내 정보</CardTitle>
      <form className="flex flex-col gap-3" onSubmit={onSubmit} noValidate>
        <Field
          label="전화번호"
          type="tel"
          inputMode="tel"
          placeholder="010-1234-5678"
          autoComplete="tel"
          value={phone}
          onChange={(e) => {
            setPhone(formatPhoneInput(e.target.value))
            setSaved(false)
          }}
        />
        <Field
          label="생년월일"
          type="date"
          autoComplete="bday"
          value={birthday}
          min="1900-01-01"
          max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => {
            setBirthday(e.target.value)
            setSaved(false)
          }}
        />
        <ProfileExtraFields
          value={extra}
          onChange={(v) => {
            setExtra(v)
            setSaved(false)
          }}
        />
        {error && <Notice>{error}</Notice>}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? '저장 중…' : '저장'}
          </Button>
          {saved && <span className="text-xs text-navy/40">저장했어요.</span>}
        </div>
      </form>
    </Card>
  )
}

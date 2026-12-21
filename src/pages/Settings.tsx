import { useState, type FormEvent } from 'react'
import { ConnectionStatus } from '../components/ConnectionStatus'
import { Badge, Button, Card, CardTitle, Field, Notice, PageTitle } from '../components/ui'
import { useAuth } from '../auth/AuthProvider'
import { roleLabel } from '../lib/format'
import { formatPhoneInput, isValidPhone } from '../lib/auth'
import { errorMessage, supabase } from '../lib/supabase'

export default function Settings() {
  const { profile, signOut } = useAuth()

  return (
    <>
      <PageTitle>설정</PageTitle>
      <div className="flex flex-col gap-4">
        <Card>
          <CardTitle accent="coral">내 계정</CardTitle>
          {profile && (
            <p className="mb-4 flex items-center gap-2 text-lg">
              <span className="font-display">{profile.display_name}</span>
              <Badge tone={profile.role === 'leader' ? 'navy' : 'gray'}>{roleLabel(profile)}</Badge>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" to="/change-pin">PIN 바꾸기</Button>
            <Button variant="soft" onClick={() => void signOut()}>로그아웃</Button>
          </div>
        </Card>
        {profile && <MyInfoCard key={profile.id + (profile.phone ?? '') + (profile.birthday ?? '')} />}
        <Card>
          <CardTitle accent="green">앱 정보</CardTitle>
          <ConnectionStatus />
          <p className="mt-3 text-xs text-navy/45">버전 {__APP_VERSION__}</p>
        </Card>
      </div>
    </>
  )
}

function MyInfoCard() {
  const { profile, refreshProfile } = useAuth()
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [birthday, setBirthday] = useState(profile?.birthday ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!isValidPhone(phone)) return setError('전화번호를 확인해 주세요. (예: 010-1234-5678)')
    setBusy(true)
    setError(null)
    const { error: rpcError } = await supabase.rpc('update_my_info', {
      p_phone: phone,
      p_birthday: (birthday || null) as unknown as string,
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
          hint="리더만 볼 수 있어요."
        />
        <Field
          label="생일"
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
        {error && <Notice>{error}</Notice>}
        {saved && <Notice tone="success">저장했어요.</Notice>}
        <Button type="submit" className="self-start" disabled={busy}>
          {busy ? '저장 중…' : '저장'}
        </Button>
      </form>
    </Card>
  )
}

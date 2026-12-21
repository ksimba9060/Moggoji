import { useNavigate } from 'react-router'
import { Logo } from '../components/Logo'
import { Button } from '../components/ui'
import { useAuth } from '../auth/AuthProvider'
import { ChangePinForm } from './ChangePinForm'

/** 임시 비밀번호로 처음 들어왔을 때 반드시 거치는 화면 (평소 변경은 내 정보 수정에서) */
export default function ChangePin() {
  const navigate = useNavigate()
  const { profile, refreshProfile, signOut } = useAuth()
  const forced = Boolean(profile?.must_change_pin)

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
        <div className="rounded-card bg-white p-6 shadow-soft">
          <ChangePinForm
            currentLabel={forced ? '임시 비밀번호' : '지금 비밀번호'}
            submitClassName="mt-2 w-full"
            onDone={async () => {
              await refreshProfile()
              setTimeout(() => (forced ? navigate('/', { replace: true }) : (window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/settings')), 900)
            }}
            extra={
              forced ? (
                <Button variant="soft" className="w-full" onClick={() => void signOut()}>
                  로그아웃
                </Button>
              ) : (
                <Button variant="soft" className="w-full" onClick={() => navigate(-1)}>
                  취소
                </Button>
              )
            }
          />
        </div>
      </div>
    </div>
  )
}

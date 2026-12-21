import { ConnectionStatus } from '../components/ConnectionStatus'
import { Badge, Button, Card, CardTitle, PageTitle } from '../components/ui'
import { useAuth } from '../auth/AuthProvider'
import { roleLabel } from '../lib/format'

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
        <Card>
          <CardTitle accent="green">앱 정보</CardTitle>
          <ConnectionStatus />
          <p className="mt-3 text-xs text-navy/45">버전 {__APP_VERSION__}</p>
        </Card>
      </div>
    </>
  )
}

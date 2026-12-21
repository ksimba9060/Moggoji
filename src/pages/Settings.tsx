import { ConnectionStatus } from '../components/ConnectionStatus'
import { Button, Card, CardTitle, PageTitle } from '../components/ui'

export default function Settings() {
  return (
    <>
      <PageTitle>설정</PageTitle>
      <div className="flex flex-col gap-4">
        <Card>
          <CardTitle accent="coral">내 계정</CardTitle>
          <p className="mb-4 text-sm text-navy/60">PIN 변경과 로그아웃은 2단계에서 연결돼요.</p>
          <div className="flex gap-2">
            <Button variant="soft" disabled>PIN 변경</Button>
            <Button variant="soft" disabled>로그아웃</Button>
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

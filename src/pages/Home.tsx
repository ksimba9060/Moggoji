import { Button, Card, CardTitle, Empty } from '../components/ui'
import { ConnectionStatus } from '../components/ConnectionStatus'

export default function Home() {
  return (
    <div className="flex flex-col gap-4">
      <div className="px-1 pt-2 pb-1">
        <p className="text-sm text-navy/60">모꼬지 목장에 오신 걸 환영해요</p>
        <h1 className="font-display text-2xl">오늘도 함께해요!</h1>
      </div>

      <Card>
        <CardTitle accent="mustard">이번 주 기도제목</CardTitle>
        <Empty color="mustard" title="아직 기도제목이 없어요">
          3단계에서 기도제목 쓰기가 열려요.
        </Empty>
        <Button to="/prayers" className="w-full" disabled>
          기도제목 쓰기
        </Button>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardTitle accent="blue">다가오는 일정</CardTitle>
          <Empty color="blue" title="등록된 일정이 없어요">4단계에서 연결돼요.</Empty>
        </Card>
        <Card>
          <CardTitle accent="green">내 사랑방</CardTitle>
          <Empty color="green" title="아직 편성 전이에요">5단계에서 연결돼요.</Empty>
        </Card>
      </div>

      <Card>
        <CardTitle accent="coral">최근 사진</CardTitle>
        <Empty color="coral" title="첫 사진을 기다리고 있어요">4단계에서 사진 올리기가 열려요.</Empty>
      </Card>

      {/* 1단계 확인용 — 2단계부터는 설정 화면에만 남깁니다. */}
      <ConnectionStatus />
    </div>
  )
}

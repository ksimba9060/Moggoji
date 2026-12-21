import { Link } from 'react-router'
import { Button, Card, CardTitle, Empty } from '../components/ui'
import { Friend } from '../components/Friend'
import { useAuth } from '../auth/AuthProvider'
import { useWeekPrayers } from '../lib/prayers'
import { useCurrentWeek, weekShortLabel } from '../lib/week'

export default function Home() {
  const { profile } = useAuth()

  return (
    <div className="flex flex-col gap-4">
      <div className="px-1 pt-2 pb-1">
        <p className="text-sm text-navy/60">{profile ? `${profile.display_name}님, 반가워요` : '모꼬지 목장에 오신 걸 환영해요'}</p>
        <h1 className="font-display text-2xl">오늘도 함께해요!</h1>
      </div>

      <PrayerCard />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardTitle accent="blue">다가오는 일정</CardTitle>
          <Empty color="blue" title="등록된 일정이 없어요" />
        </Card>
        <Card>
          <CardTitle accent="green">내 사랑방</CardTitle>
          <Empty color="green" title="아직 편성 전이에요" />
        </Card>
      </div>

      <Card>
        <CardTitle accent="coral">최근 사진</CardTitle>
        <Empty color="coral" title="첫 사진을 기다리고 있어요" />
      </Card>
    </div>
  )
}

function PrayerCard() {
  const { profile } = useAuth()
  const { week, beforeStart } = useCurrentWeek()
  const prayers = useWeekPrayers(week)
  const mine = prayers.data?.find((p) => p.member_id === profile?.id)
  const count = prayers.data?.length ?? 0

  return (
    <Card>
      <CardTitle accent="mustard" action={<span className="text-sm text-navy/45">{weekShortLabel(week)}</span>}>
        {beforeStart ? '첫 주 기도제목' : '이번 주 기도제목'}
      </CardTitle>

      {prayers.isPending ? (
        <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
      ) : mine ? (
        <Link to="/prayers" className="block rounded-2xl bg-cream/60 p-4">
          <p className="mb-1 text-xs font-semibold text-navy/50">내 기도제목</p>
          <p className="line-clamp-3 whitespace-pre-wrap break-words leading-relaxed">{mine.content}</p>
        </Link>
      ) : (
        <div className="flex items-center gap-4 rounded-2xl bg-cream/60 p-4">
          <Friend color="mustard" className="size-12 shrink-0" />
          <div className="flex-1">
            <p className="font-display">아직 기도제목을 안 올렸어요</p>
            <p className="text-sm text-navy/60">이번 주 함께 기도할 제목을 나눠 주세요.</p>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-navy/60">
          {count > 0 ? (
            <>
              목장 식구 <b className="text-navy">{count}명</b>이 올렸어요
            </>
          ) : (
            '아직 아무도 안 올렸어요'
          )}
        </p>
        <Button to="/prayers" variant={mine ? 'soft' : 'primary'}>
          {mine ? '모두 보기' : '기도제목 쓰기'}
        </Button>
      </div>
    </Card>
  )
}

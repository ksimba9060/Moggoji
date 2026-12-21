import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button, Card, Empty } from '../components/ui'
import { Friend } from '../components/Friend'
import { FriendsTogether } from '../components/FriendsTogether'
import { useAuth } from '../auth/AuthProvider'
import { useWeekPrayers } from '../lib/prayers'
import { useCurrentWeek, useToday, weekShortLabel } from '../lib/week'
import { splitEvents, useEvents } from '../lib/events'
import { useSarangbangs, useTerms } from '../lib/sarangbang'
import { useMembers } from '../lib/prayers'
import { EventList } from './events/Events'
import { RoomBox } from './sarangbang/RoomBox'

export default function Home() {
  return (
    <div className="flex flex-col gap-4">
      <Welcome />

      <PrayerCard />

      <MyRoomCard />

      <UpcomingCard />
    </div>
  )
}

const VERSE = [
  '여호와께서 내게 이르시되',
  '너는 아이라 말하지 말고',
  '내가 너를 누구에게 보내든지 너는 가며',
  '내가 네게 무엇을 명령하든지 너는 말할지니라',
]

function Welcome() {
  return (
    <section className="flex min-h-[58svh] flex-col items-center justify-center px-2 pt-6 pb-8 text-center lg:min-h-0 lg:py-10">
      <FriendsTogether className="w-full max-w-[22rem]" />
      <h1 className="mt-6 font-display text-[1.75rem] leading-snug">
        환영합니다!
        <br />
        모꼬지 목장입니다.
      </h1>
      <figure className="mt-5 w-full max-w-[22rem]">
        {/* 뜻이 끊기지 않게 구절 단위로 줄을 나눠요 */}
        <blockquote className="text-[0.85rem] leading-[1.8] break-keep text-navy/65">
          {VERSE.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </blockquote>
        <figcaption className="mt-2 text-xs font-semibold tracking-wide text-navy/45">예레미야 1:7</figcaption>
      </figure>
    </section>
  )
}

/** 홈 섹션 제목 — 흰 박스 밖, 왼쪽 색 점 + 제목, 오른쪽 보조 */
function SectionHead({ dot, title, right }: { dot: string; title: string; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <h2 className="flex items-center gap-2 font-display text-lg">
        <span className={`inline-block size-2.5 rounded-full ${dot}`} aria-hidden="true" />
        {title}
      </h2>
      {right}
    </div>
  )
}

function PrayerCard() {
  const { profile } = useAuth()
  const { week } = useCurrentWeek()
  const prayers = useWeekPrayers(week)
  const mine = prayers.data?.find((p) => p.member_id === profile?.id)
  const count = prayers.data?.length ?? 0

  return (
    <section>
      <SectionHead dot="bg-mustard" title="이번 주 기도제목" right={<span className="text-sm text-navy/45">{weekShortLabel(week)}</span>} />
      <Card>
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
    </section>
  )
}

function UpcomingCard() {
  const events = useEvents()
  const today = useToday()
  const upcoming = splitEvents(events.data ?? [], today).upcoming.slice(0, 3)
  return (
    <section>
      <SectionHead
        dot="bg-blue"
        title="다가오는 일정"
        right={
          <Link to="/events" className="text-sm text-navy/50 hover:text-navy">
            전체 ›
          </Link>
        }
      />
      {events.isPending ? null : upcoming.length === 0 ? (
        <Card>
          <Empty color="blue" title="다가오는 일정이 없어요" />
        </Card>
      ) : (
        <EventList events={upcoming} today={today} />
      )}
    </section>
  )
}

/** 내가 속한 사랑방이 있을 때만: 편성표와 같은 흰 박스로 */
function MyRoomCard() {
  const { profile } = useAuth()
  const terms = useTerms()
  const current = terms.data?.find((t) => t.is_current)
  const rooms = useSarangbangs(current?.id)
  const members = useMembers()
  const memberMap = useMemo(() => new Map(members.data?.map((m) => [m.id, m])), [members.data])
  const mine = rooms.data?.find((r) => r.leader_id === profile?.id || (profile && r.memberIds.includes(profile.id)))
  if (!mine) return null

  return (
    <section>
      <SectionHead
        dot="bg-green"
        title="내 사랑방"
        right={
          <Link to="/sarangbang" className="text-sm text-navy/50 hover:text-navy">
            편성표 ›
          </Link>
        }
      />
      <RoomBox room={mine} members={memberMap} myId={profile?.id} />
    </section>
  )
}

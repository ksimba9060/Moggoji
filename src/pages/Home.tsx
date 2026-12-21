import { useState } from 'react'
import { Link } from 'react-router'
import { Button, Card, CardTitle, Empty } from '../components/ui'
import { Friend } from '../components/Friend'
import { FriendsTogether } from '../components/FriendsTogether'
import { useAuth } from '../auth/AuthProvider'
import { useWeekPrayers } from '../lib/prayers'
import { useCurrentWeek, useToday, weekShortLabel } from '../lib/week'
import { splitEvents, useEvents } from '../lib/events'
import { usePhotos } from '../lib/photos'
import { useSarangbangs, useTerms } from '../lib/sarangbang'
import { useMembers } from '../lib/prayers'
import { EventList } from './events/Events'
import { PhotoGrid } from './photos/PhotoGrid'
import { PhotoViewer } from './photos/PhotoViewer'

export default function Home() {
  return (
    <div className="flex flex-col gap-4">
      <Welcome />

      <PrayerCard />

      <UpcomingCard />

      <RecentPhotosCard />

      <MyRoomCard />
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

function UpcomingCard() {
  const events = useEvents()
  const today = useToday()
  const upcoming = splitEvents(events.data ?? [], today).upcoming.slice(0, 3)
  return (
    <section>
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 font-display text-lg">
          <span className="inline-block size-2.5 rounded-full bg-blue" aria-hidden="true" />
          다가오는 일정
        </h2>
        <Link to="/events" className="text-sm text-navy/50 hover:text-navy">
          전체 ›
        </Link>
      </div>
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

function RecentPhotosCard() {
  const photos = usePhotos()
  const recent = photos.data?.slice(0, 6) ?? []
  const [open, setOpen] = useState<number | null>(null)
  return (
    <Card>
      <CardTitle
        accent="coral"
        action={
          <Link to="/photos" className="text-sm text-navy/50 hover:text-navy">
            사진첩 ›
          </Link>
        }
      >
        최근 사진
      </CardTitle>
      {photos.isPending ? null : recent.length === 0 ? (
        <Empty color="coral" title="첫 사진을 기다리고 있어요" />
      ) : (
        <PhotoGrid photos={recent} onOpen={setOpen} />
      )}
      {open !== null && <PhotoViewer photos={recent} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </Card>
  )
}

function MyRoomCard() {
  const { profile } = useAuth()
  const terms = useTerms()
  const current = terms.data?.find((t) => t.is_current)
  const rooms = useSarangbangs(current?.id)
  const members = useMembers()
  const mine = rooms.data?.find((r) => r.leader_id === profile?.id || (profile && r.memberIds.includes(profile.id)))
  const nameOf = (id: string) => members.data?.find((m) => m.id === id)?.display_name ?? ''
  const others = mine ? mine.memberIds.filter((id) => id !== mine.leader_id && id !== profile?.id) : []

  return (
    <Card>
      <CardTitle
        accent="green"
        action={
          current && (
            <Link to="/sarangbang" className="text-sm text-navy/50 hover:text-navy">
              편성표 ›
            </Link>
          )
        }
      >
        내 사랑방
      </CardTitle>
      {terms.isPending || (current && rooms.isPending) ? null : !current ? (
        <Empty color="green" title="아직 편성 전이에요" />
      ) : !mine ? (
        <p className="text-sm text-navy/60">{current.name} 편성에서 아직 사랑방이 정해지지 않았어요.</p>
      ) : (
        <Link to="/sarangbang" className="block rounded-2xl bg-green/10 p-4">
          <p className="font-display text-xl">{mine.name}</p>
          {mine.leader_id && (
            <p className="mt-1 text-sm">
              <span className="text-navy/50">사랑장 </span>
              <b>{mine.leader_id === profile?.id ? '나' : nameOf(mine.leader_id)}</b>
            </p>
          )}
          {others.length > 0 && (
            <p className="mt-1 text-sm text-navy/70">
              함께하는 식구 {others.map(nameOf).filter(Boolean).join(', ')}
            </p>
          )}
        </Link>
      )}
    </Card>
  )
}

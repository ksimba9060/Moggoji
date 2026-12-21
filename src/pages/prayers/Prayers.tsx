import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button, Card, CardTitle, Empty, Notice } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers, useWeekPrayers } from '../../lib/prayers'
import { errorMessage } from '../../lib/supabase'
import { isValidWeek, useCurrentWeek, weekLabel } from '../../lib/week'
import { WeekNav } from './WeekNav'
import { MyPrayerEditor } from './MyPrayerEditor'

export default function Prayers() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('week')
  const { week: thisWeek, beforeStart } = useCurrentWeek()
  // 주소에 ?week= 가 없으면 항상 이번 주 → 주일 0시에 자동으로 다음 주로 넘어감
  const week = isValidWeek(requested) && requested < thisWeek ? requested : thisWeek
  const { profile, isLeader } = useAuth()
  const members = useMembers()
  const prayers = useWeekPrayers(week)

  const nameOf = useMemo(() => new Map(members.data?.map((m) => [m.id, m.display_name])), [members.data])
  const mine = prayers.data?.find((p) => p.member_id === profile?.id)
  const others = (prayers.data ?? [])
    .filter((p) => p.member_id !== profile?.id)
    .sort((a, b) => (nameOf.get(a.member_id) ?? '').localeCompare(nameOf.get(b.member_id) ?? '', 'ko'))

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-2">
        <h1 className="font-display text-2xl">기도제목</h1>
        {isLeader && (
          <Button variant="soft" to={week === thisWeek ? '/prayers/share' : `/prayers/share?week=${week}`}>
            카드로 공유
          </Button>
        )}
      </div>
      <WeekNav week={week} thisWeek={thisWeek} onChange={(w) => setParams(w === thisWeek ? {} : { week: w }, { replace: true })} />

      <div className="flex flex-col gap-4">
        {beforeStart && week === thisWeek && (
          <Notice tone="info">기도제목은 {weekLabel(week)}부터 시작해요. 첫 주 기도제목을 미리 올려 둘 수 있어요.</Notice>
        )}

        {prayers.isError && <Notice>{errorMessage(prayers.error)}</Notice>}

        {!prayers.isPending && <MyPrayerEditor key={week + (mine?.updated_at ?? '')} week={week} mine={mine} canWrite />}

        <Card>
          <CardTitle
            accent="mustard"
            action={
              <Link to="/prayers/me" className="text-sm text-navy/50 hover:text-navy">
                내 기도제목 모아 보기 ›
              </Link>
            }
          >
            함께 기도해요
          </CardTitle>
          {prayers.isPending ? (
            <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
          ) : others.length === 0 ? (
            <Empty color="mustard" title="아직 올라온 기도제목이 없어요" />
          ) : (
            <ul className="flex flex-col divide-y divide-navy/5">
              {others.map((p) => (
                <li key={p.id} className="py-4 first:pt-1 last:pb-1">
                  <p className="mb-1 font-semibold">{nameOf.get(p.member_id) ?? '알 수 없음'}</p>
                  <p className="whitespace-pre-wrap break-words leading-relaxed text-navy/85">{p.content}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

      </div>
    </>
  )
}

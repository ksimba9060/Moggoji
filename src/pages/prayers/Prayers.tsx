import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, Card, CardTitle, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers, useWeekPrayers } from '../../lib/prayers'
import { errorMessage } from '../../lib/supabase'
import { isValidWeek, useCurrentWeek } from '../../lib/week'
import { WeekNav } from './WeekNav'
import { MyPrayerEditor } from './MyPrayerEditor'

export default function Prayers() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('week')
  const { week: thisWeek } = useCurrentWeek()
  // 주소에 ?week= 가 없으면 항상 이번 주 → 주일 0시에 자동으로 다음 주로 넘어감
  const week = isValidWeek(requested) && requested < thisWeek ? requested : thisWeek
  const { profile } = useAuth()
  const members = useMembers()
  const prayers = useWeekPrayers(week)

  const nameOf = useMemo(() => new Map(members.data?.map((m) => [m.id, m.display_name])), [members.data])
  const mine = prayers.data?.find((p) => p.member_id === profile?.id)
  // 내 기도제목도 함께 보여 줘요 (맨 위), 나머지는 이름순
  const all = [
    ...(mine ? [mine] : []),
    ...(prayers.data ?? [])
      .filter((p) => p.member_id !== profile?.id)
      .sort((a, b) => (nameOf.get(a.member_id) ?? '').localeCompare(nameOf.get(b.member_id) ?? '', 'ko')),
  ]

  return (
    <>
      <PageTitle>기도제목</PageTitle>
      <WeekNav week={week} thisWeek={thisWeek} onChange={(w) => setParams(w === thisWeek ? {} : { week: w }, { replace: true })} />

      <div className="flex flex-col gap-4">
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
          ) : all.length === 0 ? (
            <Empty color="mustard" title="아직 올라온 기도제목이 없어요" />
          ) : (
            <ul className="flex flex-col divide-y divide-navy/5">
              {all.map((p) => (
                <li key={p.id} className="py-4 first:pt-1 last:pb-1">
                  <p className="mb-1 flex items-center gap-1.5 font-semibold">
                    {nameOf.get(p.member_id) ?? profile?.display_name ?? '알 수 없음'}
                    {p.member_id === profile?.id && <Badge tone="mustard">나</Badge>}
                  </p>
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

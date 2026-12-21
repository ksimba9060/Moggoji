import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, Card, CardTitle, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMembers, useWeekPrayers } from '../../lib/prayers'
import { errorMessage } from '../../lib/supabase'
import { beforeStart, currentWeek, isValidWeek, weekLabel } from '../../lib/week'
import { WeekNav } from './WeekNav'
import { MyPrayerEditor } from './MyPrayerEditor'

export default function Prayers() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('week')
  const week = isValidWeek(requested) && requested <= currentWeek() ? requested : currentWeek()
  const { profile, isLeader } = useAuth()
  const members = useMembers()
  const prayers = useWeekPrayers(week)

  const nameOf = useMemo(() => new Map(members.data?.map((m) => [m.id, m.display_name])), [members.data])
  const mine = prayers.data?.find((p) => p.member_id === profile?.id)
  const others = (prayers.data ?? [])
    .filter((p) => p.member_id !== profile?.id)
    .sort((a, b) => (nameOf.get(a.member_id) ?? '').localeCompare(nameOf.get(b.member_id) ?? '', 'ko'))
  const wroteIds = new Set(prayers.data?.map((p) => p.member_id))
  const missing = (members.data ?? []).filter((m) => m.active && !wroteIds.has(m.id))

  return (
    <>
      <PageTitle>기도제목</PageTitle>
      <WeekNav week={week} onChange={(w) => setParams(w === currentWeek() ? {} : { week: w }, { replace: true })} />

      <div className="flex flex-col gap-4">
        {beforeStart() && week === currentWeek() && (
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

        {isLeader && members.data && prayers.data && (
          <Card>
            <CardTitle accent="coral" action={<Badge tone="navy">리더</Badge>}>
              아직 안 올린 사람 {missing.length > 0 && <span className="text-navy/50">{missing.length}</span>}
            </CardTitle>
            {missing.length === 0 ? (
              <p className="text-sm text-navy/60">모두 올렸어요!</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {missing.map((m) => (
                  <span key={m.id} className="rounded-full bg-cream px-3 py-1 text-sm">
                    {m.display_name}
                  </span>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </>
  )
}

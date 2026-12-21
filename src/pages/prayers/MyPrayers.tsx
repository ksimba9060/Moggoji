import { Link } from 'react-router'
import { Button, Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'
import { useMyPrayers } from '../../lib/prayers'
import { errorMessage } from '../../lib/supabase'
import { useCurrentWeek, weekLabel, weekNumber } from '../../lib/week'

/** 내 기도제목 모아 보기 — 지난 기도의 흐름 */
export default function MyPrayers() {
  const { profile } = useAuth()
  const mine = useMyPrayers(profile?.id)
  const { week: thisWeek } = useCurrentWeek()

  return (
    <>
      <PageTitle sub={mine.data && mine.data.length > 0 ? `${mine.data.length}주 동안 기도제목을 나눴어요` : undefined}>
        내 기도제목
      </PageTitle>
      {mine.isError && <Notice>{errorMessage(mine.error)}</Notice>}
      {mine.isPending && <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>}
      {mine.data?.length === 0 && (
        <Card>
          <Empty color="mustard" title="아직 올린 기도제목이 없어요">
            <div className="mt-4">
              <Button to="/prayers">이번 주 기도제목 쓰기</Button>
            </div>
          </Empty>
        </Card>
      )}
      <ol className="relative flex flex-col gap-3 border-l-2 border-mustard/30 pl-4">
        {mine.data?.map((p) => (
          <li key={p.id} className="relative">
            <span className="absolute top-5 -left-[23px] size-3 rounded-full border-2 border-cream bg-mustard" aria-hidden="true" />
            <Link to={p.week_start === thisWeek ? '/prayers' : `/prayers?week=${p.week_start}`} className="block">
              <Card className="transition hover:shadow-md">
                <p className="mb-1.5 text-xs font-semibold text-navy/50">
                  {weekLabel(p.week_start)} · {weekNumber(p.week_start)}주차
                </p>
                <p className="whitespace-pre-wrap break-words leading-relaxed">{p.content}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ol>
    </>
  )
}

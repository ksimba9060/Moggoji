import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button, Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useMembers, useWeekPrayers } from '../../lib/prayers'
import { renderPrayerCards } from '../../lib/prayerCards'
import { errorMessage } from '../../lib/supabase'
import { isValidWeek, useCurrentWeek } from '../../lib/week'
import { WeekNav } from './WeekNav'

type Card = { blob: Blob; url: string; file: File }

/** 리더: 그 주일 기도제목 전체를 이미지 카드로 만들어 단톡방에 공유 */
export default function PrayerShare() {
  const [params, setParams] = useSearchParams()
  const { week: thisWeek } = useCurrentWeek()
  const requested = params.get('week')
  const week = isValidWeek(requested) && requested < thisWeek ? requested : thisWeek
  const prayers = useWeekPrayers(week)
  const members = useMembers()
  const [cards, setCards] = useState<Card[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shareMsg, setShareMsg] = useState<string | null>(null)

  const entries = useMemo(() => {
    if (!prayers.data || !members.data) return null
    const nameOf = new Map(members.data.map((m) => [m.id, m.display_name]))
    return prayers.data
      .map((p) => ({ name: nameOf.get(p.member_id) ?? '알 수 없음', content: p.content }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  }, [prayers.data, members.data])

  useEffect(() => {
    if (!entries) return
    let alive = true
    let made: Card[] = []
    setCards(null)
    setError(null)
    setShareMsg(null)
    if (entries.length === 0) {
      setCards([])
      return
    }
    renderPrayerCards(week, entries)
      .then((blobs) => {
        if (!alive) return
        made = blobs.map((blob, i) => ({
          blob,
          url: URL.createObjectURL(blob),
          file: new File([blob], `모꼬지_기도제목_${week}_${i + 1}.png`, { type: 'image/png' }),
        }))
        setCards(made)
      })
      .catch((e) => alive && setError(errorMessage(e, '카드를 만들지 못했어요. 다시 시도해 주세요.')))
    return () => {
      alive = false
      made.forEach((c) => URL.revokeObjectURL(c.url))
    }
  }, [entries, week])

  const files = cards?.map((c) => c.file) ?? []
  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare && files.length > 0 && navigator.canShare({ files })

  async function share() {
    setShareMsg(null)
    try {
      await navigator.share({ files })
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') setShareMsg('공유하지 못했어요. [이미지 저장]으로 저장한 뒤 카톡에서 올려 주세요.')
    }
  }

  function download() {
    cards?.forEach((c, i) => {
      const a = document.createElement('a')
      a.href = c.url
      a.download = c.file.name
      document.body.appendChild(a)
      setTimeout(() => {
        a.click()
        a.remove()
      }, i * 300)
    })
  }

  return (
    <>
      <PageTitle>기도제목 카드</PageTitle>
      <WeekNav week={week} thisWeek={thisWeek} onChange={(w) => setParams(w === thisWeek ? {} : { week: w }, { replace: true })} />
      <div className="flex flex-col gap-4">
        {(prayers.isError || members.isError) && <Notice>{errorMessage(prayers.error ?? members.error)}</Notice>}
        {error && <Notice>{error}</Notice>}

        {cards === null && !error && <p className="py-10 text-center text-sm text-navy/40">카드를 만드는 중…</p>}

        {cards?.length === 0 && (
          <Card>
            <Empty color="mustard" title="이 주에 올라온 기도제목이 없어요" />
          </Card>
        )}

        {cards && cards.length > 0 && (
          <>
            <p className="px-1 text-sm text-navy/60">
              {entries?.length}명의 기도제목 · 카드 {cards.length}장
            </p>
            <div className="sticky top-16 z-10 flex gap-2 lg:top-4">
              {canShare && (
                <Button className="flex-1" onClick={() => void share()}>
                  카톡으로 공유
                </Button>
              )}
              <Button className={canShare ? '' : 'flex-1'} variant={canShare ? 'soft' : 'primary'} onClick={download}>
                이미지 저장
              </Button>
            </div>
            {shareMsg && <Notice>{shareMsg}</Notice>}
            <ul className="flex flex-col gap-3">
              {cards.map((c, i) => (
                <li key={c.url}>
                  <img src={c.url} alt={`기도제목 카드 ${i + 1}`} className="w-full rounded-2xl shadow-soft" />
                </li>
              ))}
            </ul>
            {canShare && <p className="text-center text-xs text-navy/45">[카톡으로 공유] → 카카오톡 → 목장 단톡방을 고르면 돼요.</p>}
          </>
        )}
      </div>
    </>
  )
}

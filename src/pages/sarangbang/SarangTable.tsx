import { useMemo } from 'react'
import { Card, Empty, Notice, PageTitle } from '../../components/ui'
import { useMembers } from '../../lib/prayers'
import { byAge, roundNumbers, useAllRooms, useTerms } from '../../lib/sarangbang'
import { errorMessage } from '../../lib/supabase'

// 사랑장마다 같은 색 (노션 태그 느낌)
const CHIP = [
  'bg-[#f3e2d6] text-[#7a4a2a]',
  'bg-[#e6def4] text-[#5b3f8f]',
  'bg-[#dbe6f7] text-[#2f5596]',
  'bg-[#f6ebc9] text-[#7a5d10]',
  'bg-[#dcefd9] text-[#3f6b1f]',
  'bg-[#f7dcdc] text-[#9a3b3b]',
  'bg-[#e3e5ea] text-[#454c5c]',
]

/** 리더: 사랑 구성표 — 목원마다 차수별로 어느 사랑장에게 배정됐는지 한눈에 */
export default function SarangTable() {
  const terms = useTerms()
  const members = useMembers()
  const rooms = useAllRooms()

  const view = useMemo(() => {
    if (!terms.data || !members.data || !rooms.data) return null
    const order = roundNumbers(terms.data)
    const cols = [...terms.data].sort((a, b) => a.start_date.localeCompare(b.start_date))
    // cell[memberId][termId] = 사랑장 id
    const cell = new Map<string, Map<string, string>>()
    const leaders: string[] = []
    for (const r of rooms.data) {
      if (!r.leader_id) continue
      if (!leaders.includes(r.leader_id)) leaders.push(r.leader_id)
      for (const m of r.memberIds) {
        if (m === r.leader_id) continue
        if (!cell.has(m)) cell.set(m, new Map())
        cell.get(m)!.set(r.term_id, r.leader_id)
      }
    }
    const rows = members.data.filter((m) => m.active && (m.role !== 'leader' || cell.has(m.id))).sort(byAge)
    const color = (leaderId: string) => CHIP[leaders.indexOf(leaderId) % CHIP.length]
    return { order, cols, cell, rows, color }
  }, [terms.data, members.data, rooms.data])

  const nameOf = (id: string) => members.data?.find((m) => m.id === id)?.display_name ?? ''

  return (
    <>
      <PageTitle>사랑 구성표</PageTitle>
      {(terms.isError || members.isError || rooms.isError) && <Notice>{errorMessage(terms.error ?? members.error ?? rooms.error)}</Notice>}
      {!view ? (
        <p className="py-6 text-center text-sm text-navy/40">불러오는 중…</p>
      ) : view.cols.length === 0 ? (
        <Card>
          <Empty color="green" title="아직 편성 기록이 없어요" />
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-card bg-white shadow-soft">
          <table className="w-max min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-navy/10 text-left text-xs text-navy/50">
                <th className="sticky left-0 z-10 bg-white px-4 py-3 font-semibold">목원명</th>
                {view.cols.map((t) => (
                  <th key={t.id} className="px-3 py-3 font-semibold whitespace-nowrap">
                    {view.order.get(t.id)}차 사랑장
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.rows.map((m) => (
                <tr key={m.id} className="border-b border-navy/5 last:border-0">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-semibold whitespace-nowrap">{m.display_name}</td>
                  {view.cols.map((t) => {
                    const leader = view.cell.get(m.id)?.get(t.id)
                    return (
                      <td key={t.id} className="px-3 py-2.5">
                        {leader && (
                          <span className={`inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap ${view.color(leader)}`}>
                            {nameOf(leader)}
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

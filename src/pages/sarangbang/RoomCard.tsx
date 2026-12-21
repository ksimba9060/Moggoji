import type { ReactNode } from 'react'
import { Badge } from '../../components/ui'
import type { Sarangbang } from '../../lib/sarangbang'

/** 사랑방 한 칸: 이름, 사랑장, 목원들. 내 사랑방이면 초록 테두리 */
export function RoomCard({
  room,
  nameOf,
  myId,
  actions,
  onMemberClick,
  selectedMember,
}: {
  room: Sarangbang
  nameOf: (id: string) => string
  myId?: string
  actions?: ReactNode
  onMemberClick?: (memberId: string) => void
  selectedMember?: string | null
}) {
  const mine = !!myId && (room.leader_id === myId || room.memberIds.includes(myId))
  const members = room.memberIds
    .filter((id) => id !== room.leader_id)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ko'))

  return (
    <section className={`rounded-card bg-white p-5 shadow-soft ${mine ? 'ring-2 ring-green' : ''}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display text-lg">
          <span className="inline-block size-2.5 rounded-full bg-green" aria-hidden="true" />
          {room.name}
          {mine && <Badge tone="green">내 사랑방</Badge>}
        </h3>
        {actions}
      </div>
      {room.leader_id && (
        <p className="mb-2 text-sm">
          <span className="text-navy/50">사랑장 </span>
          <b className={room.leader_id === myId ? 'text-[#3f6b1f]' : ''}>{nameOf(room.leader_id)}</b>
        </p>
      )}
      {members.length === 0 ? (
        <p className="text-sm text-navy/40">아직 배치된 목원이 없어요</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {members.map((id) => {
            const chip = `rounded-full px-3 py-1 text-sm ${
              selectedMember === id ? 'bg-navy text-white' : id === myId ? 'bg-green/20 font-semibold text-[#3f6b1f]' : 'bg-cream'
            }`
            return (
              <li key={id}>
                {onMemberClick ? (
                  <button type="button" className={chip} onClick={() => onMemberClick(id)}>
                    {nameOf(id)}
                  </button>
                ) : (
                  <span className={`inline-block ${chip}`}>{nameOf(id)}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

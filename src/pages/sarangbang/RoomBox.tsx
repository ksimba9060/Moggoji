import { Badge } from '../../components/ui'
import { byAge, type Sarangbang } from '../../lib/sarangbang'
import type { MemberLite } from '../../lib/prayers'

/** 사랑방 한 칸: 사랑장 이름, 그 밑에 사랑원(나이순). 내 사랑방이면 초록 테두리 */
export function RoomBox({
  room,
  members,
  myId,
  flat,
}: {
  room: Sarangbang
  members: Map<string, MemberLite>
  myId?: string
  /** 흰 박스 안에 놓일 때: 그림자 대신 얇은 테두리 */
  flat?: boolean
}) {
  const mine = !!myId && (room.leader_id === myId || room.memberIds.includes(myId))
  const leader = room.leader_id ? members.get(room.leader_id) : undefined
  const people = room.memberIds
    .filter((id) => id !== room.leader_id)
    .map((id) => members.get(id))
    .filter((m): m is MemberLite => !!m)
    .sort(byAge)

  return (
    <section className={`flex flex-col rounded-card bg-white p-4 ${flat ? 'border border-navy/10' : 'shadow-soft'} ${mine ? 'ring-2 ring-green' : ''}`}>
      <div className="mb-2 flex flex-wrap items-center gap-1.5 border-b border-navy/5 pb-2">
        <span className="font-display text-lg leading-tight">{leader?.display_name ?? '사랑장 미정'}</span>
        <span className="text-xs text-navy/45">사랑장</span>
        {mine && <Badge tone="green">내 사랑</Badge>}
      </div>
      {people.length === 0 ? (
        <p className="text-sm text-navy/40">사랑원이 없어요</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {people.map((m) => (
            <li key={m.id} className={`text-[15px] ${m.id === myId ? 'font-semibold text-[#3f6b1f]' : ''}`}>
              {m.display_name}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

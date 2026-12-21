// 홈 화면 환영 그림: 젤리 친구 넷이 어깨동무하고 서 있어요.
const C = {
  coral: '#EE7752',
  mustard: '#F4B942',
  blue: '#4A73D6',
  green: '#7CB24E',
}
const NAVY = '#22305A'

type Pal = { x: number; y: number; tilt: number; color: string; wink?: boolean }

// 가운데 둘은 조금 낮게, 바깥 둘은 안쪽으로 살짝 기울여 한 덩어리처럼 보이게
const pals: Pal[] = [
  { x: -128, y: 3, tilt: 5, color: C.coral },
  { x: -43, y: 0, tilt: 2, color: C.mustard, wink: true },
  { x: 43, y: 0, tilt: -2, color: C.blue },
  { x: 128, y: 3, tilt: -5, color: C.green },
]

function Body({ p }: { p: Pal }) {
  const c = p.color
  return (
    <g transform={`translate(${p.x} ${p.y}) rotate(${p.tilt} 0 0)`}>
      <path d="M-20 -70 L-28 -98" stroke={c} strokeWidth="13" strokeLinecap="round" />
      <path d="M20 -70 L28 -98" stroke={c} strokeWidth="13" strokeLinecap="round" />
      <path d="M-40 -2 C-44 -50 -24 -82 0 -82 C24 -82 44 -50 40 -2 Q39 6 30 6 H-30 Q-39 6 -40 -2 Z" fill={c} />
      <ellipse cx="-19" cy="-64" rx="8" ry="4.5" transform="rotate(-35 -19 -64)" fill="#fff" opacity=".5" />
      {p.wink ? (
        <path d="M-17 -46 Q-12 -51 -7 -46" fill="none" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="-12" cy="-46" r="6" fill={NAVY} />
          <circle cx="-10" cy="-48" r="2" fill="#fff" />
        </>
      )}
      <circle cx="12" cy="-46" r="6" fill={NAVY} />
      <circle cx="14" cy="-48" r="2" fill="#fff" />
      <path d="M-7 -33 Q0 -25 7 -33" fill="none" stroke={NAVY} strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="-24" cy="-33" rx="7" ry="4.5" fill="#FF8FAF" opacity=".8" />
      <ellipse cx="24" cy="-33" rx="7" ry="4.5" fill="#FF8FAF" opacity=".8" />
    </g>
  )
}

/** 왼쪽 친구의 오른팔이 오른쪽 친구 어깨 위로 넘어가요 */
function Arm({ from, to }: { from: Pal; to: Pal }) {
  const sx = from.x + 40
  const sy = from.y - 16
  const ex = to.x - 32
  const ey = to.y - 56
  const cx = (sx + ex) / 2 + 4
  const cy = Math.min(sy, ey) - 10
  return (
    <g>
      <path d={`M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}`} fill="none" stroke={from.color} strokeWidth="13" strokeLinecap="round" />
      <circle cx={ex} cy={ey} r="8.5" fill={from.color} />
    </g>
  )
}

/** 양 끝 친구는 바깥쪽 팔을 흔들어요 */
function Wave({ p, side }: { p: Pal; side: 1 | -1 }) {
  const sx = p.x + side * 38
  const sy = p.y - 16
  const ex = p.x + side * 58
  const ey = p.y - 62
  return (
    <g>
      <path d={`M${sx} ${sy} Q${p.x + side * 60} ${p.y - 30} ${ex} ${ey}`} fill="none" stroke={p.color} strokeWidth="13" strokeLinecap="round" />
      <circle cx={ex} cy={ey} r="8.5" fill={p.color} />
    </g>
  )
}

export function FriendsTogether({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-206 -112 412 134" className={className} role="img" aria-label="어깨동무한 모꼬지 친구들">
      <ellipse cx="0" cy="12" rx="176" ry="9" fill="#22305A" opacity=".06" />
      <Wave p={pals[0]} side={-1} />
      <Wave p={pals[pals.length - 1]} side={1} />
      {pals.map((p, i) => (
        <Body key={i} p={p} />
      ))}
      {pals.slice(0, -1).map((p, i) => (
        <Arm key={i} from={p} to={pals[i + 1]} />
      ))}
    </svg>
  )
}

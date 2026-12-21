// 로고 속 젤리 친구. 빈 화면을 귀엽게 채울 때 씁니다.
const colors = {
  coral: '#EE7752',
  mustard: '#F4B942',
  blue: '#4A73D6',
  green: '#7CB24E',
} as const

export type FriendColor = keyof typeof colors

export function Friend({ color = 'coral', className = 'size-16' }: { color?: FriendColor; className?: string }) {
  const c = colors[color]
  return (
    <svg viewBox="-60 -84 120 96" className={className} aria-hidden="true">
      <path d="M-34 -30 L-52 -54" stroke={c} strokeWidth="13" strokeLinecap="round" />
      <path d="M34 -30 L52 -54" stroke={c} strokeWidth="13" strokeLinecap="round" />
      <path d="M-40 -2 C-44 -50 -24 -74 0 -74 C24 -74 44 -50 40 -2 Q39 6 30 6 H-30 Q-39 6 -40 -2 Z" fill={c} />
      <ellipse cx="-20" cy="-58" rx="8" ry="4.5" transform="rotate(-35 -20 -58)" fill="#fff" opacity=".5" />
      <circle cx="-12" cy="-40" r="6" fill="#22305A" />
      <circle cx="12" cy="-40" r="6" fill="#22305A" />
      <circle cx="-10" cy="-42" r="2" fill="#fff" />
      <circle cx="14" cy="-42" r="2" fill="#fff" />
      <path d="M-6 -28 Q0 -22 6 -28" fill="none" stroke="#22305A" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="-24" cy="-28" rx="7" ry="4.5" fill="#FF8FAF" opacity=".8" />
      <ellipse cx="24" cy="-28" rx="7" ry="4.5" fill="#FF8FAF" opacity=".8" />
    </svg>
  )
}

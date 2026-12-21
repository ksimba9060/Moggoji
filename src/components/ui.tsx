import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Friend, type FriendColor } from './Friend'

/** 기능별 색 — 기도제목=mustard, 일정=blue, 사랑방=green, 사진첩=coral */
export type Accent = FriendColor

const accentBar: Record<Accent, string> = {
  mustard: 'bg-mustard',
  blue: 'bg-blue',
  green: 'bg-green',
  coral: 'bg-coral',
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card bg-white p-5 shadow-soft ${className}`}>{children}</section>
}

export function CardTitle({ accent, children, action }: { accent: Accent; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-lg">
        <span className={`inline-block size-2.5 rounded-full ${accentBar[accent]}`} aria-hidden="true" />
        {children}
      </h2>
      {action}
    </div>
  )
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="font-display text-2xl">{children}</h1>
      {sub && <p className="mt-1 text-sm text-navy/60">{sub}</p>}
    </header>
  )
}

type ButtonProps = { children: ReactNode; to?: string; variant?: 'primary' | 'soft'; className?: string; disabled?: boolean; type?: 'button' | 'submit' }

/** 알약 모양 버튼 */
export function Button({ children, to, variant = 'primary', className = '', disabled, type = 'button' }: ButtonProps) {
  const base = 'inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-5 font-display text-[15px] transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100'
  const look = variant === 'primary' ? 'bg-navy text-white hover:bg-navy/90' : 'bg-cream text-navy hover:bg-[#ffeccc]'
  const cls = `${base} ${look} ${className}`
  if (to && !disabled) return <Link to={to} className={cls}>{children}</Link>
  return <button type={type} className={cls} disabled={disabled}>{children}</button>
}

/** 빈 화면 — 젤리 친구 + 안내 문구 */
export function Empty({ color = 'coral', title, children }: { color?: FriendColor; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-8 text-center">
      <Friend color={color} className="size-16" />
      <p className="mt-3 font-display text-lg">{title}</p>
      {children && <div className="mt-1 text-sm text-navy/60">{children}</div>}
    </div>
  )
}

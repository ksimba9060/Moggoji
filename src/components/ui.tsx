import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { Friend, type FriendColor } from './Friend'
import { Icon } from './Icon'
import { parentPath, useHeaderSlot } from './headerSlot'

/** 기능별 색 — 기도제목=mustard, 일정=blue, 사랑방=green, 앨범=coral */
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

/** 뒤로 가기: 앱 안에서 넘어왔으면 이전 화면, 바로 들어왔으면 상위 화면으로 */
export function BackButton() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <button
      type="button"
      aria-label="뒤로 가기"
      onClick={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate(parentPath(pathname)))}
      className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full text-navy hover:bg-navy/5"
    >
      <Icon name="chevron" className="size-6 rotate-180" />
    </button>
  )
}

/**
 * 페이지 제목. 모바일에서는 상단바(로고 자리)에, PC에서는 본문 맨 위에 뒤로 가기와 함께 보여요.
 */
export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  const slot = useHeaderSlot()
  return (
    <>
      {slot &&
        createPortal(
          <>
            <BackButton />
            <h1 className="min-w-0 truncate font-display text-xl">{children}</h1>
          </>,
          slot,
        )}
      <header className={sub ? 'mb-5' : 'mb-5 hidden lg:block'}>
        <div className="hidden items-center gap-1 lg:flex">
          <BackButton />
          <h1 className="font-display text-2xl">{children}</h1>
        </div>
        {sub && <p className="text-sm text-navy/60 lg:mt-1">{sub}</p>}
      </header>
    </>
  )
}

type ButtonProps = {
  children: ReactNode
  to?: string
  variant?: 'primary' | 'soft' | 'outline' | 'danger'
  /** sm: 한 줄에 여러 개 놓을 때 쓰는 작은 버튼 */
  size?: 'md' | 'sm'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
  onClick?: () => void
}

/** 알약 모양 버튼 */
export function Button({ children, to, variant = 'primary', size = 'md', className = '', disabled, type = 'button', onClick }: ButtonProps) {
  const dims = size === 'sm' ? 'h-9 px-3.5 text-sm' : 'h-11 px-5 text-[15px]'
  const base = `inline-flex ${dims} shrink-0 items-center justify-center gap-1.5 rounded-full font-display whitespace-nowrap transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100`
  const look = {
    primary: 'bg-navy text-white hover:bg-navy/90',
    soft: 'bg-cream text-navy hover:bg-[#ffeccc]',
    // 크림색 배경 위에서도 잘 보이는 흰 버튼
    outline: 'bg-white text-navy shadow-soft ring-1 ring-navy/10 hover:bg-white/80',
    danger: 'bg-coral/10 text-[#b5462a] hover:bg-coral/20',
  }[variant]
  const cls = `${base} ${look} ${className}`
  if (to && !disabled) return <Link to={to} className={cls}>{children}</Link>
  return (
    <button type={type} className={cls} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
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

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode }

/** 라벨이 붙은 입력칸 */
export function Field({ label, hint, className = '', ...input }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <input
        {...input}
        className={`h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 text-base outline-none transition placeholder:text-navy/30 focus:border-navy/40 focus:bg-white disabled:opacity-50 ${className}`}
      />
      {hint && <span className="text-xs text-navy/50">{hint}</span>}
    </label>
  )
}

/** 비밀번호 4자리 입력칸 (숫자 키패드, 가려진 글자) */
export function PinField(props: Omit<FieldProps, 'type' | 'inputMode' | 'maxLength' | 'pattern'>) {
  return (
    <Field
      {...props}
      type="password"
      inputMode="numeric"
      pattern="\d{4}"
      maxLength={4}
      className="tracking-[0.6em]"
      onChange={(e) => {
        e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4)
        props.onChange?.(e)
      }}
    />
  )
}

/** 안내/오류 상자 */
export function Notice({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const look = {
    error: 'bg-coral/10 text-[#b5462a]',
    info: 'bg-blue/10 text-navy',
    success: 'bg-green/15 text-[#3f6b1f]',
  }[tone]
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-2xl px-4 py-3 text-sm ${look}`}>
      {children}
    </p>
  )
}

/** 작은 배지 */
export function Badge({ tone = 'gray', children }: { tone?: 'gray' | 'navy' | 'coral' | 'mustard' | 'green'; children: ReactNode }) {
  const look = {
    gray: 'bg-navy/5 text-navy/60',
    navy: 'bg-navy text-white',
    coral: 'bg-coral/15 text-[#b5462a]',
    mustard: 'bg-mustard/25 text-[#7a5a10]',
    green: 'bg-green/20 text-[#3f6b1f]',
  }[tone]
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${look}`}>{children}</span>
}

type TextAreaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: ReactNode }

/** 여러 줄 입력칸 */
export function TextArea({ label, hint, className = '', ...rest }: TextAreaProps) {
  const box = (
    <textarea
      {...rest}
      className={`min-h-28 w-full resize-y rounded-2xl border border-navy/10 bg-cream/40 px-4 py-3 text-base leading-relaxed outline-none transition placeholder:text-navy/30 focus:border-navy/40 focus:bg-white ${className}`}
    />
  )
  if (!label) return box
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {box}
      {hint && <span className="text-xs text-navy/50">{hint}</span>}
    </label>
  )
}

/** 동그란 + 버튼 */
export function AddButton({ label, onClick, tone = 'navy' }: { label: string; onClick: () => void; tone?: 'navy' | 'coral' | 'blue' }) {
  const bg = { navy: 'bg-navy', coral: 'bg-coral', blue: 'bg-blue' }[tone]
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid size-9 shrink-0 place-items-center rounded-full ${bg} text-white shadow-soft transition active:scale-95`}
    >
      <Icon name="plus" className="size-5 stroke-[2.6]" />
    </button>
  )
}

/** 아래에서 올라오는 창 (PC에서는 가운데) — 바깥을 누르거나 Esc로 닫혀요 */
export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-navy/30 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-cream p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:rounded-[28px]"
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

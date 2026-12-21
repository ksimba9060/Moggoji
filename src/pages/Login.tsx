import { Logo } from '../components/Logo'
import { Button } from '../components/ui'

/** 로그인 화면 — 모양만 먼저 만들고, 실제 로그인은 2단계에서 연결합니다. */
export default function Login() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <Logo className="h-20" />
          <p className="mt-2 font-display text-lg tracking-[0.3em] pl-[0.3em]">목장</p>
        </div>
        <form className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-soft" onSubmit={(e) => e.preventDefault()}>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">이름</span>
            <input
              className="h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 outline-none focus:border-navy/40"
              placeholder="예: 김민지"
              autoComplete="username"
              disabled
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">PIN 4자리</span>
            <input
              className="h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 tracking-[0.5em] outline-none focus:border-navy/40"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              autoComplete="current-password"
              disabled
            />
          </label>
          <Button type="submit" className="mt-2 w-full" disabled>
            들어가기
          </Button>
          <p className="text-center text-xs text-navy/50">로그인은 2단계에서 연결돼요.</p>
        </form>
      </div>
    </div>
  )
}

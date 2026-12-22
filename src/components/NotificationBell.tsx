import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push'
import { errorMessage } from '../lib/supabase'

const NOTE: Partial<Record<PushState, string>> = {
  'needs-install': '아이폰은 사파리에서 홈 화면에 추가한 앱으로 열어야 알림을 켤 수 있어요.',
  unsupported: '이 브라우저에서는 알림을 받을 수 없어요.',
  denied: '알림이 막혀 있어요. 휴대폰 설정 → 알림에서 이 앱을 허용해 주세요.',
}

/** 오른쪽 위 종: 누르면 알림 켜기/끄기 스위치 */
export function NotificationBell() {
  const [state, setState] = useState<PushState | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    getPushState().then(setState, () => setState('unsupported'))
  }, [])

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])

  const on = state === 'on'
  const blocked = state === 'needs-install' || state === 'unsupported' || state === 'denied'

  async function toggle() {
    if (busy || blocked) return
    setBusy(true)
    setError(null)
    try {
      setState(on ? await disablePush() : await enablePush())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={on ? '알림 켜짐' : '알림 꺼짐'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="relative grid size-10 place-items-center rounded-full text-navy hover:bg-navy/5"
      >
        <Icon name="bell" className="size-4 stroke-[2.2]" />
        {on && <span className="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-coral ring-2 ring-cream" aria-hidden="true" />}
      </button>

      {open && (
        <div className="absolute top-11 right-0 z-40 w-64 rounded-2xl bg-white p-4 shadow-lg ring-1 ring-navy/5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display">알림</span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label="알림 받기"
              disabled={busy || blocked || state === null}
              onClick={() => void toggle()}
              className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-40 ${on ? 'bg-navy' : 'bg-navy/15'}`}
            >
              <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? 'left-[1.375rem]' : 'left-0.5'}`} />
            </button>
          </div>
          <p className="mt-1 text-xs text-navy/45">{busy ? '바꾸는 중…' : on ? '켜짐' : '꺼짐'}</p>
          {state && NOTE[state] && <p className="mt-2 text-xs leading-relaxed text-[#b5462a]">{NOTE[state]}</p>}
          {error && <p className="mt-2 text-xs leading-relaxed text-[#b5462a]">{error}</p>}
        </div>
      )}
    </div>
  )
}

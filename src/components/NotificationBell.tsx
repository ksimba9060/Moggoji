import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push'
import { errorMessage } from '../lib/supabase'

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const NOTE: Partial<Record<PushState, string>> = {
  'needs-install': '아이폰은 사파리에서 홈 화면에 추가한 앱으로 열어야 알림을 켤 수 있어요.',
  unsupported: '이 브라우저에서는 알림을 받을 수 없어요.',
}

/** 휴대폰이 알림을 막아 둔 경우: 앱이 다시 물어볼 수 없어서 한 번만 직접 허용해야 해요 */
function deniedGuide() {
  return isIOS()
    ? '이 휴대폰에서 알림을 한 번 거절해서, 앱이 다시 물어볼 수 없어요. 설정 → 알림 → 모꼬지 → 알림 허용을 켜고 돌아오면 바로 켜져요. 그다음부터는 여기서 껐다 켰다 할 수 있어요.'
    : '이 휴대폰에서 알림을 한 번 거절해서, 앱이 다시 물어볼 수 없어요. 주소창 왼쪽 자물쇠(또는 앱 정보) → 알림 → 허용을 누르고 돌아오면 바로 켜져요. 그다음부터는 여기서 껐다 켰다 할 수 있어요.'
}

/** 오른쪽 위 종: 누르면 알림 켜기/끄기 스위치 */
export function NotificationBell() {
  const [state, setState] = useState<PushState | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const showGuideRef = useRef(false)

  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    const check = () => {
      getPushState().then(async (st) => {
        // 설정에서 허용하고 돌아왔으면, 켜려던 중이었던 것으로 보고 바로 켜기
        if (st === 'off' && showGuideRef.current && Notification.permission === 'granted') {
          try {
            st = await enablePush()
          } catch {
            /* 아래 스위치로 다시 */
          }
          showGuideRef.current = false
          setShowGuide(false)
        }
        setState(st)
      }, () => setState('unsupported'))
    }
    check()
    const onVisible = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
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
  const blocked = state === 'needs-install' || state === 'unsupported'

  async function toggle() {
    if (busy || blocked) return
    if (state === 'denied') {
      // 다시 확인해 보고(설정에서 바꿨을 수 있어요), 그래도 막혀 있으면 방법 안내
      const now = await getPushState()
      if (now === 'denied') {
        showGuideRef.current = true
        setShowGuide(true)
        return
      }
      setState(now)
    }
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
          {state === 'denied' && showGuide && <p className="mt-2 text-xs leading-relaxed text-navy/70">{deniedGuide()}</p>}
          {error && <p className="mt-2 text-xs leading-relaxed text-[#b5462a]">{error}</p>}
        </div>
      )}
    </div>
  )
}

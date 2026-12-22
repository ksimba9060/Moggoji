import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { useNavigate } from 'react-router'
import { disablePush, enablePush, getPushState, useMarkNoticesRead, useNotices, type PushState } from '../lib/push'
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

/** '방금', '3시간 전', '2일 전', 오래되면 날짜 */
function ago(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return '방금'
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}일 전`
  const d = new Date(iso)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

/** 오른쪽 위 종: 누르면 알림 켜기/끄기 스위치 + 받은 알림 */
export function NotificationBell() {
  const [state, setState] = useState<PushState | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const showGuideRef = useRef(false)
  const navigate = useNavigate()
  const notices = useNotices()
  const markRead = useMarkNoticesRead()
  const unread = (notices.data ?? []).filter((n) => !n.read_at).length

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
        aria-label={unread > 0 ? `알림 ${unread}개` : '알림'}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open)
          if (!open && unread > 0) markRead.mutate()
        }}
        className="relative grid size-10 place-items-center rounded-full text-navy hover:bg-navy/5"
      >
        <Icon name="bell" className="size-6" />
        {unread > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-coral ring-2 ring-cream" aria-hidden="true" />}
      </button>

      {open && (
        <div className="absolute top-11 right-0 z-40 w-64 overflow-hidden rounded-2xl bg-white p-4 shadow-lg ring-1 ring-navy/5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display">알림</span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label="알림 받기"
              disabled={busy || blocked || state === null}
              onClick={() => void toggle()}
              className={`relative h-4 w-7 shrink-0 rounded-full transition disabled:opacity-40 ${on ? 'bg-navy' : 'bg-navy/15'}`}
            >
              <span className={`absolute top-0.5 size-3 rounded-full bg-white shadow transition-all ${on ? 'left-3.5' : 'left-0.5'}`} />
            </button>
          </div>
          {state && NOTE[state] && <p className="mt-2 text-xs leading-relaxed text-[#b5462a]">{NOTE[state]}</p>}
          {state === 'denied' && showGuide && <p className="mt-2 text-xs leading-relaxed text-navy/70">{deniedGuide()}</p>}
          {error && <p className="mt-2 text-xs leading-relaxed text-[#b5462a]">{error}</p>}

          <div className="mt-3 -mx-4 -mb-4 max-h-80 overflow-y-auto border-t border-navy/5">
            {(notices.data ?? []).length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-navy/40">받은 알림이 없어요</p>
            ) : (
              <ul className="divide-y divide-navy/5">
                {notices.data!.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        navigate(n.url)
                      }}
                      className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left hover:bg-cream/50 ${n.read_at ? '' : 'bg-coral/5'}`}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold">{n.title}</span>
                        <span className="shrink-0 text-[11px] text-navy/35">{ago(n.created_at)}</span>
                      </span>
                      <span className="text-xs leading-relaxed text-navy/65">{n.body}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

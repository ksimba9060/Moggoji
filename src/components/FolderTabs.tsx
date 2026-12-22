import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/**
 * 폴더 탭 + 흰 박스.
 * 고른 탭만 흰색으로 더 높이 솟고 위로 그림자가 져서 튀어나와 보이며, 아래 흰 박스와 이어집니다.
 * 나머지 탭은 낮고 흐리게. 탭끼리는 틈 없이 붙어 있어요.
 */
export function FolderTabs<K extends string>({
  tabs,
  value,
  onChange,
  label,
  children,
}: {
  tabs: readonly (readonly [K, string])[]
  value: K
  onChange: (key: K) => void
  label: string
  children: ReactNode
}) {
  const cols = tabs.length === 2 ? 'grid-cols-2' : tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-4'
  return (
    <div className="flex flex-col">
      <div className={`grid ${cols} items-end`} role="tablist" aria-label={label}>
        {tabs.map(([key, text], i) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={value === key}
            onClick={() => onChange(key)}
            className={`text-[15px] transition-all duration-200 ${
              value === key
                ? 'relative z-10 h-12 rounded-t-2xl bg-white font-semibold text-navy shadow-[0_-6px_14px_-6px_rgba(20,30,60,0.25)]'
                : `h-10 bg-white/45 text-navy/40 ${i === 0 ? 'rounded-tl-2xl' : ''} ${i === tabs.length - 1 ? 'rounded-tr-2xl' : ''}`
            }`}
          >
            {text}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-b-2xl bg-white p-3 shadow-soft" role="tabpanel">
        {children}
      </div>
    </div>
  )
}

/** 하단바 바로 위 오른쪽 동그란 버튼 (심방 기록하기, 새 편성 …) */
export function Fab({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full bg-navy text-white shadow-lg transition active:scale-95 lg:right-8 lg:bottom-8"
    >
      <Icon name={icon} className="size-6" />
    </button>
  )
}

import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { HeaderSlotContext } from './headerSlot'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { NotificationBell } from './NotificationBell'
import { bottomTabs, leaderMenu, memberMenu, type NavItem } from './nav'
import { useAuth } from '../auth/AuthProvider'

/** 하단 탭 '더보기'에 속한 화면들 */
const morePaths = ['/more', '/sarangbang', '/settings', '/leader', '/prayers/me', '/prayers/share']

export function Layout() {
  const { pathname } = useLocation()
  // 리더 메뉴는 리더에게만 보입니다. (실제 데이터 보호는 DB의 RLS가 합니다)
  const { isLeader } = useAuth()
  // 홈이 아닌 화면은 상단바 로고 자리에 [뒤로 가기 + 페이지 제목]이 들어와요 (PageTitle이 채움)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const isHome = pathname === '/'
  const showBell = isHome || pathname === '/more'

  return (
    <div className="min-h-dvh lg:flex">
      {/* PC: 왼쪽 사이드바 (왼쪽 상단 로고) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto px-5 py-6 lg:flex">
        <NavLink to="/" aria-label="홈으로" className="px-2">
          <Logo className="h-10" />
        </NavLink>
        <nav className="flex flex-col gap-1">
          {memberMenu.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>
        {isLeader && (
          <nav className="flex flex-col gap-1">
            <p className="px-4 pb-1 text-xs font-semibold tracking-wide text-navy/45">리더</p>
            {leaderMenu.map((item) => (
              <SideLink key={item.to} item={item} />
            ))}
          </nav>
        )}
        <div className="mt-auto">
          <SideLink item={{ to: '/more', label: '마이페이지', icon: 'user' }} />
        </div>
      </aside>

      <div className="relative min-w-0 flex-1">
        {/* 모바일: 상단바 — 홈은 로고, 나머지는 뒤로 가기 + 페이지 제목 */}
        <header className="sticky top-0 z-20 flex h-14 items-center bg-cream/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
          {isHome ? (
            <NavLink to="/" aria-label="홈으로">
              <Logo className="h-9" />
            </NavLink>
          ) : (
            <div ref={setSlot} className="flex min-w-0 flex-1 items-center gap-1" />
          )}
          {/* 홈·마이페이지 오른쪽 위: 알림 종 */}
          {showBell && (
            <div className="ml-auto -mr-2">
              <NotificationBell key={pathname} />
            </div>
          )}
        </header>
        {showBell && (
          <div className="absolute top-6 right-8 z-20 hidden lg:block">
            <NotificationBell key={pathname} />
          </div>
        )}

        <main className="mx-auto w-full max-w-3xl px-4 pt-3 pb-28 lg:px-8 lg:pt-10 lg:pb-12">
          <HeaderSlotContext.Provider value={isHome ? null : slot}>
            <Outlet />
          </HeaderSlotContext.Provider>
        </main>

        {/* 모바일: 하단 탭 */}
        <nav
          aria-label="주요 메뉴"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-navy/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {bottomTabs.map((tab) => {
              const active =
                tab.to === '/'
                  ? pathname === '/'
                  : tab.to === '/more'
                    ? morePaths.some((p) => pathname.startsWith(p))
                    : pathname.startsWith(tab.to) && !morePaths.some((p) => pathname.startsWith(p))
              return (
                <li key={tab.to}>
                  <NavLink
                    to={tab.to}
                    className={`flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] ${
                      active ? 'text-navy' : 'text-navy/40'
                    }`}
                  >
                    <Icon name={tab.icon} className={`size-6 ${active ? 'stroke-[2.4]' : ''}`} />
                    <span className={active ? 'font-semibold' : ''}>{tab.label}</span>
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </div>
  )
}

function SideLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        `flex h-11 items-center gap-3 rounded-full px-4 text-[15px] transition ${
          isActive ? 'bg-white font-semibold shadow-soft' : 'text-navy/70 hover:bg-white/60'
        }`
      }
    >
      <Icon name={item.icon} className="size-5" />
      {item.label}
    </NavLink>
  )
}

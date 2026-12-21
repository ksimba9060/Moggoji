import type { IconName } from './Icon'

export type NavItem = { to: string; label: string; icon: IconName }

/** 모바일 하단 탭: 홈 · 기도제목 · 사진첩 · 일정 · 더보기 */
export const bottomTabs: NavItem[] = [
  { to: '/', label: '홈', icon: 'home' },
  { to: '/prayers', label: '기도제목', icon: 'prayer' },
  { to: '/photos', label: '사진첩', icon: 'photo' },
  { to: '/events', label: '일정', icon: 'calendar' },
  { to: '/more', label: '더보기', icon: 'more' },
]

/** 모든 목원 메뉴 (PC 사이드바, 더보기 화면) */
export const memberMenu: NavItem[] = [
  { to: '/', label: '홈', icon: 'home' },
  { to: '/prayers', label: '기도제목', icon: 'prayer' },
  { to: '/photos', label: '사진첩', icon: 'photo' },
  { to: '/events', label: '목장 일정', icon: 'calendar' },
  { to: '/sarangbang', label: '사랑방', icon: 'people' },
]

/** 리더 메뉴 — 2단계에서 리더로 로그인한 경우에만 보이도록 바뀝니다. */
export const leaderMenu: NavItem[] = [
  { to: '/leader/visits', label: '심방 일지', icon: 'notebook' },
  { to: '/leader/events', label: '일정 관리', icon: 'calendar' },
  { to: '/leader/sarangbang', label: '사랑방 편성', icon: 'people' },
  { to: '/leader/members', label: '목원 관리', icon: 'user' },
  { to: '/leader/sync', label: '구글 독스 동기화', icon: 'sync' },
]

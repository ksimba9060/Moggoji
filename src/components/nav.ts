import type { IconName } from './Icon'

export type NavItem = { to: string; label: string; icon: IconName }

/** 모바일 하단 탭: 홈 · 기도제목 · 일정 · 앨범 · 마이 */
export const bottomTabs: NavItem[] = [
  { to: '/', label: '홈', icon: 'home' },
  { to: '/prayers', label: '기도제목', icon: 'prayer' },
  { to: '/events', label: '일정', icon: 'calendar' },
  { to: '/photos', label: '앨범', icon: 'photo' },
  { to: '/more', label: '마이', icon: 'user' },
]

/** 모든 목원 메뉴 (PC 사이드바, 더보기 화면) */
export const memberMenu: NavItem[] = [
  { to: '/', label: '홈', icon: 'home' },
  { to: '/prayers', label: '기도제목', icon: 'prayer' },
  { to: '/events', label: '목장 일정', icon: 'calendar' },
  { to: '/photos', label: '앨범', icon: 'photo' },
  { to: '/sarangbang', label: '사랑방', icon: 'people' },
]

/** 리더 메뉴 — 리더에게만 보입니다. */
export const leaderMenu: NavItem[] = [
  { to: '/prayers/share', label: '기도제목 카드 공유', icon: 'share' },
  { to: '/leader/visits', label: '심방 일지', icon: 'notebook' },
  { to: '/leader/sarangbang', label: '사랑방 편성', icon: 'people' },
  { to: '/leader/members', label: '목원 관리', icon: 'user' },
  { to: '/leader/sync', label: '온라인 목장 보고서', icon: 'sync' },
]

import { createContext, useContext } from 'react'

/** 모바일 상단바 안에서 페이지 제목이 들어갈 자리 (Layout이 채워 줘요) */
export const HeaderSlotContext = createContext<HTMLElement | null>(null)
export const useHeaderSlot = () => useContext(HeaderSlotContext)

/** 바로 들어온 경우(앞 화면이 없을 때) 뒤로 가기가 갈 곳 */
export function parentPath(pathname: string) {
  if (pathname.startsWith('/events/')) return '/events'
  if (['/leader', '/prayers/share', '/prayers/me', '/settings', '/sarangbang'].some((p) => pathname.startsWith(p))) return '/more'
  return '/'
}

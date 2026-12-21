import type { Profile } from '../auth/AuthProvider'

/** '오후 3:40' 처럼 */
export function timeKo(iso: string) {
  return new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
}

/** '12월 21일 오후 3:40' 처럼 */
export function dateTimeKo(iso: string) {
  return new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function roleLabel(p: Pick<Profile, 'role' | 'leader_title'>) {
  return p.role === 'leader' ? (p.leader_title ?? '리더') : '목원'
}

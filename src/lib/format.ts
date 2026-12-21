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

const DOW = ['일', '월', '화', '수', '목', '금', '토']

function parseDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}

/** '1월 15일 (금)' — 올해가 아니면 연도 포함 */
export function dateKo(d: string, withYear = false) {
  const x = parseDate(d)
  const y = withYear ? `${x.getUTCFullYear()}년 ` : ''
  return `${y}${x.getUTCMonth() + 1}월 ${x.getUTCDate()}일 (${DOW[x.getUTCDay()]})`
}

/** '1월 15일 (금) ~ 1월 17일 (일)' */
export function dateRangeKo(start: string, end: string | null, withYear = false) {
  if (!end || end === start) return dateKo(start, withYear)
  return `${dateKo(start, withYear)} ~ ${dateKo(end, withYear && start.slice(0, 4) !== end.slice(0, 4))}`
}

/** 날짜 배지용 */
export function monthDay(d: string) {
  const x = parseDate(d)
  return { month: x.getUTCMonth() + 1, day: x.getUTCDate(), dow: DOW[x.getUTCDay()], year: x.getUTCFullYear() }
}

/** ISO 시각 → '2027. 1. 3.' (한국 시간) */
export function shortDateFromIso(iso: string) {
  return new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })
}

export function bytesKo(n: number) {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(n < 100 * 1024 * 1024 ? 1 : 0)}MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)}GB`
}

/** 기수 = 태어난 해 - 1950 (01년생 → 51, 99년생 → 49) */
export function gisu(birthday: string | null | undefined) {
  if (!birthday) return null
  const y = Number(birthday.slice(0, 4))
  return Number.isFinite(y) && y > 1950 ? y - 1950 : null
}

/** '김현우 (52)' — 생일이 없으면 이름만 */
export function withGisu(name: string, birthday: string | null | undefined) {
  const g = gisu(birthday)
  return g === null ? name : `${name} (${g})`
}

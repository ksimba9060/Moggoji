// 주간 기도제목의 "주"는 주일(일요일)부터 시작합니다. 날짜는 모두 한국 시간 기준.
// 기간: 2027-01-03(주일) ~ 2028-12-31(주일), 105주 — DB 제약과 같습니다.

export const FIRST_WEEK = '2027-01-03'
export const LAST_WEEK = '2028-12-31'

/** 'YYYY-MM-DD' ↔ UTC 자정 Date (요일 계산용) */
function parse(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}
function fmt(d: Date) {
  return d.toISOString().slice(0, 10)
}

/** 오늘 날짜 (한국 시간) */
export function todayKST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())
}

/** 그 날짜가 속한 주의 주일 */
export function weekStartOf(date: string): string {
  const d = parse(date)
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return fmt(d)
}

export function addWeeks(week: string, n: number): string {
  const d = parse(week)
  d.setUTCDate(d.getUTCDate() + n * 7)
  return fmt(d)
}

export function isValidWeek(week: string | null | undefined): week is string {
  return !!week && /^\d{4}-\d{2}-\d{2}$/.test(week) && parse(week).getUTCDay() === 0 && week >= FIRST_WEEK && week <= LAST_WEEK
}

/** 실제 오늘이 속한 주 (기간 밖이면 그대로) */
export function realThisWeek() {
  return weekStartOf(todayKST())
}

/** 화면에서 "이번 주"로 쓸 주 — 시작 전이면 첫 주, 끝난 뒤면 마지막 주 */
export function currentWeek(): string {
  const w = realThisWeek()
  if (w < FIRST_WEEK) return FIRST_WEEK
  if (w > LAST_WEEK) return LAST_WEEK
  return w
}

/** 아직 기도제목 기간 시작 전인지 */
export function beforeStart() {
  return realThisWeek() < FIRST_WEEK
}

/** 1주차부터 */
export function weekNumber(week: string) {
  return Math.round((parse(week).getTime() - parse(FIRST_WEEK).getTime()) / (7 * 24 * 3600 * 1000)) + 1
}

/** '2027년 1월 3일 주일' */
export function weekLabel(week: string) {
  const d = parse(week)
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 주일`
}

/** '1월 3일 주' (연도가 올해와 다르면 연도 포함) */
export function weekShortLabel(week: string) {
  const d = parse(week)
  const thisYear = Number(todayKST().slice(0, 4))
  const md = `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`
  return d.getUTCFullYear() === thisYear ? `${md} 주` : `${d.getUTCFullYear()}년 ${md} 주`
}

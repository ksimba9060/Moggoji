import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../auth/AuthProvider'
import { Icon } from '../../components/Icon'
import { dateTimeKo } from '../../lib/format'
import { Button, Card, Notice, PageTitle } from '../../components/ui'
import { errorMessage, supabase } from '../../lib/supabase'
import { currentWeek, useToday } from '../../lib/week'
import { useMembers, useWeekPrayers, type MemberLite } from '../../lib/prayers'
import { byAge, useAllRooms, useTerms, type Term } from '../../lib/sarangbang'
import { WeekNav } from '../prayers/WeekNav'
import { MeetingNote, useAttendance, type AttendanceRow } from './Attendance'

/** 그 주일에 맞는 편성: 그 주(주일~토요일) 안에 시작했고 아직 끝나지 않은 것 중 가장 최근 */
function termFor(terms: Term[], week: string) {
  const sat = new Date(week + 'T00:00:00Z')
  sat.setUTCDate(sat.getUTCDate() + 6)
  const weekEnd = sat.toISOString().slice(0, 10)
  const fits = terms
    .filter((t) => t.start_date <= weekEnd && (!t.end_date || t.end_date >= week))
    .sort((a, b) => b.start_date.localeCompare(a.start_date))
  return fits[0] ?? terms.find((t) => t.is_current)
}

type Group = { title: string; people: MemberLite[] }

/** 구글 독스에 올라갈 그 주 목장 나눔지 — 사랑장별 출석·불참 사유·기도제목 */
export default function DocsSync() {
  const today = useToday()
  const [week, setWeek] = useState(() => currentWeek(today))

  const members = useMembers()
  const terms = useTerms()
  const rooms = useAllRooms()
  const prayers = useWeekPrayers(week)
  const att = useAttendance(week, week)

  const byId = useMemo(() => new Map((members.data ?? []).map((m) => [m.id, m])), [members.data])
  const shepherd = (members.data ?? []).find((m) => m.active && m.leader_title === '목자')

  const groups = useMemo<Group[]>(() => {
    const term = termFor(terms.data ?? [], week)
    const list = (rooms.data ?? []).filter((r) => r.term_id === term?.id).sort((a, b) => a.sort_order - b.sort_order)
    const placed = new Set<string>()
    const out: Group[] = list.map((r) => {
      const leader = r.leader_id ? byId.get(r.leader_id) : undefined
      const rest = r.memberIds
        .filter((id) => id !== r.leader_id)
        .map((id) => byId.get(id))
        .filter((m): m is MemberLite => !!m && m.active)
        .sort(byAge)
      const people = [...(leader ? [leader] : []), ...rest]
      people.forEach((p) => placed.add(p.id))
      return { title: `${leader?.name ?? r.name ?? ''} 사랑장`, people }
    })
    const left = (members.data ?? []).filter((m) => m.active && !placed.has(m.id) && m.id !== shepherd?.id).sort(byAge)
    if (left.length) out.push({ title: '사랑방 미배정', people: left })
    return out
  }, [terms.data, rooms.data, members.data, byId, week, shepherd?.id])

  const attOf = useMemo(() => new Map((att.data ?? []).map((r) => [r.member_id, r])), [att.data])
  const checked = (att.data ?? []).length > 0
  const prayerOf = useMemo(() => new Map((prayers.data ?? []).map((p) => [p.member_id, p.content])), [prayers.data])

  const error = members.error ?? terms.error ?? rooms.error ?? prayers.error ?? att.error

  return (
    <>
      <PageTitle>구글 독스 동기화</PageTitle>
      <WeekNav week={week} onChange={setWeek} />
      <div className="flex flex-col gap-4">
        {error && <Notice>{errorMessage(error)}</Notice>}

        <ConnectionCard />

        <Card className="p-2 pt-4">
          <div className="mb-3 flex items-center gap-2 px-3 text-sm">
            <span className="w-8 shrink-0 font-semibold">목자</span>
            <span>{shepherd ? `${shepherd.name} 형제` : '—'}</span>
          </div>
          <MeetingNote key={week} week={week} />
        </Card>

        {groups.map((g) => (
          <Card key={g.title} className="p-2 pt-4">
            <h2 className="mb-1 px-3 font-display text-[17px]">{g.title}</h2>
            <ul className="divide-y divide-navy/5">
              {g.people.map((p) => (
                <PersonRow key={p.id} person={p} row={attOf.get(p.id)} checked={checked} prayer={prayerOf.get(p.id)} />
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  )
}

function PersonRow({ person, row, checked, prayer }: { person: MemberLite; row?: AttendanceRow; checked: boolean; prayer?: string }) {
  const mark = (v: boolean) => (v ? 'O' : 'X')
  const status = checked ? `${mark(!!row?.worship)}/${mark(!!row?.meeting)}` : '/'
  return (
    <li className="flex flex-col gap-1 px-3 py-3">
      <div className="flex items-center gap-2">
        <span className="flex-1 font-semibold">{person.display_name}</span>
        <span className={`text-sm font-semibold ${status === 'O/O' ? 'text-navy' : status === '/' ? 'text-navy/30' : 'text-coral'}`}>{status}</span>
      </div>
      {row?.absence_reason && <p className="text-xs text-navy/55">불참 사유 · {row.absence_reason}</p>}
      {prayer && <p className="text-sm leading-relaxed whitespace-pre-line text-navy/75">{prayer}</p>}
    </li>
  )
}

const GUIDE_URL = 'https://github.com/ksimba9060/Moggoji/blob/main/google-apps-script/README.md'

/** 구글 문서 연결 상태 (접어 두기) — 연결 키는 목자만 복사 */
function ConnectionCard() {
  const { profile } = useAuth()
  const isShepherd = profile?.leader_title === '목자'
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [keyError, setKeyError] = useState('')

  const state = useQuery({
    queryKey: ['docs_sync_state'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('docs_sync_state').select('last_pull_at, last_ok_at, last_error, last_error_at').maybeSingle()
      if (error) throw error
      return data
    },
  })
  const st = state.data
  const connected = !!st?.last_pull_at
  const hasError = !!st?.last_error

  async function copyKey() {
    setKeyError('')
    const { data, error } = await supabase.rpc('admin_docs_sync_key')
    if (error || !data) return setKeyError(errorMessage(error))
    await navigator.clipboard.writeText(data)
    setCopied(true)
  }

  return (
    <Card className={open ? '' : 'py-3'}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="flex items-center gap-2 font-display text-[17px]">
          <span className={`inline-block size-2.5 rounded-full ${hasError ? 'bg-coral' : connected ? 'bg-green' : 'bg-navy/20'}`} aria-hidden="true" />
          구글 문서 연결
        </span>
        <span className="flex items-center gap-2 text-xs text-navy/50">
          {hasError ? '오류' : connected ? '연결됨' : '연결 전'}
          <Icon name="chevron" className={`size-4 text-navy/30 transition ${open ? 'rotate-90' : ''}`} />
        </span>
      </button>
      {open && (
        <div className="mt-4 flex flex-col gap-3 text-sm">
          {connected ? (
            <dl className="grid grid-cols-[5.5rem_1fr] gap-y-1">
              <dt className="text-navy/45">마지막 확인</dt>
              <dd>{dateTimeKo(st!.last_pull_at!)}</dd>
              <dt className="text-navy/45">마지막 반영</dt>
              <dd>{st?.last_ok_at ? dateTimeKo(st.last_ok_at) : '—'}</dd>
            </dl>
          ) : (
            <p className="text-navy/60">앱에 저장한 출석·불참 사유·기도제목·내용이 10분 안에 구글 문서에 들어가요.</p>
          )}
          {hasError && (
            <Notice>
              {st!.last_error}
              {st?.last_error_at && <span className="block text-xs opacity-70">{dateTimeKo(st.last_error_at)}</span>}
            </Notice>
          )}
          {isShepherd && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => void copyKey()}>
                {copied ? '복사했어요' : '연결 키 복사'}
              </Button>
              <a href={GUIDE_URL} target="_blank" rel="noreferrer" className="text-xs text-navy/55 underline underline-offset-2">
                설치 방법
              </a>
            </div>
          )}
          {keyError && <Notice>{keyError}</Notice>}
        </div>
      )}
    </Card>
  )
}

import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Card, CardTitle, Empty, Field, Notice, PageTitle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useAuth } from '../../auth/AuthProvider'
import { formatPhoneInput, randomTempPin } from '../../lib/auth'
import { errorMessage, supabase } from '../../lib/supabase'
import { dateTimeKo, roleLabel, withGisu } from '../../lib/format'
import type { Database } from '../../lib/database.types'
import { FolderTabs } from '../../components/FolderTabs'
import { FIRST_WEEK, useToday, weekStartOf } from '../../lib/week'
import { AbsenceReason, AttendanceBook, AttendanceChecks, AttendanceColumns, AttendanceHeader, useAttendance, useSetAttendance } from './Attendance'

type Row = Database['public']['Functions']['admin_list_members']['Returns'][number]
type RoleChoice = 'member' | '목자' | '사랑장'

const roleChoices: { value: RoleChoice; label: string }[] = [
  { value: 'member', label: '목원' },
  { value: '사랑장', label: '사랑장 (리더)' },
  { value: '목자', label: '목자 (리더)' },
]

function toRole(choice: RoleChoice) {
  return choice === 'member' ? { p_role: 'member', p_title: undefined } : { p_role: 'leader', p_title: choice }
}
function fromRow(r: Pick<Row, 'role' | 'leader_title'>): RoleChoice {
  return r.role === 'leader' ? ((r.leader_title as RoleChoice | null) ?? '사랑장') : 'member'
}

type Issued = { name: string; pin: string }

export default function Members() {
  const queryClient = useQueryClient()
  const [issued, setIssued] = useState<Issued | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const members = useQuery({
    queryKey: ['admin_members'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_list_members')
      if (error) throw error
      return data
    },
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin_members'] })

  // 출석: 이번 주일(오늘이 속한 주일)부터
  const today = useToday()
  // 출석은 2027년 첫 주일부터
  const thisWeek = weekStartOf(today) < FIRST_WEEK ? FIRST_WEEK : weekStartOf(today)
  const [tab, setTab] = useState<'list' | 'book'>('list')
  const [checking, setChecking] = useState(false)
  const [week, setWeek] = useState(thisWeek)
  const att = useAttendance(week, week)
  const setAtt = useSetAttendance(week)
  const attOf = (id: string) => att.data?.find((r) => r.member_id === id)
  const active = (members.data ?? []).filter((m) => m.active)

  return (
    <>
      <PageTitle>목원 관리</PageTitle>
      <div className="flex flex-col gap-4">
        {issued && <IssuedPin issued={issued} onClose={() => setIssued(null)} />}

        <JoinCodeCard />

        <FolderTabs
          tabs={[
            ['list', '목원'],
            ['book', '출석부'],
          ] as const}
          value={tab}
          onChange={(t) => {
            setTab(t)
            setChecking(false)
          }}
          label="목원 관리 보기"
        >
          {tab === 'list' ? (
            <>
              <div className="flex items-center justify-between px-2 pt-1">
                <span className="text-sm text-navy/55">목원 {active.length}명</span>
                <Button
                  size="sm"
                  variant={checking ? 'primary' : 'outline'}
                  onClick={() => {
                    setChecking(!checking)
                    setOpenId(null)
                    if (!checking) setWeek(thisWeek)
                  }}
                >
                  {checking ? '완료' : '출석 체크'}
                </Button>
              </div>
              {checking && (
                <AttendanceHeader
                  week={week}
                  onWeek={setWeek}
                  count={{ worship: (att.data ?? []).filter((r) => r.worship).length, meeting: (att.data ?? []).filter((r) => r.meeting).length }}
                />
              )}
              {setAtt.isError && <Notice>{errorMessage(setAtt.error)}</Notice>}
              {members.isPending && <p className="p-4 text-sm text-navy/50">불러오는 중…</p>}
              {members.isError && <Notice>{errorMessage(members.error)}</Notice>}
              {members.data?.length === 0 && <Empty color="green" title="아직 등록된 목원이 없어요" />}

              {checking && <AttendanceColumns />}
              <ul className="divide-y divide-navy/5">
                {(checking ? active : members.data)?.map((m) => (
                  <MemberRow
                    key={m.id}
                    member={m}
                    open={!checking && openId === m.id}
                    onToggle={() => setOpenId(openId === m.id ? null : m.id)}
                    onChanged={refresh}
                    onIssued={setIssued}
                    checks={
                      checking ? (
                        <AttendanceChecks memberId={m.id} label={m.display_name} row={attOf(m.id)} onSet={(v) => setAtt.mutate(v)} />
                      ) : undefined
                    }
                    below={
                      checking && attOf(m.id) && attOf(m.id)!.worship !== attOf(m.id)!.meeting ? (
                        <AbsenceReason memberId={m.id} week={week} value={attOf(m.id)!.absence_reason ?? ''} />
                      ) : undefined
                    }
                  />
                ))}
              </ul>
            </>
          ) : (
            <AttendanceBook people={members.data ?? []} thisWeek={thisWeek} />
          )}
        </FolderTabs>
      </div>
    </>
  )
}

function IssuedPin({ issued, onClose }: { issued: Issued; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const appUrl = `${window.location.origin}${import.meta.env.BASE_URL}`
  const text = `[모꼬지 목장 앱]\n${appUrl}\n이름: ${issued.name}\n임시 비밀번호: ${issued.pin}\n로그인하면 나만 아는 비밀번호로 바꾸게 돼요.`

  return (
    <Card className="border-2 border-mustard/60">
      <CardTitle accent="mustard">비밀번호를 초기화했어요</CardTitle>
      <p className="text-sm text-navy/70">
        <b>{issued.name}</b>님의 임시 비밀번호
      </p>
      <p className="my-2 font-display text-4xl tracking-[0.4em]">{issued.pin}</p>
      <p className="mb-4 text-xs text-navy/55">
        개인 메시지로만 전해 주세요. 이 창을 닫으면 다시 볼 수 없어요(필요하면 다시 초기화). 이 비밀번호로 로그인하면 새 비밀번호로 바꾸게 돼요.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => setCopied(true))
          }}
        >
          {copied ? '복사했어요' : '안내 문구 복사'}
        </Button>
        <Button variant="soft" onClick={onClose}>
          닫기
        </Button>
      </div>
    </Card>
  )
}


function randomJoinCode() {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return String(buf[0] % 1_000_000).padStart(6, '0')
}

/** 목장 가입 코드 — 이 코드를 아는 사람만 [목장에 처음 왔어요]에서 등록할 수 있어요 */
function JoinCodeCard() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)

  const code = useQuery({
    queryKey: ['join_code'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_get_join_code')
      if (error) throw error
      return data
    },
  })

  const save = useMutation({
    mutationFn: async (next: string) => {
      const { error } = await supabase.rpc('admin_set_join_code', { p_code: next })
      if (error) throw error
    },
    onSuccess: () => {
      setEditing(false)
      setCopied(false)
      void queryClient.invalidateQueries({ queryKey: ['join_code'] })
    },
  })

  const appUrl = `${window.location.origin}${import.meta.env.BASE_URL}`
  const shareText = [
    '[모꼬지 목장 앱 다운로드 및 사용]',
    '',
    '1. 앱 링크 접속 및 홈화면 추가 ',
    '- 아래의 링크를 아이폰은 사파리, 갤럭시는 크롬으로 접속한다.',
    "- 공유 아이콘을 눌러 '홈화면에 추가'를 누르면 앱을 다운받은 것처럼 추가된다.",
    '',
    appUrl,
    '',
    '2. 앱 사용법',
    '- 처음 접속 시 [목장에 처음 왔어요]를 누르고 나의 정보를 입력한다. ',
    `- 가입 코드: ${code.data ?? ''}`,
  ].join('\n')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    save.mutate(draft.trim())
  }

  return (
    <Card className={open ? '' : 'py-3'}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-left">
        <span className="flex items-center gap-2 font-display text-[17px]">
          <span className="inline-block size-2.5 rounded-full bg-mustard" aria-hidden="true" />
          목장 가입 코드
        </span>
        <Icon name="chevron" className={`size-4 text-navy/30 transition ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && <div className="mt-4">
      {code.isError && <Notice>{errorMessage(code.error)}</Notice>}
      {!editing ? (
        <>
          <p className="font-display text-3xl tracking-[0.2em]">{code.isPending ? '…' : (code.data ?? '없음')}</p>
          <p className="mt-1 mb-4 text-xs text-navy/55">
            이 코드를 아는 사람만 직접 등록할 수 있어요. 목장 단톡방에만 공유하고, 밖으로 새면 바꿔 주세요(이미 등록한 목원은 영향 없어요).
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!code.data} onClick={() => void navigator.clipboard?.writeText(shareText).then(() => setCopied(true))}>
              {copied ? '복사했어요' : '단톡방 안내 문구 복사'}
            </Button>
            <Button
              variant="soft"
              onClick={() => {
                setDraft(code.data ?? '')
                setEditing(true)
              }}
            >
              코드 바꾸기
            </Button>
          </div>
        </>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={onSubmit}>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field
                label="새 가입 코드"
                value={draft}
                onChange={(e) => setDraft(e.target.value.replace(/\s/g, ''))}
                maxLength={20}
                autoFocus
                hint="띄어쓰기 없이 4~20자"
              />
            </div>
            <Button variant="soft" onClick={() => setDraft(randomJoinCode())}>
              랜덤
            </Button>
          </div>
          {save.isError && <Notice>{errorMessage(save.error)}</Notice>}
          <div className="flex gap-2">
            <Button type="submit" disabled={save.isPending || draft.trim().length < 4}>
              {save.isPending ? '저장 중…' : '저장'}
            </Button>
            <Button variant="soft" onClick={() => setEditing(false)}>
              취소
            </Button>
          </div>
        </form>
      )}
      </div>}
    </Card>
  )
}

function RoleSelect({ value, onChange }: { value: RoleChoice; onChange: (v: RoleChoice) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">역할</span>
      <select
        className="h-12 rounded-2xl border border-navy/10 bg-white px-4 text-base outline-none focus:border-navy/40"
        value={value}
        onChange={(e) => onChange(e.target.value as RoleChoice)}
      >
        {roleChoices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function MemberRow({
  member,
  open,
  onToggle,
  onChanged,
  onIssued,
  checks,
  below,
}: {
  member: Row
  open: boolean
  onToggle: () => void
  onChanged: () => void
  onIssued: (i: Issued) => void
  /** 출석 체크 중이면 오른쪽 > 대신 동그란 체크 */
  checks?: ReactNode
  /** 줄 아래 덧붙이는 칸 (불참 사유) */
  below?: ReactNode
}) {
  const { profile } = useAuth()
  const isMe = profile?.id === member.id

  return (
    <li className={member.active ? '' : 'opacity-55'}>
      <div
        role={checks ? undefined : 'button'}
        tabIndex={checks ? undefined : 0}
        onClick={checks ? undefined : onToggle}
        onKeyDown={(e) => !checks && e.key === 'Enter' && onToggle()}
        className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left ${checks ? '' : 'cursor-pointer hover:bg-cream/50'}`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">{withGisu(member.display_name, member.birthday)}</span>
            {isMe && <Badge>나</Badge>}
            {member.role === 'leader' && <Badge tone="navy">{roleLabel({ role: 'leader', leader_title: member.leader_title as '목자' | '사랑장' | null })}</Badge>}
            {!member.active && <Badge>비활성</Badge>}
            {member.active && member.locked_until && <Badge tone="coral">잠김</Badge>}
            {member.active && member.must_change_pin && <Badge tone="mustard">임시 비밀번호</Badge>}
          </div>
          {member.locked_until && member.active && (
            <p className="mt-0.5 text-xs text-navy/50">{dateTimeKo(member.locked_until)}까지 잠김</p>
          )}
        </div>
        {checks ?? <Icon name="chevron" className={`size-4 text-navy/30 transition ${open ? 'rotate-90' : ''}`} />}
      </div>
      {below}
      {open && <MemberActions member={member} isMe={isMe} onChanged={onChanged} onIssued={onIssued} />}
    </li>
  )
}

function MemberActions({
  member,
  isMe,
  onChanged,
  onIssued,
}: {
  member: Row
  isMe: boolean
  onChanged: () => void
  onIssued: (i: Issued) => void
}) {
  const { refreshProfile } = useAuth()
  const [name, setName] = useState(member.display_name)
  const [role, setRole] = useState<RoleChoice>(fromRow(member))
  const [birthday, setBirthday] = useState(member.birthday ?? '')
  const [phone, setPhone] = useState(member.phone ?? '')
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('admin_update_member', {
        p_member_id: member.id,
        p_name: name.trim(),
        ...toRole(role),
        p_birthday: birthday || undefined,
        p_phone: phone || undefined,
      })
      if (error) throw error
    },
    onSuccess: async () => {
      setSaved(true)
      onChanged()
      if (isMe) await refreshProfile()
    },
  })

  const resetPin = useMutation({
    mutationFn: async () => {
      const pin = randomTempPin()
      const { error } = await supabase.rpc('admin_reset_pin', { p_member_id: member.id, p_pin: pin })
      if (error) throw error
      return pin
    },
    onSuccess: (pin) => {
      onIssued({ name: member.display_name, pin })
      onChanged()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
  })

  const setActive = useMutation({
    mutationFn: async (active: boolean) => {
      const { error } = await supabase.rpc('admin_set_active', { p_member_id: member.id, p_active: active })
      if (error) throw error
    },
    onSuccess: onChanged,
  })

  const queryClient = useQueryClient()
  // 완전 삭제: 사진 파일을 먼저 지우고, 그다음 DB에서 목원과 관련 기록을 한 번에 지워요
  const remove = useMutation({
    mutationFn: async () => {
      const { data: photos, error: listError } = await supabase.from('photos').select('storage_path, thumb_path').eq('uploaded_by', member.id)
      if (listError) throw listError
      const paths = (photos ?? []).flatMap((p) => [p.storage_path, p.thumb_path]).filter((x): x is string => !!x)
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await supabase.storage.from('photos').remove(paths.slice(i, i + 100))
        if (error) throw error
      }
      const { error } = await supabase.rpc('admin_delete_member', { p_member_id: member.id })
      if (error) throw error
    },
    onSuccess: () => {
      onChanged()
      void queryClient.invalidateQueries()
    },
  })

  const anyError = save.error ?? resetPin.error ?? setActive.error ?? remove.error

  return (
    <div className="mx-3 mb-3 flex flex-col gap-3 rounded-2xl bg-cream/50 p-4">
      <dl className="grid grid-cols-[5.5rem_1fr] gap-y-1 text-sm">
        <dt className="text-navy/45">직업·전공</dt>
        <dd>{member.job || '—'}</dd>
        <dt className="text-navy/45">본가</dt>
        <dd>{member.hometown || '—'}</dd>
        <dt className="text-navy/45">신앙생활</dt>
        <dd>{member.faith || '—'}</dd>
      </dl>
      <Field label="이름" value={name} onChange={(e) => { setName(e.target.value); setSaved(false) }} maxLength={20} />
      <RoleSelect value={role} onChange={(v) => { setRole(v); setSaved(false) }} />
      <Field
        label={
          <span className="flex items-center gap-2">
            전화번호
            {member.phone && (
              <a
                href={`tel:${member.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="rounded-full border border-navy/15 bg-white px-2.5 py-0.5 text-xs font-normal text-navy/70"
              >
                전화하기
              </a>
            )}
          </span>
        }
        type="tel"
        inputMode="tel"
        placeholder="010-1234-5678"
        value={phone}
        onChange={(e) => { setPhone(formatPhoneInput(e.target.value)); setSaved(false) }}
      />
      <Field label="생년월일" type="date" value={birthday} onChange={(e) => { setBirthday(e.target.value); setSaved(false) }} />
      {anyError && <Notice>{errorMessage(anyError)}</Notice>}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={resetPin.isPending}
          onClick={() => {
            if (window.confirm(`${member.display_name}님의 비밀번호를 새 임시 비밀번호로 초기화할까요?`)) resetPin.mutate()
          }}
        >
          비밀번호 초기화
        </Button>
        <span className="flex-1" />
        <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending || !name.trim()}>
          {save.isPending ? '저장 중…' : '저장'}
        </Button>
        {!isMe && (
          <Button
            variant="danger"
            size="sm"
            disabled={remove.isPending}
            onClick={() => {
              if (
                window.confirm(
                  `${member.display_name}님을 완전히 삭제할까요?\n\n계정과 기도제목, 올린 사진, 연락처, 사랑방 배치, 심방 일지가 모두 지워지고 되돌릴 수 없어요.`,
                )
              )
                remove.mutate()
            }}
          >
            {remove.isPending ? '삭제 중…' : '삭제'}
          </Button>
        )}
      </div>
      {saved && <span className="-mt-1 self-end text-xs text-navy/40">저장했어요.</span>}
      {!isMe && !member.active && (
        <Button variant="soft" size="sm" className="self-start" disabled={setActive.isPending} onClick={() => setActive.mutate(true)}>
          다시 활성화
        </Button>
      )}
    </div>
  )
}

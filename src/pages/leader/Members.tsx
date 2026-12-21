import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Card, CardTitle, Empty, Field, Notice, PageTitle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useAuth } from '../../auth/AuthProvider'
import { formatPhoneInput, randomTempPin } from '../../lib/auth'
import { errorMessage, supabase } from '../../lib/supabase'
import { dateTimeKo, roleLabel, withGisu } from '../../lib/format'
import type { Database } from '../../lib/database.types'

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
  return (
    <>
      <PageTitle>목원 관리</PageTitle>
      <div className="flex flex-col gap-4">
        {issued && <IssuedPin issued={issued} onClose={() => setIssued(null)} />}

        <JoinCodeCard />

        <Card className="p-2">
          {members.isPending && <p className="p-4 text-sm text-navy/50">불러오는 중…</p>}
          {members.isError && <div className="p-3"><Notice>{errorMessage(members.error)}</Notice></div>}
          {members.data?.length === 0 && <Empty color="green" title="아직 등록된 목원이 없어요" />}

          <ul className="divide-y divide-navy/5">
            {members.data?.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                open={openId === m.id}
                onToggle={() => setOpenId(openId === m.id ? null : m.id)}
                onChanged={refresh}
                onIssued={setIssued}
              />
            ))}
          </ul>
        </Card>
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
    <Card>
      <CardTitle accent="mustard">목장 가입 코드</CardTitle>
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
    </Card>
  )
}

function RoleSelect({ value, onChange }: { value: RoleChoice; onChange: (v: RoleChoice) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">역할</span>
      <select
        className="h-12 rounded-2xl border border-navy/10 bg-cream/40 px-4 text-base outline-none focus:border-navy/40"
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
}: {
  member: Row
  open: boolean
  onToggle: () => void
  onChanged: () => void
  onIssued: (i: Issued) => void
}) {
  const { profile } = useAuth()
  const isMe = profile?.id === member.id

  return (
    <li className={member.active ? '' : 'opacity-55'}>
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-cream/50">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">{withGisu(member.display_name, member.birthday)}</span>
            {isMe && <Badge>나</Badge>}
            {member.role === 'leader' && <Badge tone="navy">{roleLabel({ role: 'leader', leader_title: member.leader_title as '목자' | '사랑장' | null })}</Badge>}
            {!member.active && <Badge>비활성</Badge>}
            {member.active && member.locked_until && <Badge tone="coral">잠김</Badge>}
            {member.active && member.must_change_pin && <Badge tone="mustard">임시 비밀번호</Badge>}
          </div>
          {(member.phone || member.birthday) && (
            <p className="mt-0.5 text-xs text-navy/55">
              {[member.phone, member.birthday && `생일 ${member.birthday.slice(5).replace('-', '/')}`].filter(Boolean).join(' · ')}
            </p>
          )}
          {(member.job || member.hometown || member.faith) && (
            <p className="mt-0.5 text-xs text-navy/45">{[member.job, member.hometown && `본가 ${member.hometown}`, member.faith].filter(Boolean).join(' · ')}</p>
          )}
          {member.locked_until && member.active && (
            <p className="mt-0.5 text-xs text-navy/50">{dateTimeKo(member.locked_until)}까지 잠김</p>
          )}
        </div>
        <Icon name="chevron" className={`size-4 text-navy/30 transition ${open ? 'rotate-90' : ''}`} />
      </button>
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
      <Field label="생일" type="date" value={birthday} onChange={(e) => { setBirthday(e.target.value); setSaved(false) }} />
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

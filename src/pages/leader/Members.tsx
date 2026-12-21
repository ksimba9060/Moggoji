import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Card, CardTitle, Empty, Field, Notice, PageTitle } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { useAuth } from '../../auth/AuthProvider'
import { randomTempPin } from '../../lib/auth'
import { errorMessage, supabase } from '../../lib/supabase'
import { dateTimeKo, roleLabel } from '../../lib/format'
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

type Issued = { name: string; pin: string; kind: 'new' | 'reset' }

export default function Members() {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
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
  const activeCount = members.data?.filter((m) => m.active).length ?? 0

  return (
    <>
      <PageTitle sub={members.data ? `활동 중 ${activeCount}명` : '리더 전용 화면'}>목원 관리</PageTitle>
      <div className="flex flex-col gap-4">
        {issued && <IssuedPin issued={issued} onClose={() => setIssued(null)} />}

        {adding ? (
          <AddMemberForm
            onCancel={() => setAdding(false)}
            onCreated={(i) => {
              setIssued(i)
              setAdding(false)
              void refresh()
            }}
          />
        ) : (
          <Button className="self-start" onClick={() => setAdding(true)}>
            + 목원 추가
          </Button>
        )}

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
  const text = `[모꼬지 목장 앱]\n${appUrl}\n이름: ${issued.name}\n임시 PIN: ${issued.pin}\n처음 들어가면 나만 아는 PIN으로 바꾸게 돼요.`

  return (
    <Card className="border-2 border-mustard/60">
      <CardTitle accent="mustard">{issued.kind === 'new' ? '목원을 추가했어요' : 'PIN을 초기화했어요'}</CardTitle>
      <p className="text-sm text-navy/70">
        <b>{issued.name}</b>님의 임시 PIN
      </p>
      <p className="my-2 font-display text-4xl tracking-[0.4em]">{issued.pin}</p>
      <p className="mb-4 text-xs text-navy/55">
        개인 메시지로만 전해 주세요. 이 창을 닫으면 다시 볼 수 없어요(필요하면 다시 초기화). 첫 로그인 때 새 PIN으로 바꾸게 돼요.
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

function AddMemberForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (i: Issued) => void }) {
  const [name, setName] = useState('')
  const [pin, setPin] = useState(randomTempPin)
  const [role, setRole] = useState<RoleChoice>('member')
  const [birthday, setBirthday] = useState('')

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('admin_create_member', {
        p_name: name.trim(),
        p_pin: pin,
        ...toRole(role),
        p_birthday: birthday || undefined,
      })
      if (error) throw error
    },
    onSuccess: () => onCreated({ name: name.trim(), pin, kind: 'new' }),
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !/^\d{4}$/.test(pin)) return
    create.mutate()
  }

  return (
    <Card>
      <CardTitle accent="green">목원 추가</CardTitle>
      <form className="flex flex-col gap-3" onSubmit={onSubmit}>
        <Field
          label="이름"
          placeholder="실명 (동명이인은 김민지B처럼)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          required
          autoFocus
        />
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Field
              label="임시 PIN"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="tracking-[0.4em]"
            />
          </div>
          <Button variant="soft" onClick={() => setPin(randomTempPin())}>
            다시 뽑기
          </Button>
        </div>
        <RoleSelect value={role} onChange={setRole} />
        <Field label="생일 (선택)" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} />
        {create.isError && <Notice>{errorMessage(create.error)}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending || !name.trim() || pin.length !== 4}>
            {create.isPending ? '추가 중…' : '추가하기'}
          </Button>
          <Button variant="soft" onClick={onCancel}>
            취소
          </Button>
        </div>
      </form>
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
            <span className="font-semibold">{member.display_name}</span>
            {isMe && <Badge>나</Badge>}
            {member.role === 'leader' && <Badge tone="navy">{roleLabel({ role: 'leader', leader_title: member.leader_title as '목자' | '사랑장' | null })}</Badge>}
            {!member.active && <Badge>비활성</Badge>}
            {member.active && member.locked_until && <Badge tone="coral">잠김</Badge>}
            {member.active && !member.has_logged_in && <Badge tone="mustard">첫 로그인 전</Badge>}
            {member.active && member.has_logged_in && member.must_change_pin && <Badge tone="mustard">PIN 변경 전</Badge>}
          </div>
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
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('admin_update_member', {
        p_member_id: member.id,
        p_name: name.trim(),
        ...toRole(role),
        p_birthday: birthday || undefined,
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
      onIssued({ name: member.display_name, pin, kind: 'reset' })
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

  const anyError = save.error ?? resetPin.error ?? setActive.error

  return (
    <div className="mx-3 mb-3 flex flex-col gap-3 rounded-2xl bg-cream/50 p-4">
      <Field label="이름" value={name} onChange={(e) => { setName(e.target.value); setSaved(false) }} maxLength={20} />
      <RoleSelect value={role} onChange={(v) => { setRole(v); setSaved(false) }} />
      <Field label="생일 (선택)" type="date" value={birthday} onChange={(e) => { setBirthday(e.target.value); setSaved(false) }} />
      {anyError && <Notice>{errorMessage(anyError)}</Notice>}
      {saved && <Notice tone="success">저장했어요.</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending || !name.trim()}>
          {save.isPending ? '저장 중…' : '저장'}
        </Button>
        <Button
          variant="soft"
          disabled={resetPin.isPending}
          onClick={() => {
            if (window.confirm(`${member.display_name}님의 PIN을 새 임시 PIN으로 초기화할까요?`)) resetPin.mutate()
          }}
        >
          PIN 초기화
        </Button>
        {!isMe &&
          (member.active ? (
            <Button
              variant="danger"
              disabled={setActive.isPending}
              onClick={() => {
                if (window.confirm(`${member.display_name}님을 비활성화할까요? 로그인과 모든 화면 이용이 막혀요. (기록은 남고, 다시 활성화할 수 있어요)`))
                  setActive.mutate(false)
              }}
            >
              비활성화
            </Button>
          ) : (
            <Button variant="soft" disabled={setActive.isPending} onClick={() => setActive.mutate(true)}>
              다시 활성화
            </Button>
          ))}
      </div>
    </div>
  )
}

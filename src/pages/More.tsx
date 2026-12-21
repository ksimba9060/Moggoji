import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { Friend } from '../components/Friend'
import { Badge, Card, PageTitle } from '../components/ui'
import { leaderMenu, type NavItem } from '../components/nav'
import { useAuth } from '../auth/AuthProvider'
import { roleLabel } from '../lib/format'

const myMenu: NavItem[] = [
  { to: '/sarangbang', label: '사랑방 편성표', icon: 'people' },
  { to: '/prayers/me', label: '내 기도제목 모아 보기', icon: 'prayer' },
]

const accountMenu: NavItem[] = [
  { to: '/settings', label: '내 정보 수정', icon: 'user' },
  { to: '/change-pin', label: '비밀번호 바꾸기', icon: 'sliders' },
]

function birthdayKo(d: string | null) {
  if (!d) return null
  const [, m, day] = d.split('-').map(Number)
  return `${m}월 ${day}일`
}

/** 마이페이지 — 위: 내 정보와 목원 메뉴 / 아래: 리더에게만 리더 메뉴 */
export default function More() {
  const { profile, isLeader, signOut } = useAuth()

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>마이페이지</PageTitle>
      {profile && (
        <Card className="flex items-center gap-4">
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-cream">
            <Friend color={isLeader ? 'blue' : 'green'} className="size-11" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2">
              <span className="truncate font-display text-2xl">{profile.display_name}</span>
              <Badge tone={isLeader ? 'navy' : 'gray'}>{roleLabel(profile)}</Badge>
            </p>
            <p className="mt-0.5 text-sm text-navy/55">
              {[profile.phone, birthdayKo(profile.birthday) && `생일 ${birthdayKo(profile.birthday)}`].filter(Boolean).join(' · ') ||
                '내 정보를 채워 주세요'}
            </p>
          </div>
        </Card>
      )}

      <Card className="p-2">
        <LinkList items={myMenu} />
      </Card>

      <Card className="p-2">
        <LinkList items={accountMenu} />
      </Card>

      {/* 리더로 인증된 계정에만 보입니다. (데이터는 DB 권한(RLS)으로도 막혀 있어요) */}
      {isLeader && (
        <section>
          <p className="mb-2 px-2 text-xs font-semibold tracking-wide text-navy/45">리더 메뉴</p>
          <Card className="p-2">
            <LinkList items={leaderMenu} />
          </Card>
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          if (window.confirm('로그아웃할까요?')) void signOut()
        }}
        className="mx-auto mt-2 rounded-full px-4 py-2 text-sm text-navy/45 hover:bg-white"
      >
        로그아웃
      </button>
    </div>
  )
}

function LinkList({ items }: { items: NavItem[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.to}>
          <Link to={item.to} className="flex h-13 items-center gap-3 rounded-2xl px-3 hover:bg-cream/60">
            <Icon name={item.icon} className="size-5 text-navy/70" />
            <span className="flex-1">{item.label}</span>
            <Icon name="chevron" className="size-4 text-navy/30" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { Card, PageTitle } from '../components/ui'
import { leaderMenu, type NavItem } from '../components/nav'
import { useAuth } from '../auth/AuthProvider'

const memberLinks: NavItem[] = [
  { to: '/sarangbang', label: '사랑방', icon: 'people' },
  { to: '/prayers/me', label: '내 기도제목 모아 보기', icon: 'prayer' },
  { to: '/prayers/share', label: '기도제목 카드 공유', icon: 'share' },
  { to: '/settings', label: '설정', icon: 'sliders' },
]

export default function More() {
  const { isLeader } = useAuth()
  return (
    <>
      <PageTitle>더보기</PageTitle>
      <div className="flex flex-col gap-4">
        <Card className="p-2">
          <LinkList items={memberLinks} />
        </Card>
        {isLeader && (
          <div>
            <p className="mb-2 px-2 text-xs font-semibold tracking-wide text-navy/45">리더 메뉴</p>
            <Card className="p-2">
              <LinkList items={leaderMenu} />
            </Card>
          </div>
        )}
      </div>
    </>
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

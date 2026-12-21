import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './AuthProvider'
import { Friend } from '../components/Friend'
import { Card, Empty, PageTitle } from '../components/ui'

export function FullScreenLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Friend color="mustard" className="size-14 animate-bounce" />
    </div>
  )
}

/** 로그인해야 들어올 수 있는 화면. 임시 비밀번호면 비밀번호 변경 화면으로 보냅니다. */
export function RequireAuth() {
  const { status, profile } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullScreenLoading />
  if (status === 'signed-out') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (profile?.must_change_pin && location.pathname !== '/change-pin') {
    return <Navigate to="/change-pin" replace />
  }
  return <Outlet />
}

/** 리더 전용 화면. (화면에서 막는 것은 편의용이고, 실제 보호는 DB의 RLS가 합니다.) */
export function RequireLeader() {
  const { isLeader, status } = useAuth()
  if (status === 'loading') return <FullScreenLoading />
  if (!isLeader) {
    return (
      <>
        <PageTitle>리더 전용</PageTitle>
        <Card>
          <Empty color="coral" title="리더만 볼 수 있는 화면이에요" />
        </Card>
      </>
    )
  }
  return <Outlet />
}

/** 이미 로그인했으면 로그인 화면 대신 홈으로 */
export function RedirectIfSignedIn() {
  const { status } = useAuth()
  if (status === 'loading') return <FullScreenLoading />
  if (status === 'signed-in') return <Navigate to="/" replace />
  return <Outlet />
}

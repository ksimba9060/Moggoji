import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { logout } from '../lib/auth'
import { withGisu } from '../lib/format'

export type Profile = {
  id: string
  display_name: string
  /** 화면용 '이름 (기수)' */
  label: string
  role: 'member' | 'leader'
  leader_title: '목자' | '사랑장' | null
  birthday: string | null
  phone: string | null
  job: string | null
  hometown: string | null
  faith: string | null
  must_change_pin: boolean
}

type AuthState = {
  status: 'loading' | 'signed-out' | 'signed-in'
  session: Session | null
  profile: Profile | null
  isLeader: boolean
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
  /** 비활성화된 계정 등으로 로그아웃된 이유 */
  notice: string | null
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<AuthState['status']>('loading')
  const [notice, setNotice] = useState<string | null>(null)

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null)
      setStatus('signed-out')
      return
    }
    const { data, error } = await supabase.rpc('my_profile')
    if (error) {
      // 네트워크 오류 등: 세션은 유지하고 잠시 뒤 다시 시도할 수 있게 둡니다.
      console.error(error)
      setStatus('signed-in')
      return
    }
    if (!data) {
      // 세션은 있는데 목원 정보가 없음 = 비활성화되었거나 삭제됨
      setNotice('사용할 수 없는 계정이에요. 리더에게 문의해 주세요.')
      await logout()
      return
    }
    setNotice(null)
    const p = data as unknown as Omit<Profile, 'label'>
    setProfile({ ...p, label: withGisu(p.display_name, p.birthday) })
    setStatus('signed-in')
  }, [])

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session)
      void loadProfile(data.session)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // onAuthStateChange 콜백 안에서 바로 await 하지 않도록 다음 틱으로 넘깁니다.
        setTimeout(() => void loadProfile(s), 0)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const value = useMemo<AuthState>(
    () => ({
      status,
      session,
      profile,
      isLeader: profile?.role === 'leader',
      refreshProfile: () => loadProfile(session),
      signOut: async () => {
        await logout()
      },
      notice,
    }),
    [status, session, profile, loadProfile, notice],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth는 AuthProvider 안에서만 쓸 수 있어요.')
  return ctx
}

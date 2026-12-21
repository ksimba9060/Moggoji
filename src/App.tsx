import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { RedirectIfSignedIn, RequireAuth, RequireLeader } from './auth/guards'
import Home from './pages/Home'
import Login from './pages/Login'
import Join from './pages/Join'
import ChangePin from './pages/ChangePin'
import More from './pages/More'
import Settings from './pages/Settings'
import Placeholder from './pages/Placeholder'
import Members from './pages/leader/Members'

// GitHub Pages는 서버 라우팅을 지원하지 않으므로 HashRouter(/#/prayers)를 씁니다.
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<RedirectIfSignedIn />}>
          <Route path="/login" element={<Login />} />
          <Route path="/join" element={<Join />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="/change-pin" element={<ChangePin />} />

          <Route element={<Layout />}>
            <Route index element={<Home />} />

            {/* 모든 목원 */}
            <Route path="prayers" element={<Placeholder title="이번 주 기도제목" accent="mustard" stage={3} desc="주 선택, 작성·수정이 들어가요." />} />
            <Route path="prayers/me" element={<Placeholder title="내 기도제목 모아 보기" accent="mustard" stage={3} />} />
            <Route path="prayers/share" element={<Placeholder title="기도제목 카드 공유" accent="mustard" stage={6} desc="카드 이미지를 만들어 카톡으로 공유해요." />} />
            <Route path="events" element={<Placeholder title="목장 일정" accent="blue" stage={4} />} />
            <Route path="events/:id" element={<Placeholder title="일정 상세" accent="blue" stage={4} />} />
            <Route path="photos" element={<Placeholder title="사진첩" accent="coral" stage={4} />} />
            <Route path="sarangbang" element={<Placeholder title="사랑방" accent="green" stage={5} />} />
            <Route path="more" element={<More />} />
            <Route path="settings" element={<Settings />} />

            {/* 리더 전용 — 화면은 여기서 막고, 데이터는 DB의 RLS가 막습니다. */}
            <Route path="leader" element={<RequireLeader />}>
              <Route path="members" element={<Members />} />
              <Route path="visits" element={<Placeholder title="심방 일지" accent="coral" stage={5} leader />} />
              <Route path="events" element={<Placeholder title="일정 관리" accent="blue" stage={4} leader />} />
              <Route path="sarangbang" element={<Placeholder title="사랑방 편성" accent="green" stage={5} leader />} />
              <Route path="sync" element={<Placeholder title="구글 독스 동기화" accent="mustard" stage={6} leader />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </HashRouter>
  )
}

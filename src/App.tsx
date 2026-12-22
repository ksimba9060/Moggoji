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
import Prayers from './pages/prayers/Prayers'
import Events from './pages/events/Events'
import EventDetail from './pages/events/EventDetail'
import Photos from './pages/photos/Photos'
import SarangbangPage from './pages/sarangbang/Sarangbang'
import SarangbangManage from './pages/sarangbang/SarangbangManage'
import SarangTable from './pages/sarangbang/SarangTable'
import Visits from './pages/visits/Visits'
import VisitDetail from './pages/visits/VisitDetail'
import MyPrayers from './pages/prayers/MyPrayers'
import PrayerShare from './pages/prayers/PrayerShare'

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
            <Route path="prayers" element={<Prayers />} />
            <Route path="prayers/me" element={<MyPrayers />} />
            <Route path="events" element={<Events />} />
            <Route path="events/:id" element={<EventDetail />} />
            <Route path="photos" element={<Photos />} />
            <Route path="sarangbang" element={<SarangbangPage />} />
            <Route path="more" element={<More />} />
            <Route path="settings" element={<Settings />} />

            {/* 리더 전용 — 화면은 여기서 막고, 데이터는 DB의 RLS가 막습니다. */}
            <Route element={<RequireLeader />}>
              <Route path="prayers/share" element={<PrayerShare />} />
            </Route>
            <Route path="leader" element={<RequireLeader />}>
              <Route path="members" element={<Members />} />
              <Route path="visits" element={<Visits />} />
              <Route path="visits/:id" element={<VisitDetail />} />
              <Route path="events" element={<Navigate to="/events" replace />} />
              <Route path="sarangbang" element={<SarangbangManage />} />
              <Route path="sarangbang/table" element={<SarangTable />} />
              <Route path="sync" element={<Placeholder title="구글 독스 동기화" accent="mustard" />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </HashRouter>
  )
}

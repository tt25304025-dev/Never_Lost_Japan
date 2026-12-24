import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Loading, StatusPage } from "@/components/PageFrame";
import HomePage from "@/pages/HomePage";

const VideosPage = lazy(() => import("@/pages/VideosPage"));
const PdfsPage = lazy(() => import("@/pages/PdfsPage"));
const SearchPage = lazy(() => import("@/pages/SearchPage"));
const MediaDetailPage = lazy(() => import("@/pages/MediaDetailPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const AdminDashboardPage = lazy(() => import("@/pages/AdminDashboardPage"));
const ResourcePage = lazy(() => import("@/pages/ResourcePage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.ProfilePage })));
const BookmarksPage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.BookmarksPage })));
const HistoryPage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.HistoryPage })));
const ProgressPage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.ProgressPage })));
const MyCommentsPage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.MyCommentsPage })));
const AccountSettingsPage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.AccountSettingsPage })));
const SubmitResourcePage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.SubmitResourcePage })));
const MySubmissionsPage = lazy(() => import("@/pages/ProfilePages").then((m) => ({ default: m.MySubmissionsPage })));

export default function App() {
  return (
    <Suspense fallback={<Loading>Loading page…</Loading>}>
      <Routes>
        <Route path="/" element={<HomePage />} />

        {/* Video Library hierarchy */}
        <Route path="/videos" element={<VideosPage />} />
        <Route path="/videos/:code" element={<MediaDetailPage kind="video" />} />

        {/* PDF Library hierarchy */}
        <Route path="/pdf" element={<PdfsPage />} />
        <Route path="/pdf/:code" element={<MediaDetailPage kind="pdf" />} />

        {/* Global Search */}
        <Route path="/search" element={<SearchPage />} />

        {/* Personal Area */}
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/bookmarks" element={<BookmarksPage />} />
        <Route path="/profile/history" element={<HistoryPage />} />
        <Route path="/profile/progress" element={<ProgressPage />} />
        <Route path="/profile/comments" element={<MyCommentsPage />} />
        <Route path="/profile/settings" element={<AccountSettingsPage />} />
        <Route path="/profile/submit" element={<SubmitResourcePage />} />
        <Route path="/profile/submissions" element={<MySubmissionsPage />} />

        {/* Auth & Account Status */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/account" element={<DashboardPage />} />
        <Route path="/dashboard" element={<Navigate replace to="/account" />} />

        {/* Admin */}
        <Route path="/admin" element={<AdminDashboardPage />} />

        {/* Legacy compatibility redirects & detail routes */}
        <Route path="/library/pdfs" element={<Navigate replace to="/pdf" />} />
        <Route path="/japanese" element={<Navigate replace to="/videos" />} />
        <Route path="/japanese/nihongo-mori" element={<Navigate replace to="/videos" />} />
        <Route path="/japanese/nihongo-mori/jlpt-n1/*" element={<Navigate replace to="/videos?level=N1" />} />
        <Route path="/japanese/nihongo-mori/jlpt-n2/*" element={<Navigate replace to="/videos?level=N2" />} />
        <Route path="/japanese/nihongo-mori/jlpt-n3/*" element={<Navigate replace to="/videos?level=N3" />} />
        <Route path="/resources/:code" element={<ResourcePage />} />
        <Route path="/resources/:code/read" element={<MediaDetailPage kind="pdf" />} />
        <Route path="/resources/:code/watch" element={<MediaDetailPage kind="video" />} />

        <Route path="/403" element={<StatusPage forbidden />} />
        <Route path="*" element={<StatusPage />} />
      </Routes>
    </Suspense>
  );
}

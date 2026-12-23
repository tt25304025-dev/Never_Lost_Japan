import { lazy, Suspense } from "react";
import { Loading, StatusPage } from "@/components/PageFrame";
import { Route, Routes } from "react-router-dom";
import HomePage from "@/pages/HomePage";
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const SearchPage = lazy(() => import("@/pages/SearchPage"));
const PdfLibraryPage = lazy(() => import("@/pages/PdfLibraryPage"));
const AdminDashboardPage = lazy(() => import("@/pages/AdminDashboardPage"));
const JapanesePage = lazy(() => import("@/pages/JapanesePage"));
const NihongoMoriPage = lazy(() => import("@/pages/NihongoMoriPage"));
const JlptN1Page = lazy(() => import("@/pages/JlptN1Page"));
const JlptN2Page = lazy(() => import("@/pages/JlptN2Page"));
const JlptN3Page = lazy(() => import("@/pages/JlptN3Page"));
const JlptN1CoursePage = lazy(() => import("@/pages/JlptN1CoursePage"));
const JlptN2CoursePage = lazy(() => import("@/pages/JlptN2CoursePage"));
const JlptN3CoursePage = lazy(() => import("@/pages/JlptN3CoursePage"));
const JlptN1LessonPage = lazy(() => import("@/pages/JlptN1LessonPage"));
const JlptN2LessonPage = lazy(() => import("@/pages/JlptN2LessonPage"));
const JlptN3LessonPage = lazy(() => import("@/pages/JlptN3LessonPage"));
const LegacyChapterRedirectPage = lazy(() => import("@/pages/LegacyChapterRedirectPage"));

const ResourcePage = lazy(() => import("@/pages/ResourcePage"));
const ReaderPage = lazy(() => import("@/pages/ReaderPage"));

export default function App() {
  return (
    <Suspense fallback={<Loading>Loading page…</Loading>}>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/search" element={<SearchPage />} />
      <Route path="/library/pdfs" element={<PdfLibraryPage />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route path="/japanese" element={<JapanesePage />} />
      <Route path="/japanese/nihongo-mori" element={<NihongoMoriPage />} />
      <Route path="/japanese/nihongo-mori/jlpt-n1" element={<JlptN1Page />} />
      <Route path="/japanese/nihongo-mori/jlpt-n2" element={<JlptN2Page />} />
      <Route path="/japanese/nihongo-mori/jlpt-n3" element={<JlptN3Page />} />
      <Route
        path="/japanese/nihongo-mori/jlpt-n1/chapter/:id"
        element={<LegacyChapterRedirectPage />}
      />
      <Route
        path="/japanese/nihongo-mori/jlpt-n1/:courseSlug"
        element={<JlptN1CoursePage />}
      />
      <Route
        path="/japanese/nihongo-mori/jlpt-n2/:courseSlug"
        element={<JlptN2CoursePage />}
      />
      <Route
        path="/japanese/nihongo-mori/jlpt-n3/:courseSlug"
        element={<JlptN3CoursePage />}
      />
      <Route
        path="/japanese/nihongo-mori/jlpt-n1/:courseSlug/lesson/:lessonId"
        element={<JlptN1LessonPage />}
      />
      <Route
        path="/japanese/nihongo-mori/jlpt-n2/:courseSlug/lesson/:lessonId"
        element={<JlptN2LessonPage />}
      />
      <Route
        path="/japanese/nihongo-mori/jlpt-n3/:courseSlug/lesson/:lessonId"
        element={<JlptN3LessonPage />}
      />
      <Route path="/account" element={<DashboardPage />} />
      <Route path="/resources/:code" element={<ResourcePage />} />
      <Route path="/resources/:code/read" element={<ReaderPage operation="read" />} />
      <Route path="/resources/:code/watch" element={<ReaderPage operation="watch" />} />
      <Route path="/403" element={<StatusPage forbidden />} />
      <Route path="*" element={<StatusPage />} />
    </Routes>
    </Suspense>
  );
}
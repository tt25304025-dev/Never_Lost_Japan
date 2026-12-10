import { Route, Routes } from "react-router-dom";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import DashboardPage from "@/pages/DashboardPage";
import SearchPage from "@/pages/SearchPage";
import PdfLibraryPage from "@/pages/PdfLibraryPage";
import AdminDashboardPage from "@/pages/AdminDashboardPage";
import JapanesePage from "@/pages/JapanesePage";
import NihongoMoriPage from "@/pages/NihongoMoriPage";
import JlptN1Page from "@/pages/JlptN1Page";
import JlptN2Page from "@/pages/JlptN2Page";
import JlptN3Page from "@/pages/JlptN3Page";
import JlptN1CoursePage from "@/pages/JlptN1CoursePage";
import JlptN2CoursePage from "@/pages/JlptN2CoursePage";
import JlptN3CoursePage from "@/pages/JlptN3CoursePage";
import JlptN1LessonPage from "@/pages/JlptN1LessonPage";
import JlptN2LessonPage from "@/pages/JlptN2LessonPage";
import JlptN3LessonPage from "@/pages/JlptN3LessonPage";
import LegacyChapterRedirectPage from "@/pages/LegacyChapterRedirectPage";

export default function App() {
  return (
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
    </Routes>
  );
}
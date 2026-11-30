import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AboutValidationPage } from '@/pages/AboutValidationPage';
import { ExplainerPage } from '@/pages/ExplainerPage';
import { HomePage } from '@/pages/HomePage';
import { QuizPage } from '@/pages/QuizPage';
import { ShellPreviewPage } from '@/pages/ShellPreviewPage';
import { SubjectCatalogPage } from '@/pages/SubjectCatalogPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<SubjectCatalogPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/explainer/:slug" element={<ExplainerPage />} />
        <Route path="/shell-preview" element={<ShellPreviewPage />} />
        <Route path="/validation" element={<AboutValidationPage />} />
        <Route path="*" element={<HomePage />} />
      </Route>
    </Routes>
  );
}

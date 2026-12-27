import { Route, Routes } from 'react-router';
import { AppLayout } from './components/layout/AppLayout';
import { PageHeader } from './components/layout/PageHeader';
import { ButtonLink } from './components/ui/Button';
import { useAuth } from './features/auth/auth-context';
import { LoginScreen } from './features/auth/LoginScreen';
import { CommunityPage } from './features/community/CommunityPage';
import { HomePage } from './features/home/HomePage';
import { PatientsPage } from './features/patients/PatientsPage';
import { PlannerPage } from './features/planner/PlannerPage';
import { ReleaseNotesPage } from './features/releases/ReleaseNotesPage';
import { RitePage } from './features/rite/RitePage';
import { RiteStepsPage } from './features/rite/RiteStepsPage';
import { SchedulePage } from './features/schedule/SchedulePage';
import { SettingsPage } from './features/settings/SettingsPage';

/** Trasy aplikacji. Adresy są takie jak w wersji 3.x (zakładki użytkowników) i na liście PAGES w backendzie. */
export function App() {
  const { community } = useAuth();
  // Ukrycie ekranów to tylko wygoda – dostępu do danych pilnuje backend przy każdym żądaniu.
  if (!community) return <LoginScreen />;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/Kalendarz" element={<SchedulePage />} />
        <Route path="/Planner" element={<PlannerPage />} />
        <Route path="/Chorzy" element={<PatientsPage />} />
        <Route path="/Obrzed" element={<RitePage />} />
        <Route path="/ObrzedKroki" element={<RiteStepsPage />} />
        <Route path="/Wspolnota" element={<CommunityPage />} />
        <Route path="/Ustawienia" element={<SettingsPage />} />
        <Route path="/ReleaseNotes" element={<ReleaseNotesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function NotFoundPage() {
  return (
    <div className="main">
      <PageHeader title="Nie ma takiej strony" description="Adres mógł się zmienić." />
      <div>
        <ButtonLink to="/">Strona główna</ButtonLink>
      </div>
    </div>
  );
}

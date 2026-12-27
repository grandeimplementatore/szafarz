import { useState } from 'react';
import { enterSettings, getSettings, leaveSettings } from '../../api/endpoints';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ResourceView } from '../../components/ui/States';
import { useToast } from '../../components/ui/toast-context';
import { useResource } from '../../hooks/useResource';
import { useAuth } from '../auth/auth-context';
import { PasswordForm } from '../auth/PasswordForm';
import { AuditLog } from './AuditLog';
import { DistrictsSection } from './DistrictsSection';
import { MinistersSection } from './MinistersSection';
import { PrivacySection } from './PrivacySection';
import { TermsSection } from './TermsSection';

export function SettingsPage() {
  const { settings, refresh } = useAuth();
  const leave = async () => {
    // Stan logowania i tak odczytujemy z serwera, więc błąd wyjścia będzie widoczny jako dalszy dostęp.
    await leaveSettings().catch(() => undefined);
    await refresh();
  };
  return (
    <div className="main">
      <PageHeader
        title="Ustawienia"
        description="Szafarze, osiedla i terminy harmonogramu"
        actions={
          settings && (
            <Button variant="secondary" onClick={() => void leave()}>
              Wyjdź z ustawień
            </Button>
          )
        }
      />
      {settings ? (
        <SettingsContent />
      ) : (
        <Card title="Wejście do ustawień">
          <p>Ta część ma osobne hasło. Wejście jest ważne 8 godzin.</p>
          <PasswordForm label="Hasło do ustawień" submit={enterSettings} />
        </Card>
      )}
    </div>
  );
}

function SettingsContent() {
  const resource = useResource(getSettings);
  const showToast = useToast();
  // Zmiana klucza wczytuje log od nowa, żeby po każdym zapisie było widać nowy wpis.
  const [logVersion, setLogVersion] = useState(0);
  const onChanged = (message: string) => {
    showToast(message);
    setLogVersion((version) => version + 1);
    void resource.reload();
  };
  return (
    <ResourceView resource={resource}>
      {(overview) => (
        <>
          <MinistersSection ministers={overview.ministers} onChanged={onChanged} />
          <DistrictsSection districts={overview.districts} onChanged={onChanged} />
          <TermsSection overview={overview} onChanged={onChanged} />
          <PrivacySection overview={overview} onChanged={onChanged} />
          <AuditLog key={logVersion} />
        </>
      )}
    </ResourceView>
  );
}

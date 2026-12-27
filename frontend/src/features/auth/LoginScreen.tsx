import { logIn } from '../../api/endpoints';
import { APP_NAME, PARISH_NAME } from '../../content/parish';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PasswordForm } from './PasswordForm';

export function LoginScreen() {
  useDocumentTitle('Logowanie');
  return (
    <main className="login">
      <div className="card login__card">
        <img className="login__logo" src="/img/icon-192.png" alt="" width="56" height="56" />
        <div>
          <h1 className="card__title">{APP_NAME}</h1>
          <p className="muted">{PARISH_NAME}</p>
        </div>
        <p>To urządzenie zapamięta logowanie – hasło podajesz tylko raz.</p>
        <PasswordForm label="Hasło wspólnoty" submit={logIn} />
      </div>
    </main>
  );
}

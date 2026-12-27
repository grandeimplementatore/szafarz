import { type SyntheticEvent, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';
import { useAction } from '../../hooks/useAction';
import { useAuth } from './auth-context';

interface PasswordFormProps {
  label: string;
  submit: (password: string) => Promise<unknown>;
}

/** Formularz hasła wspólny dla logowania i wejścia do Ustawień. */
export function PasswordForm({ label, submit }: PasswordFormProps) {
  const { refresh } = useAuth();
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState('');

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    void run(async () => {
      await submit(password);
      await refresh();
    });
  };

  return (
    <form className="form" onSubmit={onSubmit}>
      <TextField
        label={label}
        type="password"
        autoComplete="current-password"
        required
        maxLength={200}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
        }}
      />
      {error !== null && <Notice kind="error">{error}</Notice>}
      <Button type="submit" busy={busy}>
        Wejdź
      </Button>
    </form>
  );
}

import { useState } from 'react';
import { setNamesHidden, setRetention } from '../../api/endpoints';
import type { Message, SettingsOverview } from '../../api/types';
import { Card } from '../../components/ui/Card';
import { SelectField } from '../../components/ui/Field';
import { Notice } from '../../components/ui/Notice';
import { useAction } from '../../hooks/useAction';
import { SettingsDialog } from './SettingsDialog';

const RETENTION_OPTIONS = [6, 12, 24, 36];

interface PrivacySectionProps {
  overview: SettingsOverview;
  onChanged: (message: string) => void;
}

export function PrivacySection({ overview, onChanged }: PrivacySectionProps) {
  const { busy, error, run } = useAction();
  const [shorterRetention, setShorterRetention] = useState<number | null>(null);
  const save = (action: () => Promise<Message>) => {
    void run(async () => {
      onChanged((await action()).message);
    });
  };
  return (
    <Card title="Prywatność">
      <label className="checkbox">
        <input
          type="checkbox"
          className="checkbox__input"
          checked={overview.names_hidden}
          disabled={busy}
          onChange={(event) => {
            const { checked } = event.target;
            save(() => setNamesHidden(checked));
          }}
        />
        <span>
          <strong>Domyślnie ukrywaj nazwiska chorych</strong>
          <span className="checkbox__hint">
            Na liście chorych i w Plannerze nazwiska będą zasłonięte, dopóki ktoś nie wybierze „Odkryj
            nazwiska”.
          </span>
        </span>
      </label>
      <SelectField
        label="Przechowuj log i historię zmian przez"
        value={overview.retention_months}
        disabled={busy}
        onChange={(event) => {
          const months = Number(event.target.value);
          // Skrócenie okresu od razu usuwa starsze wpisy, więc wymaga potwierdzenia.
          if (months < overview.retention_months) setShorterRetention(months);
          else save(() => setRetention(months));
        }}
      >
        {RETENTION_OPTIONS.map((months) => (
          <option key={months} value={months}>
            {months} miesięcy{months === 12 ? ' (zalecane)' : ''}
          </option>
        ))}
      </SelectField>
      <p className="muted">
        Starsze wpisy są usuwane raz na dobę. Okres warto uzgodnić z proboszczem i inspektorem ochrony danych
        archidiecezji.
      </p>
      {error !== null && <Notice kind="error">{error}</Notice>}
      {shorterRetention !== null && (
        <SettingsDialog
          title="Skrócić okres przechowywania?"
          deleteLabel="Skróć i usuń starsze wpisy"
          submit={() => setRetention(shorterRetention)}
          onChanged={onChanged}
          onClose={() => {
            setShorterRetention(null);
          }}
        >
          <p>
            Wpisy logu i historii starsze niż {shorterRetention} miesięcy zostaną od razu usunięte. Tej
            operacji nie można cofnąć.
          </p>
        </SettingsDialog>
      )}
    </Card>
  );
}

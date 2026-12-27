import { useState } from 'react';
import { getSchedule } from '../../api/endpoints';
import type { Assignment, Schedule, Term } from '../../api/types';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { SelectField } from '../../components/ui/Field';
import { EmptyState, ResourceView } from '../../components/ui/States';
import { useToast } from '../../components/ui/toast-context';
import { SCHEDULE_NOTES, SCHEDULE_SOURCE } from '../../content/parish';
import { type Resource, useResource } from '../../hooks/useResource';
import { formatMonth, formatNumeric } from '../../lib/dates';
import { groupByMonth } from '../../lib/schedule';
import { plural } from '../../lib/text';
import { AssignmentDialog } from './AssignmentDialog';
import { MinisterSummary } from './MinisterSummary';
import { RecentChanges } from './RecentChanges';
import { TermRow } from './TermRow';

/** Wartości filtra terminów; każda inna to data konkretnego terminu. */
const UPCOMING = 'upcoming';
const ALL = 'all';

export function SchedulePage() {
  const resource = useResource(getSchedule);
  return (
    <div className="main">
      <PageHeader title="Harmonogram" description="Odwiedziny chorych i przydział szafarzy do osiedli" />
      <ResourceView resource={resource}>
        {(schedule) => <ScheduleView schedule={schedule} reload={resource.reload} />}
      </ResourceView>
    </div>
  );
}

interface ScheduleViewProps {
  schedule: Schedule;
  reload: Resource<Schedule>['reload'];
}

function ScheduleView({ schedule, reload }: ScheduleViewProps) {
  const showToast = useToast();
  const [period, setPeriod] = useState(UPCOMING);
  const [minister, setMinister] = useState('');
  const [edited, setEdited] = useState<{ term: Term; assignment: Assignment } | null>(null);

  const { today, terms } = schedule;
  const nextDate = terms.find((term) => term.date >= today)?.date;
  const inPeriod = (term: Term) => {
    if (period === ALL) return true;
    return period === UPCOMING ? term.date >= today : term.date === period;
  };
  const visible = terms.filter(
    (term) => inPeriod(term) && (minister === '' || term.assignments.some((a) => a.current === minister)),
  );
  const serving = terms.flatMap((term) => term.assignments.flatMap((a) => a.current ?? []));
  const names = [...new Set(serving)].sort((a, b) => a.localeCompare(b, 'pl'));

  // Także po anulowaniu: gdy zapis odrzucono z powodu cudzej zmiany, strona ma pokazać aktualny przydział.
  const closeDialog = () => {
    setEdited(null);
    void reload();
  };

  return (
    <div className="columns">
      <div className="columns__main">
        <Card title="Pokaż">
          <div className="form__grid">
            <SelectField
              label="Szafarz"
              value={minister}
              onChange={(event) => {
                setMinister(event.target.value);
              }}
            >
              <option value="">Wszyscy szafarze</option>
              {names.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
            <SelectField
              label="Termin"
              value={period}
              onChange={(event) => {
                setPeriod(event.target.value);
              }}
            >
              <option value={UPCOMING}>Nadchodzące terminy</option>
              <option value={ALL}>Cały harmonogram</option>
              {terms.map((term) => (
                <option key={term.date} value={term.date}>
                  {formatNumeric(term.date)} · {term.name}
                </option>
              ))}
            </SelectField>
          </div>
          <p className="muted" role="status">
            {plural(visible.length, 'termin', 'terminy', 'terminów')} na liście. Wybierz nazwisko w terminie,
            aby zmienić szafarza.
          </p>
        </Card>

        {visible.length === 0 && (
          <EmptyState>
            Brak terminów dla wybranych filtrów.
            <Button
              variant="secondary"
              onClick={() => {
                setPeriod(UPCOMING);
                setMinister('');
              }}
            >
              Wyczyść filtry
            </Button>
          </EmptyState>
        )}
        {groupByMonth(visible).map((group) => (
          <section key={group.month} className="month">
            <h2 className="section-title">{formatMonth(`${group.month}-01`)}</h2>
            {group.terms.map((term) => (
              <TermRow
                key={term.date}
                term={term}
                isNext={term.date === nextDate}
                isPast={term.date < today}
                highlighted={minister}
                onEdit={(assignment) => {
                  setEdited({ term, assignment });
                }}
              />
            ))}
          </section>
        ))}
        <p className="muted">{SCHEDULE_SOURCE}</p>
      </div>

      <div className="columns__side">
        {minister !== '' && <MinisterSummary schedule={schedule} minister={minister} />}
        <RecentChanges schedule={schedule} />
        <Card title="Uwagi">
          <ul className="bullets">
            {SCHEDULE_NOTES.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Card>
        <ButtonLink to="/Planner" variant="secondary">
          Przejdź do Plannera
        </ButtonLink>
      </div>

      {edited !== null && (
        <AssignmentDialog
          term={edited.term}
          assignment={edited.assignment}
          ministers={schedule.ministers}
          onClose={closeDialog}
          onSaved={() => {
            showToast('Zapisano zmianę szafarza');
            closeDialog();
          }}
        />
      )}
    </div>
  );
}

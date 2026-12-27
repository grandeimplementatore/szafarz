import type { Schedule } from '../../api/types';
import { Card } from '../../components/ui/Card';
import { formatShort } from '../../lib/dates';
import { plural } from '../../lib/text';

/** Podsumowanie posługi wybranego szafarza. */
export function MinisterSummary({ schedule, minister }: { schedule: Schedule; minister: string }) {
  const service = schedule.terms.flatMap((term) =>
    term.assignments
      .filter((a) => a.current === minister)
      .map((a) => ({ date: term.date, district: a.district })),
  );
  const upcoming = service.filter(({ date }) => date >= schedule.today);
  const next = upcoming[0];
  const counts = schedule.districts.map(({ code }) => ({
    code,
    count: service.filter(({ district }) => district === code).length,
  }));
  const max = Math.max(1, ...counts.map(({ count }) => count));
  return (
    <Card title={minister}>
      <dl className="definition-rows">
        <div>
          <dt>Najbliższa wizyta</dt>
          <dd>{next === undefined ? 'brak' : `${formatShort(next.date)}, os. ${next.district}`}</dd>
        </div>
        <div>
          <dt>Przed nami</dt>
          <dd>{plural(upcoming.length, 'wizyta', 'wizyty', 'wizyt')}</dd>
        </div>
        <div>
          <dt>W całym harmonogramie</dt>
          <dd>{plural(service.length, 'wizyta', 'wizyty', 'wizyt')}</dd>
        </div>
      </dl>
      <div className="bars">
        {counts.map(({ code, count }) => (
          <div key={code} className="bar">
            <span>{code}</span>
            <progress className="bar__meter" value={count} max={max} aria-label={`Osiedle ${code}`} />
            <span>{count}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

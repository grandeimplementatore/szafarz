import { RefreshCw } from 'lucide-react';
import type { Assignment, Term } from '../../api/types';
import { formatLong, formatShort, parseIso } from '../../lib/dates';

interface TermRowProps {
  term: Term;
  isNext: boolean;
  isPast: boolean;
  /** Nazwisko szafarza do wyróżnienia; pusty tekst – żadne. */
  highlighted: string;
  onEdit: (assignment: Assignment) => void;
}

/** Jeden termin harmonogramu z szafarzami poszczególnych osiedli. Minionych terminów nie można zmieniać. */
export function TermRow({ term, isNext, isPast, highlighted, onEdit }: TermRowProps) {
  return (
    <article className={`term ${isNext ? 'term--next' : ''}`} aria-label={formatLong(term.date, true)}>
      <div className="term__date">
        <span className="term__day" aria-hidden>
          {parseIso(term.date).day}
        </span>
        <div>
          <strong>{formatShort(term.date)}</strong>
          <p className="muted">{term.name}</p>
          {isNext && <span className="badge">najbliższy</span>}
          {isPast && <span className="badge">miniony</span>}
        </div>
      </div>
      <div className="term__cells">
        {term.assignments.map((assignment) => (
          <AssignmentCell
            key={assignment.district}
            assignment={assignment}
            selected={highlighted !== '' && assignment.current === highlighted}
            {...(isPast
              ? {}
              : {
                  onEdit: () => {
                    onEdit(assignment);
                  },
                })}
          />
        ))}
      </div>
    </article>
  );
}

interface AssignmentCellProps {
  assignment: Assignment;
  selected: boolean;
  onEdit?: () => void;
}

function AssignmentCell({ assignment, selected, onEdit }: AssignmentCellProps) {
  const { district, current, changed } = assignment;
  const className = [
    'assignment',
    changed ? 'assignment--changed' : '',
    selected ? 'assignment--selected' : '',
  ].join(' ');
  const content = (
    <>
      <span className="assignment__label">
        Osiedle {district}
        {changed && (
          <>
            {' '}
            <RefreshCw aria-hidden /> zamiana
          </>
        )}
      </span>
      <span className="assignment__name">{current ?? 'brak szafarza'}</span>
    </>
  );
  if (onEdit === undefined) return <div className={className}>{content}</div>;
  return (
    <button type="button" className={className} onClick={onEdit}>
      {content}
    </button>
  );
}

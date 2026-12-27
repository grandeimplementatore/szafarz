import { PageHeader } from '../../components/layout/PageHeader';
import releaseNotes from '../../content/releaseNotes.json';
import { formatNumeric } from '../../lib/dates';

/** Historia zmian językiem użytkownika. Ten sam plik JSON jest źródłem Dokumentu Zmian Biznesowych (Word). */
export function ReleaseNotesPage() {
  return (
    <div className="main">
      <PageHeader title="Release Notes" description="Co i kiedy zmieniło się w aplikacji" />
      {releaseNotes.map((release) => (
        <article key={release.version} className="card">
          <div>
            <p className="muted">
              Wersja {release.version} · {formatNumeric(release.date)}
            </p>
            <h2 className="card__title">{release.title}</h2>
          </div>
          <ul className="bullets">
            {release.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

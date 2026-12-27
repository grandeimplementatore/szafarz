import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Church,
  HeartHandshake,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react';
import { useCallback } from 'react';
import { Link } from 'react-router';
import { getReadings, getSchedule, getVisits } from '../../api/endpoints';
import type { Schedule, Visit } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ResourceView } from '../../components/ui/States';
import { APP_NAME, ARCHDIOCESE, PARISH_NAME } from '../../content/parish';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useResource } from '../../hooks/useResource';
import { formatLong, todayIso } from '../../lib/dates';
import { getLiturgicalDay } from '../../lib/liturgy';
import { findTerm, ministerFor } from '../../lib/schedule';
import { patientsCount } from '../../lib/text';

const TILES = [
  {
    to: '/Kalendarz',
    title: 'Harmonogram',
    text: 'Terminy odwiedzin i przydział szafarzy.',
    icon: CalendarDays,
  },
  { to: '/Planner', title: 'Planner wizyt', text: 'Chorzy na najbliższą niedzielę.', icon: CalendarPlus },
  { to: '/Chorzy', title: 'Nasi Chorzy', text: 'Osoby przyjmujące Komunię w domu.', icon: HeartHandshake },
  { to: '/Obrzed', title: 'Obrzęd Komunii\u00a0Świętej', text: 'Przebieg obrzędu i modlitwy.', icon: Church },
  { to: '/Wspolnota', title: 'Nasza Wspólnota', text: 'Kim jesteśmy i kiedy się spotykamy.', icon: Users },
  { to: '/Ustawienia', title: 'Ustawienia', text: 'Szafarze, osiedla i terminy.', icon: Settings },
  { to: '/ReleaseNotes', title: 'Release Notes', text: 'Co zmieniło się w aplikacji.', icon: ScrollText },
];

const loadNearestVisits = async () => {
  const [schedule, visits] = await Promise.all([getSchedule(), getVisits()]);
  return { schedule, visits };
};

export function HomePage() {
  useDocumentTitle('Strona główna');
  const nearest = useResource(loadNearestVisits);
  return (
    <>
      <div className="hero">
        <h1 className="hero__title">{APP_NAME}</h1>
        <p>{PARISH_NAME}</p>
        <p>{ARCHDIOCESE}</p>
      </div>
      <div className="main">
        <div className="columns">
          <section className="columns__main" aria-labelledby="posluga">
            <h2 id="posluga" className="section-title">
              Twoja posługa
            </h2>
            <div className="tiles">
              {TILES.map(({ to, title, text, icon: Icon }) => (
                <Link key={to} to={to} className="tile">
                  <span className="tile__icon">
                    <Icon aria-hidden />
                  </span>
                  <h3 className="tile__title">{title}</h3>
                  <span className="muted">{text}</span>
                </Link>
              ))}
            </div>
          </section>
          <div className="columns__side">
            <Card title="Najbliższe wizyty">
              <ResourceView resource={nearest}>
                {({ schedule, visits }) => <NearestVisits schedule={schedule} visits={visits} />}
              </ResourceView>
            </Card>
            <TodaysReadings />
          </div>
        </div>
      </div>
    </>
  );
}

function NearestVisits({ schedule, visits }: { schedule: Schedule; visits: Visit[] }) {
  const date = schedule.planning_date;
  if (date === null) return <EmptyState>Brak kolejnych niedziel w harmonogramie.</EmptyState>;
  return (
    <>
      <div>
        <strong>{formatLong(date)}</strong>
        <p className="muted">{findTerm(schedule, date)?.name}</p>
      </div>
      <div className="rows">
        {schedule.districts.map(({ code }) => (
          <Link key={code} to={`/Planner?osiedle=${encodeURIComponent(code)}`} className="row row--link">
            <span className="badge">{code}</span>
            <span className="row__main">
              <span className="row__title">{ministerFor(schedule, date, code)}</span>
              <span className="muted">{patientsCount(visits.filter((v) => v.district === code).length)}</span>
            </span>
            <ChevronRight aria-hidden />
          </Link>
        ))}
      </div>
      <ButtonLink to="/Planner">Zaplanuj wizyty</ButtonLink>
    </>
  );
}

function TodaysReadings() {
  const today = todayIso();
  const readings = useResource(useCallback(() => getReadings(today), [today]));
  const day = getLiturgicalDay(today);
  return (
    <Card title="Słowo na dziś">
      <div>
        <strong>{formatLong(today, true)}</strong>
        <p className="readings__day">
          <span className={`liturgical-dot liturgical-dot--${day.color}`} aria-hidden />
          {day.name}
        </p>
      </div>
      <ResourceView resource={readings}>
        {(data) => (
          <>
            {data.quote !== '' && (
              <figure>
                <blockquote className="readings__quote">„{data.quote}”</blockquote>
                <figcaption className="muted">{data.quote_reference}</figcaption>
              </figure>
            )}
            {data.rows.length > 0 ? (
              <dl className="definition-rows">
                {data.rows.map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.reference}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>Czytania na ten dzień są w serwisie Archidiecezji Katowickiej.</p>
            )}
            <a className="button button--secondary" href={data.url} target="_blank" rel="noopener noreferrer">
              <BookOpen aria-hidden />
              Otwórz czytania
            </a>
            <p className="muted">Źródło: Archidiecezja Katowicka, „Słowo na dzisiaj”</p>
          </>
        )}
      </ResourceView>
    </Card>
  );
}

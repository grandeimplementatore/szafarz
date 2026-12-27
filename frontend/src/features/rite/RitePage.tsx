import { ListOrdered } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chips } from '../../components/ui/Chips';
import { Notice } from '../../components/ui/Notice';
import { RITE_SOURCE, VISIT_PREPARATION } from '../../content/parish';
import { RITES } from '../../content/rites';
import { LargeTextButton } from './LargeTextButton';
import { RiteText } from './RiteText';

const RITE_OPTIONS = RITES.map((rite) => ({ value: rite.id, label: rite.label }));

export function RitePage() {
  const [riteId, setRiteId] = useState(RITES[0]?.id ?? '');
  const [large, setLarge] = useState(false);
  const rite = RITES.find((r) => r.id === riteId);
  return (
    <div className="main">
      <PageHeader
        title="Obrzęd Komunii Świętej"
        description="Komunia chorych udzielana przez nadzwyczajnego szafarza"
      />
      <div className="page-header">
        <Chips label="Obrzęd" selected={riteId} onSelect={setRiteId} options={RITE_OPTIONS} />
        <div className="form__actions">
          <LargeTextButton
            large={large}
            onToggle={() => {
              setLarge(!large);
            }}
          />
          <ButtonLink to={`/ObrzedKroki?obrzed=${riteId}`}>
            <ListOrdered aria-hidden />
            Krok po kroku
          </ButtonLink>
        </div>
      </div>
      <div className="columns">
        {rite !== undefined && (
          <Card title={rite.title}>
            {rite.intro !== '' && <Notice>{rite.intro}</Notice>}
            <ol className="rite">
              {rite.steps.map((step, index) => (
                <li key={step.section + step.title} className="rite__step">
                  <span className="rite__number" aria-hidden>
                    {index + 1}
                  </span>
                  <div className="rite__body">
                    <div>
                      {step.section !== step.title && <p className="eyebrow">{step.section}</p>}
                      <h3 className="rite__step-title">{step.title}</h3>
                    </div>
                    <RiteText blocks={step.blocks} large={large} />
                  </div>
                </li>
              ))}
            </ol>
            <p className="muted">{RITE_SOURCE}</p>
          </Card>
        )}
        <div className="columns__side">
          <Card title="Przygotowanie do wizyty">
            <Notice>{VISIT_PREPARATION.parish}</Notice>
            <ul className="bullets">
              {VISIT_PREPARATION.practices.map((practice) => (
                <li key={practice}>{practice}</li>
              ))}
            </ul>
            <p className="muted">{VISIT_PREPARATION.note}</p>
          </Card>
          <Card title="Jak czytać">
            <div className="rite-text">
              <p>
                <span className="rite-text__speaker rite-text__speaker--minister">Szafarz</span> słowa
                szafarza
              </p>
              <p>
                <span className="rite-text__speaker">Chory, wszyscy</span> odpowiedzi
              </p>
              <p className="rite-text__rubric">Tekst pochyły – wskazania, nie czyta się ich na głos.</p>
              <p className="rite-text__alternative">Albo: tekst do wyboru</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

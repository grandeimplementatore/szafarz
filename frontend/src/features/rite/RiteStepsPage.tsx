import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { type Rite, RITES } from '../../content/rites';
import { plural } from '../../lib/text';
import { LargeTextButton } from './LargeTextButton';
import { RiteText } from './RiteText';

/** Prowadzenie przez obrzęd po jednym kroku na ekranie – do użycia przy chorym. */
export function RiteStepsPage() {
  const [params, setParams] = useSearchParams();
  const rite = RITES.find((r) => r.id === params.get('obrzed'));
  return (
    <div className="main">
      <div className="steps">
        {rite === undefined ? (
          <>
            <PageHeader
              title="Krok po kroku"
              description="Wybierz obrzęd. Na ekranie będzie zawsze jeden krok."
            />
            {RITES.map((r) => (
              <Card key={r.id} title={r.label}>
                <p>{r.intro || r.title}</p>
                <p className="muted">{plural(r.steps.length, 'krok', 'kroki', 'kroków')}</p>
                <Button
                  onClick={() => {
                    setParams({ obrzed: r.id });
                  }}
                >
                  Rozpocznij: {r.label}
                </Button>
              </Card>
            ))}
          </>
        ) : (
          <RiteSteps
            key={rite.id}
            rite={rite}
            onLeave={() => {
              setParams({});
            }}
          />
        )}
      </div>
    </div>
  );
}

function RiteSteps({ rite, onLeave }: { rite: Rite; onLeave: () => void }) {
  // Indeks równy liczbie kroków oznacza zakończony obrzęd.
  const [index, setIndex] = useState(0);
  const [large, setLarge] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = rite.steps[index];
  const next = rite.steps[index + 1];

  // Nowy krok zaczyna się od góry ekranu, a czytnik ekranu odczytuje jego tytuł.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  if (step === undefined) {
    return (
      <>
        <PageHeader title="Obrzęd zakończony" description="Niech Pan wynagrodzi Twoją posługę." />
        <div className="form__actions">
          <Button onClick={onLeave}>Wybierz obrzęd</Button>
          <ButtonLink to="/" variant="secondary">
            Strona główna
          </ButtonLink>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={rite.label}
        description={`Krok ${index + 1} z ${rite.steps.length}`}
        actions={
          <LargeTextButton
            large={large}
            onToggle={() => {
              setLarge(!large);
            }}
          />
        }
      />
      <progress
        className="steps__progress"
        value={index + 1}
        max={rite.steps.length}
        aria-label="Postęp obrzędu"
      />
      <div className="card">
        <div>
          {step.section !== step.title && <p className="eyebrow">{step.section}</p>}
          <h2 className="card__title" ref={heading} tabIndex={-1}>
            {step.title}
          </h2>
        </div>
        <RiteText blocks={step.blocks} large={large} />
      </div>
      <p className="muted">Dalej: {next?.title ?? 'zakończenie obrzędu'}</p>
      <div className="steps__nav">
        <Button
          variant="secondary"
          onClick={() => {
            if (index === 0) onLeave();
            else setIndex(index - 1);
          }}
        >
          <ChevronLeft aria-hidden />
          {index === 0 ? 'Zmień obrzęd' : 'Wstecz'}
        </Button>
        <Button
          onClick={() => {
            setIndex(index + 1);
          }}
        >
          {next === undefined ? 'Zakończ' : 'Dalej'}
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </>
  );
}

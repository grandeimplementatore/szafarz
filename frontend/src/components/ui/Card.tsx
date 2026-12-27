import { type ReactNode, useId } from 'react';

interface CardProps {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** Podstawowa powierzchnia treści: nazwana sekcja z nagłówkiem i miejscem na przyciski. */
export function Card({ title, actions, children }: CardProps) {
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__header">
        <h2 id={titleId} className="card__title">
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

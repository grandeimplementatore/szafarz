import type { ReactNode } from 'react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

/** Tytuł ekranu (jedyny nagłówek h1). */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  useDocumentTitle(title);
  return (
    <div className="page-header">
      <div>
        <h1 className="page-header__title">{title}</h1>
        <p className="muted">{description}</p>
      </div>
      {actions}
    </div>
  );
}

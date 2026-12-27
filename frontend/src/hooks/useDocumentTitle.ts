import { useEffect } from 'react';

/** Tytuł karty przeglądarki – czytniki ekranu odczytują go po zmianie strony. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} – Wspólnota Szafarzy`;
  }, [title]);
}

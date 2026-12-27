import { useState } from 'react';

const PAGE_SIZE = 20;

/** Długie listy w Ustawieniach pokazujemy po 20 pozycji. */
export function usePaging<T>(items: readonly T[]) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  return {
    shown: items.slice(0, limit),
    hasMore: items.length > limit,
    showMore: () => {
      setLimit(limit + PAGE_SIZE);
    },
  };
}

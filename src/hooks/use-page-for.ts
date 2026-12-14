import { useCallback, useState } from "react";

/** Página actual; vuelve a 1 en el mismo render en que cambian los filtros, sin pedir de más. */
export function usePageFor(filtersKey: string) {
  const [state, setState] = useState({ filtersKey, page: 1 });
  if (state.filtersKey !== filtersKey) setState({ filtersKey, page: 1 });

  const setPage = useCallback((next: number | ((page: number) => number)) => {
    setState((current) => ({ ...current, page: typeof next === "function" ? next(current.page) : next }));
  }, []);

  return [state.filtersKey === filtersKey ? state.page : 1, setPage] as const;
}

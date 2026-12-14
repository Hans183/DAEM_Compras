import type { QueryClient } from "@tanstack/react-query";

type Row = { id: string };
type Page = { items: Row[]; totalItems: number };

const isPage = (data: unknown): data is Page => Array.isArray((data as Page | null)?.items);

/** Quita una fila de una lista (paginada o no). Cualquier otra cosa vuelve igual. */
export function removeById<D>(data: D, id: string): D {
  if (Array.isArray(data)) return data.filter((row: Row) => row.id !== id) as D;
  if (!isPage(data) || !data.items.some((row) => row.id === id)) return data;
  return { ...data, items: data.items.filter((row) => row.id !== id), totalItems: data.totalItems - 1 };
}

/** Devuelve a su lugar la fila que estaba en `snapshot`, sin deshacer otros cambios de `data`. */
export function restoreById<D>(data: D, snapshot: D, id: string): D {
  const rows = (value: unknown): Row[] | null => (Array.isArray(value) ? value : isPage(value) ? value.items : null);
  const current = rows(data);
  const previous = rows(snapshot);
  const index = previous?.findIndex((row) => row.id === id) ?? -1;
  if (!current || !previous || index === -1 || current.some((row) => row.id === id)) return data;

  const items = [...current.slice(0, index), previous[index], ...current.slice(index)];
  return (Array.isArray(data) ? items : { ...data, items, totalItems: (data as Page).totalItems + 1 }) as D;
}

/** Aplica el cambio en pantalla antes de que el servidor responda; si falla, revierte solo ese cambio. */
export async function runOptimistic<D>(
  client: QueryClient,
  queryName: string,
  apply: (data: D) => D,
  revert: (current: D, snapshot: D) => D,
  action: () => Promise<unknown>,
): Promise<void> {
  const filters = { queryKey: [queryName] };
  // Una respuesta en camino con los datos viejos desharía el cambio
  await client.cancelQueries(filters);
  const snapshots = client.getQueriesData<D>(filters);
  for (const [key, data] of snapshots) {
    if (data !== undefined) client.setQueryData<D>(key, apply(data));
  }

  try {
    await action();
  } catch (error) {
    for (const [key, snapshot] of snapshots) {
      if (snapshot === undefined) continue;
      client.setQueryData<D>(key, (current) => (current === undefined ? current : revert(current, snapshot)));
    }
    throw error;
  }
}

export function removeOptimistically(
  client: QueryClient,
  queryName: string,
  id: string,
  action: () => Promise<unknown>,
): Promise<void> {
  return runOptimistic<unknown>(
    client,
    queryName,
    (data) => removeById(data, id),
    (current, snapshot) => restoreById(current, snapshot, id),
    action,
  );
}

/** Cambia campos de una fila en pantalla; si falla, devuelve solo esos campos. */
export function patchOptimistically(
  client: QueryClient,
  queryName: string,
  id: string,
  patch: Record<string, unknown>,
  action: () => Promise<unknown>,
): Promise<void> {
  const patchRow = (data: unknown, values: (row: Row) => Record<string, unknown>) =>
    isPage(data)
      ? { ...data, items: data.items.map((row) => (row.id === id ? { ...row, ...values(row) } : row)) }
      : data;

  return runOptimistic<unknown>(
    client,
    queryName,
    (data) => patchRow(data, () => patch),
    (current, snapshot) => {
      const previous = isPage(snapshot) ? snapshot.items.find((row) => row.id === id) : undefined;
      if (!previous) return current;
      const values = previous as unknown as Record<string, unknown>;
      return patchRow(current, () => Object.fromEntries(Object.keys(patch).map((key) => [key, values[key]])));
    },
    action,
  );
}

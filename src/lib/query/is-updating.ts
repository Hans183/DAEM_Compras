/**
 * Hay datos en pantalla y se están pidiendo otros. `isPending` no sirve para esto: con
 * `keepPreviousData` es falso mientras se muestran las cifras del filtro anterior.
 */
export function isUpdating({ isFetching, isPending }: { isFetching: boolean; isPending: boolean }): boolean {
  return isFetching && !isPending;
}

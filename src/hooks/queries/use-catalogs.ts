import { useQuery } from "@tanstack/react-query";

import { queryOf } from "@/lib/query/collections";
import { getDimensiones } from "@/services/dimensiones.service";
import { getRequirentes } from "@/services/requirentes.service";
import { getSubvenciones } from "@/services/subvenciones.service";
import { getUsers } from "@/services/users.service";
import type { GetRequirentesParams } from "@/types/requirente";
import type { GetSubvencionesParams } from "@/types/subvencion";
import type { GetUsersParams } from "@/types/user";

// Listas de apoyo para selectores: cambian poco y se comparten entre pantallas
const STALE_TIME = 5 * 60_000;

export function useRequirentes(params: GetRequirentesParams, enabled = true) {
  return useQuery({
    ...queryOf("requirentes", params),
    queryFn: () => getRequirentes(params),
    staleTime: STALE_TIME,
    enabled,
  });
}

export function useSubvenciones(params: GetSubvencionesParams, enabled = true) {
  return useQuery({
    ...queryOf("subvenciones", params),
    queryFn: () => getSubvenciones(params),
    staleTime: STALE_TIME,
    enabled,
  });
}

export function useUsers(params: GetUsersParams, enabled = true) {
  return useQuery({ ...queryOf("users", params), queryFn: () => getUsers(params), staleTime: STALE_TIME, enabled });
}

export function useDimensiones(enabled = true) {
  return useQuery({ ...queryOf("dimensiones"), queryFn: getDimensiones, staleTime: STALE_TIME, enabled });
}

"use client";

import { useEffect, useState } from "react";

import { useSearchParams } from "next/navigation";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertCircle, X } from "lucide-react";

import { TableSkeleton } from "@/components/skeletons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { UpdatingIndicator } from "@/components/updating-indicator";
import { useRequirentes, useSubvenciones } from "@/hooks/queries/use-catalogs";
import { useLoadErrorToast } from "@/hooks/queries/use-load-error-toast";
import { useAuth } from "@/hooks/use-auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageFor } from "@/hooks/use-page-for";
import { effectiveSchool } from "@/lib/effective-school";
import { getLocalStorageValue, setLocalStorageValue } from "@/lib/local-storage.client";
import { queryOf } from "@/lib/query/collections";
import { isUpdating } from "@/lib/query/is-updating";
import { getCompras } from "@/services/compras.service";

import { ComprasSepTable } from "./components/compras-sep-table";

export default function ComprasSepPage() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const search = searchParams.get("search") || "";

  // States for filters
  const isObservador = user?.role.includes("Observador");
  const [selectedEstablecimientoId, setSelectedEstablecimientoId] = useState<string>("all");
  const [ordinarioSearch, setOrdinarioSearch] = useState<string>("");
  // States for column visibility
  const [showOC, setShowOC] = useState(true);
  const [showFacturas, setShowFacturas] = useState(true);

  const storageKey = user ? `compras-sep-preferences-${user.id}` : null;

  // Load preferences from localStorage
  useEffect(() => {
    if (storageKey) {
      const savedPrefs = getLocalStorageValue(storageKey);
      if (savedPrefs) {
        try {
          const { showOC: savedOC, showFacturas: savedFacturas } = JSON.parse(savedPrefs);
          if (typeof savedOC === "boolean") setShowOC(savedOC);
          if (typeof savedFacturas === "boolean") setShowFacturas(savedFacturas);
        } catch (err) {
          console.error("Error parsing saved preferences:", err);
        }
      }
    }
  }, [storageKey]);

  // Helper to update and save preferences
  const updatePreference = (key: "showOC" | "showFacturas", value: boolean) => {
    if (key === "showOC") setShowOC(value);
    else setShowFacturas(value);

    if (storageKey) {
      const currentPrefs = {
        showOC: key === "showOC" ? value : showOC,
        showFacturas: key === "showFacturas" ? value : showFacturas,
      };
      setLocalStorageValue(storageKey, JSON.stringify(currentPrefs));
    }
  };

  const sepSearch = useSubvenciones({ search: "SEP", perPage: 50 });
  const foundSep = sepSearch.data?.items.find(
    (s) => s.nombre.toLowerCase().includes("sep") || s.descripcion.toLowerCase().includes("sep"),
  );
  const sepSubvencionId = foundSep?.id;
  const error = sepSearch.error
    ? "Error al buscar la subvención SEP."
    : sepSearch.data && !foundSep
      ? "No se pudo encontrar la subvención 'Ley SEP'. Por favor verifique que exista en el sistema."
      : null;

  const { data: establecimientosData } = useRequirentes({ perPage: 100, sort: "nombre", sep_filter: true });
  const establecimientos = establecimientosData?.items ?? [];

  const schoolId = effectiveSchool(user, selectedEstablecimientoId);
  const debouncedOrdinarioSearch = useDebouncedValue(ordinarioSearch, 350);
  const activeSearch = debouncedOrdinarioSearch || search;
  const [page, setPage] = usePageFor(`${activeSearch}|${schoolId}`);

  const params = {
    page,
    perPage: 30,
    sort: "-created",
    subvencion_filter: sepSubvencionId,
    search: activeSearch,
    unidad_requirente_id: schoolId === "all" ? undefined : schoolId,
    expand: "unidad_requirente,ordenes_compra(compra),facturas(compra)",
  };
  const {
    data,
    isFetching: loading,
    error: loadError,
    isPending,
  } = useQuery({
    ...queryOf("compras", params),
    queryFn: () => getCompras(params),
    enabled: !authLoading && !!sepSubvencionId,
    placeholderData: keepPreviousData,
  });
  useLoadErrorToast(loadError, "Error al cargar compras");

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // While searching for ID (initial state)
  if (!sepSubvencionId) {
    return <TableSkeleton columns={8} />;
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-bold text-2xl tracking-tight">Compras SEP</h1>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-card p-4 shadow-sm">
        {!isObservador && (
          <div className="flex-1 min-w-[200px]">
            <label
              htmlFor="establecimiento-filter"
              className="text-xs font-medium mb-1.5 block text-muted-foreground uppercase tracking-wider"
            >
              Establecimiento
            </label>
            <Select
              value={selectedEstablecimientoId}
              onValueChange={(val) => {
                setSelectedEstablecimientoId(val);
                setPage(1);
              }}
            >
              <SelectTrigger id="establecimiento-filter" className="w-full">
                <SelectValue placeholder="Todos los establecimientos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los establecimientos</SelectItem>
                {establecimientos.map((est) => (
                  <SelectItem key={est.id} value={est.id}>
                    {est.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex-1 min-w-[200px]">
          <label
            htmlFor="ordinario-filter"
            className="text-xs font-medium mb-1.5 block text-muted-foreground uppercase tracking-wider"
          >
            Búsqueda (Ord / OC / Fac)
          </label>
          <div className="relative">
            <Input
              id="ordinario-filter"
              placeholder="Buscar por N° Ord, OC o Factura..."
              type="text"
              value={ordinarioSearch}
              onChange={(e) => {
                setOrdinarioSearch(e.target.value);
              }}
              className="pr-10"
            />
            {ordinarioSearch && (
              <Button
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                onClick={() => {
                  setOrdinarioSearch("");
                }}
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-6 px-4 border-l ml-2 h-10 self-end mb-1">
          <div className="flex items-center space-x-2">
            <Switch id="show-oc" checked={showOC} onCheckedChange={(val) => updatePreference("showOC", val)} />
            <Label
              htmlFor="show-oc"
              className="cursor-pointer font-semibold text-muted-foreground text-xs uppercase tracking-wider"
            >
              Mostrar OC
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="show-facturas"
              checked={showFacturas}
              onCheckedChange={(val) => updatePreference("showFacturas", val)}
            />
            <Label
              htmlFor="show-facturas"
              className="cursor-pointer font-semibold text-muted-foreground text-xs uppercase tracking-wider"
            >
              Mostrar Facturas
            </Label>
          </div>
        </div>
      </div>

      <UpdatingIndicator show={isUpdating({ isFetching: loading, isPending })} />

      {loading && !data ? (
        <TableSkeleton columns={8} />
      ) : (
        <>
          <ComprasSepTable data={data?.items || []} showOC={showOC} showFacturas={showFacturas} />

          {data && data.totalPages > 1 && (
            <div className="mt-4 flex justify-center">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationLink isActive>{page}</PaginationLink>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext
                      onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                      className={page === data.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </>
      )}
    </div>
  );
}

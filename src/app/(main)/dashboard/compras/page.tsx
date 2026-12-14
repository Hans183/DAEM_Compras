"use client";

import { useCallback, useEffect, useState } from "react";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRequirentes, useSubvenciones } from "@/hooks/queries/use-catalogs";
import { useLoadErrorToast } from "@/hooks/queries/use-load-error-toast";
import { useAuth } from "@/hooks/use-auth";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageFor } from "@/hooks/use-page-for";
import { queryOf } from "@/lib/query/collections";
import { cn } from "@/lib/utils";
import { getCompras } from "@/services/compras.service";
import { getRequirenteById } from "@/services/requirentes.service";
import type { GetComprasParams } from "@/types/compra";
import { canCreateCompra } from "@/utils/permissions";

import { ComprasTable } from "./components/compras-table";

const CompraDialog = dynamic(() => import("./components/compra-dialog").then((m) => m.CompraDialog), {
  ssr: false,
});

export default function ComprasPage() {
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") || "";

  // Search states
  const [ordinarioSearch, setOrdinarioSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState(urlSearch);

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const [openRequirenteCombobox, setOpenRequirenteCombobox] = useState(false);

  const { user, loading: authLoading } = useAuth();

  // Sync local search when URL changes (e.g. from global search)
  useEffect(() => {
    setGlobalSearch(urlSearch);
  }, [urlSearch]);

  // Filtros de columna
  const [filters, setFilters] = useState<GetComprasParams>({
    unidad_requirente_filter: undefined,
    numero_ordinario: undefined,
    descripcion_filter: "",
    comprador_filter: undefined,
    estado_filter: undefined,
    created_from: "",
    created_to: "",
    subvencion_filter: undefined,
    unidad_requirente_id: undefined,
  });

  const isObservador = user?.role?.includes("Observador");
  const restrictedDependencia = isObservador ? user?.dependencia : undefined;

  const { data: subvencionesData } = useSubvenciones({ perPage: 100, sort: "nombre" }, !authLoading);
  const subvenciones = subvencionesData?.items ?? [];

  // Un Observador con dependencia solo necesita la suya
  const ownRequirente = useQuery({
    ...queryOf("requirentes", "id", restrictedDependencia),
    queryFn: () => getRequirenteById(restrictedDependencia as string),
    enabled: !authLoading && !!restrictedDependencia,
    staleTime: 5 * 60_000,
  });
  const allRequirentes = useRequirentes(
    { perPage: 500, sort: "nombre" },
    !authLoading && (!restrictedDependencia || ownRequirente.data === null),
  );
  const requirentes = ownRequirente.data ? [ownRequirente.data] : (allRequirentes.data?.items ?? []);
  const loadingRequirentes = ownRequirente.isLoading || allRequirentes.isLoading;

  const debouncedOrdinario = useDebouncedValue(ordinarioSearch);
  const debouncedGlobal = useDebouncedValue(globalSearch);
  const [page, setPage] = usePageFor(JSON.stringify([debouncedOrdinario, debouncedGlobal, filters]));

  const params: GetComprasParams = {
    page,
    perPage: 30,
    search: debouncedGlobal,
    search_fields: ["descripcion", "oc"], // General search only in Description and OC
    sort: "-created",
    ...filters,
    // Si es observador y tiene dependencia asignada, filtramos por ella
    ...(restrictedDependencia ? { unidad_requirente_id: restrictedDependencia } : {}),
    // Override with top search if present
    numero_ordinario: debouncedOrdinario || filters.numero_ordinario,
  };
  const {
    data: comprasData,
    isFetching: loading,
    error,
  } = useQuery({
    ...queryOf("compras", params),
    queryFn: () => getCompras(params),
    enabled: !authLoading,
    placeholderData: keepPreviousData,
  });
  useLoadErrorToast(error, "Error al cargar compras");

  const handleFiltersChange = useCallback((newFilters: GetComprasParams) => {
    setFilters((prev) => {
      // Shallow comparison to break infinite loops
      const hasChanged = Object.keys(newFilters).some(
        (key) => newFilters[key as keyof GetComprasParams] !== prev[key as keyof GetComprasParams],
      );
      if (!hasChanged) return prev;
      return newFilters;
    });
  }, []);

  const userCanCreate = user ? canCreateCompra(user.role) : false;
  const isObservadorRestricted = user?.role.includes("Observador") && !!user?.dependencia;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl tracking-tight">Compras</h1>
          <p className="text-muted-foreground">Gestiona las compras del sistema</p>
        </div>
        {userCanCreate && (
          <Button onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nueva Compra
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative max-w-[200px] flex-1">
          <Search className="-translate-y-1/2 absolute top-1/2 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="N° Ordinario..."
            value={ordinarioSearch}
            onChange={(e) => setOrdinarioSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="relative max-w-sm flex-1">
          <Search className="-translate-y-1/2 absolute top-1/2 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Búsqueda General (Desc / OC)..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="w-[250px]">
          <Select
            value={filters.subvencion_filter || "all"}
            onValueChange={(value) => {
              handleFiltersChange({
                ...filters,
                subvencion_filter: value === "all" ? undefined : value,
              });
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filtrar por Subvención" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las subvenciones</SelectItem>
              {subvenciones.map((sub) => (
                <SelectItem key={sub.id} value={sub.id}>
                  {sub.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-[250px]">
          {isObservadorRestricted ? (
            <Select value={user?.dependencia || "restricted"} disabled={true}>
              <SelectTrigger className="w-full">
                <SelectValue>
                  {loadingRequirentes
                    ? "Cargando..."
                    : requirentes.find((r) => r.id === user?.dependencia)?.nombre ||
                      `Establecimiento N/A (${user?.dependencia})`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={user?.dependencia || "restricted"}>
                  {loadingRequirentes
                    ? "Cargando..."
                    : requirentes.find((r) => r.id === user?.dependencia)?.nombre ||
                      `Establecimiento N/A (${user?.dependencia})`}
                </SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <Popover open={openRequirenteCombobox} onOpenChange={setOpenRequirenteCombobox}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openRequirenteCombobox}
                  className="w-full justify-between bg-background font-normal"
                  disabled={loadingRequirentes}
                >
                  <span className="truncate">
                    {loadingRequirentes
                      ? "Cargando..."
                      : filters.unidad_requirente_id
                        ? requirentes.find((r) => r.id === filters.unidad_requirente_id)?.nombre ||
                          "Filtrar por Establecimiento"
                        : "Todos los establecimientos"}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[300px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Buscar establecimiento..." />
                  <CommandList>
                    <CommandEmpty>No se encontró ningún establecimiento.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="all-establishments Todos los establecimientos"
                        onSelect={() => {
                          handleFiltersChange({
                            ...filters,
                            unidad_requirente_id: undefined,
                          });
                          setOpenRequirenteCombobox(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4 shrink-0",
                            !filters.unidad_requirente_id ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <span className="truncate">Todos los establecimientos</span>
                      </CommandItem>
                      {requirentes.map((req) => (
                        <CommandItem
                          key={req.id}
                          value={`${req.nombre} ${req.id}`}
                          onSelect={() => {
                            handleFiltersChange({
                              ...filters,
                              unidad_requirente_id: req.id,
                            });
                            setOpenRequirenteCombobox(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4 shrink-0",
                              filters.unidad_requirente_id === req.id ? "opacity-100" : "opacity-0",
                            )}
                          />
                          <span className="truncate">{req.nombre}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>

      {(authLoading || loading) && !comprasData ? (
        <div className="flex items-center justify-center p-8">
          <div className="text-muted-foreground">Cargando compras...</div>
        </div>
      ) : (
        <>
          <div className="relative">
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50 backdrop-blur-[1px]">
                <div className="rounded-full border bg-background px-3 py-1 text-muted-foreground text-sm shadow-sm">
                  Actualizando...
                </div>
              </div>
            )}
            <ComprasTable
              compras={comprasData?.items || []}
              filters={filters}
              onFiltersChange={handleFiltersChange}
              currentUser={user}
              isRestricted={isObservadorRestricted}
            />
          </div>

          {comprasData && comprasData.totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>

                {[...Array(comprasData.totalPages)].map((_, i) => {
                  const pageNum = i + 1;
                  if (
                    pageNum === 1 ||
                    pageNum === comprasData.totalPages ||
                    (pageNum >= page - 1 && pageNum <= page + 1)
                  ) {
                    return (
                      <PaginationItem key={pageNum}>
                        <PaginationLink
                          onClick={() => setPage(pageNum)}
                          isActive={page === pageNum}
                          className="cursor-pointer"
                        >
                          {pageNum}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  }
                  return null;
                })}

                <PaginationItem>
                  <PaginationNext
                    onClick={() => setPage((p) => Math.min(comprasData.totalPages, p + 1))}
                    className={page === comprasData.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      )}

      {isCreateDialogOpen && (
        <CompraDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          onSuccess={() => {
            setIsCreateDialogOpen(false);
          }}
          currentUser={user}
        />
      )}
    </div>
  );
}

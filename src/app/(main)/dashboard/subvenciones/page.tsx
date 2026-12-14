"use client";

import { useState } from "react";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";

import { TableSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { UpdatingIndicator } from "@/components/updating-indicator";
import { useLoadErrorToast } from "@/hooks/queries/use-load-error-toast";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePageFor } from "@/hooks/use-page-for";
import { queryOf } from "@/lib/query/collections";
import { isUpdating } from "@/lib/query/is-updating";
import { getSubvenciones } from "@/services/subvenciones.service";

import { SubvencionDialog } from "./components/subvencion-dialog";
import { SubvencionesTable } from "./components/subvenciones-table";

export default function SubvencionesPage() {
  const [search, setSearch] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const debouncedSearch = useDebouncedValue(search);
  const [currentPage, setCurrentPage] = usePageFor(debouncedSearch);

  const params = { page: currentPage, perPage: 10, search: debouncedSearch };
  const {
    data,
    isPending: isLoading,
    isFetching,
    error,
  } = useQuery({
    ...queryOf("subvenciones", params),
    queryFn: () => getSubvenciones(params),
    placeholderData: keepPreviousData,
  });
  useLoadErrorToast(error, "Error al cargar subvenciones");
  const subvenciones = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl tracking-tight">Subvenciones</h1>
          <p className="text-muted-foreground">Gestiona las subvenciones del sistema</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Agregar Subvención
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre o descripción..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <UpdatingIndicator show={isUpdating({ isFetching, isPending: isLoading })} />

      {isLoading ? (
        <TableSkeleton columns={5} />
      ) : (
        <>
          <SubvencionesTable subvenciones={subvenciones} />

          {totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                  if (page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)) {
                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => setCurrentPage(page)}
                          isActive={currentPage === page}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  }
                  if (page === currentPage - 2 || page === currentPage + 2) {
                    return (
                      <PaginationItem key={page}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    );
                  }
                  return null;
                })}

                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      )}

      <SubvencionDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={() => setShowCreateDialog(false)}
      />
    </div>
  );
}

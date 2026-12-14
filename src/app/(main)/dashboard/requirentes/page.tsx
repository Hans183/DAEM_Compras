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
import { getRequirentes } from "@/services/requirentes.service";

import { RequirenteDialog } from "./components/requirente-dialog";
import { RequirentesTable } from "./components/requirentes-table";

export default function RequirentesPage() {
  const [search, setSearch] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search);
  const [page, setPage] = usePageFor(debouncedSearch);

  const params = { page, perPage: 30, search: debouncedSearch, sort: "-created" };
  const {
    data: requirentesData,
    isPending: loading,
    isFetching,
    error,
  } = useQuery({
    ...queryOf("requirentes", params),
    queryFn: () => getRequirentes(params),
    placeholderData: keepPreviousData,
  });
  useLoadErrorToast(error, "Error al cargar unidades requirentes");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl tracking-tight">Unidades Requirentes</h1>
          <p className="text-muted-foreground">Gestiona las unidades requirentes del sistema</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Unidad
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="-translate-y-1/2 absolute top-1/2 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar unidades requirentes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <UpdatingIndicator show={isUpdating({ isFetching, isPending: loading })} />

      {loading ? (
        <TableSkeleton columns={5} />
      ) : (
        <>
          <RequirentesTable requirentes={requirentesData?.items || []} />

          {requirentesData && requirentesData.totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>

                {[...Array(requirentesData.totalPages)].map((_, i) => {
                  const pageNum = i + 1;
                  if (
                    pageNum === 1 ||
                    pageNum === requirentesData.totalPages ||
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
                    onClick={() => setPage((p) => Math.min(requirentesData.totalPages, p + 1))}
                    className={
                      page === requirentesData.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"
                    }
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      )}

      <RequirenteDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSuccess={() => setIsCreateDialogOpen(false)}
      />
    </div>
  );
}

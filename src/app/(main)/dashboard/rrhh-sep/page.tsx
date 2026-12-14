"use client";

import { useState } from "react";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";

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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UpdatingIndicator } from "@/components/updating-indicator";
import { useRequirentes } from "@/hooks/queries/use-catalogs";
import { useLoadErrorToast } from "@/hooks/queries/use-load-error-toast";
import { useAuth } from "@/hooks/use-auth";
import { usePageFor } from "@/hooks/use-page-for";
import { effectiveSchool } from "@/lib/effective-school";
import { queryOf } from "@/lib/query/collections";
import { isUpdating } from "@/lib/query/is-updating";
import { getRrhhSepList } from "@/services/rrhh-sep.service";
import { MONTHS } from "@/types/rrhh-sep";

import { RrhhSepDialog } from "./components/rrhh-sep-dialog";
import { RrhhSepTable } from "./components/rrhh-sep-table";

export default function RrhhSepPage() {
  const { user, loading: authLoading } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const isObservador = user?.role.includes("Observador");

  // Filter states - Default to current month and year
  const [selectedMonth, setSelectedMonth] = useState<string>(MONTHS[new Date().getMonth()]);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedSchool, setSelectedSchool] = useState<string>("");
  const schoolId = effectiveSchool(user, selectedSchool);

  const [page, setPage] = usePageFor(`${selectedMonth}|${selectedYear}|${schoolId}`);
  const { data: schoolsData } = useRequirentes({ perPage: 200, sort: "nombre", sep_filter: true });
  const schools = schoolsData?.items ?? [];

  const params = {
    page,
    perPage: 30,
    sort: "-created",
    mes_filter: selectedMonth === "all" ? undefined : selectedMonth,
    anio_filter: selectedYear || undefined,
    escuelas_filter: schoolId === "all" ? undefined : schoolId,
  };
  const {
    data,
    isPending: loading,
    isFetching,
    error,
  } = useQuery({
    ...queryOf("rrhh-sep", params),
    queryFn: () => getRrhhSepList(params),
    enabled: !authLoading,
    placeholderData: keepPreviousData,
  });
  useLoadErrorToast(error, "Error al cargar los registros de RRHH SEP");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-bold text-3xl tracking-tight">RRHH SEP</h1>
          <p className="text-muted-foreground">Gestiona el gasto en personal por establecimiento</p>
        </div>
        {!isObservador && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Registro
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="w-[120px]">
          <Input
            type="number"
            placeholder="Año"
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(Number(e.target.value));
            }}
          />
        </div>
        <div className="w-[180px]">
          <Select
            value={selectedMonth}
            onValueChange={(value) => {
              setSelectedMonth(value);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filtrar por mes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los meses</SelectItem>
              {MONTHS.map((month) => (
                <SelectItem key={month} value={month}>
                  {month}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!isObservador && (
          <div className="w-[250px]">
            <Select
              value={selectedSchool}
              onValueChange={(value) => {
                setSelectedSchool(value);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por establecimiento" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los establecimientos</SelectItem>
                {schools.map((school) => (
                  <SelectItem key={school.id} value={school.id}>
                    {school.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <UpdatingIndicator show={isUpdating({ isFetching, isPending: loading })} />

      {loading ? (
        <TableSkeleton columns={6} />
      ) : (
        <>
          <RrhhSepTable data={data?.items || []} isReadOnly={isObservador} />

          {data && data.totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>

                {[...Array(data.totalPages)].map((_, i) => {
                  const pageNum = i + 1;
                  if (pageNum === 1 || pageNum === data.totalPages || (pageNum >= page - 1 && pageNum <= page + 1)) {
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
                    onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                    className={page === data.totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      )}

      <RrhhSepDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} onSuccess={() => setIsCreateOpen(false)} />
    </div>
  );
}

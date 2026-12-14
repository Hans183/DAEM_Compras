"use client";

import { useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ExternalLink, Loader2, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLoadErrorToast } from "@/hooks/queries/use-load-error-toast";
import { queryOf } from "@/lib/query/collections";
import { timeoutMessage } from "@/lib/requests/timeouts";
import {
  createFactura,
  deleteFactura,
  getFacturaFileUrl,
  getFacturasByCompra,
  updateFactura,
} from "@/services/facturas.service";
import type { Factura } from "@/types/factura";
import { parseToLocalDate } from "@/utils/date-utils";

const facturaSchema = z.object({
  factura: z.string().min(1, "El número de factura es requerido"),
  fecha: z.string().min(1, "La fecha es requerida"),
  monto: z.number().min(0, "El monto debe ser positivo"),
  documento: z.instanceof(File).optional(),
});

type FacturaFormValues = z.infer<typeof facturaSchema>;

interface FacturasListProps {
  compraId: string;
  onUpdate?: () => void;
  canEdit: boolean;
}

export function FacturasList({ compraId, onUpdate, canEdit }: FacturasListProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [editingFactura, setEditingFactura] = useState<Factura | null>(null);

  const form = useForm<FacturaFormValues>({
    resolver: zodResolver(facturaSchema),
    defaultValues: {
      factura: "",
      fecha: new Date().toISOString().split("T")[0],
      monto: 0,
    },
  });

  const facturasQuery = useQuery({
    ...queryOf("facturas", compraId),
    queryFn: () => getFacturasByCompra(compraId),
    enabled: !!compraId,
  });
  const facturas = facturasQuery.data?.items ?? [];
  const isLoading = facturasQuery.isLoading;
  useLoadErrorToast(facturasQuery.error, "Error al cargar facturas");
  // La escritura ya vuelve a pedir la lista: aquí solo se espera esa misma petición
  const reload = () => facturasQuery.refetch({ cancelRefetch: false });

  const onSubmit = async (data: FacturaFormValues) => {
    setIsSubmitting(true);
    try {
      if (editingFactura) {
        await updateFactura(editingFactura.id, {
          ...data,
          compra: compraId,
        });
        toast.success("Factura actualizada");
        setEditingFactura(null);
      } else {
        await createFactura({
          compra: compraId,
          ...data,
        });
        toast.success("Factura agregada");
      }

      form.reset({
        factura: "",
        fecha: new Date().toISOString().split("T")[0],
        monto: 0,
      });
      await reload();
      onUpdate?.();
    } catch (error) {
      console.error("Error saving factura:", error);
      toast.error(timeoutMessage(error, { write: true }) ?? "Error al guardar factura");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditClick = (factura: Factura) => {
    setEditingFactura(factura);
    form.reset({
      factura: factura.factura,
      fecha: factura.fecha ? format(parseToLocalDate(factura.fecha) || new Date(), "yyyy-MM-dd") : "",
      monto: factura.monto,
    });
  };

  const handleCancelEdit = () => {
    setEditingFactura(null);
    form.reset({
      factura: "",
      fecha: new Date().toISOString().split("T")[0],
      monto: 0,
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Está seguro de eliminar esta factura?")) return;
    setIsDeleting(id);
    try {
      await deleteFactura(id);
      toast.success("Factura eliminada");
      await reload();
      onUpdate?.();
    } catch (error) {
      console.error("Error deleting factura:", error);
      toast.error(timeoutMessage(error, { write: true }) ?? "Error al eliminar factura");
    } finally {
      setIsDeleting(null);
    }
  };

  const totalMonto = facturas.reduce((sum, item) => sum + (item.monto || 0), 0);

  if (isLoading) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-2 text-amber-700">
          <Receipt className="h-4 w-4" />
          <h4 className="font-bold text-sm uppercase tracking-tight">Facturas Asociadas</h4>
        </div>
        <Badge variant="outline" className="text-xs">
          Total Facturado: $ {new Intl.NumberFormat("es-CL").format(totalMonto)}
        </Badge>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">N° Factura</TableHead>
              <TableHead className="text-xs">Fecha</TableHead>
              <TableHead className="text-xs">Monto</TableHead>
              <TableHead className="w-[80px] text-center text-xs">Adjunto</TableHead>
              {canEdit && <TableHead className="w-[100px] text-right text-xs" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {facturas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEdit ? 5 : 4} className="h-20 text-center text-muted-foreground text-xs">
                  No hay facturas registradas.
                </TableCell>
              </TableRow>
            ) : (
              facturas.map((f) => (
                <TableRow key={f.id} className={editingFactura?.id === f.id ? "bg-muted/50" : ""}>
                  <TableCell className="font-medium text-xs">{f.factura}</TableCell>
                  <TableCell className="text-xs">
                    {f.fecha ? format(parseToLocalDate(f.fecha) || new Date(), "dd/MM/yyyy") : "-"}
                  </TableCell>
                  <TableCell className="text-xs">$ {new Intl.NumberFormat("es-CL").format(f.monto || 0)}</TableCell>
                  <TableCell className="text-center">
                    {f.documento ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => {
                          const url = getFacturaFileUrl(f, f.documento as string);
                          if (url) window.open(url, "_blank");
                        }}
                        title="Ver Factura"
                      >
                        <ExternalLink className="h-4 w-4 text-blue-500" />
                      </Button>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  {canEdit && (
                    <TableCell className="whitespace-nowrap text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="mr-1 h-8 w-8"
                        onClick={() => handleEditClick(f)}
                        title="Editar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={isDeleting === f.id}
                        onClick={() => handleDelete(f.id)}
                        title="Eliminar"
                      >
                        {isDeleting === f.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {canEdit && (
        <div className="rounded-md border border-amber-200 bg-amber-50/50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h5 className="font-semibold text-[10px] text-amber-700 uppercase">
              {editingFactura ? "Editar Factura" : "Agregar Nueva Factura"}
            </h5>
            {editingFactura && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelEdit}
                className="h-6 text-[10px] text-muted-foreground hover:text-foreground"
              >
                Cancelar Edición
              </Button>
            )}
          </div>
          <Form {...form}>
            <form className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <FormField
                  control={form.control}
                  name="factura"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px]">N° Factura</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="F-123" className="h-8 text-xs" />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="fecha"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px]">Fecha</FormLabel>
                      <FormControl>
                        <Input {...field} type="date" className="h-8 text-xs" />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="monto"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px]">Monto</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          className="h-8 text-xs"
                          placeholder="0"
                          {...field}
                          value={field.value ? new Intl.NumberFormat("es-CL").format(field.value) : ""}
                          onChange={(e) => {
                            const rawValue = e.target.value.replace(/\./g, "");
                            if (rawValue === "" || /^\d+$/.test(rawValue)) {
                              field.onChange(rawValue === "" ? 0 : Number(rawValue));
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex items-end justify-between gap-4">
                <div className="flex-1">
                  <FormField
                    control={form.control}
                    name="documento"
                    render={({ field: { value, onChange, ...field } }) => (
                      <FormItem>
                        <FormLabel className="text-[10px]">Documento (Adjunto)</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="file"
                            accept=".pdf,.jpg,.png"
                            className="h-8 text-xs"
                            onChange={(e) => onChange(e.target.files?.[0])}
                          />
                        </FormControl>
                        <FormMessage className="text-[10px]" />
                      </FormItem>
                    )}
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSubmitting}
                  className="h-8 bg-amber-600 px-6 text-xs hover:bg-amber-700"
                  onClick={form.handleSubmit(onSubmit)}
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  ) : editingFactura ? (
                    <Pencil className="mr-2 h-3.5 w-3.5" />
                  ) : (
                    <Plus className="mr-2 h-3.5 w-3.5" />
                  )}
                  {editingFactura ? "Actualizar" : "Agregar"}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      )}
    </div>
  );
}

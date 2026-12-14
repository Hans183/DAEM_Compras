"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { removeOptimistically } from "@/lib/query/optimistic";
import { timeoutMessage } from "@/lib/requests/timeouts";
import { deleteCompra } from "@/services/compras.service";
import type { Compra } from "@/types/compra";

interface DeleteCompraDialogProps {
  compra: Compra;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteCompraDialog({ compra, open, onOpenChange, onSuccess }: DeleteCompraDialogProps) {
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    // La fila sale de la pantalla y el diálogo se cierra sin esperar al servidor
    onSuccess();
    try {
      await removeOptimistically(queryClient, "compras", compra.id, () => deleteCompra(compra.id));
      toast.success("Compra eliminada exitosamente");
    } catch (error) {
      console.error("Error deleting compra:", error);
      toast.error(timeoutMessage(error, { write: true }) ?? "Error al eliminar la compra");
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Se eliminará permanentemente la compra:
            <br />
            <strong>N° Ordinario: {compra.numero_ordinario}</strong>
            <br />
            <span className="text-sm">{compra.descripcion}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

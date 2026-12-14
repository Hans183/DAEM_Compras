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
import { deleteAccion } from "@/services/acciones.service";
import type { Accion } from "@/types/accion";

interface DeleteAccionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  accion: Accion | null;
}

export function DeleteAccionDialog({ open, onOpenChange, onSuccess, accion }: DeleteAccionDialogProps) {
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    if (!accion) return;

    // La fila sale de la pantalla y el diálogo se cierra sin esperar al servidor
    onSuccess();
    try {
      await removeOptimistically(queryClient, "acciones", accion.id, () => deleteAccion(accion.id));
      toast.success("Acción eliminada correctamente");
    } catch (error) {
      console.error("Error deleting accion:", error);
      toast.error(timeoutMessage(error, { write: true }) ?? "Error al eliminar la acción");
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Esto eliminará permanentemente la acción "{accion?.nombre}".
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

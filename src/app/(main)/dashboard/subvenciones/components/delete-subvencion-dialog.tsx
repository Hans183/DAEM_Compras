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
import { deleteSubvencion } from "@/services/subvenciones.service";
import type { Subvencion } from "@/types/subvencion";

interface DeleteSubvencionDialogProps {
  subvencion: Subvencion;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteSubvencionDialog({ subvencion, open, onOpenChange, onSuccess }: DeleteSubvencionDialogProps) {
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    // La fila sale de la pantalla y el diálogo se cierra sin esperar al servidor
    onSuccess();
    try {
      await removeOptimistically(queryClient, "subvenciones", subvencion.id, () => deleteSubvencion(subvencion.id));
      toast.success("Subvención eliminada exitosamente");
    } catch (error) {
      const err = error as { message?: string };
      console.error("Error deleting subvencion:", err);
      toast.error(timeoutMessage(error, { write: true }) ?? (err.message || "Error al eliminar subvención"));
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
          <AlertDialogDescription>
            Estás a punto de eliminar la subvención <strong>{subvencion.nombre}</strong>. Esta acción no se puede
            deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Eliminar Subvención
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

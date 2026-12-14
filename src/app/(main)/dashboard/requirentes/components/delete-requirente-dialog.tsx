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
import { deleteRequirente } from "@/services/requirentes.service";
import type { Requirente } from "@/types/requirente";

interface DeleteRequirenteDialogProps {
  requirente: Requirente;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteRequirenteDialog({ requirente, open, onOpenChange, onSuccess }: DeleteRequirenteDialogProps) {
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    // La fila sale de la pantalla y el diálogo se cierra sin esperar al servidor
    onSuccess();
    try {
      await removeOptimistically(queryClient, "requirentes", requirente.id, () => deleteRequirente(requirente.id));
      toast.success("Unidad requirente eliminada exitosamente");
    } catch (error) {
      console.error("Error deleting requirente:", error);
      toast.error(timeoutMessage(error, { write: true }) ?? "Error al eliminar la unidad requirente");
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Se eliminará permanentemente la unidad requirente:
            <br />
            <strong>{requirente.nombre}</strong>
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

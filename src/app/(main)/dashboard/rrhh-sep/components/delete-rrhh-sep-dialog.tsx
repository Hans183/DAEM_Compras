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
import { deleteRrhhSep } from "@/services/rrhh-sep.service";
import type { RrhhSep } from "@/types/rrhh-sep";

interface DeleteRrhhSepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: RrhhSep;
  onSuccess: () => void;
}

export function DeleteRrhhSepDialog({ open, onOpenChange, record, onSuccess }: DeleteRrhhSepDialogProps) {
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    // La fila sale de la pantalla y el diálogo se cierra sin esperar al servidor
    onSuccess();
    try {
      await removeOptimistically(queryClient, "rrhh-sep", record.id, () => deleteRrhhSep(record.id));
      toast.success("Registro eliminado correctamente");
    } catch (error) {
      console.error(error);
      toast.error(timeoutMessage(error, { write: true }) ?? "Error al eliminar el registro");
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Se eliminará el registro de{" "}
            <span className="font-semibold">{record.mes}</span> para{" "}
            <span className="font-semibold">{record.expand?.escuelas?.nombre}</span>.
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

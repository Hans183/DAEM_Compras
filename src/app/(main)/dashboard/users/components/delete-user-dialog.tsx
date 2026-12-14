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
import { deleteUser } from "@/services/users.service";
import type { User } from "@/types/user";

interface DeleteUserDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteUserDialog({ user, open, onOpenChange, onSuccess }: DeleteUserDialogProps) {
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    // La fila sale de la pantalla y el diálogo se cierra sin esperar al servidor
    onSuccess();
    try {
      await removeOptimistically(queryClient, "users", user.id, () => deleteUser(user.id));
      toast.success("Usuario eliminado exitosamente");
    } catch (error) {
      const err = error as { message?: string };
      console.error("Error deleting user:", err);
      toast.error(timeoutMessage(error, { write: true }) ?? (err.message || "Error al eliminar usuario"));
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
          <AlertDialogDescription>
            Estás a punto de eliminar al usuario <strong>{user.name}</strong> ({user.email}). Esta acción no se puede
            deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Eliminar Usuario
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

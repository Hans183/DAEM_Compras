import { useEffect } from "react";

import { toast } from "sonner";

import { timeoutMessage } from "@/lib/requests/timeouts";

export function useLoadErrorToast(error: unknown, message: string) {
  useEffect(() => {
    if (!error) return;
    console.error(message, error);
    toast.error(timeoutMessage(error) ?? message);
  }, [error, message]);
}

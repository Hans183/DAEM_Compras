import { Loader2 } from "lucide-react";

export function UpdatingIndicator({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <output className="inline-flex items-center gap-1 text-muted-foreground text-xs">
      <Loader2 className="h-3 w-3 animate-spin" />
      Actualizando...
    </output>
  );
}

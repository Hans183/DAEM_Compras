import { Skeleton } from "@/components/ui/skeleton";

const keys = (count: number) => Array.from({ length: count }, (_, index) => `skeleton-${index}`);

export function TableSkeleton({ rows = 8, columns }: { rows?: number; columns: number }) {
  const style = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  return (
    <output aria-label="Cargando" className="block w-full space-y-3 rounded-md border p-4">
      <div className="grid gap-3" style={style}>
        {keys(columns).map((key) => (
          <Skeleton key={key} className="h-5" />
        ))}
      </div>
      {keys(rows).map((row) => (
        <div key={row} className="grid gap-3" style={style}>
          {keys(columns).map((key) => (
            <Skeleton key={key} className="h-4 opacity-60" />
          ))}
        </div>
      ))}
    </output>
  );
}

export function CardsSkeleton({ count }: { count: number }) {
  return (
    <output aria-label="Cargando" className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {keys(count).map((key) => (
        <Skeleton key={key} className="h-28 rounded-xl" />
      ))}
    </output>
  );
}

export function ChartSkeleton() {
  return (
    <output aria-label="Cargando" className="block w-full">
      <Skeleton className="h-[300px] w-full rounded-xl" />
    </output>
  );
}

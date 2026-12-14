import type { QueryClient } from "@tanstack/react-query";

export function collectionFromUrl(url: string): string | null {
  return /\/api\/collections\/([^/?]+)\/records/.exec(url)?.[1] ?? null;
}

export function invalidateCollection(client: QueryClient, collection: string): void {
  void client.invalidateQueries({
    predicate: (query) => (query.meta?.collections as string[] | undefined)?.includes(collection) ?? false,
  });
}

export function shouldClearCache(previousUserId: string | null, nextUserId: string | null): boolean {
  return previousUserId !== nextUserId;
}

/** Avisa al terminar cada escritura, aunque falle: una que venció pudo haberse aplicado. */
export function fetchNotifyingWrites(
  fetcher: typeof fetch,
  onWrite: (collection: string) => void,
): (url: string, init?: RequestInit) => Promise<Response> {
  return async (url, init) => {
    try {
      return await fetcher(url, init);
    } finally {
      const collection = collectionFromUrl(url);
      if (collection && (init?.method ?? "GET") !== "GET") onWrite(collection);
    }
  };
}

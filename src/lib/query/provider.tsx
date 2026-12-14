"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import pb from "@/lib/pocketbase";

import { fetchNotifyingWrites, invalidateCollection, shouldClearCache } from "./invalidation";

export const queryClient = new QueryClient({
  defaultOptions: {
    // Los listados se refrescan al volver a la pantalla, mostrando antes lo que ya había
    queries: { staleTime: 0, retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: 0 },
  },
});

if (typeof window !== "undefined") {
  const previous = pb.beforeSend;
  const notifyingFetch = fetchNotifyingWrites(
    (url, init) => fetch(url, init),
    (collection) => invalidateCollection(queryClient, collection),
  );
  pb.beforeSend = async (url, options) => {
    const result = (await previous?.(url, options)) ?? { url, options };
    result.options = { fetch: notifyingFetch, ...result.options };
    return result;
  };
}

export function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    let userId: string | null = pb.authStore.record?.id ?? null;
    return pb.authStore.onChange((_token, record) => {
      const nextId = record?.id ?? null;
      if (shouldClearCache(userId, nextId)) queryClient.clear();
      userId = nextId;
    });
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

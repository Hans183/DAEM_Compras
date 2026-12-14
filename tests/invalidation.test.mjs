import { QueryClient } from "@tanstack/react-query";

import { queryOf } from "../src/lib/query/collections.ts";
import {
  collectionFromUrl,
  fetchNotifyingWrites,
  invalidateCollection,
  shouldClearCache,
} from "../src/lib/query/invalidation.ts";
import assert from "node:assert/strict";
import test from "node:test";

const base = "https://pb.test/api/collections";

test("saca la colección de la URL de registros", () => {
  assert.equal(collectionFromUrl(`${base}/compras/records`), "compras");
  assert.equal(collectionFromUrl(`${base}/compras/records/abc?expand=x`), "compras");
  assert.equal(collectionFromUrl("https://pb.test/api/health"), null);
});

test("invalida solo las consultas que declaran la colección", () => {
  const client = new QueryClient();
  const declarar = (name, collections) => {
    client
      .getQueryCache()
      .build(client, { queryKey: [name], meta: { collections } })
      .setData([]);
  };
  declarar("compras", ["compras", "facturas"]);
  declarar("users", ["users"]);
  invalidateCollection(client, "facturas");
  assert.equal(client.getQueryState(["compras"]).isInvalidated, true);
  assert.equal(client.getQueryState(["users"]).isInvalidated, false);
  client.clear();
});

test("la caché se vacía cuando cambia la persona", () => {
  assert.equal(shouldClearCache("a", "a"), false);
  assert.equal(shouldClearCache(null, null), false);
  assert.equal(shouldClearCache("a", null), true);
  assert.equal(shouldClearCache("a", "b"), true);
  assert.equal(shouldClearCache(null, "a"), true);
});

test("avisa tras cada escritura, también si falla, y nunca al leer", async () => {
  const avisos = [];
  const ok = fetchNotifyingWrites(
    async () => new Response("{}"),
    (c) => avisos.push(c),
  );
  await ok(`${base}/compras/records`, { method: "GET" });
  await ok(`${base}/compras/records`, { method: "POST" });
  const vencida = fetchNotifyingWrites(
    async () => Promise.reject(new DOMException("t", "TimeoutError")),
    (c) => avisos.push(c),
  );
  await assert.rejects(vencida(`${base}/facturas/records/1`, { method: "DELETE" }));
  assert.deepEqual(avisos, ["compras", "facturas"]);
});

test("la proyección no se vuelve a pedir por las escrituras que ella misma hace al sincronizar", () => {
  assert.ok(!queryOf("proyeccion").meta.collections.includes("proyeccion_sep"));
});

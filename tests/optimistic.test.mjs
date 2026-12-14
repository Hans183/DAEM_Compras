import { QueryClient } from "@tanstack/react-query";

import {
  patchOptimistically,
  removeById,
  removeOptimistically,
  restoreById,
  runOptimistic,
} from "../src/lib/query/optimistic.ts";
import assert from "node:assert/strict";
import test from "node:test";

const page = () => ({ items: [{ id: "a" }, { id: "b" }, { id: "c" }], totalItems: 30 });
const ids = (data) => (Array.isArray(data) ? data : data.items).map((row) => row.id);

/** Una acción que se resuelve o falla cuando la prueba lo decide. */
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { action: () => promise, resolve, reject };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test("removeById quita solo esa fila y descuenta el total", () => {
  assert.deepEqual(ids(removeById(page(), "b")), ["a", "c"]);
  assert.equal(removeById(page(), "b").totalItems, 29);
  assert.equal(removeById(page(), "z").totalItems, 30);
  assert.deepEqual(ids(removeById([{ id: "a" }, { id: "b" }], "a")), ["b"]);
});

test("removeById deja intacto lo que no es una lista", () => {
  const record = { id: "a", nombre: "Liceo" };
  assert.equal(removeById(record, "a"), record);
});

test("restoreById devuelve la fila a su lugar", () => {
  const restored = restoreById(removeById(page(), "b"), page(), "b");
  assert.deepEqual(ids(restored), ["a", "b", "c"]);
  assert.equal(restored.totalItems, 30);
});

test("la fila desaparece antes de que responda el servidor", async () => {
  const client = new QueryClient();
  client.setQueryData(["compras", 1], page());
  const server = deferred();
  const done = removeOptimistically(client, "compras", "a", server.action);
  await tick();
  assert.deepEqual(ids(client.getQueryData(["compras", 1])), ["b", "c"]);
  server.resolve();
  await done;
});

test("si el servidor rechaza, la fila vuelve y el error sigue su camino", async () => {
  const client = new QueryClient();
  client.setQueryData(["compras", 1], page());
  await assert.rejects(
    removeOptimistically(client, "compras", "a", () => Promise.reject(new Error("no"))),
    /no/,
  );
  assert.deepEqual(client.getQueryData(["compras", 1]), page());
});

test("al fallar una de dos eliminaciones, la otra sigue eliminada", async () => {
  const client = new QueryClient();
  client.setQueryData(["compras", 1], page());
  const first = deferred();
  const second = deferred();
  const firstDone = removeOptimistically(client, "compras", "a", first.action);
  const secondDone = removeOptimistically(client, "compras", "c", second.action);
  await tick();
  first.reject(new Error("no"));
  await assert.rejects(firstDone);
  second.resolve();
  await secondDone;
  assert.deepEqual(ids(client.getQueryData(["compras", 1])), ["a", "b"]);
});

test("runOptimistic solo toca las consultas de ese nombre", async () => {
  const client = new QueryClient();
  client.setQueryData(["compras", 1], 1);
  client.setQueryData(["facturas", 1], 1);
  await runOptimistic(
    client,
    "compras",
    (value) => value + 1,
    (value) => value - 1,
    async () => {
      // el servidor acepta
    },
  );
  assert.equal(client.getQueryData(["compras", 1]), 2);
  assert.equal(client.getQueryData(["facturas", 1]), 1);
});

test("patchOptimistically cambia la fila al instante y, si falla, devuelve solo lo que cambió", async () => {
  const client = new QueryClient();
  client.setQueryData(["compras", 1], {
    items: [
      { id: "a", accion: "vieja" },
      { id: "b", accion: "" },
    ],
    totalItems: 2,
  });
  const first = deferred();
  const second = deferred();
  const firstDone = patchOptimistically(client, "compras", "a", { accion: "nueva" }, first.action);
  const secondDone = patchOptimistically(client, "compras", "b", { accion: "otra" }, second.action);
  await tick();
  assert.equal(client.getQueryData(["compras", 1]).items[0].accion, "nueva");
  first.reject(new Error("no"));
  await assert.rejects(firstDone);
  second.resolve();
  await secondDone;
  assert.deepEqual(
    client.getQueryData(["compras", 1]).items.map((row) => row.accion),
    ["vieja", "otra"],
  );
});

import PocketBase from "pocketbase";

import { getErrorMessage, isTimeout, timeoutFor, timeoutMessage } from "../src/lib/requests/timeouts.ts";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";

const LECTURA = "El servidor tardó demasiado. Inténtalo de nuevo.";
const ESCRITURA = "No se pudo confirmar el guardado a tiempo. Revisa si quedó guardado antes de reintentar.";
const vencido = new DOMException("signal timed out", "TimeoutError");

test("sin archivos 20 s, con archivos 120 s", () => {
  const plano = new FormData();
  plano.append("oc", "123");
  const conArchivo = new FormData();
  conArchivo.append("adjunto", new Blob(["x"]), "x.pdf");
  assert.equal(timeoutFor(plano), 20000);
  assert.equal(timeoutFor(conArchivo), 120000);
  assert.equal(timeoutFor({ oc: "123" }), 20000);
  assert.equal(timeoutFor(undefined), 20000);
});

test("mensaje según lectura, escritura u otro error", () => {
  assert.equal(getErrorMessage(vencido, "x"), LECTURA);
  assert.equal(getErrorMessage(vencido, "x", { write: true }), ESCRITURA);
  assert.equal(getErrorMessage(new Error("sin permiso"), "x"), "sin permiso");
  assert.equal(getErrorMessage({}, "Error al guardar"), "Error al guardar");
  assert.equal(timeoutMessage(new Error("otro"), { write: true }), null);
});

test("reconoce el tiempo agotado tal como lo entrega PocketBase", async () => {
  const server = createServer(() => {
    // nunca responde
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const pb = new PocketBase(`http://127.0.0.1:${server.address().port}`);
  pb.beforeSend = (url, options) => ({ url, options: { ...options, signal: AbortSignal.timeout(50) } });
  try {
    const error = await pb
      .collection("compras")
      .getList()
      .then(
        () => null,
        (e) => e,
      );
    assert.equal(isTimeout(error), true);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

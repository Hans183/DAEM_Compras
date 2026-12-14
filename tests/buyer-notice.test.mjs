import PocketBase from "pocketbase";

import { loadBuyerNotice } from "../src/lib/buyer-notice.ts";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";

const compra = {
  id: "compra1",
  numero_ordinario: 123,
  descripcion: "Resmas de papel",
  expand: {
    comprador: { email: "comprador@daem.test", name: "Ana" },
    unidad_requirente: { nombre: "Liceo" },
  },
};

/** PocketBase de juguete: solo acepta el token "bueno" y anota lo que le piden. */
async function fakePocketBase(record = compra) {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({ url: request.url, authorization: request.headers.authorization });
    const send = (status, body) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (request.headers.authorization !== "bueno") return send(401, { message: "no autorizado" });
    if (request.url.startsWith("/api/collections/users/auth-refresh")) {
      return send(200, { token: "bueno", record: { id: "u1", collectionName: "users" } });
    }
    return send(200, record);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const pb = new PocketBase(`http://127.0.0.1:${server.address().port}`);
  return { pb, requests, close: () => server.close() };
}

test("sin sesión no se consulta nada ni hay destinatario", async () => {
  const { pb, requests, close } = await fakePocketBase();
  assert.equal(await loadBuyerNotice(pb, "", "compra1"), null);
  assert.equal(requests.length, 0);
  close();
});

test("un token inventado no llega a leer la compra", async () => {
  const { pb, requests, close } = await fakePocketBase();
  await assert.rejects(loadBuyerNotice(pb, "inventado", "compra1"));
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /auth-refresh/);
  close();
});

test("el destinatario y el texto salen de la compra guardada en el servidor", async () => {
  const { pb, requests, close } = await fakePocketBase();
  assert.deepEqual(await loadBuyerNotice(pb, "bueno", "compra1"), {
    email: "comprador@daem.test",
    buyerName: "Ana",
    numeroOrdinario: 123,
    unidadRequirente: "Liceo",
    description: "Resmas de papel",
  });
  assert.match(requests[1].url, /compras\/records\/compra1\?expand=comprador(%2C|,)unidad_requirente/);
  assert.equal(requests[1].authorization, "bueno");
  close();
});

test("si la compra no tiene un correo de comprador visible no se avisa a nadie", async () => {
  const { pb, close } = await fakePocketBase({ ...compra, expand: {} });
  assert.equal(await loadBuyerNotice(pb, "bueno", "compra1"), null);
  close();
});

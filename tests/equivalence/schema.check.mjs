import { api, startLocalPb, URL_LOCAL } from "./local-pb.mjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

let pb;
const records = (name) => `/api/collections/${name}/records`;

before(async () => {
  pb = await startLocalPb();
});
after(() => pb.stop());

test("la vista entrega cada compra con sus órdenes y facturas sumadas", async () => {
  const token = pb.superToken;
  const school = (await api("POST", records("requirente"), { nombre: "Liceo" }, token)).id;
  const nueva = async (numero) =>
    (
      await api(
        "POST",
        records("compras"),
        { unidad_requirente: school, numero_ordinario: numero, estado: "Asignado" },
        token,
      )
    ).id;
  const llena = await nueva(1);
  await nueva(2);
  await api("POST", records("ordenes_compra"), { compra: llena, oc_valor: 100, oc_fecha: "2026-03-05" }, token);
  await api("POST", records("ordenes_compra"), { compra: llena, oc_valor: 50 }, token);
  await api("POST", records("facturas"), { compra: llena, monto: 30 }, token);

  const view = await api("GET", "/api/collections/compras_resumen", null, token);
  for (const name of ["total_oc", "n_oc", "total_facturas"]) {
    assert.equal(view.fields.find((f) => f.name === name)?.type, "number", name);
  }

  const { items } = await api(
    "GET",
    `${records("compras_resumen")}?sort=numero_ordinario&expand=unidad_requirente`,
    null,
    token,
  );
  assert.deepEqual(
    items.map((i) => [i.total_oc, i.n_oc, i.total_facturas, i.primera_oc_fecha.slice(0, 10)]),
    [
      [150, 2, 30, "2026-03-05"],
      [0, 0, 0, ""],
    ],
  );
  assert.equal(items[0].expand.unidad_requirente.nombre, "Liceo");

  const anonymous = await (await fetch(`${URL_LOCAL}${records("compras_resumen")}`)).json();
  assert.equal(anonymous.items?.length ?? 0, 0);
});

test("las relaciones más consultadas tienen índice", async () => {
  const orders = await api("GET", "/api/collections/ordenes_compra", null, pb.superToken);
  assert.ok(orders.indexes.some((index) => index.includes("idx_ordenes_compra_compra")));
});

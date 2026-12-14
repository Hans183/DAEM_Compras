// Qué puede leer cada rol. Variables: POCKETBASE_BIN y PB_SCHEMA (archivo generado).
// node --test tests/equivalence/permisos.check.mjs
import { api, startLocalPb } from "./local-pb.mjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const PASSWORD = "prueba-local-12345";
/** Colecciones que el Observador solo lee de su establecimiento */
const LIMITADAS = [
  "compras",
  "compras_resumen",
  "ordenes_compra",
  "facturas",
  "historial_compras",
  "recepciones",
  "recepcion_detalles",
  "acciones",
  "ingresos_mensuales_sep",
  "sep_rrhh",
  "proyeccion_sep",
];
const SIN_LIMITE = [["Admin"], ["Comprador"], ["SEP"], ["Bodega"], ["Encargado compras"], ["SEP", "Admin"], []];

let pb;
let own;
let other;
let totals;

const create = async (collection, body) =>
  (await api("POST", `/api/collections/${collection}/records`, body, pb.superToken)).id;

let folio = 0;

/** Un registro en cada colección limitada para el establecimiento dado (o sin establecimiento) */
async function seedSchool(school) {
  const ids = {};
  ids.compras = await create("compras", { unidad_requirente: school });
  ids.compras_resumen = ids.compras;
  ids.ordenes_compra = await create("ordenes_compra", { compra: ids.compras });
  ids.facturas = await create("facturas", { compra: ids.compras });
  ids.historial_compras = await create("historial_compras", { compra: ids.compras });
  ids.recepciones = await create("recepciones", { compra: ids.compras, folio: ++folio });
  ids.recepcion_detalles = await create("recepcion_detalles", { recepcion: ids.recepciones });
  ids.acciones = await create("acciones", { establecimiento: school });
  ids.ingresos_mensuales_sep = await create("ingresos_mensuales_sep", { requirente: school });
  ids.sep_rrhh = await create("sep_rrhh", { escuelas: school });
  ids.proyeccion_sep = await create("proyeccion_sep", { establecimiento: school });
  return ids;
}

let users = 0;
async function loginAs(role, dependencia = "") {
  const email = `u${users++}@local.test`;
  await create("users", { email, password: PASSWORD, passwordConfirm: PASSWORD, role, dependencia });
  return (await api("POST", "/api/collections/users/auth-with-password", { identity: email, password: PASSWORD }))
    .token;
}

const listIds = async (collection, token) => {
  const { items } = await api("GET", `/api/collections/${collection}/records?perPage=100`, null, token);
  return items.map((item) => item.id).sort();
};

before(async () => {
  pb = await startLocalPb();
  const schoolA = await create("requirente", { nombre: "A", active: true });
  const schoolB = await create("requirente", { nombre: "B", active: true });
  own = { school: schoolA, ids: await seedSchool(schoolA) };
  other = await seedSchool(schoolB);
  await seedSchool("");
  totals = {};
  for (const collection of LIMITADAS) totals[collection] = await listIds(collection, pb.superToken);
});
after(() => pb?.stop());

test("los demás roles leen todo, como antes", async () => {
  for (const role of SIN_LIMITE) {
    const token = await loginAs(role, own.school);
    for (const collection of LIMITADAS) {
      assert.deepEqual(await listIds(collection, token), totals[collection], `${role.join("+")} en ${collection}`);
    }
  }
});

test("el Observador solo lee su establecimiento, aunque tenga otro rol", async () => {
  for (const role of [["Observador"], ["Observador", "SEP"], ["Admin", "Observador"]]) {
    const token = await loginAs(role, own.school);
    for (const collection of LIMITADAS) {
      const who = `${role.join("+")} en ${collection}`;
      assert.deepEqual(await listIds(collection, token), [own.ids[collection]], who);
      await assert.rejects(
        api("GET", `/api/collections/${collection}/records/${other[collection]}`, null, token),
        /404/,
        who,
      );
    }
  }
});

test("un Observador sin establecimiento no lee nada", async () => {
  const token = await loginAs(["Observador"]);
  for (const collection of LIMITADAS) assert.deepEqual(await listIds(collection, token), [], collection);
});

test("el Observador sigue viendo los nombres que las pantallas necesitan", async () => {
  const token = await loginAs(["Observador"], own.school);
  assert.equal((await listIds("requirente", token)).length, 2);
  assert.ok((await listIds("users", token)).length > 1);
});

test("sin sesión no se lee nada", async () => {
  for (const collection of LIMITADAS) {
    const result = await api("GET", `/api/collections/${collection}/records`).catch(() => ({ items: [] }));
    assert.deepEqual(result.items, [], collection);
  }
});

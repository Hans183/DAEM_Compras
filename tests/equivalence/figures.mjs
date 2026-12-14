// Cifras de las pantallas contra un PocketBase local.
// node tests/equivalence/figures.mjs capture   (con el código de antes)
// node tests/equivalence/figures.mjs compare   (con el código nuevo: deben ser idénticas)
// Variables: POCKETBASE_BIN, PB_SCHEMA y FIGURES_DIR.
import "./alias.mjs";

import { startLocalPb, URL_LOCAL } from "./local-pb.mjs";
import { PASSWORD, seed } from "./seed.mjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

process.env.NEXT_PUBLIC_POCKETBASE_URL = URL_LOCAL;

const mode = process.argv[2];
const root = process.env.FIGURES_DIR;
if (!root || !["capture", "compare"].includes(mode))
  throw new Error("Uso: FIGURES_DIR=... figures.mjs capture|compare");
const golden = join(root, "golden.json");
if (mode === "capture") rmSync(root, { recursive: true, force: true });
mkdirSync(join(root, "data"), { recursive: true });

const RealDate = Date;
/** "Ahora" fijo, para que las solicitudes estancadas salgan iguales en ambas corridas */
function freeze(at) {
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [at]));
    }
    static now() {
      return at;
    }
  };
}

const local = await startLocalPb({ dir: join(root, "data") });
try {
  const previous = mode === "compare" ? JSON.parse(readFileSync(golden, "utf8")) : null;
  const data = previous?.data ?? (await seed(local.superToken));
  const now = previous?.now ?? RealDate.now() + 30 * 86_400_000;

  const { default: pb } = await import("@/lib/pocketbase");
  const { getDashboardStats } = await import("@/services/dashboard.service");
  const { getSepSchoolReport } = await import("@/services/reports.service");
  const resumen = await import("@/services/compras-resumen.service");
  await pb.collection("users").authWithPassword("admin@local.test", PASSWORD);

  /** Cuántas peticiones a PocketBase hace una llamada */
  const requestsOf = async (action) => {
    const previousHook = pb.beforeSend;
    let count = 0;
    pb.beforeSend = (url, options) => {
      count++;
      return previousHook(url, options);
    };
    await action();
    pb.beforeSend = previousHook;
    return count;
  };

  freeze(now);
  const figures = {
    dashboard: await getDashboardStats(data.year),
    dashboardNext: await getDashboardStats(data.year + 1),
    reports: [],
    sepSums: await resumen.getSepSumsBySchool(data.year),
  };
  for (const school of data.schools)
    figures.reports.push(await getSepSchoolReport(school.id, school.nombre, data.year));
  globalThis.Date = RealDate;
  const plain = JSON.parse(JSON.stringify(figures));

  if (mode === "capture") {
    writeFileSync(golden, JSON.stringify({ now, data, figures: plain }));
    console.log(
      `capturado: ${plain.dashboard.totalOrders} solicitudes, ${plain.dashboard.stagnationCount} estancadas, gasto ${plain.dashboard.totalSpent}; año siguiente gasto ${plain.dashboardNext.totalSpent}`,
    );
  } else {
    // Dos compras creadas en el mismo milisegundo no tienen un orden definido en la base,
    // así que las estancadas con los mismos días se comparan ordenadas por número
    for (const figures of [previous.figures, plain]) {
      figures.dashboard.stagnantCompras.sort((a, b) => b.days - a.days || a.numero_ordinario - b.numero_ordinario);
    }
    for (const key of Object.keys(previous.figures)) assert.deepStrictEqual(plain[key], previous.figures[key], key);
    console.log("cifras idénticas");
    assert.equal(await requestsOf(() => resumen.getSepSumsBySchool(data.year)), 1, "peticiones de la proyección");
    for (const school of data.schools) {
      const count = await requestsOf(() => getSepSchoolReport(school.id, school.nombre, data.year));
      assert.equal(count, 4, `peticiones del reporte de ${school.nombre}`);
    }
    // 1.067 solicitudes: dos páginas de 1.000, sin pedir las órdenes aparte
    assert.equal(await requestsOf(() => getDashboardStats(data.year)), 2, "peticiones del tablero");
    const { getComprasConAccion } = await import("@/services/compras.service");
    const conAccion = await local.count("compras", 'accion != ""');
    assert.ok(conAccion > 1000);
    assert.equal((await getComprasConAccion()).length, conAccion, "compras con acción");
    assert.equal(
      (await getComprasConAccion(data.schools[0].id)).length,
      await local.count("compras", `accion != "" && unidad_requirente = "${data.schools[0].id}"`),
    );
    console.log("peticiones correctas");
  }
} finally {
  local.stop();
}

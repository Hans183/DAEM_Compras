import { summarizeOcs } from "../src/lib/oc-summary.ts";
import assert from "node:assert/strict";
import test from "node:test";

test("las órdenes anteriores al año no se suman", () => {
  const ocs = [
    { oc_valor: 100, oc_fecha: "2025-12-20 00:00:00.000Z", created: "2025-12-20 10:00:00.000Z" },
    { oc_valor: 50, oc_fecha: "", created: "2026-02-01 10:00:00.000Z" },
    { oc_valor: 30, oc_fecha: "2026-03-05 00:00:00.000Z", created: "2026-03-05 10:00:00.000Z" },
  ];
  assert.deepEqual(summarizeOcs(ocs, "2026-01-01"), {
    total_oc: 80,
    n_oc: 2,
    primera_oc_fecha: "2026-03-05 00:00:00.000Z",
  });
  assert.deepEqual(summarizeOcs([], "2026-01-01"), { total_oc: 0, n_oc: 0, primera_oc_fecha: "" });
});

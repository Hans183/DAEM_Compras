import { keepPreviousData, QueryClient, QueryObserver } from "@tanstack/react-query";

import { effectiveSchool } from "../src/lib/effective-school.ts";
import { isUpdating } from "../src/lib/query/is-updating.ts";
import { singleFlight } from "../src/lib/single-flight.ts";
import assert from "node:assert/strict";
import test from "node:test";

test("con los datos del filtro anterior en pantalla, la consulta se sigue viendo como actualizándose", async () => {
  const client = new QueryClient();
  const observer = new QueryObserver(client, { queryKey: ["dashboard", 2026], queryFn: async () => 2026 });
  const unsubscribe = observer.subscribe(() => {
    // solo mantiene viva la consulta
  });
  await observer.refetch();
  assert.equal(isUpdating(observer.getCurrentResult()), false);

  let answer;
  observer.setOptions({
    queryKey: ["dashboard", 2025],
    queryFn: () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
    placeholderData: keepPreviousData,
  });
  const waiting = observer.getCurrentResult();
  assert.equal(waiting.data, 2026);
  assert.equal(isUpdating(waiting), true);
  answer(2025);
  unsubscribe();
});

test("la primera carga usa skeleton, no el aviso de actualizando", () => {
  assert.equal(isUpdating({ isFetching: true, isPending: true }), false);
});

test("un Observador queda limitado a su establecimiento aunque la sesión llegue tarde", () => {
  const observador = { role: ["Observador"], dependencia: "liceo" };
  assert.equal(effectiveSchool(observador, "all"), "liceo");
  assert.equal(effectiveSchool(observador, "otra"), "liceo");
  assert.equal(effectiveSchool({ role: ["Admin"], dependencia: "liceo" }, "all"), "all");
  assert.equal(effectiveSchool(null, "all"), "all");
});

test("un doble clic no lanza una segunda eliminación mientras la primera sigue en curso", async () => {
  const run = singleFlight();
  const done = [];
  let finish;
  const first = run(async () => {
    await new Promise((resolve) => {
      finish = resolve;
    });
    done.push("primera");
  });
  await run(async () => {
    done.push("segunda");
  });
  finish();
  await first;
  await run(async () => {
    done.push("tercera");
  });
  assert.deepEqual(done, ["primera", "tercera"]);
});

test("una acción que falla no deja el candado puesto", async () => {
  const run = singleFlight();
  await assert.rejects(run(() => Promise.reject(new Error("no"))));
  let ran = false;
  await run(async () => {
    ran = true;
  });
  assert.equal(ran, true);
});

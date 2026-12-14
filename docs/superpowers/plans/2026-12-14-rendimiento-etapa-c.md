# Etapa C: vista `compras_resumen` e índices — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que Tablero, Proyección SEP y Reporte SEP lean cada compra ya sumada desde PocketBase, sin que cambie ninguna cifra.

**Architecture:** Una colección de vista `compras_resumen` (una fila por compra con totales de órdenes y facturas) reemplaza las consultas por grupos de 50. Las reglas de negocio siguen en TypeScript. Antes de cambiar nada se captura la salida del código actual contra un PocketBase local y se exige que la nueva sea idéntica.

**Tech Stack:** PocketBase 0.34.2 (JS SDK 0.26), Next.js 16, React Query 5, `node --test` (Node 24), Python 3 para generar el archivo de importación.

**Spec:** `docs/superpowers/specs/2026-12-14-etapa-c-design.md` (contiene el SQL de la vista y la lista de índices: se copian tal cual).

## Global Constraints

- `.env.local` apunta a **producción**: no leer ni escribir datos ahí. Todo se prueba en PocketBase local (`http://127.0.0.1:8099`).
- **No hacer `git push`**: cada push se publica solo y el código necesita que la vista exista antes en el servidor. Commits directos a `master`.
- Ninguna cifra cambia; ningún rol ve más ni menos que antes.
- La exportación de colecciones y los archivos de importación no se commitean.
- Textos de la interfaz en español.

## Review Focus

1. Compra sin órdenes ni facturas: aporta 0 y sigue contando como solicitud (no "con OC").
2. Orden creada antes del 1 de enero del año consultado: el Tablero sigue sin sumarla.
3. Más de 1.000 compras: ninguna pantalla se queda con la primera página.
4. Establecimiento sin compras SEP, o con facturas mayores que sus órdenes: "obligadas" nunca es negativo y se calcula por establecimiento, no por compra.
5. Vista ausente en el servidor (orden de despliegue invertido): aparece un aviso de error, no cifras en cero.

---

### Task 1: PocketBase local, vista e índices

**Files:**
- Create: `pocketbase/compras_resumen.sql` (el SQL del spec)
- Create: `pocketbase/indices.json` — `{ "<colección>": ["CREATE INDEX `idx_<colección>_<col>` ON `<colección>` (`<col>`)", …] }`
- Create: `pocketbase/generar_importacion.py` — `python generar_importacion.py <exportacion.json> <salida.json>`: escribe **todas** las colecciones de la exportación, agrega los índices sin quitar los existentes y añade la vista con `listRule`/`viewRule` = `@request.auth.id != ""`.
- Create: `tests/equivalence/local-pb.mjs` — `startLocalPb(): Promise<{ url, superToken, stop() }>`; ejecutable desde `POCKETBASE_BIN`, datos en un directorio temporal nuevo, importa el archivo de `PB_SCHEMA` con `deleteMissing: false`.
- Test: `tests/equivalence/schema.check.mjs`

**Interfaces:**
- Produces: `startLocalPb()`; `api(method, path, body, token)` exportado desde `local-pb.mjs`.

- [ ] **Step 1: Escribir `schema.check.mjs`** — `node:test` que levanta el PocketBase local y afirma: la colección `compras_resumen` existe y sus campos `total_oc`, `n_oc`, `total_facturas` son `number`; con una compra con OC 100 y 50 (una sin fecha) y factura 30 devuelve `total_oc=150, n_oc=2, total_facturas=30`; una compra vacía devuelve `0, 0, 0` y `primera_oc_fecha=""`; sin sesión no lista nada; `ordenes_compra` tiene `idx_ordenes_compra_compra`.
- [ ] **Step 2: Ejecutarlo sin el generador.** Run: `node --test tests/equivalence/schema.check.mjs` → Expected: FAIL (no existe `compras_resumen`).
- [ ] **Step 3: Crear el SQL, los índices y el generador**, y generar el archivo en el scratchpad.
- [ ] **Step 4: Ejecutar de nuevo** → Expected: PASS.
- [ ] **Step 5: Commit** `feat: vista compras_resumen e índices para PocketBase`

### Task 2: Capturar las cifras del código actual

**Files:**
- Create: `tests/equivalence/alias.mjs` — gancho `module.registerHooks` que resuelve `@/x` → `src/x.ts` y los imports relativos sin extensión.
- Create: `tests/equivalence/seed.mjs` — `seed(api, superToken): Promise<{ schools: {id,nombre}[], year: number }>`
- Create: `tests/equivalence/figures.mjs` — `collectFigures(): Promise<object>` y modos `capture` / `compare`
- Create: `src/services/compras-resumen.service.ts`
- Modify: `src/app/(main)/dashboard/proyeccion-sep/page.tsx` (mover, sin cambiar, el cálculo de facturas y órdenes)

**Interfaces:**
- Produces: `getSepSumsBySchool(year: number): Promise<{ facturadas: Record<string, number>; obligadas: Record<string, number> }>` en `compras-resumen.service.ts` (en esta tarea, con las consultas actuales). `obligadas` = `max(0, órdenes − facturas)` por establecimiento.

Los datos de `seed` incluyen: 1.200 compras; con 0, 1 y 3 órdenes; con y sin `fecha_inicio`; anuladas y en cada estado; órdenes sin `oc_fecha`; una compra con `fecha_inicio` del año siguiente y orden creada hoy (caso del Review Focus 2); dos establecimientos SEP, uno sin compras y otro con facturas mayores que sus órdenes; más de 1.000 compras con acción; ingresos, RRHH y acciones de ambos.

`collectFigures` inicia sesión como un usuario `Admin` local y devuelve: `getDashboardStats(year)` y `(year+1)`, `getSepSchoolReport` de cada establecimiento, `getSepSumsBySchool(year)`. `capture` guarda el JSON y los datos quedan en el directorio indicado; `compare` reutiliza esos mismos datos y usa `assert.deepStrictEqual`.

- [ ] **Step 1: Extraer `getSepSumsBySchool`** y usarlo en la página. Run: `npx tsc --noEmit` → Expected: sin errores.
- [ ] **Step 2: Escribir alias, seed y figures.** Run: `node tests/equivalence/figures.mjs capture` → Expected: JSON escrito, con `totalOrders > 1000`.
- [ ] **Step 3: Comprobar que la comparación funciona.** Run: `node tests/equivalence/figures.mjs compare` → Expected: idéntico.
- [ ] **Step 4: Commit** `test: captura de cifras antes de la etapa C`

### Task 3: Proyección SEP sobre la vista

**Files:**
- Modify: `src/services/compras-resumen.service.ts`
- Create: `src/types/compra-resumen.ts`
- Test: `tests/equivalence/figures.mjs`

**Interfaces:**
- Produces: `interface CompraResumen` (las columnas de la vista, con `expand?` de `unidad_requirente`, `comprador`, `subvencion`) y `getComprasResumen(options: { filter: string; sort?: string; expand?: string; fields?: string }): Promise<CompraResumen[]>` (`getFullList`, `batch: 1000`). `getSepSumsBySchool` conserva su firma y el mismo filtro de año y `Ley SEP`.

- [ ] **Step 1: Test que falla:** en `figures.mjs`, `compare` afirma además que `getSepSumsBySchool` hace una sola petición (contar con `pb.beforeSend`). Expected: FAIL (hace más de una).
- [ ] **Step 2: Implementar sobre `compras_resumen`.**
- [ ] **Step 3:** Run: `node tests/equivalence/figures.mjs compare` → Expected: PASS. `npx tsc --noEmit` → sin errores.
- [ ] **Step 4: Commit** `perf: proyección SEP lee compras ya sumadas`

### Task 4: Reporte SEP sobre la vista

**Files:** Modify `src/services/reports.service.ts`; Test `tests/equivalence/figures.mjs`

**Interfaces:** Consumes `getComprasResumen`. `getSepSchoolReport` conserva firma y resultado; `monthlyEvolution` usa `n_oc` como `count` y `total_oc` como `amount`.

- [ ] **Step 1: Test que falla:** `compare` afirma 4 peticiones por establecimiento.
- [ ] **Step 2: Implementar.**
- [ ] **Step 3:** `compare` → PASS; `tsc` limpio.
- [ ] **Step 4: Commit** `perf: reporte SEP lee compras ya sumadas`

### Task 5: Tablero sobre la vista

**Files:** Create `src/lib/oc-summary.ts`; Modify `src/services/dashboard.service.ts`; Test `tests/oc-summary.test.mjs`, `tests/equivalence/figures.mjs`

**Interfaces:**
- Produces: `summarizeOcs(ocs: { oc_valor?: number; oc_fecha?: string; created: string }[], since: string): { total_oc: number; n_oc: number; primera_oc_fecha: string }` — ignora las órdenes con `created < since`; `primera_oc_fecha` es la menor `oc_fecha` no vacía.

Las filas con `primera_oc_creada` no vacía y anterior a `since` (`${year}-01-01`) se recalculan con `summarizeOcs` pidiendo solo las órdenes de esas compras, en grupos de 50. El resto usa los totales de la vista. Se conserva `sort: "-created"`.

- [ ] **Step 1: Test que falla**

```js
test("las órdenes anteriores al año no se suman", () => {
  const ocs = [
    { oc_valor: 100, oc_fecha: "2025-12-20 00:00:00.000Z", created: "2025-12-20 10:00:00.000Z" },
    { oc_valor: 50, oc_fecha: "", created: "2026-02-01 10:00:00.000Z" },
    { oc_valor: 30, oc_fecha: "2026-03-05 00:00:00.000Z", created: "2026-03-05 10:00:00.000Z" },
  ];
  assert.deepEqual(summarizeOcs(ocs, "2026-01-01"), { total_oc: 80, n_oc: 2, primera_oc_fecha: "2026-03-05 00:00:00.000Z" });
  assert.deepEqual(summarizeOcs([], "2026-01-01"), { total_oc: 0, n_oc: 0, primera_oc_fecha: "" });
});
```

- [ ] **Step 2:** `node --test tests/oc-summary.test.mjs` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar `summarizeOcs` y el tablero sobre la vista.**
- [ ] **Step 4:** prueba y `compare` → PASS (incluye `year+1`); `tsc` limpio.
- [ ] **Step 5: Commit** `perf: tablero lee compras ya sumadas`

### Task 6: Acciones sin tope de 1.000

**Files:** Modify `src/services/compras.service.ts`, `src/app/(main)/dashboard/acciones/page.tsx`; Test `tests/equivalence/figures.mjs`

**Interfaces:**
- Produces: `getComprasConAccion(unidadId?: string): Promise<Compra[]>` — `getFullList` con `filter: accion != ""` (más `unidad_requirente = "<id>"` si se pasa), `sort: "-created"`, `expand: "unidad_requirente,ordenes_compra(compra)"`.

La página usa el mismo `queryOf("acciones", "uso", …)`. El `expand` actual no trae `comprador`: se mantiene igual.

- [ ] **Step 1: Test que falla:** `compare` afirma que `getComprasConAccion()` devuelve tantas compras como hay con acción (más de 1.000).
- [ ] **Step 2: Implementar y usarlo en la página.**
- [ ] **Step 3:** `compare` → PASS; `tsc` limpio.
- [ ] **Step 4: Commit** `fix: acciones suma todas las compras, no solo mil`

### Task 7: Verificación y entrega

- [ ] **Step 1:** Con un PocketBase local **sin** la vista, `getDashboardStats` rechaza (no devuelve ceros).
- [ ] **Step 2:** `node --test "tests/*.test.mjs"`, `npx tsc --noEmit`, `npm run build`, `npx biome check src tests pocketbase` → todo en verde (solo avisos previos).
- [ ] **Step 3:** Generar `pb_schema_etapa_c.json` en Descargas desde una exportación nueva (si la persona no la ha dado, desde `pb_schema_permisos.json`) y verificar que solo difiere en índices y en la vista.
- [ ] **Step 4:** Entregar los pasos de PocketBase y esperar su confirmación antes de cualquier `git push`.

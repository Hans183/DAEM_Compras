# Rendimiento etapa A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que Compras DAEM se sienta rápida: nada bloquea, nada se pide dos veces, la carga se ve y pesa menos.

**Architecture:** Se mantiene Next.js en el cliente contra PocketBase. React Query pasa a ser la única caché; un solo gancho de PocketBase (`afterSend`) la invalida tras cada escritura, así ninguna pantalla tiene que acordarse de hacerlo. Los tiempos límite se ponen en un solo lugar (`beforeSend`).

**Tech Stack:** Next 16, React 19, PocketBase JS 0.26, @tanstack/react-query 5, Biome, `node --test` (Node 24).

**Spec:** `docs/superpowers/specs/2026-12-14-rendimiento-design.md`

## Global Constraints

- `.env.local` apunta a **producción**: nunca crear, editar ni borrar datos al probar. Las pruebas de escritura usan PocketBase de prueba o las hace la persona dueña del repo. Nadie más que ella escribe su contraseña.
- Ninguna cifra de tablero ni reporte cambia. Ninguna regla de negocio ni diseño visual cambia.
- Tiempos límite: consultas 20 000 ms; con archivos 120 000 ms; feriados 5 000 ms; correo 10 000 ms para conectar y 20 000 ms sin respuesta.
- Textos en español.
- Verificación de cada tarea: `npx tsc --noEmit`, `npx biome check <archivos tocados>` sin errores, `node --test "tests/*.test.mjs"`, `npm run build`.
- Commits directos a `master`, uno por tarea, sin push.
- Los módulos con pruebas solo importan paquetes o `import type` (Node no resuelve `@/`).

## Review Focus

1. Una escritura vence por tiempo pero el servidor sí la aplicó: el aviso pide revisar antes de reintentar y no hay reintento automático (tareas 2 y 4).
2. Cerrar sesión y entrar con otra cuenta, sobre todo Observador: no aparece ninguna fila de la anterior (tarea 4).
3. El servidor rechaza una eliminación ya quitada de la pantalla: la fila vuelve y se avisa (tarea 7).
4. El correo falla cuando el formulario ya se cerró: aparece un aviso con el N° de ordinario (tarea 3).
5. Dos escrituras seguidas y una falla: revertir la fallida no resucita la que sí se eliminó (tarea 7).

---

### Task 1: Medición inicial

**Files:** Create: `docs/superpowers/plans/rendimiento-mediciones.md`

- [ ] **Step 1:** `npm run build`; anotar el tamaño total de `.next/static/chunks` y el de los 5 archivos más grandes.
- [ ] **Step 2:** Con `npm start` y la sesión iniciada por la persona dueña en el panel de navegador, anotar peticiones a PocketBase al abrir Tablero, Compras, Recepciones y Proyección SEP, y al volver a Compras (solo lectura). Guardar también las cifras visibles del Tablero, Proyección SEP y Reporte SEP de un colegio, para comparar al final.
- [ ] **Step 3:** Commit `docs: medición inicial de rendimiento`.

## Lote 1: que nada bloquee

### Task 2: Tiempos límite

**Files:**
- Create: `src/lib/requests/timeouts.ts`, `tests/timeouts.test.mjs`
- Modify: `src/lib/pocketbase.ts`, `src/services/holidays.service.ts`, `src/lib/mail.ts`

**Interfaces — Produces:**
- `timeoutFor(body: unknown): number`: 120000 si `body` es `FormData` con algún `Blob`; si no, 20000.
- `isTimeout(error: unknown): boolean`: reconoce `TimeoutError` directo y el envuelto por PocketBase (`isAbort` / `originalError`).
- `getErrorMessage(error: unknown, fallback: string, opts?: { write?: boolean }): string`

- [ ] **Step 1:** Pruebas: `FormData` sin archivos → `20000`; con `Blob` → `120000`; objeto plano → `20000`. Con un error de tiempo: lectura → `"El servidor tardó demasiado. Inténtalo de nuevo."`; escritura → `"No se pudo confirmar el guardado a tiempo. Revisa si quedó guardado antes de reintentar."`; otro error con `message` → ese mensaje; sin `message` → `fallback`.
- [ ] **Step 2:** `node --test "tests/*.test.mjs"` → FALLA (módulo inexistente).
- [ ] **Step 3:** Implementar. En `pocketbase.ts`, `pb.beforeSend` agrega `signal: AbortSignal.timeout(timeoutFor(options.body))` si no viene `signal`. `getHolidays` usa 5000 ms (su `catch` actual ya devuelve `[]`). `createTransport`: `connectionTimeout: 10000`, `greetingTimeout: 10000`, `socketTimeout: 20000`.
- [ ] **Step 4:** Los `toast.error` de los diálogos de guardar y eliminar usan `getErrorMessage(..., { write: true })`; los de carga, sin `write`.
- [ ] **Step 5:** Verificación global y commit `feat: tiempos límite en PocketBase, feriados y correo`.

### Task 3: Correo en segundo plano

**Files:**
- Create: `src/lib/send-in-background.ts`, `tests/send-in-background.test.mjs`
- Modify: `src/app/(main)/dashboard/compras/components/compra-dialog.tsx:275-345`, `src/actions/send-email.ts`, `src/lib/mail.ts`

**Interfaces — Produces:** `sendInBackground(send: () => Promise<{ success: boolean }>, onFail: () => void): void`

- [ ] **Step 1:** Pruebas: retorna sin esperar a un `send` que nunca resuelve; `onFail` se llama una vez si resuelve `{ success: false }` y si rechaza; no se llama con `{ success: true }`.
- [ ] **Step 2:** Ejecutar → FALLA.
- [ ] **Step 3:** Implementar y usarlo en las dos llamadas a `notifyBuyer`. Aviso: `toast.warning("La compra N° {n} se guardó, pero no se pudo avisar al comprador por correo.")`.
- [ ] **Step 4:** `notifyBuyer` y `sendMail` devuelven solo `{ success, messageId? }`, sin el objeto `error` (no cruza bien del servidor al cliente; queda en el log).
- [ ] **Step 5:** Verificación global y commit `feat: avisar al comprador sin bloquear el guardado`.

## Lote 2: no pedir dos veces

### Task 4: Caché compartida

**Files:**
- Create: `src/lib/query/invalidation.ts`, `src/lib/query/provider.tsx`, `src/hooks/queries/use-catalogs.ts`, `tests/invalidation.test.mjs`
- Modify: `src/app/layout.tsx` (QueryProvider envuelve a AuthProvider), `src/lib/pocketbase.ts`

**Interfaces — Produces:**
- `collectionFromUrl(url: string): string | null` (de `/api/collections/{nombre}/records...`)
- `invalidateCollection(client: QueryClient, collection: string): void`: invalida las consultas cuyo `meta.collections` la incluya.
- `shouldClearCache(previousUserId: string | null, nextUserId: string | null): boolean`: verdadero si había usuario y cambió o salió.
- `queryClient` (singleton del navegador), `QueryProvider`.
- `useRequirentes(params)`, `useSubvenciones(params)`, `useUsers(params)`, `useDimensiones()`: `staleTime: 300_000`, devuelven el `UseQueryResult` del servicio.

**Nombres de consulta** (primer elemento de `queryKey`, seguido de los parámetros) y `meta.collections`. Los usan las tareas 5 a 7:

| Nombre | Colecciones |
|---|---|
| `requirentes` | `requirente` |
| `subvenciones` | `suvenciones` |
| `users` | `users`, `requirente` |
| `dimensiones` | `dimension` |
| `compras` | `compras`, `ordenes_compra`, `facturas`, `requirente`, `suvenciones`, `users` |
| `recepciones` | `recepciones`, `recepcion_detalles`, `compras`, `ordenes_compra` |
| `facturas` / `ordenes` / `historial` | `facturas` / `ordenes_compra` / `historial_compras` |
| `acciones` | `acciones`, `compras`, `ordenes_compra`, `dimension`, `requirente` |
| `rrhh-sep` | `sep_rrhh`, `requirente` |
| `ingresos-sep`, `porcentaje-rrhh` | `ingresos_mensuales_sep`, `sep_rrhh`, `requirente` |
| `dashboard` | `compras`, `ordenes_compra`, `requirente`, `users`, `suvenciones` |
| `proyeccion`, `reporte-sep` | `proyeccion_sep`, `compras`, `ordenes_compra`, `facturas`, `sep_rrhh`, `ingresos_mensuales_sep`, `acciones`, `requirente` |

- [ ] **Step 1:** Pruebas: `collectionFromUrl` extrae `compras` con y sin id y query string, y da `null` para `/api/health`; con un `QueryClient` real, `invalidateCollection` marca inválida solo la consulta que declara la colección; `shouldClearCache` → `(null,"a")` falso, `("a","a")` falso, `("a",null)` y `("a","b")` verdadero.
- [ ] **Step 2:** Ejecutar → FALLA.
- [ ] **Step 3:** Implementar. Opciones: consultas `staleTime: 0`, `retry: 1`, `refetchOnWindowFocus: false`; mutaciones `retry: 0`. `pb.afterSend` invalida cuando el método no es GET y `response.status < 400`. El proveedor escucha `pb.authStore.onChange` y hace `queryClient.clear()` según `shouldClearCache`.
- [ ] **Step 4:** Verificación global y commit `feat: caché compartida con React Query`.

### Task 5: Listados y catálogos

**Files:**
- Modify: las páginas y tablas de `compras`, `compras-sep`, `recepciones`, `requirentes`, `users`, `subvenciones`, `rrhh-sep`, `acciones`, `ingresos-sep`, y todo diálogo que cargue catálogos
- Create: `src/hooks/use-debounced-value.ts`

**Interfaces:** Consumes: tarea 4. Produces: `useDebouncedValue<T>(value: T, delayMs = 400): T`

- [ ] **Step 1:** Reemplazar cada `useEffect` de carga por `useQuery` o el hook de catálogo, con `placeholderData: keepPreviousData` en tablas y `enabled: !authLoading` donde el filtro depende del rol. El filtro de Observador/dependencia va dentro de la `queryKey`. Borrar todas las variables `cached*` de módulo y las llamadas manuales de recarga (la invalidación las cubre).
- [ ] **Step 2:** Usar `useDebouncedValue` en los buscadores, también en `users` y `subvenciones`, que hoy consultan en cada tecla. La página vuelve a 1 al cambiar la búsqueda.
- [ ] **Step 3:** `grep -rn "^let cached" src/app` → sin resultados.
- [ ] **Step 4:** Verificación global. En el navegador (solo lectura): volver a Compras muestra la tabla al instante; escribir rápido termina mostrando el resultado del último texto.
- [ ] **Step 5:** Commit `refactor: listados con React Query y debounce`.

### Task 6: Tablero, reportes y ficha de compra

**Files:** Modify: `default/page.tsx`, `proyeccion-sep/page.tsx`, `porcentaje-gasto-rrhh/page.tsx`, `reportes/sep/page.tsx`, `compra-sheet` y sus listas (facturas, órdenes, recepciones, historial), `compras-sep/components/facturas-list.tsx` (todo bajo `src/app/(main)/dashboard/`)

- [ ] **Step 1:** Migrar a `useQuery` con los nombres de la tabla. Las funciones de cálculo se mueven tal cual a `queryFn`, sin cambiar fórmulas. Borrar `yearCacheRef`, `schoolsRef` y `cachedDashboardStats`.
- [ ] **Step 2:** Verificación global y comparar las cifras con las anotadas en la tarea 1: idénticas (salvo cambios reales de datos).
- [ ] **Step 3:** Commit `refactor: tablero y reportes con React Query`.

### Task 7: Actualizar sin esperar al servidor

**Files:**
- Create: `src/lib/query/optimistic.ts`, `tests/optimistic.test.mjs`
- Modify: diálogos `delete-*`, listas de facturas y órdenes, tabla de ingresos, `compras-sep-table.tsx` (acción), celdas de `proyeccion-sep/page.tsx`

**Interfaces — Produces:**
- `removeById<D extends { items: { id: string }[]; totalItems: number } | { id: string }[]>(data: D, id: string): D`
- `runOptimistic<D>(client: QueryClient, queryName: string, apply: (data: D) => D, revert: (current: D, snapshot: D) => D, action: () => Promise<unknown>): Promise<void>`: cancela las consultas de ese nombre, aplica, ejecuta; si falla, revierte solo su cambio y relanza el error.

- [ ] **Step 1:** Pruebas: `removeById` sobre lista paginada baja `totalItems` en 1 y sobre arreglo quita solo ese id; `runOptimistic` muestra el cambio antes de que `action` termine; al rechazar, restaura y relanza; con dos eliminaciones en curso, al fallar una la otra sigue eliminada.
- [ ] **Step 2:** Ejecutar → FALLA.
- [ ] **Step 3:** Implementar y conectar. El diálogo se cierra al confirmar; al fallar, `toast.error(getErrorMessage(error, "No se pudo eliminar", { write: true }))`. Las creaciones siguen esperando respuesta.
- [ ] **Step 4:** Verificación global; probar el rechazo con la red del navegador cortada antes de confirmar (así nada llega a producción). Commit `feat: eliminaciones y ediciones en tabla al instante`.

## Lote 3: que se vea la carga

### Task 8: Skeletons

**Files:** Create: `src/components/skeletons.tsx`. Modify: todo lugar con "Cargando..." a pantalla o sección completa o spinner centrado (dashboard e `imprimir`).

**Interfaces — Produces:** `TableSkeleton({ rows = 8, columns }: { rows?: number; columns: number })`, `CardsSkeleton({ count }: { count: number })`, `ChartSkeleton()`, sobre `@/components/ui/skeleton`.

- [ ] **Step 1:** Crear y aplicar. Se muestran solo cuando no hay datos (`isPending`); al refrescar se conserva el indicador "Actualizando...". Los spinners dentro de botones se quedan.
- [ ] **Step 2:** `grep -rnE "Cargando (compras|tablero|acciones|registros|unidades)" src/app` → sin resultados. Verificación global, revisión visual y commit `feat: skeletons de carga`.

## Lote 4: menos peso

### Task 9: Solo las columnas necesarias

**Files:** Modify: `src/services/reports.service.ts`, `dashboard.service.ts` si falta algo, y las consultas de catálogo que solo llenan un selector

- [ ] **Step 1:** En `getSepSchoolReport`: compras `id,fecha_inicio,created`; ingresos `mes,total_reflejar`; RRHH `mes,total`; acciones `monto_sep`; órdenes `compra,oc_valor`; facturas `compra,monto`.
- [ ] **Step 2:** Borrar `getSepReport` y `SepReportStats` (nadie los usa). Borrar `src/services/requirente.service.ts` cambiando su único importador a `requirentes.service`, conservando su filtro `active` y orden por nombre.
- [ ] **Step 3:** En los demás selectores, agregar `fields` solo con las propiedades que el componente lee. Como el hook de catálogo incluye los parámetros en la clave, `fields` entra como parámetro del servicio.
- [ ] **Step 4:** Verificación global; el Reporte SEP muestra las cifras de la tarea 1. Commit `perf: pedir solo las columnas usadas`.

### Task 10: Bundle, caché de imágenes y celular

**Files:** Modify: `ingresos-sep/page.tsx`, `porcentaje-gasto-rrhh-table.tsx`, `proyeccion-sep-table.tsx`, `next.config.mjs`, `package.json`. Delete: `src/components/ui/{carousel,input-otp,resizable}.tsx`

- [ ] **Step 1:** `const XLSX = await import("xlsx")` dentro de cada función de exportar; `grep -rn 'import \* as XLSX' src` → sin resultados.
- [ ] **Step 2:** Confirmar que nada importa los tres componentes; borrarlos y `npm uninstall axios embla-carousel-react input-otp react-resizable-panels`.
- [ ] **Step 3:** `headers()` en `next.config.mjs`: `source: "/images/:path*"`, `Cache-Control: public, max-age=604800`. Comprobar con `curl -I http://localhost:3000/images/logo-daem.svg`.
- [ ] **Step 4:** Revisar Login, Tablero, Compras y Recepciones a 375×812 y corregir solo desbordes que impidan usar la pantalla.
- [ ] **Step 5:** Repetir las mediciones de la tarea 1 y anotar antes/después. Verificación global y commit `perf: menos JavaScript y caché de imágenes`.

## Lo que este plan no cubre

- Probar en red lenta real y en un teléfono físico: lo hace la persona dueña del repo.
- Etapa C (índices y sumas en PocketBase): diseño aparte.

# Etapa C: sumas en la base e índices

Fecha: 14-12-2026. Estado: pendiente de tu aprobación.

## Para qué

Que Tablero, Proyección SEP y Reporte SEP no se pongan más lentos a medida que crecen las compras, **sin que cambie ninguna cifra**.

## Caminos considerados

| Camino | Qué es | A favor | En contra |
|---|---|---|---|
| 1. Solo índices | Acelerar las búsquedas de la base | Muy poco riesgo, sin cambiar la app | El navegador sigue haciendo las mismas peticiones |
| 2. Índices y vista por compra | La base entrega cada compra con sus órdenes y facturas sumadas | Quita las peticiones que crecen con los datos; las reglas de cálculo siguen en el código actual | Hay que crear la vista y comparar cifras |
| 3. Vistas con totales finales | La base entrega cada cuadro calculado | Lo más liviano | Reescribe las reglas en SQL; más riesgo de que cambie una cifra |

**Elegido:** 2 (recomendación mía; si prefieres 1, se quita la parte de la vista).

## La vista `compras_resumen`

Una fila por compra. Se crea en el panel (colección nueva de tipo *View*). Lectura solo con sesión.

```sql
SELECT
  c.id,
  c.numero_ordinario,
  c.estado,
  c.presupuesto,
  c.unidad_requirente,
  c.comprador,
  c.subvencion,
  c.fecha_inicio,
  c.created,
  c.updated,
  CAST(COALESCE(o.total, 0) AS REAL) AS total_oc,
  CAST(COALESCE(o.cantidad, 0) AS INTEGER) AS n_oc,
  CAST(COALESCE(o.primera_fecha, '') AS TEXT) AS primera_oc_fecha,
  CAST(COALESCE(o.primera_creada, '') AS TEXT) AS primera_oc_creada,
  CAST(COALESCE(f.total, 0) AS REAL) AS total_facturas
FROM compras c
LEFT JOIN (
  SELECT compra, SUM(oc_valor) AS total, COUNT(id) AS cantidad,
         MIN(NULLIF(oc_fecha, '')) AS primera_fecha, MIN(created) AS primera_creada
  FROM ordenes_compra
  GROUP BY compra
) o ON o.compra = c.id
LEFT JOIN (
  SELECT compra, SUM(monto) AS total FROM facturas GROUP BY compra
) f ON f.compra = c.id
```

Probada en un PocketBase 0.34.2 local: tipos correctos, sumas correctas, relaciones expandibles y sin acceso anónimo.

## Qué cambia en cada pantalla

| Pantalla | Peticiones hoy | Después |
|---|---|---|
| Tablero | compras del año y órdenes desde enero (por páginas de 1.000) | la vista, por páginas |
| Proyección SEP | 5 más 2 por cada 50 compras SEP | 5 |
| Reporte SEP | 4 más 2 por cada 50 compras del establecimiento | 4 |
| Acciones | una, con tope de 1.000 compras | sin tope (la vista no le sirve: la tabla y el PDF muestran cada orden) |

Los filtros de año, estado y subvención quedan como están, aplicados sobre la vista. Los rankings, el embudo, los tiempos de ciclo, las proyecciones y la escritura en `proyeccion_sep` no se tocan.

## Índices

| Colección | Columnas |
|---|---|
| `compras` | `fecha_inicio`, `created`, `unidad_requirente`, `subvencion`, `accion`, `numero_ordinario` |
| `ordenes_compra` | `compra` |
| `facturas` | `compra` |
| `recepciones` | `compra` |
| `recepcion_detalles` | `recepcion` |
| `historial_compras` | `compra` |
| `acciones` | `establecimiento` |
| `ingresos_mensuales_sep` | `anio`, `requirente` |
| `sep_rrhh` | `anio`, `escuelas` |

Se entregan en un archivo de importación, como las reglas de permisos. Las búsquedas por texto (`~`) no se benefician.

## Una diferencia posible en el Tablero

Hoy ignora las órdenes creadas antes del 1 de enero del año consultado. La vista suma todas las órdenes de la compra. Solo difiere si una compra de un año tiene órdenes creadas el año anterior. Para mantener la cifra igual: si `primera_oc_creada` de alguna compra es anterior al 1 de enero, el Tablero pide las órdenes de esas compras y descuenta las antiguas.

## Orden de despliegue

Cada `push` se publica solo, así que:

1. Creas la vista e importas los índices en PocketBase.
2. Solo entonces subo el código.

Con el orden inverso, Tablero, Proyección y Reporte fallarían. Los índices y la vista no afectan a la versión actual de la app.

Para volver atrás: revertir el commit; la vista y los índices pueden quedarse.

## Cómo se comprueba que las cifras no cambian

- En un PocketBase local con datos de ejemplo (compras sin órdenes, con varias, sin `fecha_inicio`, anuladas, órdenes sin fecha y del año anterior), se ejecutan el cálculo actual y el nuevo y se comparan los resultados campo por campo.
- Tú comparas Tablero, Proyección y un Reporte SEP antes y después del `push`.

## Sería un fracaso si

- Cambia una cifra.
- Un rol ve menos o más de lo que veía.
- Alguna pantalla falla porque el código llegó antes que la vista.

## Fuera de alcance

Restringir en el servidor la lectura por establecimiento, el tope de 25 coincidencias del buscador de compras, la forma en que Proyección escribe en la base y vistas con totales finales.

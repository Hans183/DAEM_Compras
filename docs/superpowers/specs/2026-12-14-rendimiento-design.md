# Que Compras DAEM se sienta rápida

Fecha: 14-12-2026. Estado: pendiente de tu aprobación.

## Para qué

Que la app no se sienta lenta y no se pierdan usuarios. "Rápida" significa: siempre se ve que algo está pasando, volver a una pantalla ya visitada es inmediato, y nada se queda esperando para siempre.

## Caminos considerados

| Camino | Qué es | A favor | En contra |
|---|---|---|---|
| A | Mejorar dentro de la arquitectura actual, con React Query para los datos | Poco riesgo, se entrega por lotes | Las sumas siguen en el navegador |
| B | A más renderizado en el servidor | Primera carga algo más rápida | Obliga a rehacer el inicio de sesión |
| C | Mover sumas e índices a PocketBase | Lo que más ayuda con muchos datos | Requiere acceso de administrador |

**Elegido por ti:** A y después C. B queda descartado.

## Etapa 1 (A)

Se hace en cuatro lotes, en este orden. Cada uno deja la app funcionando.

### Lote 1: que nada bloquee
- **Correo en segundo plano.** Al guardar una compra, el formulario se cierra sin esperar el envío. Si el correo falla, aparece un aviso de que el comprador no fue notificado. Hoy ese fallo no se muestra.
- **Tiempos límite.** PocketBase: 20 s en consultas y 120 s en operaciones con archivos adjuntos. Feriados: 5 s. Correo: 10 s para conectar y 20 s sin respuesta. Al vencer, se muestra un mensaje que permite reintentar.

### Lote 2: no pedir dos veces lo mismo
- React Query (ya está instalado) reemplaza las cachés sueltas de cada pantalla.
- Listas de apoyo (establecimientos, subvenciones, usuarios, dimensiones): se guardan 5 minutos y se renuevan al modificarlas.
- Tablas: se muestran los datos anteriores mientras llegan los nuevos. Una respuesta atrasada de una búsqueda no puede pisar a la más reciente.
- La caché se vacía al cerrar sesión. Hoy las cachés de la pantalla de compras sobreviven al cambio de usuario.
- **Actualizar sin esperar al servidor:** solo en eliminaciones y en ediciones directas en tabla (acción asignada, celdas de proyección). Si el servidor rechaza, se revierte y se avisa. Las creaciones esperan la respuesta, porque el folio y los montos deben ser los reales.

### Lote 3: que se vea que está cargando
- Skeletons con la forma de cada pantalla (tabla, tarjetas, gráficos) en lugar de "Cargando...".
- Debounce en los buscadores y autocompletados que no lo tengan.

### Lote 4: menos peso
- Pedir solo las columnas necesarias, sobre todo en reportes y proyección.
- Excel se carga solo al exportar.
- Quitar `axios`, y los componentes de interfaz sin uso con sus paquetes (`embla-carousel-react`, `input-otp`, `react-resizable-panels`), tras confirmar que nada los importa.
- Caché de 7 días en el navegador para `/images`.
- Revisión en tamaño celular de las pantallas principales.

## Etapa 2 (C)

Tendrá su propio diseño, después de la etapa 1. Alcance previsto: índices para los filtros más usados y sumas del tablero y reportes calculadas en PocketBase. Para diseñarla necesito el esquema (una exportación de las colecciones) y acordar quién aplica los cambios en el servidor.

## Fuera de alcance

Renderizado en el servidor, cola de trabajos, OpenTelemetry, streaming de IA, conversión a WebP/AVIF. Tampoco cambios de diseño visual ni de reglas de negocio.

## Sería un fracaso si

- Una cifra del tablero o de un reporte cambia.
- Alguien ve datos viejos después de guardar, o datos de otro usuario.
- La pantalla dice que algo se guardó y no se guardó.

## Restricciones y verificación

- Tu entorno local apunta a la base **de producción** (`apicompras.daemlu.cl`). No haré pruebas que creen, editen o borren datos ahí. Para probar el guardado necesito una copia de prueba de PocketBase; si no la hay, te dejo una lista de pasos para que lo pruebes tú.
- No hay pruebas automáticas. Cada lote se verifica con TypeScript, Biome, `npm run build` y revisión en el navegador.
- No he medido tiempos todavía. Antes del lote 1 mido tamaño del JavaScript y cantidad de peticiones por pantalla, para comparar al final.

## Lo que queda a criterio de quien implemente

Nombres de archivos y hooks, forma exacta de cada skeleton y textos de los avisos.

# Mediciones de rendimiento

## Antes (commit ebd8858)

- JavaScript en `.next/static/chunks`: 3 656 855 bytes en total.
- Cinco archivos más grandes (bytes): 439 813, 439 813, 434 930, 224 520, 112 594.
- Peticiones por pantalla y cifras de tablero y reportes: pendientes, requieren sesión iniciada. Se pueden tomar después levantando el commit base junto a la versión nueva y comparando.

## Después (etapa A)

JavaScript sin comprimir que referencia el HTML de cada pantalla, medido con `next start` sobre ambas versiones (bytes):

| Pantalla | Antes | Después | Diferencia |
|---|---:|---:|---:|
| Login | 817 184 | 849 998 | +32 814 |
| Tablero | 1 444 235 | 1 493 936 | +49 701 |
| Compras | 1 097 682 | 1 149 064 | +51 382 |
| Compras SEP | 988 124 | 1 038 948 | +50 824 |
| Recepciones | 1 080 826 | 1 128 664 | +47 838 |
| Acciones | 1 280 077 | 1 332 546 | +52 469 |
| Proyección SEP | 1 427 268 | 1 032 023 | −395 245 |
| Porcentaje RRHH | 1 401 287 | 1 011 377 | −389 910 |
| Ingresos SEP | 1 082 439 | 1 128 917 | +46 478 |
| Reporte SEP | 1 446 720 | 1 494 713 | +47 993 |
| Requirentes | 1 084 363 | 1 132 817 | +48 454 |

- Las dos pantallas que cargaban Excel de entrada bajan unos 390 KB. El resto sube unos 50 KB (React Query y los skeletons): a cambio no repite peticiones al volver a una pantalla.
- Suma de todos los `.js` de `.next/static/chunks`: 3 657 053 → 3 909 356.
- `/images/*` responde `Cache-Control: public, max-age=604800`.
- 375×812: Login sin desbordes. Tablero, Compras y Recepciones sin revisar (requieren sesión).
- Peticiones por pantalla y cifras de tablero y reportes: pendientes (requieren sesión).

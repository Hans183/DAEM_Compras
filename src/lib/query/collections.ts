const SEP = [
  "proyeccion_sep",
  "compras",
  "ordenes_compra",
  "facturas",
  "sep_rrhh",
  "ingresos_mensuales_sep",
  "acciones",
  "requirente",
];

/** Colecciones de PocketBase de las que depende cada consulta: al escribir en una, se vuelve a pedir. */
const QUERY_COLLECTIONS = {
  requirentes: ["requirente"],
  subvenciones: ["suvenciones"],
  users: ["users", "requirente"],
  dimensiones: ["dimension"],
  compras: ["compras", "ordenes_compra", "facturas", "requirente", "suvenciones", "users"],
  recepciones: ["recepciones", "recepcion_detalles", "compras", "ordenes_compra"],
  facturas: ["facturas"],
  ordenes: ["ordenes_compra"],
  historial: ["historial_compras", "compras"],
  acciones: ["acciones", "compras", "ordenes_compra", "dimension", "requirente"],
  "rrhh-sep": ["sep_rrhh", "requirente"],
  "ingresos-sep": ["ingresos_mensuales_sep", "sep_rrhh", "requirente"],
  "porcentaje-rrhh": ["ingresos_mensuales_sep", "sep_rrhh", "requirente"],
  dashboard: ["compras", "ordenes_compra", "requirente", "users", "suvenciones"],
  // La proyección sincroniza `proyeccion_sep` mientras se calcula: invalidarse con eso sería un bucle si fallara
  proyeccion: SEP.filter((collection) => collection !== "proyeccion_sep"),
  "reporte-sep": SEP,
};

export type QueryName = keyof typeof QUERY_COLLECTIONS;

/** `queryKey` y `meta` de una consulta. Los parámetros incluyen todo lo que cambie el resultado. */
export function queryOf(name: QueryName, ...params: unknown[]) {
  return { queryKey: [name, ...params], meta: { collections: QUERY_COLLECTIONS[name] } };
}

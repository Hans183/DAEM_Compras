import type { ListResult } from "pocketbase";

import pb from "@/lib/pocketbase";
import type { Compra, CompraFormData, GetComprasParams } from "@/types/compra";
import { detectarCambios, generarResumenCambios } from "@/utils/change-logger";
import { normalizeString } from "@/utils/string-utils";

import { createHistorialLog } from "./historial.service";

const COMPRAS_COLLECTION = "compras";

/**
 * Get paginated list of compras
 */
export async function getCompras(params: GetComprasParams = {}): Promise<ListResult<Compra>> {
  const {
    page = 1,
    perPage = 30,
    search = "",
    sort = "-created",
    unidad_requirente_filter,
    numero_ordinario,
    descripcion_filter,
    comprador_filter,
    estado_filter,
    created_from,
    created_to,
    fecha_inicio_from,
    fecha_inicio_to,
    anio,
    accion_filter,
    has_accion,
    subvencion_filter,
    unidad_requirente_id,
    search_fields,
    expand = "unidad_requirente,comprador,subvencion,ordenes_compra(compra)",
  } = params;

  try {
    const filters: string[] = [];

    // 1. Búsqueda global (fuzzy search en OCs, Facturas, descripción)
    const activeSearch = search.trim();
    if (activeSearch) {
      const searchParts = [];
      const val = activeSearch;

      // IDs de Compras desde OCs y Facturas (vía fuzzy match)
      const relatedIds = new Set<string>();
      try {
        const promises = [];

        const shouldSearchOc = !search_fields || search_fields.includes("oc");
        const shouldSearchFactura = !search_fields || search_fields.includes("factura");

        if (shouldSearchOc) {
          promises.push(
            pb.collection("ordenes_compra").getFullList({
              filter: `oc ~ "${val}"`,
              fields: "compra",
            }),
          );
        }

        if (shouldSearchFactura) {
          promises.push(
            pb.collection("facturas").getFullList({
              filter: `factura ~ "${val}"`,
              fields: "compra",
            }),
          );
        }

        const results = await Promise.all(promises);

        results.forEach((list) => {
          list.forEach((item) => {
            if (item.compra) relatedIds.add(item.compra);
          });
        });
      } catch (e) {
        console.error("Error fuzzy searching related IDs:", e);
      }

      // Añadir IDs encontrados al filtro
      if (relatedIds.size > 0) {
        const idList = Array.from(relatedIds).slice(0, 25);
        idList.forEach((id) => {
          searchParts.push(`id = "${id}"`);
        });
      }

      // Búsqueda en el índice normalizado si existe
      // Esto cubre descripción y OC (si el índice está bien poblado)
      const normalizedQuery = normalizeString(val);
      searchParts.push(`busqueda_index ~ "${normalizedQuery}"`);

      if (searchParts.length > 0) {
        filters.push(`(${searchParts.join(" || ")})`);
      } else {
        filters.push(`id = "none"`);
      }
    }

    // 2. Filtro estricto de Número Ordinario (usado en check de duplicados y filtros de columna)
    if (numero_ordinario !== undefined && numero_ordinario !== "") {
      filters.push(`numero_ordinario = ${numero_ordinario}`);
    }

    // Filtros específicos por columna
    if (unidad_requirente_filter) {
      filters.push(`unidad_requirente.nombre ~ "${unidad_requirente_filter}"`);
    }

    // Filtro estricto por ID de unidad requirente (para permisos)
    if (unidad_requirente_id) {
      filters.push(`unidad_requirente = "${unidad_requirente_id}"`);
    }

    if (descripcion_filter) {
      filters.push(`descripcion ~ "${descripcion_filter}"`);
    }

    if (comprador_filter) {
      filters.push(`comprador = "${comprador_filter}"`);
    }

    if (estado_filter) {
      filters.push(`estado = "${estado_filter}"`);
    }

    if (subvencion_filter) {
      filters.push(`subvencion = "${subvencion_filter}"`);
    }

    if (accion_filter) {
      filters.push(`accion = "${accion_filter}"`);
    }

    if (has_accion) {
      filters.push(`accion != ""`);
    }

    // Legacy created filters (optional, kept if needed but UI will use fecha_inicio)
    if (created_from) {
      filters.push(`created >= "${created_from}"`);
    }

    if (created_to) {
      filters.push(`created <= "${created_to}"`);
    }

    if (fecha_inicio_from) {
      filters.push(`fecha_inicio >= "${fecha_inicio_from}"`);
    }

    if (fecha_inicio_to) {
      filters.push(`fecha_inicio <= "${fecha_inicio_to}"`);
    }

    if (anio) {
      const nextYear = Number(anio) + 1;
      const startYearDate = `${anio}-01-01`;
      const endYearDate = `${nextYear}-01-01`;
      filters.push(
        `((fecha_inicio >= "${startYearDate}" && fecha_inicio < "${endYearDate}") || (fecha_inicio = "" && created >= "${startYearDate}" && created < "${endYearDate}"))`,
      );
    }

    // Combinar todos los filtros con AND
    const filter = filters.length > 0 ? filters.join(" && ") : "";

    return await pb.collection(COMPRAS_COLLECTION).getList<Compra>(page, perPage, {
      filter,
      sort,
      expand,
    });
  } catch (error) {
    console.error("Error fetching compras:", error);
    throw error;
  }
}

/**
 * Todas las compras con acción, con sus órdenes. Sin tope: con uno, las sumas por acción
 * quedaban incompletas sin aviso.
 */
export function getComprasConAccion(unidadId?: string): Promise<Compra[]> {
  const unidad = unidadId ? ` && unidad_requirente = "${unidadId}"` : "";
  return pb.collection(COMPRAS_COLLECTION).getFullList<Compra>({
    filter: `accion != ""${unidad}`,
    sort: "-created",
    expand: "unidad_requirente,ordenes_compra(compra)",
    batch: 1000,
  });
}

/**
 * Get a single compra by ID
 */
export async function getCompraById(id: string): Promise<Compra> {
  try {
    return await pb.collection(COMPRAS_COLLECTION).getOne<Compra>(id, {
      expand: "unidad_requirente,comprador,subvencion,ordenes_compra(compra),accion",
    });
  } catch (error) {
    console.error(`Error fetching compra ${id}:`, error);
    throw error;
  }
}

/**
 * Create a new compra
 */
export async function createCompra(data: CompraFormData): Promise<Compra> {
  try {
    const formData = new FormData();

    // Usar valores por defecto si los campos son undefined
    formData.append("numero_ordinario", String(data.numero_ordinario ?? 0));
    formData.append("unidad_requirente", data.unidad_requirente ?? "");
    formData.append("comprador", data.comprador ?? "");
    formData.append("descripcion", data.descripcion ?? "");
    formData.append("observacion", data.observacion ?? "");
    formData.append("fecha_solicitud", data.fecha_solicitud ?? "");
    formData.append("fecha_inicio", data.fecha_inicio ?? "");

    formData.append("subvencion", data.subvencion ?? "");
    formData.append("presupuesto", String(data.presupuesto ?? 0));
    formData.append("estado", data.estado ?? "Asignado");
    if (data.usuario_modificador) formData.append("usuario_modificador", data.usuario_modificador);
    if (data.decreto_pago) formData.append("decreto_pago", data.decreto_pago);
    if (data.fecha_pago) formData.append("fecha_pago", data.fecha_pago);

    if (data.adjunta_ordinario) {
      formData.append("adjunta_ordinario", data.adjunta_ordinario);
    }

    if (data.es_duplicada) {
      formData.append("es_duplicada", String(data.es_duplicada));
    }

    if (data.accion) {
      formData.append("accion", data.accion);
    }

    // Generar índice de búsqueda normalizado
    const searchIndex = normalizeString(`${data.descripcion ?? ""} ${data.numero_ordinario ?? ""}`);
    formData.append("busqueda_index", searchIndex);

    const record = await pb.collection(COMPRAS_COLLECTION).create<Compra>(formData, {
      expand: "comprador,unidad_requirente,accion",
    });

    // Registrar en historial
    await createHistorialLog(record.id, "creacion", {}, generarResumenCambios({}, "creacion"));

    return record;
  } catch (error) {
    console.error("Error creating compra:", error);
    throw error;
  }
}

/**
 * Update an existing compra
 */
export async function updateCompra(id: string, data: Partial<CompraFormData>): Promise<Compra> {
  try {
    // 1. Obtener datos actuales para comparar
    const oldData = await getCompraById(id);

    const formData = new FormData();

    if (data.numero_ordinario !== undefined) {
      formData.append("numero_ordinario", String(data.numero_ordinario));
    }
    if (data.unidad_requirente) formData.append("unidad_requirente", data.unidad_requirente);
    if (data.comprador) formData.append("comprador", data.comprador);
    if (data.descripcion) formData.append("descripcion", data.descripcion);
    if (data.observacion) formData.append("observacion", data.observacion);
    if (data.fecha_solicitud) formData.append("fecha_solicitud", data.fecha_solicitud);
    if (data.fecha_inicio) formData.append("fecha_inicio", data.fecha_inicio);

    if (data.presupuesto !== undefined) {
      formData.append("presupuesto", String(data.presupuesto));
    }
    if (data.subvencion) formData.append("subvencion", data.subvencion);
    if (data.estado) formData.append("estado", data.estado);
    if (data.usuario_modificador) formData.append("usuario_modificador", data.usuario_modificador);
    if (data.motivo_anula) formData.append("motivo_anula", data.motivo_anula);
    if (data.decreto_pago) formData.append("decreto_pago", data.decreto_pago);
    if (data.fecha_pago) formData.append("fecha_pago", data.fecha_pago);

    if (data.adjunta_ordinario) {
      formData.append("adjunta_ordinario", data.adjunta_ordinario);
    }

    if (data.accion) formData.append("accion", data.accion);

    // Actualizar índice de búsqueda si cambian la descripción o el número
    if (data.descripcion !== undefined || data.numero_ordinario !== undefined) {
      const newDesc = data.descripcion ?? oldData.descripcion;
      const newOrd = data.numero_ordinario ?? oldData.numero_ordinario;
      formData.append("busqueda_index", normalizeString(`${newDesc} ${newOrd}`));
    }

    const record = await pb.collection(COMPRAS_COLLECTION).update<Compra>(id, formData, {
      expand: "comprador,unidad_requirente,accion",
    });

    // 2. Detectar cambios y registrar
    const cambios = detectarCambios(oldData, data);
    const resumen = generarResumenCambios(cambios, "modificacion");

    if (Object.keys(cambios).length > 0) {
      await createHistorialLog(id, "modificacion", cambios, resumen);
    }

    return record;
  } catch (error) {
    console.error(`Error updating compra ${id}:`, error);
    throw error;
  }
}

/**
 * Delete a compra
 */
export async function deleteCompra(id: string): Promise<boolean> {
  try {
    await pb.collection(COMPRAS_COLLECTION).delete(id);
    return true;
  } catch (error) {
    console.error(`Error deleting compra ${id}:`, error);
    throw error;
  }
}

/**
 * Get file URL for compra attachments
 */
export function getCompraFileUrl(compra: Compra, field: "adjunta_ordinario" | "adjunta_odd"): string | undefined {
  const fileName = compra[field];
  if (!fileName) return undefined;

  return pb.files.getURL(compra, fileName);
}

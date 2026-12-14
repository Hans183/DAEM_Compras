import pb from "@/lib/pocketbase";
import type { CompraResumen } from "@/types/compra-resumen";

interface ResumenOptions {
  filter: string;
  sort?: string;
  expand?: string;
  fields?: string;
}

export function getComprasResumen(options: ResumenOptions): Promise<CompraResumen[]> {
  return pb.collection("compras_resumen").getFullList<CompraResumen>({ ...options, batch: 1000 });
}

export interface SepSumsBySchool {
  facturadas: Record<string, number>;
  /** Saldo por facturar: órdenes menos facturas del establecimiento, nunca negativo */
  obligadas: Record<string, number>;
}

/** Sumas de las compras Ley SEP de un año, por establecimiento. */
export async function getSepSumsBySchool(year: number): Promise<SepSumsBySchool> {
  const startOfYear = `${year}-01-01 00:00:00`;
  const endOfYear = `${year}-12-31 23:59:59`;

  const compras = await getComprasResumen({
    filter: `subvencion.nombre = 'Ley SEP' && ((fecha_inicio >= '${startOfYear}' && fecha_inicio <= '${endOfYear}') || (fecha_inicio = '' && created >= '${startOfYear}' && created <= '${endOfYear}'))`,
    fields: "unidad_requirente,total_oc,n_oc,total_facturas",
  });

  const facturadas: Record<string, number> = {};
  const obligadas: Record<string, number> = {};
  for (const { unidad_requirente: school, total_oc, n_oc, total_facturas } of compras) {
    if (!school) continue;
    if (total_facturas) facturadas[school] = (facturadas[school] || 0) + total_facturas;
    if (n_oc) obligadas[school] = (obligadas[school] || 0) + total_oc;
  }
  // Se resta por establecimiento, no por compra
  for (const school in obligadas) {
    obligadas[school] = Math.max(0, obligadas[school] - (facturadas[school] || 0));
  }

  return { facturadas, obligadas };
}

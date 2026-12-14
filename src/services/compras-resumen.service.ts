import pb from "@/lib/pocketbase";
import { FACTURAS_COLLECTION } from "@/services/facturas.service";
import { ORDENES_COMPRA_COLLECTION } from "@/services/ordenes-compra.service";
import type { Compra } from "@/types/compra";
import type { Factura } from "@/types/factura";
import type { OrdenCompra } from "@/types/orden-compra";

export interface SepSumsBySchool {
  facturadas: Record<string, number>;
  /** Saldo por facturar: órdenes menos facturas del establecimiento, nunca negativo */
  obligadas: Record<string, number>;
}

/** Sumas de las compras Ley SEP de un año, por establecimiento. */
export async function getSepSumsBySchool(year: number): Promise<SepSumsBySchool> {
  const startOfYear = `${year}-01-01 00:00:00`;
  const endOfYear = `${year}-12-31 23:59:59`;

  const comprasResult = await pb.collection("compras").getFullList<Compra>({
    filter: `subvencion.nombre = 'Ley SEP' && ((fecha_inicio >= '${startOfYear}' && fecha_inicio <= '${endOfYear}') || (fecha_inicio = '' && created >= '${startOfYear}' && created <= '${endOfYear}'))`,
    sort: "-created",
    fields: "id,unidad_requirente",
  });

  // Build map of compraId -> unidad_requirente
  const compraSchoolMap: Record<string, string> = {};
  for (const compra of comprasResult) {
    compraSchoolMap[compra.id] = compra.unidad_requirente;
  }
  const compraIds = Object.keys(compraSchoolMap);

  // Concurrently fetch all batches of Facturas and OCs
  let allFacturas: Factura[] = [];
  let allOCs: OrdenCompra[] = [];

  if (compraIds.length > 0) {
    const batchSize = 50;
    const facPromises: Promise<Factura[]>[] = [];
    const ocPromises: Promise<OrdenCompra[]>[] = [];

    for (let i = 0; i < compraIds.length; i += batchSize) {
      const batch = compraIds.slice(i, i + batchSize);
      const compraFilter = batch.map((id) => `compra = '${id}'`).join(" || ");
      facPromises.push(
        pb.collection(FACTURAS_COLLECTION).getFullList<Factura>({ filter: compraFilter, fields: "compra,monto" }),
      );
      ocPromises.push(
        pb
          .collection(ORDENES_COMPRA_COLLECTION)
          .getFullList<OrdenCompra>({ filter: compraFilter, fields: "compra,oc_valor" }),
      );
    }

    const [facResults, ocResults] = await Promise.all([Promise.all(facPromises), Promise.all(ocPromises)]);
    allFacturas = facResults.flat();
    allOCs = ocResults.flat();
  }

  const facturadas: Record<string, number> = {};
  for (const factura of allFacturas) {
    const schoolId = compraSchoolMap[factura.compra];
    if (schoolId) facturadas[schoolId] = (facturadas[schoolId] || 0) + (factura.monto || 0);
  }

  const obligadas: Record<string, number> = {};
  for (const oc of allOCs) {
    const schoolId = compraSchoolMap[oc.compra];
    if (schoolId) obligadas[schoolId] = (obligadas[schoolId] || 0) + (oc.oc_valor || 0);
  }
  for (const schoolId in obligadas) {
    obligadas[schoolId] = Math.max(0, obligadas[schoolId] - (facturadas[schoolId] || 0));
  }

  return { facturadas, obligadas };
}

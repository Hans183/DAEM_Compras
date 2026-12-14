import { getMonth, parseISO } from "date-fns";

import pb from "@/lib/pocketbase";
import type { Accion } from "@/types/accion";
import type { Compra } from "@/types/compra";
import type { Factura } from "@/types/factura";
import type { IngresoMensualSep } from "@/types/ingreso-mensual-sep";
import type { OrdenCompra } from "@/types/orden-compra";
import type { RrhhSep } from "@/types/rrhh-sep";

/* ─────────────────────────────────────────────
   KPIs individuales por establecimiento
   ───────────────────────────────────────────── */

export interface SchoolSepKpis {
  schoolId: string;
  schoolName: string;
  // Presupuesto
  presupuestoTotal: number;
  presupuestoProyectado: number;
  // Compras
  totalCompras: number;
  inversionTotal: number;
  comprasFacturadas: number;
  comprasObligadas: number;
  // RRHH
  gastoRrhh: number;
  rrhhProyectado: number;
  // Ejecución
  porcentajeEjecucion: number;
  porcentajeFacturado: number;
  disponible: number;
  // Acciones
  totalAcciones: number;
  montoAcciones: number;
  // Evolución mensual
  monthlyEvolution: { month: number; amount: number; count: number }[];
  // Distribución para stacked chart
  distribucion: {
    facturado: number;
    obligado: number;
    rrhh: number;
    disponible: number;
  };
}

const MONTH_ORDER = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export async function getSepSchoolReport(schoolId: string, schoolName: string, year: number): Promise<SchoolSepKpis> {
  const startYear = `${year}-01-01 00:00:00`;
  const endYear = `${year}-12-31 23:59:59`;

  // ── Parallel fetch ──
  const [comprasResult, ingresosResult, rrhhResult, accionesResult] = await Promise.all([
    // 1. Compras SEP del establecimiento en el año
    pb
      .collection("compras")
      .getFullList<Compra>({
        filter: `subvencion.nombre = 'Ley SEP' && unidad_requirente = '${schoolId}' && ((fecha_inicio >= '${startYear}' && fecha_inicio <= '${endYear}') || (fecha_inicio = '' && created >= '${startYear}' && created <= '${endYear}'))`,
        sort: "created",
        fields: "id,fecha_inicio,created",
      }),
    // 2. Ingresos mensuales SEP
    pb
      .collection("ingresos_mensuales_sep")
      .getFullList<IngresoMensualSep>({
        filter: `requirente = '${schoolId}' && anio = ${year}`,
        fields: "mes,total_reflejar",
      }),
    // 3. RRHH SEP
    pb
      .collection("sep_rrhh")
      .getFullList<RrhhSep>({
        filter: `escuelas = '${schoolId}' && anio = ${year}`,
        fields: "mes,total",
      }),
    // 4. Acciones del establecimiento
    pb
      .collection("acciones")
      .getFullList<Accion>({
        filter: `establecimiento = '${schoolId}'`,
        fields: "monto_sep",
      }),
  ]);

  // ── Compras: fetch OCs y Facturas en batches ──
  const compraIds = comprasResult.map((c) => c.id);
  let allOCs: OrdenCompra[] = [];
  let allFacturas: Factura[] = [];

  if (compraIds.length > 0) {
    const batchSize = 50;
    const ocPromises: Promise<OrdenCompra[]>[] = [];
    const facPromises: Promise<Factura[]>[] = [];

    for (let i = 0; i < compraIds.length; i += batchSize) {
      const batch = compraIds.slice(i, i + batchSize);
      const compraFilter = batch.map((id) => `compra = '${id}'`).join(" || ");
      ocPromises.push(
        pb.collection("ordenes_compra").getFullList<OrdenCompra>({ filter: compraFilter, fields: "compra,oc_valor" }),
      );
      facPromises.push(
        pb.collection("facturas").getFullList<Factura>({ filter: compraFilter, fields: "compra,monto" }),
      );
    }

    const [ocResults, facResults] = await Promise.all([Promise.all(ocPromises), Promise.all(facPromises)]);
    allOCs = ocResults.flat();
    allFacturas = facResults.flat();
  }

  // ── Agregaciones ──
  const inversionTotal = allOCs.reduce((sum, oc) => sum + (oc.oc_valor || 0), 0);
  const comprasFacturadas = allFacturas.reduce((sum, f) => sum + (f.monto || 0), 0);
  const comprasObligadas = Math.max(0, inversionTotal - comprasFacturadas);

  // Presupuesto (ingresos total_reflejar)
  const presupuestoTotal = ingresosResult.reduce((sum, i) => sum + (i.total_reflejar || 0), 0);

  // Presupuesto proyectado (último ingreso mensual * meses restantes)
  let presupuestoProyectado = 0;
  let latestMonthIndex = -1;
  let latestMonthValue = 0;
  for (const item of ingresosResult) {
    const monthIdx = MONTH_ORDER.indexOf(item.mes);
    if (monthIdx === -1) continue; // skip "Saldo Inicial"
    if (monthIdx >= latestMonthIndex) {
      latestMonthIndex = monthIdx;
      latestMonthValue = item.total_reflejar || 0;
    }
  }
  if (latestMonthIndex >= 0) {
    presupuestoProyectado = latestMonthValue * (11 - latestMonthIndex);
  }

  // RRHH
  const gastoRrhh = rrhhResult.reduce((sum, r) => sum + (r.total || 0), 0);

  // RRHH Proyectado (fill-forward pattern from proyeccion-sep)
  let rrhhProyectado = 0;
  const rrhhMonthlyData: Record<string, number> = {};
  for (const item of rrhhResult) {
    rrhhMonthlyData[item.mes] = item.total;
  }
  let lastRrhhValue = 0;
  for (const month of MONTH_ORDER) {
    const recordValue = rrhhMonthlyData[month];
    const hasRecord = recordValue !== undefined;
    if (hasRecord) {
      lastRrhhValue = recordValue || 0;
    } else {
      if (lastRrhhValue > 0) {
        rrhhProyectado += lastRrhhValue;
      }
    }
  }

  // Ejecución
  const totalEjecutado = comprasFacturadas + comprasObligadas + gastoRrhh;
  const porcentajeEjecucion = presupuestoTotal > 0 ? (totalEjecutado / presupuestoTotal) * 100 : 0;
  const porcentajeFacturado = presupuestoTotal > 0 ? (comprasFacturadas / presupuestoTotal) * 100 : 0;
  const disponible = presupuestoTotal - comprasFacturadas - comprasObligadas - gastoRrhh;

  // Acciones
  const totalAcciones = accionesResult.length;
  const montoAcciones = accionesResult.reduce((sum, a) => sum + (a.monto_sep || 0), 0);

  // Evolución mensual de compras (por OCs)
  const monthlyMap = new Map<number, { amount: number; count: number }>();
  for (let i = 0; i < 12; i++) {
    monthlyMap.set(i, { amount: 0, count: 0 });
  }

  // Map compraId -> compra for month extraction
  const compraMap = new Map(comprasResult.map((c) => [c.id, c]));
  for (const oc of allOCs) {
    const compra = compraMap.get(oc.compra);
    if (compra) {
      const dateStr = compra.fecha_inicio || compra.created;
      const itemMonth = getMonth(parseISO(dateStr));
      const mStats = monthlyMap.get(itemMonth);
      if (mStats) {
        mStats.amount += oc.oc_valor || 0;
        mStats.count += 1;
      }
    }
  }

  const monthlyEvolution = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([m, stats]) => ({ month: m, ...stats }));

  return {
    schoolId,
    schoolName,
    presupuestoTotal,
    presupuestoProyectado,
    totalCompras: comprasResult.length,
    inversionTotal,
    comprasFacturadas,
    comprasObligadas,
    gastoRrhh,
    rrhhProyectado,
    porcentajeEjecucion,
    porcentajeFacturado,
    disponible,
    totalAcciones,
    montoAcciones,
    monthlyEvolution,
    distribucion: {
      facturado: comprasFacturadas,
      obligado: comprasObligadas,
      rrhh: gastoRrhh,
      disponible: Math.max(0, disponible),
    },
  };
}

export interface OcSummary {
  total_oc: number;
  n_oc: number;
  primera_oc_fecha: string;
}

/**
 * Suma las órdenes creadas desde `since`. La vista `compras_resumen` las suma todas; el tablero
 * ignora las anteriores al año que muestra, así que para esas compras se recalcula aquí.
 */
export function summarizeOcs(
  ocs: { oc_valor?: number; oc_fecha?: string; created: string }[],
  since: string,
): OcSummary {
  const summary: OcSummary = { total_oc: 0, n_oc: 0, primera_oc_fecha: "" };
  for (const oc of ocs) {
    if (oc.created < since) continue;
    summary.total_oc += oc.oc_valor || 0;
    summary.n_oc += 1;
    if (oc.oc_fecha && (!summary.primera_oc_fecha || oc.oc_fecha < summary.primera_oc_fecha)) {
      summary.primera_oc_fecha = oc.oc_fecha;
    }
  }
  return summary;
}

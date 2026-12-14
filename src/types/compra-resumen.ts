import type { RecordModel } from "pocketbase";

import type { EstadoCompra } from "./compra";
import type { Requirente } from "./requirente";
import type { Subvencion } from "./subvencion";
import type { User } from "./user";

/** Fila de la vista `compras_resumen`: una compra con sus órdenes y facturas ya sumadas. */
export interface CompraResumen extends RecordModel {
  numero_ordinario: number;
  estado: EstadoCompra;
  presupuesto: number;
  unidad_requirente: string;
  comprador: string;
  subvencion: string;
  fecha_inicio: string;
  created: string;
  updated: string;
  total_oc: number;
  n_oc: number;
  /** Menor `oc_fecha` de sus órdenes; vacío si ninguna la tiene */
  primera_oc_fecha: string;
  /** Menor fecha de creación de sus órdenes; vacío si no tiene */
  primera_oc_creada: string;
  total_facturas: number;
  expand?: {
    unidad_requirente?: Requirente;
    comprador?: User;
    subvencion?: Subvencion;
  };
}

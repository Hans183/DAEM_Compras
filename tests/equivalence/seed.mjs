// Datos de ejemplo con los casos que podrían cambiar una cifra.
import { api } from "./local-pb.mjs";

const ESTADOS = [
  "Iniciado",
  "Asignado",
  "En Proceso",
  "Comprado",
  "En Bodega",
  "Entregado",
  "Anulado",
  "Devuelto",
  "Facturado",
];
const MESES = ["Enero", "Febrero", "Marzo", "Saldo Inicial"];
export const COMPRAS = 1200;
export const PASSWORD = "prueba-local-12345";

export async function seed(superToken) {
  const year = new Date().getFullYear();
  const create = async (collection, body) =>
    (await api("POST", `/api/collections/${collection}/records`, body, superToken)).id;
  const date = (y, month, day) => `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const user = (email, name, role) =>
    create("users", {
      email,
      password: PASSWORD,
      passwordConfirm: PASSWORD,
      name,
      role: [role],
      emailVisibility: true,
    });

  await user("admin@local.test", "Admin", "Admin");
  const compradores = [
    await user("c1@local.test", "Ana", "Comprador"),
    await user("c2@local.test", "Beto", "Comprador"),
  ];
  const sep = await create("suvenciones", { nombre: "Ley SEP" });
  const regular = await create("suvenciones", { nombre: "Regular" });

  const schools = [];
  for (const nombre of ["Liceo Normal", "Liceo Sobrefacturado", "Liceo Sin Compras"]) {
    schools.push({ id: await create("requirente", { nombre, sep: true, active: true }), nombre });
  }
  const acciones = [];
  for (const [index, school] of schools.slice(0, 2).entries()) {
    acciones[index] = await create("acciones", { nombre: "Acción", establecimiento: school.id, monto_sep: 5000 });
    for (const [m, mes] of MESES.entries()) {
      await create("ingresos_mensuales_sep", {
        requirente: school.id,
        mes,
        anio: year,
        total_reflejar: 1000 * (m + 1),
      });
      if (mes !== "Saldo Inicial") await create("sep_rrhh", { escuelas: school.id, mes, anio: year, total: 300 + m });
    }
  }

  // En orden y de a una: así cada compra tiene una fecha de creación distinta
  for (let i = 0; i < COMPRAS; i++) {
    const over = i % 2;
    const month = (i % 12) + 1;
    const compra = await create("compras", {
      numero_ordinario: i + 1,
      unidad_requirente: schools[over].id,
      subvencion: i % 3 === 0 ? regular : sep,
      estado: ESTADOS[i % ESTADOS.length],
      fecha_inicio: i % 4 === 0 ? "" : date(year, month, (i % 27) + 1),
      presupuesto: (i % 5) * 1000,
      comprador: i % 7 === 0 ? "" : compradores[i % 2],
      accion: i % 10 === 0 ? "" : acciones[over],
    });
    const orders = [0, 1, 3][i % 3];
    for (let k = 0; k < orders; k++) {
      await create("ordenes_compra", {
        compra,
        oc_valor: over ? 10 : 100 + i,
        oc_fecha: k === 1 ? "" : date(year, month, 28),
      });
    }
    if (i % 4 === 1) await create("facturas", { compra, monto: over ? 100_000 : 50 });
  }

  // Compra del año siguiente con una orden creada este año: el tablero de ese año no la suma
  const siguiente = await create("compras", {
    numero_ordinario: COMPRAS + 1,
    unidad_requirente: schools[0].id,
    subvencion: sep,
    estado: "Asignado",
    fecha_inicio: date(year + 1, 3, 1),
    presupuesto: 9000,
  });
  await create("ordenes_compra", { compra: siguiente, oc_valor: 777, oc_fecha: date(year + 1, 3, 2) });

  return { year, schools };
}

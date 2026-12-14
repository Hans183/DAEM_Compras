import type PocketBase from "pocketbase";

export interface BuyerNotice {
  email: string;
  buyerName: string;
  numeroOrdinario: number;
  unidadRequirente: string;
  description: string;
}

/**
 * Datos del aviso al comprador, leídos con la sesión de quien lo pide. Del navegador solo llegan el
 * token y el id: así nadie puede elegir a quién se escribe ni qué se le dice.
 * `pb` debe ser una instancia propia de la petición, porque se le guarda la sesión.
 */
export async function loadBuyerNotice(pb: PocketBase, token: string, compraId: string): Promise<BuyerNotice | null> {
  if (!token || !compraId) return null;

  const signal = AbortSignal.timeout(20_000);
  pb.authStore.save(token);
  // Falla si el token es inventado o venció
  await pb.collection("users").authRefresh({ signal });

  const compra = await pb.collection("compras").getOne(compraId, { expand: "comprador,unidad_requirente", signal });
  const comprador = compra.expand?.comprador as { email?: string; name?: string } | undefined;
  if (!comprador?.email) return null;

  return {
    email: comprador.email,
    buyerName: comprador.name || "Usuario",
    numeroOrdinario: Number(compra.numero_ordinario) || 0,
    unidadRequirente: (compra.expand?.unidad_requirente as { nombre?: string })?.nombre || "Unidad Desconocida",
    description: compra.descripcion || "",
  };
}

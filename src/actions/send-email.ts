"use server";

import { render } from "@react-email/render";
import PocketBase from "pocketbase";

import { PurchaseAssignedTemplate } from "@/emails/purchase-assigned";
import { loadBuyerNotice } from "@/lib/buyer-notice";
import { sendMail } from "@/lib/mail";
import { POCKETBASE_URL } from "@/lib/pocketbase";

// Toda función exportada aquí se puede llamar desde fuera: cada una debe comprobar la sesión
export async function notifyBuyer({ token, compraId }: { token: string; compraId: string }) {
  try {
    const notice = await loadBuyerNotice(new PocketBase(POCKETBASE_URL), token, compraId);
    if (!notice) return { success: false };

    const { email, ...content } = notice;
    const emailHtml = await render(
      PurchaseAssignedTemplate({
        ...content,
        actionUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard/compras`,
      }),
    );

    return await sendMail({
      to: email,
      subject: `Nueva Compra Asignada (Ord. ${content.numeroOrdinario})`,
      html: emailHtml,
    });
  } catch (error) {
    console.error("Failed to send notification email:", error);
    return { success: false };
  }
}

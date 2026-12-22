import { requireUser } from "@/server/platform/auth";
import { route } from "@/server/platform/http";
import { invoicePdf } from "@/server/documents/invoice";
import { getOrderFor } from "@/server/services/orders";
export const GET = route<{ id: string }>(async (_r, { id }) => {
  const o = await getOrderFor(await requireUser(), id);
  return new Response(Buffer.from(await invoicePdf(o, o.order_items[0])), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${o.number}_${o.payment_status === "paid" ? "invoice" : "quote"}.pdf"`,
    },
  });
});

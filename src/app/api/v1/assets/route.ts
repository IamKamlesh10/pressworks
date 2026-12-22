import { z } from "zod";
import { kindFromName, MAX_UPLOAD } from "@/server/services/assets";
import { requireUser } from "@/server/platform/auth";
import { ok, route } from "@/server/platform/http";
import { getOrderFor } from "@/server/services/orders";
import { serviceClient } from "@/server/platform/supabase";

/** Step 1 of an upload: hands back a one-time URL so the file goes straight to storage, not through this server. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const b = z
    .object({
      name: z.string().min(1).max(200),
      size: z.number().int().positive().max(MAX_UPLOAD, "Files can be up to 25 MB."),
      orderId: z.uuid().optional(),
    })
    .parse(await req.json());
  const kind = kindFromName(b.name),
    db = serviceClient();
  // Staff revising a job upload on the customer's behalf, so the artwork stays with the customer.
  const owner = b.orderId ? (await getOrderFor(user, b.orderId)).user_id : user.id,
    id = crypto.randomUUID(),
    path = `${owner}/${id}.${kind}`;
  ok(
    await db
      .from("assets")
      .insert({ id, user_id: owner, name: b.name, path, kind, size_bytes: b.size })
      .select("id"),
  );
  return {
    id,
    url: ok(
      (await db.storage.from("artwork").createSignedUploadUrl(path)) as never as {
        data: { signedUrl: string };
        error: null;
      },
    ).signedUrl,
  };
});

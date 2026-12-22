import { z } from "zod";
import { currentUser, requireUser } from "@/server/platform/auth";
import { ok, route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";

export const GET = route(async () => ({ user: await currentUser() }));
const body = z.object({
  full_name: z.string().trim().min(1, "Enter your name.").max(120),
  company: z.string().trim().max(120),
  phone: z.string().trim().max(30),
  address: z.object({
    line1: z.string().trim().max(120),
    line2: z.string().trim().max(120),
    city: z.string().trim().max(80),
    postcode: z.string().trim().max(10),
  }),
});
export const PATCH = route(async (req) => {
  const user = await requireUser(),
    data = body.parse(await req.json());
  ok(await (await userClient()).from("profiles").update(data).eq("id", user.id).select("id"));
});

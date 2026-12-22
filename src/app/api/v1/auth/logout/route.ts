import { route } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";
export const POST = route(async () => {
  await (await userClient()).auth.signOut({ scope: "local" });
});

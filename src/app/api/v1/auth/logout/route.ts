import { route } from "@/server/http";
import { userClient } from "@/server/supabase";
export const POST = route(async () => { await (await userClient()).auth.signOut({ scope: "local" }); });

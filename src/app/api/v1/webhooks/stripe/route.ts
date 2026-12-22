import { route } from "@/server/http";
import { handleWebhook } from "@/server/payments";
export const maxDuration = 300;
export const POST = route(handleWebhook);

import { route } from "@/server/platform/http";
import { handleWebhook } from "@/server/services/payments";
export const maxDuration = 300;
export const POST = route(handleWebhook);

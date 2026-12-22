import { getCatalogue } from "@/server/services/catalogue";
import { route } from "@/server/platform/http";
export const GET = route(getCatalogue);

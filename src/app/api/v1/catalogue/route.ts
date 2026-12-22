import { getCatalogue } from "@/server/catalogue";
import { route } from "@/server/http";
export const GET = route(getCatalogue);

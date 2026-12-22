import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** Unwraps a Supabase response. P0001 is raised by our own SQL with a message meant for people. */
export function ok<T>(r: {
  data: T;
  error: { code?: string; message: string } | null;
}): NonNullable<T> {
  if (r.error) {
    if (r.error.code === "P0001") throw new HttpError(409, r.error.message);
    if (r.error.code === "PGRST116" || r.error.code === "22P02")
      throw new HttpError(404, "Not found.");
    throw new Error(`Database: ${r.error.message}`);
  }
  return r.data as NonNullable<T>;
}

type Ctx<P> = { params: Promise<P> };
/** Wraps a route handler so every failure becomes `{ error }` with the right status, and internals never leak. */
export const route =
  <P = Record<string, never>>(fn: (req: Request, params: P) => Promise<unknown>) =>
  async (req: Request, ctx: Ctx<P>) => {
    try {
      const out = await fn(req, await ctx.params);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError)
        return NextResponse.json({ error: e.message, details: e.details }, { status: e.status });
      if (e instanceof ZodError)
        return NextResponse.json(
          {
            error: e.issues[0]?.message ?? "Invalid request.",
            details: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
          },
          { status: 400 },
        );
      if (e instanceof SyntaxError)
        return NextResponse.json({ error: "The request body is not valid JSON." }, { status: 400 });
      console.error(e);
      return NextResponse.json(
        { error: "Something went wrong on our side. Please try again." },
        { status: 500 },
      );
    }
  };

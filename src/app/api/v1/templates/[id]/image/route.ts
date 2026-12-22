import { buildScene, sceneToSvg, substrateOf } from "@/core/design/scene";
import { defaultConfig } from "@/core/orders/pricing";
import { getCatalogue } from "@/server/services/catalogue";
import { HttpError, route } from "@/server/platform/http";
import { serverFonts } from "@/server/documents/render";
/** Artwork from the real engine, used for tiles and the gallery. */
export const GET = route<{ id: string }>(async (_r, { id }) => {
  const c = await getCatalogue(),
    t = c.templates.find((x) => x.id === id),
    p = c.products.find((x) => x.id === t?.productId);
  if (!t || !p) throw new HttpError(404, "Not found.");
  const s = buildScene(
    await serverFonts(),
    t.design,
    { ...defaultConfig(p.spec), ...t.config },
    p,
    t.sample ?? undefined,
  );
  return new Response(
    sceneToSvg(s, {
      href: () => undefined,
      clipShape: t.config.shape,
      cornerMm: p.print.cornerMm,
      substrate: substrateOf(p),
      pixelWidth: 640,
    }),
    {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=86400",
      },
    },
  );
});

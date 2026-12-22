/* eslint-disable @next/next/no-img-element -- vector art from our own engine; the image optimiser would only rasterise it */
import type { Template } from "@/server/services/catalogue";
export function TemplateArt({
  t,
  className = "",
  eager,
}: {
  t: Pick<Template, "id" | "name" | "config">;
  className?: string;
  eager?: boolean;
}) {
  return (
    <img
      src={`/api/v1/templates/${t.id}/image`}
      alt={`${t.name} design`}
      width={t.config.widthMm}
      height={t.config.heightMm}
      loading={eager ? "eager" : "lazy"}
      className={`art ${className}`}
    />
  );
}

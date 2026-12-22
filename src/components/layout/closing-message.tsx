"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The invitation above the footer. Left out where someone is already working on a job. */
export function ClosingMessage() {
  if (/^\/(admin|studio|checkout)/.test(usePathname())) return null;
  return (
    <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-7 pt-14 pb-12">
      <h2 className="max-w-2xl text-4xl sm:text-5xl">
        Nothing prints until <em>you say so</em>
      </h2>
      <div className="flex flex-wrap gap-3">
        <Link className="btn btn-primary" href="/#products">
          Start a design
        </Link>
        <Link className="btn" href="/gallery">
          See the gallery
        </Link>
      </div>
    </div>
  );
}

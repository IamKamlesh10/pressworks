import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { HttpError } from "@/server/platform/http";
import { userClient } from "@/server/platform/supabase";

export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  postcode?: string;
  country?: string;
}
export interface Profile {
  id: string;
  email: string;
  full_name: string;
  company: string;
  phone: string;
  address: Address;
  role: "customer" | "admin";
  suspended: boolean;
  organisation_id: string | null;
  created_at: string;
}

/** The signed-in person's profile, or null. Suspended accounts count as signed out. */
export const currentUser = cache(async (): Promise<Profile | null> => {
  const db = await userClient();
  const bearer = (await headers()).get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const { data } = await db.auth.getClaims(bearer);
  const id = data?.claims.sub;
  if (!id) return null;
  const { data: profile } = await db.from("profiles").select("*").eq("id", id).maybeSingle();
  return profile && !profile.suspended ? (profile as Profile) : null;
});
export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Please sign in to continue.");
  return user;
}
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new HttpError(403, "Only administrators can do that.");
  return user;
}
export const actorName = (p: Profile) => p.full_name || p.email;

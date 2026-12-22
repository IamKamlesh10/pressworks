import { currentUser } from "@/server/platform/auth";
import { ReviseArtwork } from "@/components/orders/revise-artwork";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReviseArtwork id={id} user={(await currentUser())!} back={`/account/orders/${id}`} />;
}

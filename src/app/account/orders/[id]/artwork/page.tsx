import { currentUser } from "@/server/auth";
import { ReviseArtwork } from "@/server/revise";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ReviseArtwork id={id} user={(await currentUser())!} back={`/account/orders/${id}`} />; }

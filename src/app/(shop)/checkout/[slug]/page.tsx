import { notFound } from "next/navigation";
import { Checkout } from "@/components/checkout/checkout";
import { currentUser } from "@/server/platform/auth";
import { getCatalogue } from "@/server/services/catalogue";
export const metadata = { title: "Checkout" };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params,
    product = (await getCatalogue()).products.find((p) => p.slug === slug),
    me = await currentUser();
  if (!product) notFound();
  return (
    <div className="wrap py-10">
      <h1 className="mb-8 text-5xl">Checkout</h1>
      <Checkout
        product={product}
        me={me && { full_name: me.full_name, company: me.company, address: me.address }}
      />
    </div>
  );
}

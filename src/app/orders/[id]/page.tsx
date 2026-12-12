import { notFound } from "next/navigation";
import { BuyerOrderActions } from "@/components/BuyerOrderActions";
import { readBuyerOrder } from "@/lib/buyer-order";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await readBuyerOrder({ id });
  if (!order) notFound();
  return <BuyerOrderActions order={order} />;
}

import { notFound } from "next/navigation";
import { BuyerOrderActions } from "@/components/BuyerOrderActions";
import { readBuyerOrder } from "@/lib/buyer-order";

export default async function CheckoutPage({ params }: { params: Promise<{ estimateId: string }> }) {
  const { estimateId } = await params;
  const order = await readBuyerOrder({ estimates: { some: { id: estimateId, status: "APPROVED" } } });
  if (!order || order.estimate?.id !== estimateId) notFound();
  return <BuyerOrderActions order={order} checkout />;
}

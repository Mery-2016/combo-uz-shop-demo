import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { InfoPage } from "@/components/InfoPage";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const page = await prisma.sitePage.findUnique({ where: { slug: "contacts" } });
  if (!page) notFound();
  return <InfoPage content={page} />;
}

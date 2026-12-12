import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug");
  if (slug) {
    const page = await prisma.sitePage.findUnique({ where: { slug } });
    return NextResponse.json({ page });
  }
  const pages = await prisma.sitePage.findMany();
  return NextResponse.json({ pages });
}

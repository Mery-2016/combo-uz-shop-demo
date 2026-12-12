import { prisma } from "@/lib/db";

const supported = new Set(["image/png", "image/jpeg", "image/webp", "model/gltf-binary", "model/gltf+json"]);

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await prisma.mediaAsset.findFirst({
    where: { id, OR: [{ product: { isActive: true, category: { isActive: true } } }, { fabric: { isActive: true } }] },
    select: { fileBytes: true, contentType: true },
  });
  if (!asset?.fileBytes || !asset.contentType || !supported.has(asset.contentType)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(asset.fileBytes), { headers: {
    "Content-Type": asset.contentType, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "public, max-age=300",
  } });
}

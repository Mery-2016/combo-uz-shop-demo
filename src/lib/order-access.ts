import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { getCurrentUser } from "./auth";

export async function buyerOrdersWhere(): Promise<Prisma.OrderWhereInput> {
  const user = await getCurrentUser();
  const token = (await cookies()).get("combo_guest_token")?.value;
  const owners: Prisma.OrderWhereInput[] = [];
  if (user) owners.push({ buyerId: user.id });
  if (token && /^[0-9a-f-]{36}$/i.test(token)) {
    owners.push({
      buyerId: null,
      OR: [
        { lead: { linkedConfiguration: { guestToken: token } } },
        { lead: { notes: { endsWith: `guest:${token}` } } },
      ],
    });
  }
  return { OR: owners };
}

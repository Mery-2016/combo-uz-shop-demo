import { NextResponse } from "next/server";
import { clearUserSession, getCurrentUser } from "@/lib/auth";

export async function POST() {
  await clearUserSession();
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listUsedTags } from "@/lib/recipes";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const tags = await listUsedTags();
  return NextResponse.json({ tags });
}

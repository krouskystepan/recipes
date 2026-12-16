import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { mergeTags } from "@/lib/recipes";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const targetId = typeof body.targetId === "string" ? body.targetId : "";
  const sourceIds = Array.isArray(body.sourceIds)
    ? body.sourceIds.filter((id: unknown): id is string => typeof id === "string")
    : [];

  if (!targetId) {
    return NextResponse.json(
      { error: "Chybí cílový štítek." },
      { status: 400 },
    );
  }

  try {
    const tag = await mergeTags(targetId, sourceIds);
    return NextResponse.json({
      tag: {
        id: tag.id,
        name: tag.name,
        slug: tag.slug,
        count: tag._count.recipes,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sloučení selhalo";
    const status = message.includes("nenalezen") || message.includes("neexistuje")
      ? 404
      : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

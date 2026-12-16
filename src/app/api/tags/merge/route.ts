import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { mergeTags } from "@/lib/recipes";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const tagIds = Array.isArray(body.tagIds)
    ? body.tagIds.filter((id: unknown): id is string => typeof id === "string")
    : [];

  if (tagIds.length < 2) {
    return NextResponse.json(
      { error: "Vyber aspoň dva štítky ke sloučení." },
      { status: 400 },
    );
  }

  try {
    const tag = await mergeTags(tagIds);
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
    const status =
      message.includes("nenalezen") || message.includes("neexistuje")
        ? 404
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

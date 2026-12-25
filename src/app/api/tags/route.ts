import { NextResponse } from "next/server";
import { auth, canManageTags } from "@/lib/auth";
import {
  createCatalogTag,
  listCatalogTags,
  TagConflictError,
} from "@/lib/recipes";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const tags = await listCatalogTags();
  return NextResponse.json({ tags });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }
  if (!canManageTags(session.user.role)) {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";

  try {
    const tag = await createCatalogTag(name);
    return NextResponse.json({
      tag: { id: tag.id, name: tag.name, slug: tag.slug, count: 0 },
    });
  } catch (err) {
    if (err instanceof TagConflictError) {
      return NextResponse.json(
        { error: err.message, conflict: err.conflict },
        { status: 409 },
      );
    }
    const message = err instanceof Error ? err.message : "Vytvoření selhalo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

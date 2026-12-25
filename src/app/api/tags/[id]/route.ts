import { NextResponse } from "next/server";
import { auth, canManageTags } from "@/lib/auth";
import {
  deleteCatalogTag,
  renameTag,
  TagConflictError,
} from "@/lib/recipes";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }
  if (!canManageTags(session.user.role)) {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";

  try {
    const tag = await renameTag(id, name);
    return NextResponse.json({ tag });
  } catch (err) {
    if (err instanceof TagConflictError) {
      return NextResponse.json(
        { error: err.message, conflict: err.conflict },
        { status: 409 },
      );
    }
    const message =
      err instanceof Error ? err.message : "Přejmenování selhalo";
    const status = message.includes("nenalezen") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }
  if (!canManageTags(session.user.role)) {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await deleteCatalogTag(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Smazání selhalo";
    const status = message.includes("nenalezen") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

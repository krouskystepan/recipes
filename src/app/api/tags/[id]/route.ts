import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { renameTag, TagConflictError } from "@/lib/recipes";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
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

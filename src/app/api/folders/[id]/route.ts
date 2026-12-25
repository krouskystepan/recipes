import { NextResponse } from "next/server";
import { auth, canDeleteFolders } from "@/lib/auth";
import {
  deleteFolder,
  listFolderRecipes,
  updateFolder,
} from "@/lib/folders";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  const { id } = await params;
  const data = await listFolderRecipes(id, session?.user?.id);
  if (!data) {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  try {
    const folder = await updateFolder(id, {
      name: typeof body.name === "string" ? body.name : undefined,
      icon: body.icon,
    });
    return NextResponse.json({ folder });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Uložení selhalo";
    const status = message.includes("nenalezena") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }
  if (!canDeleteFolders(session.user.role)) {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  try {
    await deleteFolder(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Smazání selhalo";
    const status = message.includes("nenalezena") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

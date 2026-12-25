import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { listFoldersForRecipe, setRecipeFolders } from "@/lib/folders";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const { id } = await params;
  const folders = await listFoldersForRecipe(id);
  return NextResponse.json({ folders });
}

export async function PUT(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const folderIds = Array.isArray(body.folderIds)
    ? body.folderIds.filter((value: unknown): value is string => typeof value === "string")
    : null;
  if (!folderIds) {
    return NextResponse.json({ error: "Neplatná data." }, { status: 400 });
  }

  try {
    await setRecipeFolders(id, folderIds);
    const folders = await listFoldersForRecipe(id);
    return NextResponse.json({ folders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Uložení selhalo";
    const status = message.includes("nenalezen") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

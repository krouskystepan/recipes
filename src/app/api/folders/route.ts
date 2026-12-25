import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { createFolder, listFolders } from "@/lib/folders";

export async function GET() {
  const folders = await listFolders();
  return NextResponse.json({ folders });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";

  try {
    const folder = await createFolder(name, body.icon);
    return NextResponse.json({ folder });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Vytvoření selhalo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

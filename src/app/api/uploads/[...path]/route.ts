import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { getUploadDir } from "@/lib/photos";

type Params = { params: Promise<{ path: string[] }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const { path: parts } = await params;
  const relative = parts.join("/");
  if (relative.includes("..")) {
    return NextResponse.json({ error: "Neplatná cesta" }, { status: 400 });
  }

  const absolute = path.join(getUploadDir(), relative);
  try {
    const data = await readFile(absolute);
    const ext = path.extname(absolute).toLowerCase();
    const type =
      ext === ".webp"
        ? "image/webp"
        : ext === ".png"
          ? "image/png"
          : "image/jpeg";
    return new NextResponse(data, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }
}

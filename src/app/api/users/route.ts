import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      active: true,
      createdAt: true,
    },
  });

  return NextResponse.json(users);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const body = await req.json();
  const username = normalizeUsername(String(body.username || ""));
  const name = String(body.name || "").trim();
  const password = String(body.password || "");
  const role = body.role === "ADMIN" ? "ADMIN" : "USER";

  if (!username || !name || password.length < 6) {
    return NextResponse.json(
      { error: "Vyplň jméno, uživatelské jméno a heslo (min. 6 znaků)." },
      { status: 400 },
    );
  }

  if (!/^[a-z0-9._-]{2,32}$/.test(username)) {
    return NextResponse.json(
      {
        error:
          "Uživatelské jméno: 2–32 znaků, jen a–z, čísla, tečka, _ nebo -.",
      },
      { status: 400 },
    );
  }

  const exists = await prisma.user.findUnique({ where: { username } });
  if (exists) {
    return NextResponse.json(
      { error: "Uživatelské jméno už existuje." },
      { status: 400 },
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { username, name, passwordHash, role, active: true },
    select: { id: true, username: true, name: true, role: true, active: true },
  });

  return NextResponse.json(user);
}

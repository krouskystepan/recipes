import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { adminUserSelect, parseRole, toAdminUserDto } from "@/lib/admin-users";
import { prisma } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const data: {
    name?: string;
    username?: string;
    role?: Role;
    active?: boolean;
    passwordHash?: string;
  } = {};

  if (typeof body.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }

  if (typeof body.username === "string") {
    const username = normalizeUsername(body.username);
    if (!username) {
      return NextResponse.json(
        { error: "Uživatelské jméno nesmí být prázdné." },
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
    const taken = await prisma.user.findFirst({
      where: { username, NOT: { id } },
      select: { id: true },
    });
    if (taken) {
      return NextResponse.json(
        { error: "Uživatelské jméno už existuje." },
        { status: 400 },
      );
    }
    data.username = username;
  }

  const nextRole = parseRole(body.role);
  if (nextRole) {
    data.role = nextRole;
  }
  if (typeof body.active === "boolean") {
    data.active = body.active;
  }
  if (typeof body.password === "string" && body.password.length >= 6) {
    data.passwordHash = await bcrypt.hash(body.password, 12);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nic ke změně." }, { status: 400 });
  }

  if (id === session.user.id && data.active === false) {
    return NextResponse.json(
      { error: "Nemůžeš deaktivovat sám sebe." },
      { status: 400 },
    );
  }

  if (id === session.user.id && data.role && data.role !== session.user.role) {
    return NextResponse.json(
      { error: "Nemůžeš změnit vlastní roli." },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, active: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Uživatel nenalezen." }, { status: 404 });
  }

  const losingAdmin =
    existing.role === "ADMIN" &&
    existing.active &&
    ((data.role && data.role !== "ADMIN") || data.active === false);
  if (losingAdmin) {
    const adminCount = await prisma.user.count({
      where: { role: "ADMIN", active: true },
    });
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: "Musí zůstat aspoň jeden aktivní admin." },
        { status: 400 },
      );
    }
  }

  try {
    const user = await prisma.user.update({
      where: { id },
      data,
      select: adminUserSelect,
    });
    return NextResponse.json(toAdminUserDto(user));
  } catch {
    return NextResponse.json({ error: "Uživatel nenalezen." }, { status: 404 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  if (id === session.user.id) {
    return NextResponse.json(
      { error: "Nemůžeš smazat sám sebe." },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, active: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Uživatel nenalezen." }, { status: 404 });
  }

  if (existing.role === "ADMIN" && existing.active) {
    const adminCount = await prisma.user.count({
      where: { role: "ADMIN", active: true },
    });
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: "Musí zůstat aspoň jeden aktivní admin." },
        { status: 400 },
      );
    }
  }

  // Recipes require a creator/updater — hand them to the admin doing the delete.
  await prisma.$transaction([
    prisma.recipe.updateMany({
      where: { createdById: id },
      data: { createdById: session.user.id },
    }),
    prisma.recipe.updateMany({
      where: { updatedById: id },
      data: { updatedById: session.user.id },
    }),
    prisma.user.delete({ where: { id } }),
  ]);

  return NextResponse.json({ ok: true });
}
